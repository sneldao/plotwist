import "./remote.css";
import "./issued.css";
import { renderJoinQr, renderQr } from "./qr.js";

export { renderJoinQr, renderQr };

const HOLD_MS = 550;

const CHANNELS = {
	news: {
		kicker: "● LIVE",
		name: "NEWS",
		icon: "📰",
		buttonHint: "Breaking the mug story",
		role: "PRESS",
		direction: "Point this at the mug. Shout a question.",
		instrument: "Microphone flag",
		dial: "CH 01",
		revealBuzz: [30, 50, 30],
	},
	wildlife: {
		kicker: "FIG. 01",
		name: "WILDLIFE",
		icon: "🌿",
		buttonHint: "Nature documentary",
		role: "FIELD CREW",
		direction: "Hold still. Make jungle noises.",
		instrument: "Field recorder",
		dial: "CH 02",
		revealBuzz: [280],
	},
};

const voteKey = (roundId) => `plotwist.vote.${roundId ?? "lobby"}`;

function readStoredVote(roundId) {
	try {
		return localStorage.getItem(voteKey(roundId));
	} catch {
		return null;
	}
}

function storeVote(roundId, channel) {
	try {
		localStorage.setItem(voteKey(roundId), channel);
	} catch {
		/* private mode — the visible state still updates */
	}
}

function buzz(pattern) {
	try {
		if (typeof navigator !== "undefined" && "vibrate" in navigator) {
			navigator.vibrate(pattern);
		}
	} catch {
		/* haptics are best-effort */
	}
}

/* Tiny WebAudio bleeps — no assets. Everything is guarded; silence on failure. */
let actx = null;
function tone(freq, dur = 0.09, type = "sine", gain = 0.05, when = 0, slideTo = null) {
	try {
		const AC = window.AudioContext || window.webkitAudioContext;
		if (!AC) return;
		actx ??= new AC();
		if (actx.state === "suspended") void actx.resume();
		const t = actx.currentTime + when;
		const osc = actx.createOscillator();
		const amp = actx.createGain();
		osc.type = type;
		osc.frequency.setValueAtTime(freq, t);
		if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
		amp.gain.setValueAtTime(0.0001, t);
		amp.gain.exponentialRampToValueAtTime(gain, t + 0.02);
		amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
		osc.connect(amp).connect(actx.destination);
		osc.start(t);
		osc.stop(t + dur + 0.05);
	} catch {
		/* silent */
	}
}

function revealStinger(channel) {
	if (channel === "news") {
		tone(523, 0.09, "square", 0.035);
		tone(659, 0.09, "square", 0.035, 0.1);
		tone(784, 0.16, "square", 0.035, 0.2);
	} else {
		tone(300, 0.45, "triangle", 0.05, 0, 120);
	}
}

/**
 * Mount the audience remote into `root`.
 *
 * @param {HTMLElement} root
 * @param {object} show — the shared show interface supplied by Agent B:
 *   show.subscribe(render) replays the current snapshot immediately and
 *   pushes updates; show.vote(channel) returns a promise. Snapshots carry
 *   { roomCode, joinUrl, roundId, phase, propUrl, winner, myVote? }.
 *   When `show` is nullish, the remote renders a static demo of the vote
 *   phase so the surface can be playtested before cloud setup lands.
 * @returns {() => void} unmount function.
 */
export function mountRemote(root, show) {
	let snapshot = null;
	let selected = null;
	let voting = null;
	let voteError = null;
	let restored = false;
	let issuedRound = null;
	let lastRevealRound = null;
	let ignoreClickUntil = 0;
	let wakeLock = null;
	let unsub = null;
	let dead = false;

	root.innerHTML = "";
	root.classList.add("plotwist-remote");

	const roomBar = document.createElement("div");
	roomBar.className = "pw-room";

	const main = document.createElement("div");
	main.className = "pw-main";

	const status = document.createElement("p");
	status.className = "pw-status";
	status.setAttribute("role", "status");
	status.setAttribute("aria-live", "polite");

	const holdHelp = document.createElement("p");
	holdHelp.className = "pw-sr-only";
	holdHelp.textContent =
		"To vote, press and hold a channel button for half a second, then release.";

	root.append(roomBar, status, main, holdHelp);

	async function keepAwake() {
		try {
			const req = await navigator.wakeLock?.request("screen");
			if (req) {
				wakeLock = req;
				wakeLock.addEventListener?.("release", () => {
					wakeLock = null;
				});
			}
		} catch {
			/* WakeLock is best-effort */
		}
		/* Unlock a suspended AudioContext inside the same user gesture. */
		try {
			if (actx?.state === "suspended") await actx.resume();
		} catch {
			/* silent */
		}
	}

	function onVisible() {
		if (!dead && document.visibilityState === "visible" && !wakeLock) {
			void keepAwake();
		}
	}

	const firstGesture = () => {
		void keepAwake();
	};
	root.addEventListener("pointerdown", firstGesture, { once: true });
	document.addEventListener("visibilitychange", onVisible);

	function setStatus(text, toneName = "") {
		status.textContent = text;
		if (toneName) status.dataset.tone = toneName;
		else delete status.dataset.tone;
	}

	function renderRoomBar() {
		roomBar.innerHTML = "";
		const label = document.createElement("span");
		label.textContent = snapshot?.roomCode ? "You’re in" : "plotwist";
		const code = document.createElement("span");
		code.className = "pw-room-code";
		code.textContent = snapshot?.roomCode ?? "····";
		roomBar.append(label, code);
	}

	function renderGlow(phase, winner) {
		const old = root.querySelector(":scope > .pw-glow");
		if (phase === "reveal" && winner) {
			if (old?.dataset.channel === winner) return;
			old?.remove();
			const glow = document.createElement("div");
			glow.className = `pw-glow pw-glow-${winner}`;
			glow.dataset.channel = winner;
			glow.setAttribute("aria-hidden", "true");
			root.prepend(glow);
			if (lastRevealRound !== snapshot?.roundId) {
				lastRevealRound = snapshot?.roundId;
				buzz(CHANNELS[winner].revealBuzz);
				revealStinger(winner);
			}
		} else {
			old?.remove();
		}
	}

	function renderChoices() {
		const wrap = document.createElement("div");
		wrap.className = "pw-choices";
		wrap.dataset.voted = selected ? "true" : "false";

		const interactive = snapshot?.phase === "vote" && !voting;

		for (const [channel, meta] of Object.entries(CHANNELS)) {
			const btn = document.createElement("button");
			btn.type = "button";
			btn.className = `pw-choice pw-choice-${channel === "news" ? "news" : "wild"}`;
			btn.dataset.channel = channel;
			btn.setAttribute("aria-pressed", selected === channel ? "true" : "false");
			btn.disabled = !interactive;

			const kicker = document.createElement("span");
			kicker.className = "pw-choice-kicker";
			kicker.textContent = `${meta.icon} ${meta.kicker}`;

			const name = document.createElement("span");
			name.className = "pw-choice-name";
			name.textContent = meta.name;

			const hint = document.createElement("span");
			hint.className = "pw-choice-hint";
			hint.textContent =
				voting?.channel === channel
					? "Locking in…"
					: selected === channel
						? "✓ Your pick — hold the other to switch"
						: "Press and hold to lock in";

			const meter = document.createElement("span");
			meter.className = "pw-meter";
			meter.setAttribute("aria-hidden", "true");
			meter.style.setProperty("--pw-hold", `${HOLD_MS}ms`);

			btn.append(kicker, name, hint, meter);
			wireHold(btn, channel, () => interactive);
			btn.addEventListener("click", () => {
				/* All activation flows through the hold gesture; the native
				   click that follows pointerup/keyup is swallowed here. */
				if (Date.now() < ignoreClickUntil) return;
			});
			btn.addEventListener("contextmenu", (e) => e.preventDefault());
			wrap.append(btn);
		}
		return wrap;
	}

	function wireHold(btn, channel, isLive) {
		let holdTimer = null;
		let charging = false;
		let armed = false;

		const start = () => {
			if (!isLive() || voting || charging) return;
			charging = true;
			armed = false;
			btn.classList.add("is-charging");
			tone(220, HOLD_MS / 1000, "sine", 0.035, 0, 440);
			holdTimer = setTimeout(() => {
				armed = true;
				tone(880, 0.06, "sine", 0.04);
			}, HOLD_MS);
		};

		const cancel = () => {
			if (!charging) return;
			clearTimeout(holdTimer);
			charging = false;
			armed = false;
			btn.classList.remove("is-charging");
		};

		const finish = () => {
			if (!charging) return;
			clearTimeout(holdTimer);
			charging = false;
			btn.classList.remove("is-charging");
			if (armed && isLive() && !voting) {
				armed = false;
				ignoreClickUntil = Date.now() + 800;
				void castVote(channel);
			}
			armed = false;
		};

		btn.addEventListener("pointerdown", (e) => {
			if (e.pointerType === "mouse" && e.button !== 0) return;
			try {
				btn.setPointerCapture?.(e.pointerId);
			} catch {
				/* capture is best-effort */
			}
			start();
		});
		btn.addEventListener("pointerup", finish);
		btn.addEventListener("pointercancel", cancel);
		btn.addEventListener("keydown", (e) => {
			if ((e.key === " " || e.key === "Enter") && !e.repeat) {
				e.preventDefault();
				start();
			}
		});
		btn.addEventListener("keyup", (e) => {
			if (e.key === " " || e.key === "Enter") {
				e.preventDefault();
				finish();
			}
		});
		btn.addEventListener("blur", cancel);
	}

	async function castVote(channel) {
		if (snapshot?.phase !== "vote" || voting) return;
		const roundId = snapshot.roundId;
		const request = { channel, roundId };
		voting = request;
		voteError = null;
		paint();
		try {
			await show?.vote?.(channel);
			if (dead) return;
			if (snapshot?.phase === "vote" && snapshot.roundId === roundId) {
				selected = channel;
				storeVote(roundId, channel);
				buzz(15);
				tone(660, 0.08, "sine", 0.05);
				tone(880, 0.1, "sine", 0.05, 0.08);
				setStatus("Vote locked in — look back up. 👀", "good");
			}
		} catch {
			if (dead) return;
			if (snapshot?.phase === "vote" && snapshot.roundId === roundId) {
				voteError = channel;
				setStatus("Couldn’t reach the room — hold again to retry.", "bad");
				buzz([30, 40, 30]);
			}
		} finally {
			if (voting === request) voting = null;
			if (!dead) paint();
		}
	}

	function renderIssued(channel, meta) {
		const face = document.createElement("div");
		face.className = "pw-issued";

		const prop = document.createElement("div");
		prop.className = "pw-prop";
		prop.setAttribute("aria-hidden", "true");
		prop.innerHTML =
			channel === "news"
				? '<span class="pw-prop__grille"></span><span class="pw-prop__dial"></span>'
				: '<span class="pw-prop__reel pw-prop__reel--l"></span><span class="pw-prop__reel pw-prop__reel--r"></span><span class="pw-prop__level"></span>';

		const role = document.createElement("h1");
		role.className = "pw-issued-role";
		role.textContent = meta.role;

		const dir = document.createElement("p");
		dir.className = "pw-issued-dir";
		dir.textContent = meta.direction;

		const sub = document.createElement("p");
		sub.className = "pw-issued-meta";
		sub.textContent = `${meta.instrument} - ${meta.dial}`;

		const note = document.createElement("p");
		note.className = "pw-issued-note";
		note.textContent = "Keep this open for the next storyteller.";

		const hardware = document.createElement("div");
		hardware.className = "pw-issued-propface";
		hardware.append(prop, role);

		const copy = document.createElement("div");
		copy.className = "pw-issued-copy";
		copy.append(dir, sub, note);

		face.append(hardware, copy);
		return face;
	}

	function paint() {
		if (dead) return;

		const winner =
			snapshot?.phase === "reveal" && Object.hasOwn(CHANNELS, snapshot.winner)
				? snapshot.winner
				: null;
		if (winner && root.dataset.issued === winner && issuedRound === snapshot.roundId) return;
		if (winner) {
			root.dataset.issued = winner;
			issuedRound = snapshot.roundId;
		} else {
			delete root.dataset.issued;
			issuedRound = null;
		}

		renderRoomBar();
		main.innerHTML = "";

		if (!snapshot) {
			setStatus("Connecting to the room…");
			const p = document.createElement("p");
			p.className = "pw-title";
			p.textContent = "Look up at the projector.";
			main.append(p);
			renderGlow(null, null);
			return;
		}

		const phase = snapshot.phase ?? "join";
		renderGlow(phase, winner);

		if (phase === "join") {
			const eyebrow = document.createElement("p");
			eyebrow.className = "pw-eyebrow";
			eyebrow.textContent = "YOU’RE IN — FIRST VOTE OPENS SOON";
			const title = document.createElement("p");
			title.className = "pw-title";
			title.textContent = "Look up. When the host opens the vote, hold a channel.";
			main.append(eyebrow, title, renderChoices());
			if (!selected) setStatus("Get ready — hold NEWS or WILDLIFE when it opens.");
			return;
		}

		if (phase === "vote") {
			const eyebrow = document.createElement("p");
			eyebrow.className = "pw-eyebrow";
			eyebrow.textContent = "VOTE NOW — HOLD A CHANNEL";
			main.append(eyebrow, renderChoices());
			if (voteError && !voting) {
				/* status already explains the retry */
			} else if (!selected && !voting) {
				setStatus("Press, hold, release. Then look back up at the performer.");
			}
			return;
		}

		if (phase === "reveal") {
			if (!winner) {
				const eyebrow = document.createElement("p");
				eyebrow.className = "pw-eyebrow";
				eyebrow.textContent = "LOOK UP";
				const title = document.createElement("p");
				title.className = "pw-title";
				title.textContent = "The reveal is on the projector.";
				main.append(eyebrow, title);
				setStatus("Watch the projector.");
				return;
			}
			const meta = CHANNELS[winner];
			main.append(renderIssued(winner, meta));
			setStatus(`${meta.role}: ${meta.direction}`, "good");
			return;
		}

		setStatus("Look up at the projector.");
	}

	if (!show || typeof show.subscribe !== "function") {
		snapshot = {
			roomCode: "DEMO",
			joinUrl: "",
			roundId: "demo",
			phase: "vote",
			propUrl: null,
			winner: null,
		};
		paint();
		return () => {
			dead = true;
			delete root.dataset.issued;
			root.innerHTML = "";
		};
	}

	unsub = show.subscribe((next) => {
		if (dead) return;
		const roundChanged = snapshot?.roundId !== next?.roundId;
		const phaseChanged = snapshot?.phase !== next?.phase;
		snapshot = next;
		if (roundChanged || selected == null) {
			selected = next?.myVote ?? readStoredVote(next?.roundId);
			restored = false;
			if (selected && next?.phase === "vote") {
				setStatus("Welcome back — your pick is still in. 👀", "good");
				restored = true;
			}
		}
		if (roundChanged || phaseChanged) {
			voting = null;
			voteError = null;
		}
		if (next?.phase === "vote" && !restored && selected && roundChanged) {
			setStatus("Welcome back — your pick is still in. 👀", "good");
			restored = true;
		}
		paint();
	});

	return () => {
		dead = true;
		try {
			typeof unsub === "function" ? unsub() : unsub?.unsubscribe?.();
		} catch {
			/* unsubscribe is best-effort */
		}
		try {
			wakeLock?.release?.();
		} catch {
			/* best-effort */
		}
		document.removeEventListener("visibilitychange", onVisible);
		delete root.dataset.issued;
		root.innerHTML = "";
	};
}

export default mountRemote;
