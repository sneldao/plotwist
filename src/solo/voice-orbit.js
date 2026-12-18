// Voice orbit — the radial instrument at the center of the perform scene.
// One canvas carries the entire glanceable state of the pitch:
//
//   · the clock ring draining with time (the sun everything orbits)
//   · the conviction arc filling toward the buyer's threshold notch
//   · the voice waveform blooming radially — your projection made visible
//     as a living oscilloscope halo. Dead air flattens and reddens it.
//
// Peripheral vision is most sensitive to radial expansion, so the two
// questions a performer can actually ask mid-speech — am I being heard,
// am I winning — are answered by bloom and arc without reading anything.
//
// getState() => { level, bass, treble, live, danger, secondsLeft, fraction,
//                 conviction, threshold, revealed }

const HISTORY_SECONDS = 4;
const FPS = 60;

export function createVoiceOrbit(canvas, getState) {
	const ctx = canvas.getContext("2d");
	const capacity = HISTORY_SECONDS * FPS;
	const samples = new Float32Array(capacity);
	let head = 0;
	let raf = 0;
	let lastTime = 0;
	// springs interpolate velocities, not positions: the conviction arc
	// overshoots and settles like a needle with mass instead of sliding
	// linearly toward its value. Semi-implicit Euler integration, slightly
	// underdamped so tier jumps visibly ring before resting.
	let convSmooth = 0;
	let convVel = 0;
	const CONV_STIFFNESS = 90;
	const CONV_DAMPING = 2 * Math.sqrt(CONV_STIFFNESS) * 0.55;

	function resize() {
		const rect = canvas.getBoundingClientRect();
		const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
		const w = Math.max(1, Math.round(rect.width * dpr));
		const h = Math.max(1, Math.round(rect.height * dpr));
		if (canvas.width !== w || canvas.height !== h) {
			canvas.width = w;
			canvas.height = h;
		}
	}

	function draw(now) {
		raf = requestAnimationFrame(draw);
		if (!canvas.isConnected) return;
		resize();
		const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : 0.016;
		lastTime = now;

		const state = getState() || {};
		const target = state.live ? state.level || 0 : 0;
		const current = samples[(head + capacity - 1) % capacity] || 0;
		// fast attack so projection hits the bloom immediately, spring-like
		// release so silence deflates it with weight rather than draining flat
		const rate = target > current ? 16 : 5;
		samples[head] = current + (target - current) * Math.min(1, dt * rate);
		head = (head + 1) % capacity;
		const convAcc = ((state.conviction || 0) - convSmooth) * CONV_STIFFNESS - convVel * CONV_DAMPING;
		convVel += convAcc * dt;
		convSmooth += convVel * dt;

		const w = canvas.width;
		const h = canvas.height;
		ctx.clearRect(0, 0, w, h);
		const cx = w / 2;
		const cy = h / 2;
		const R = Math.min(w, h) * 0.5;
		const style = getComputedStyle(canvas);
		const accent = style.color || "#e0641f";
		const hi = style.getPropertyValue("--pal-hi").trim() || "#f6c95e";
		const paper = "rgba(246, 234, 208, 1)";
		const bass = state.bass || 0;
		const treble = state.treble || 0;
		const tNow = now / 1000;

		// ---------- clock ring: time draining ----------
		const ringR = R * 0.52;
		ctx.lineWidth = R * 0.018;
		ctx.strokeStyle = "rgba(246, 234, 208, 0.13)";
		ctx.beginPath();
		ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
		ctx.stroke();
		const frac = Math.max(0, Math.min(1, state.fraction ?? 1));
		const low = (state.secondsLeft ?? 30) <= 5 && frac < 1;
		ctx.strokeStyle = low ? "#d63d2a" : paper;
		ctx.lineCap = "round";
		ctx.lineWidth = R * 0.02;
		ctx.beginPath();
		ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
		ctx.stroke();
		ctx.lineCap = "butt";

		// ---------- conviction arc: am I winning ----------
		// Fills clockwise from the top; the threshold notch is the finish
		// line. Crossing it flips the arc to the highlight tone — a pure
		// peripheral length-and-color judgment.
		const convR = R * 0.62;
		const conv = Math.max(0, Math.min(100, convSmooth));
		const threshold = state.threshold ?? 100;
		const winning = state.revealed && conv >= threshold;
		if (state.revealed) {
			// faint full track so the arc reads as a portion of a whole
			ctx.strokeStyle = "rgba(246, 234, 208, 0.09)";
			ctx.lineWidth = R * 0.028;
			ctx.beginPath();
			ctx.arc(cx, cy, convR, 0, Math.PI * 2);
			ctx.stroke();
			// threshold notch
			const notchA = -Math.PI / 2 + (threshold / 100) * Math.PI * 2;
			ctx.save();
			ctx.translate(cx, cy);
			ctx.rotate(notchA);
			ctx.fillStyle = paper;
			ctx.fillRect(convR - R * 0.035, -R * 0.008, R * 0.05, R * 0.016);
			ctx.restore();
		}
		if (conv > 0.5) {
			ctx.strokeStyle = winning ? hi : accent;
			ctx.lineWidth = R * 0.028;
			ctx.lineCap = "round";
			ctx.shadowColor = winning ? hi : accent;
			ctx.shadowBlur = R * 0.04 * (winning ? 1.6 : 0.8);
			ctx.beginPath();
			ctx.arc(cx, cy, convR, -Math.PI / 2, -Math.PI / 2 + (conv / 100) * Math.PI * 2);
			ctx.stroke();
			ctx.shadowBlur = 0;
			ctx.lineCap = "butt";
		}

		// ---------- voice bloom: am I being heard ----------
		// The history buffer mapped around the circle: amplitude displaces
		// the radius outward, so projection literally blooms the instrument.
		// Bass swells the whole halo; treble crackles its rim.
		const baseR = R * 0.74;
		const danger = state.danger;
		// annular bloom: the waveform is a ring band, not a filled disc —
		// outer edge undulates with the voice, inner edge shadows it, so
		// the clock and arcs inside stay clean.
		const steps = 220;
		const radii = new Float32Array(steps + 1);
		for (let i = 0; i <= steps; i++) {
			const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
			const sampleIdx = Math.floor((i / steps) * (capacity - 1));
			const s = samples[(head + sampleIdx) % capacity];
			const crackle = treble * R * 0.02 * Math.sin(a * 34 + tNow * 26);
			const breathe = bass * R * 0.03 * Math.sin(a * 3 + tNow * 5);
			radii[i] = baseR + s * R * 0.16 + crackle + breathe;
		}
		const trace = (radiusFn) => {
			for (let i = 0; i <= steps; i++) {
				const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
				const r = radiusFn(i);
				const x = cx + Math.cos(a) * r;
				const y = cy + Math.sin(a) * r;
				if (i === 0) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			}
		};
		ctx.beginPath();
		trace((i) => radii[i]);
		for (let i = steps; i >= 0; i--) {
			const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
			const r = radii[i] - R * 0.055;
			ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
		}
		ctx.closePath();
		const bloomAlpha = state.live ? 0.5 : 0.16;
		ctx.fillStyle = danger ? "#d63d2a" : accent;
		ctx.globalAlpha = danger ? 0.5 : bloomAlpha * 0.6;
		ctx.fill();
		ctx.globalAlpha = 1;
		ctx.beginPath();
		trace((i) => radii[i]);
		ctx.strokeStyle = danger ? "#ff6b52" : paper;
		ctx.lineWidth = Math.max(1, R * 0.008);
		ctx.globalAlpha = state.live ? 0.85 : 0.3;
		ctx.stroke();
		ctx.globalAlpha = 1;
	}

	raf = requestAnimationFrame(draw);

	return {
		dispose() {
			cancelAnimationFrame(raf);
		},
	};
}
