/* Optional host-side studio cues for the sales board. Pure Web Audio —
   original short motifs, no assets, no network, no autoplay. */

const MASTER_GAIN = 0.1;
const LEAD_IN = 0.02;
const NOTE_TAIL = 0.12;

const NOTES = {
	ident: [
		[0, 261.63, 0.16],
		[0.15, 329.63, 0.15],
		[0.3, 392, 0.23],
		[0.57, 440, 0.18],
		[0.78, 392, 0.15],
		[1, 523.25, 0.4],
	],
	open: [
		[0, 261.63, 0.13],
		[0.13, 329.63, 0.13],
		[0.26, 392, 0.25],
	],
	sale: [
		[0, 659.25, 0.12],
		[0.13, 880, 0.27],
	],
	close: [
		[0, 392, 0.17],
		[0.19, 261.63, 0.36],
	],
};

export function createStudioAudio() {
	let ctx = null;
	let master = null;
	let enabled = false;
	let dead = false;
	let generation = 0;
	const live = new Set(); // { src, gain } for in-flight scheduled notes

	function silence() {
		if (!ctx) return;
		for (const node of live) {
			try {
				node.gain.gain.cancelScheduledValues(ctx.currentTime);
				node.gain.gain.setValueAtTime(0.0001, ctx.currentTime);
				node.src.stop(ctx.currentTime + 0.01);
			} catch {
				/* already stopped */
			}
		}
		live.clear();
	}

	function play(name) {
		if (!ctx || !enabled || dead || ctx.state !== "running") return;
		if (document.visibilityState === "hidden") return;
		const notes = NOTES[name];
		if (!notes) return;
		const t0 = ctx.currentTime + LEAD_IN;
		for (const [off, freq, dur] of notes) {
			const osc = ctx.createOscillator();
			osc.type = "triangle";
			osc.frequency.value = freq;
			const g = ctx.createGain();
			const at = t0 + off;
			g.gain.setValueAtTime(0.0001, at);
			g.gain.exponentialRampToValueAtTime(1, at + 0.012);
			g.gain.setValueAtTime(1, at + dur);
			g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.08);
			osc.connect(g);
			g.connect(master);
			const node = { src: osc, gain: g };
			live.add(node);
			osc.onended = () => {
				live.delete(node);
				try {
					g.disconnect();
				} catch {
					/* best-effort */
				}
			};
			osc.start(at);
			osc.stop(at + dur + NOTE_TAIL);
		}
	}

	// Click-gesture path: create/resume the context synchronously before the
	// first await so browser autoplay policies accept it.
	async function enable() {
		if (dead) return false;
		const gen = generation;
		try {
			if (!ctx) {
				const AC = window.AudioContext || window.webkitAudioContext;
				if (!AC) return false;
				ctx = new AC();
				master = ctx.createGain();
				master.gain.value = MASTER_GAIN;
				master.connect(ctx.destination);
			}
			if (ctx.state === "suspended") await ctx.resume();
			if (dead || gen !== generation || ctx.state !== "running") return false;
			enabled = true;
			play("ident"); // one-time soundcheck on enable
			return true;
		} catch {
			return false;
		}
	}

	function mute() {
		generation++;
		enabled = false;
		silence();
	}

	function dispose() {
		generation++;
		dead = true;
		enabled = false;
		silence();
		try {
			ctx?.close();
		} catch {
			/* best-effort */
		}
		ctx = null;
		master = null;
		live.clear();
	}

	const onHide = () => {
		if (document.visibilityState === "hidden") silence();
	};
	document.addEventListener("visibilitychange", onHide);

	return {
		enable,
		mute,
		play,
		dispose() {
			document.removeEventListener("visibilitychange", onHide);
			dispose();
		},
	};
}
