import { createReplayLivewireSource } from "../livewire/replay.js";
import { dailyLotForDate, utcDateKey } from "./daily.js";
import { createSoloGame } from "./machine.js";
// NOTE: showrunner generation (generate.js → Supabase client, generated-lot.js
// → OpenUI parser) is imported dynamically inside generateNextLot so the
// curated solo path stays light and works fully offline.
import { animate } from "motion";
import { decodeText, writeLive } from "./fx-decode.js";
import { createTransmission } from "./fx-transmission.js";
import { createVoiceBands } from "./fx-voice.js";
import { createTelemetryBridge, TELEMETRY_EVENT } from "./telemetry.js";
import { createVoiceHighway } from "./voice-highway.js";
import { createVoiceOrbit } from "./voice-orbit.js";
import "./solo.css";

const BEST_KEY = "plotwist-solo-best";
const VOICE_RMS_THRESHOLD = 0.02;

function el(html) {
	const template = document.createElement("template");
	template.innerHTML = html.trim();
	return template.content.firstElementChild;
}

function setText(node, value) {
	if (node.textContent !== value) node.textContent = value;
}

function bestScore() {
	try {
		return Number(localStorage.getItem(BEST_KEY)) || 0;
	} catch {
		return 0;
	}
}

function rememberScore(score) {
	try {
		if (score > bestScore()) localStorage.setItem(BEST_KEY, String(score));
	} catch {
		// Storage is a nicety (private mode etc.), never a blocker.
	}
}

export function mountSolo(root, { practice = false, daily = false } = {}) {
	root.textContent = "";
	root.classList.add("solo-route");
	const dailyKey = daily ? utcDateKey() : null;
	const game = createSoloGame({
		runLength: daily || practice ? 1 : 3,
		lots: daily ? [dailyLotForDate(dailyKey)] : undefined,
	});

	const panel = el(`
		<main class="solo-shell" data-scene="deal">
			<canvas class="solo-transmission" data-transmission aria-hidden="true"></canvas>
			<div class="solo-air" data-air aria-hidden="true"></div>
			<div class="solo-cut" data-cut aria-hidden="true"></div>
			<header class="solo-mast">
				<div class="solo-mast__bug">
					<span class="solo-eyebrow">PLOTWIST · SOLO</span>
					<p class="solo-runline" data-runline></p>
				</div>
				<nav class="solo-nav" aria-label="Modes">
					<a href="?mode=solo" data-nav-solo>Solo</a>
					<a href="?mode=solo&daily=1" data-nav-daily>Daily</a>
					<a href="?mode=sell&rehearse=1">Rehearsal</a>
					<a href="?mode=sell&host=1">Host a room</a>
					<a href="?mode=showrunner">AI showrunner</a>
				</nav>
				<button type="button" class="solo-sound" data-sound aria-pressed="true">Sound on</button>
			</header>

			<ol class="solo-steps" data-steps aria-label="Pitch progress">
				<li data-step="deal">Deal</li>
				<li data-step="open">Open</li>
				<li data-step="reveal">Reveal</li>
				<li data-step="pivot">Pivot</li>
				<li data-step="close">Close</li>
				<li data-step="verdict">Verdict</li>
			</ol>

			<section class="solo-stage" data-stage data-palette="ember">
				<div class="solo-watermark" data-watermark aria-hidden="true"></div>
				<div class="solo-orbitwrap" data-orbitwrap>
					<canvas class="solo-orbit" data-orbit></canvas>
					<div class="solo-orbitclock">
						<strong data-orbit-clock>30</strong>
						<span data-orbit-clock-label>SECONDS</span>
					</div>
				</div>
				<div class="solo-stage__topline">
					<span class="solo-stage__network">SHOPPING NETWORK</span>
					<span class="solo-stage__live" data-live hidden>● LIVE</span>
					<span class="solo-source" data-source>CURATED LOT</span>
					<div class="solo-ring" data-ringwrap>
						<svg class="solo-ring__svg" viewBox="0 0 120 120" aria-hidden="true">
							<circle class="solo-ring__bg" cx="60" cy="60" r="52" />
							<circle class="solo-ring__fg" data-ring cx="60" cy="60" r="52" />
						</svg>
						<div class="solo-ring__readout">
							<strong data-clock>30</strong>
							<span data-clock-label>SECONDS</span>
						</div>
					</div>
				</div>
				<div class="solo-stage__main">
					<div class="solo-stage__hero">
						<span class="solo-motif" data-motif aria-hidden="true"></span>
						<div class="solo-stage__title">
							<h2 data-product></h2>
							<p class="solo-flaw" data-flaw></p>
						</div>
					</div>
					<p class="solo-chyron" data-promise></p>
				</div>
				<aside class="solo-buyer" data-buyer-card aria-label="Buyer">
					<span class="solo-buyer__mood" data-buyer-mood aria-hidden="true">🫥</span>
					<span class="solo-buyer__tag" data-buyer-tag>UNKNOWN BUYER</span>
					<strong data-buyer-name>Reveals at 10 seconds. Keep selling.</strong>
					<p class="solo-buyer__need" data-buyer-need>Pitch like anyone could walk in. Because one will.</p>
					<p class="solo-buyer__objection" data-buyer-objection hidden></p>
					<div class="solo-conv" aria-label="Buyer conviction">
						<div class="solo-conv__row">
							<strong class="solo-conv__num" data-conviction-text>20</strong>
							<span class="solo-reaction" data-reaction aria-live="polite"></span>
						</div>
						<div class="solo-conv__track">
							<div class="solo-conv__fill" data-conviction-bar></div>
							<i class="solo-conv__flag" data-threshold-marker hidden></i>
							<span class="solo-conv__flaglabel" data-threshold-label hidden></span>
						</div>
					</div>
				</aside>
				<div class="solo-tray" data-tray>
					<div class="solo-cards" data-cards role="group" aria-label="Tactic cards"></div>
				</div>
			</section>

			<p class="solo-never-tag" data-never-tag hidden>
				<span class="solo-never-tag__label">NEVER CLAIM</span>
				<strong data-never-claim></strong>
			</p>

			<section class="solo-highwayband" data-highway-wrap aria-label="Voice energy">
				<canvas class="solo-highway" data-highway></canvas>
				<div class="solo-highwayband__meta">
					<span class="solo-highwayband__label" data-voice-label>VOICE ENERGY</span>
					<strong data-energy-text>—</strong>
					<span class="solo-energy-hint" data-energy-hint></span>
					<button type="button" class="solo-hold" data-hold disabled>Hold to project</button>
				</div>
			</section>


			<div class="solo-dealzone">
				<section class="solo-brief" aria-label="Seller brief">
					<div class="solo-brief__head">
						<span class="solo-brief__tag">YOUR BRIEF</span>
						<strong data-persona></strong>
					</div>
					<div class="solo-brief__chips">
						<div class="solo-chip solo-chip--flaw">
							<span class="solo-chip__icon" aria-hidden="true">⚠</span>
							<div><span class="solo-chip__label">HIDDEN FLAW</span><p data-hidden-flaw></p></div>
						</div>
						<div class="solo-chip solo-chip--never">
							<span class="solo-chip__icon" aria-hidden="true">✕</span>
							<div><span class="solo-chip__label">NEVER CLAIM</span><p data-forbidden></p></div>
						</div>
						<div class="solo-chip solo-chip--out">
							<span class="solo-chip__icon" aria-hidden="true">↪</span>
							<div><span class="solo-chip__label">IF CORNERED</span><p data-recovery></p></div>
						</div>
					</div>
				</section>

				<section class="solo-action">
					<div class="solo-hero" data-hero hidden>
						<button type="button" class="solo-hero__cta" data-gen-hero>Generate my show</button>
						<p class="solo-hero__sub">Live AI writes your next lot in seconds — product, secret brief, buyer twist — streaming right here. Or pitch the curated lot already dealt below.</p>
					</div>
					<div class="solo-howto" data-howto>
						<strong>How it works</strong>
						<span>1 · Sell the lot aloud (or hold to project) and pick an opening tactic.</span>
						<span>2 · At 10s the buyer reveals — pivot to their need, never the forbidden claim.</span>
						<span>3 · Close in the final 5s. Beat their threshold before the buzzer.</span>
					</div>
					<button type="button" class="solo-start" data-start>Start 30-second pitch</button>
					<p class="solo-action__hint" data-action-hint></p>
					<div class="solo-gen" data-gen>
						<label class="solo-gen__toggle">
							<input type="checkbox" data-gen-toggle>
							Generated lots (live AI ShowScript)
						</label>
						<button type="button" data-gen-button hidden>Generate lot</button>
						<button type="button" data-gen-cancel hidden>Cancel generation</button>
						<p class="solo-gen__status" data-gen-status role="status"></p>
						<details class="solo-gen__preview" data-gen-preview hidden>
							<summary>Streaming ShowScript…</summary>
							<pre data-gen-text></pre>
						</details>
					</div>
					<div class="solo-setup">
						<button type="button" class="solo-mic" data-mic>Enable microphone (optional)</button>
						<details class="solo-advanced">
							<summary>Mic + telemetry notes</summary>
							<p class="solo-mic-note" data-mic-note>Mic level only, processed locally. Nothing is recorded or uploaded.</p>
							<div class="solo-tele-actions">
								<button type="button" class="solo-tele-replay" data-tele-replay>Start Livewire replay (scripted)</button>
							</div>
							<p class="solo-mic-note" data-tele-note>Livewire bridge: none — mic/hold only.</p>
						</details>
					</div>
				</section>
			</div>

			<section class="solo-verdict" data-verdict hidden aria-live="polite"></section>

			<footer class="solo-foot">
				<a href="./">Back to plotwist</a>
				<a href="?mode=solo&daily=1" data-daily-link>Daily lot</a>
				<span>Simulated buyer — deterministic, no AI judging your words.</span>
			</footer>
		</main>`);

	const refs = {
		transmission: panel.querySelector("[data-transmission]"),
		air: panel.querySelector("[data-air]"),
		cut: panel.querySelector("[data-cut]"),
		runline: panel.querySelector("[data-runline]"),
		clock: panel.querySelector("[data-clock]"),
		clockLabel: panel.querySelector("[data-clock-label]"),
		orbit: panel.querySelector("[data-orbit]"),
		orbitClock: panel.querySelector("[data-orbit-clock]"),
		orbitClockLabel: panel.querySelector("[data-orbit-clock-label]"),
		watermark: panel.querySelector("[data-watermark]"),
		stage: panel.querySelector("[data-stage]"),
		live: panel.querySelector("[data-live]"),
		ring: panel.querySelector("[data-ring]"),
		highwayCanvas: panel.querySelector("[data-highway]"),
		tray: panel.querySelector("[data-tray]"),
		neverTag: panel.querySelector("[data-never-tag]"),
		neverClaim: panel.querySelector("[data-never-claim]"),
		voiceLabel: panel.querySelector("[data-voice-label]"),
		motif: panel.querySelector("[data-motif]"),
		product: panel.querySelector("[data-product]"),
		flaw: panel.querySelector("[data-flaw]"),
		promise: panel.querySelector("[data-promise]"),
		persona: panel.querySelector("[data-persona]"),
		hiddenFlaw: panel.querySelector("[data-hidden-flaw]"),
		forbidden: panel.querySelector("[data-forbidden]"),
		recovery: panel.querySelector("[data-recovery]"),
		buyerCard: panel.querySelector("[data-buyer-card]"),
		buyerMood: panel.querySelector("[data-buyer-mood]"),
		buyerTag: panel.querySelector("[data-buyer-tag]"),
		buyerName: panel.querySelector("[data-buyer-name]"),
		buyerNeed: panel.querySelector("[data-buyer-need]"),
		buyerObjection: panel.querySelector("[data-buyer-objection]"),
		convictionText: panel.querySelector("[data-conviction-text]"),
		convictionBar: panel.querySelector("[data-conviction-bar]"),
		thresholdMarker: panel.querySelector("[data-threshold-marker]"),
		thresholdLabel: panel.querySelector("[data-threshold-label]"),
		steps: [...panel.querySelectorAll("[data-steps] li")],
		howto: panel.querySelector("[data-howto]"),
		sound: panel.querySelector("[data-sound]"),
		reaction: panel.querySelector("[data-reaction]"),
		energyText: panel.querySelector("[data-energy-text]"),
		energyHint: panel.querySelector("[data-energy-hint]"),
		hold: panel.querySelector("[data-hold]"),
		mic: panel.querySelector("[data-mic]"),
		micNote: panel.querySelector("[data-mic-note]"),
		teleReplay: panel.querySelector("[data-tele-replay]"),
		teleNote: panel.querySelector("[data-tele-note]"),
		dailyLink: panel.querySelector("[data-daily-link]"),
		start: panel.querySelector("[data-start]"),
		actionHint: panel.querySelector("[data-action-hint]"),
		cards: panel.querySelector("[data-cards]"),
		source: panel.querySelector("[data-source]"),
		hero: panel.querySelector("[data-hero]"),
		genHero: panel.querySelector("[data-gen-hero]"),
		genToggle: panel.querySelector("[data-gen-toggle]"),
		genButton: panel.querySelector("[data-gen-button]"),
		genCancel: panel.querySelector("[data-gen-cancel]"),
		genStatus: panel.querySelector("[data-gen-status]"),
		genPreview: panel.querySelector("[data-gen-preview]"),
		genText: panel.querySelector("[data-gen-text]"),
		verdict: panel.querySelector("[data-verdict]"),
	};

	// --- Tiny synth SFX + haptics (created on first gesture; toggleable) ---
	let soundOn = true;
	let audioCtx = null;
	function ensureAudio() {
		if (!audioCtx) {
			try {
				audioCtx = new (globalThis.AudioContext || globalThis.webkitAudioContext)();
			} catch {
				audioCtx = null;
			}
		}
		if (audioCtx?.state === "suspended") void audioCtx.resume();
		return audioCtx;
	}
	function tone(freq, dur = 0.12, type = "sine", gain = 0.045, delay = 0) {
		if (!soundOn) return;
		const ctx = ensureAudio();
		if (!ctx) return;
		const at = ctx.currentTime + delay;
		const osc = ctx.createOscillator();
		const env = ctx.createGain();
		osc.type = type;
		osc.frequency.value = freq;
		env.gain.setValueAtTime(gain, at);
		env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
		osc.connect(env).connect(ctx.destination);
		osc.start(at);
		osc.stop(at + dur + 0.02);
	}
	function vibrate(pattern) {
		try {
			navigator.vibrate?.(pattern);
		} catch {
			// Haptics are garnish; unsupported devices just skip them.
		}
	}
	const sfx = {
		cut() {
			// Signal-cut static: a short shaped noise burst, quieter than music
			// but sharp enough to read as a transmission switching.
			if (!soundOn) return;
			const ctx = ensureAudio();
			if (!ctx) return;
			const len = Math.floor(ctx.sampleRate * 0.14);
			const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
			const data = buffer.getChannelData(0);
			for (let i = 0; i < len; i++) {
				data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 1.6;
			}
			const src = ctx.createBufferSource();
			src.buffer = buffer;
			const filter = ctx.createBiquadFilter();
			filter.type = "bandpass";
			filter.frequency.value = 1800;
			filter.Q.value = 0.7;
			const env = ctx.createGain();
			env.gain.value = 0.05;
			src.connect(filter).connect(env).connect(ctx.destination);
			src.start();
		},
		card() {
			tone(520, 0.07, "triangle", 0.04);
		},
		reveal() {
			tone(92, 0.28, "sawtooth", 0.07);
			tone(214, 0.16, "square", 0.035, 0.06);
			vibrate([70, 40, 70]);
		},
		tierUp() {
			tone(660, 0.09, "triangle", 0.035);
		},
		sold() {
			tone(523, 0.16, "triangle", 0.05);
			tone(784, 0.24, "triangle", 0.05, 0.12);
			vibrate([60, 40, 120]);
		},
		unsold() {
			tone(220, 0.18, "sine", 0.04);
			tone(164, 0.26, "sine", 0.04, 0.14);
		},
	};
	refs.sound.addEventListener("click", () => {
		soundOn = !soundOn;
		refs.sound.textContent = soundOn ? "Sound on" : "Sound off";
		refs.sound.setAttribute("aria-pressed", String(soundOn));
		if (soundOn) sfx.card();
	});
	if (daily) panel.querySelector("[data-nav-daily]")?.classList.add("is-current");
	else panel.querySelector("[data-nav-solo]")?.classList.add("is-current");

	function tierIndex(conviction) {
		return [25, 50, 75, 90].filter((mark) => conviction >= mark).length;
	}
	function moodFor(snap) {
		if (!snap.revealed) return "🫥";
		if (snap.conviction >= 90) return "🥳";
		if (snap.conviction >= 75) return "🤩";
		if (snap.conviction >= 50) return "😏";
		if (snap.conviction >= 25) return "🤔";
		return "🧐";
	}
	function stepIndexFor(snap) {
		if (snap.phase === "ready") return 0;
		if (snap.phase === "opening") return 1;
		if (snap.phase === "pivot") return snap.closeWindowOpen ? 4 : 3;
		return 5;
	}

	// --- Phase 3: generated lots through the existing ShowScript pipeline ---
	let generatedMode = false;
	let genStatus = "idle"; // idle | generating | ready | failed
	let genAbort = null;
	let lastThemeId = null;
	let autoGenForLot = "";

	function setGenStatus(text) {
		refs.genStatus.textContent = text;
	}

	// Smooth-stream reveal: providers answer with a slow thinking pause and
	// then a fast burst of deltas. The text itself is always the real live
	// stream; only the reveal cadence is smoothed (a typewriter drain that
	// trails the stream), so the generation reads as materializing rather
	// than flashing in. Once the stream completes the drain accelerates so
	// the lot never waits on the effect.
	let streamTarget = "";
	let streamRevealed = 0;
	let streamDone = false;
	let streamTimer = null;

	function streamTick() {
		if (streamRevealed < streamTarget.length) {
			const remaining = streamTarget.length - streamRevealed;
			// ~200 chars/sec while the stream is live; once it completes, pace
			// the backlog to finish in roughly four seconds either way. Most
			// providers answer in one fast burst, so this cadence is what makes
			// the generation perceivable instead of a flash.
			const rate = streamDone ? Math.max(12, Math.ceil(remaining / 70)) : 10;
			streamRevealed = Math.min(streamTarget.length, streamRevealed + rate);
			refs.genText.textContent = streamTarget.slice(0, streamRevealed);
			refs.genText.scrollTop = refs.genText.scrollHeight;
		}
		if (streamDone && streamRevealed >= streamTarget.length && streamTimer) {
			clearInterval(streamTimer);
			streamTimer = null;
		}
	}

	function streamReset() {
		streamTarget = "";
		streamRevealed = 0;
		streamDone = false;
		refs.genText.textContent = "";
		if (!streamTimer) streamTimer = setInterval(streamTick, 50);
	}

	function streamFinish() {
		streamDone = true;
		streamTick();
		if (!streamTimer && streamRevealed < streamTarget.length) {
			streamTimer = setInterval(streamTick, 50);
		}
	}

	async function generateNextLot() {
		if (genStatus === "generating") return;
		const controller = new AbortController();
		genAbort = controller;
		genStatus = "generating";
		refs.genPreview.hidden = false;
		refs.genPreview.open = true;
		streamReset();
		updateGenControls(lastSnapshot);
		try {
			// Lazy: keeps Supabase + the OpenUI parser out of the curated path.
			const [{ generateShowrunnerProgram }, { adaptShowScriptToSoloLot, briefForTheme, pickTheme }] =
				await Promise.all([import("../showrunner/generate.js"), import("./generated-lot.js")]);
			if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
			const theme = pickTheme({ excludeId: lastThemeId });
			setGenStatus(`Generating a lot for ${theme.archetype}…`);
			const result = await generateShowrunnerProgram({
				brief: briefForTheme(theme),
				chaos: 7,
				signal: controller.signal,
				onText: (text) => {
					streamTarget = text;
				},
			});
			streamFinish();
			// Hold the deal until the reveal has caught up, so the lot never
			// lands while its own ShowScript is still visibly streaming.
			const drainDeadline = Date.now() + 5000;
			while (streamRevealed < streamTarget.length && Date.now() < drainDeadline) {
				if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
				await new Promise((resolve) => setTimeout(resolve, 100));
			}
			if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
			const lot = adaptShowScriptToSoloLot(result.text, { theme });
			if (!game.queueLot(lot)) throw new Error("Generated lot failed the solo shape check");
			lastThemeId = theme.id;
			genStatus = "ready";
			setGenStatus(`Generated lot queued for ${theme.archetype} — it deals as GENERATED.`);
			const snap = game.snapshot();
			if (snap.phase === "ready" && snap.results.length === 0) game.newRun();
			else if (snap.phase === "closed") game.nextLot();
		} catch (error) {
			streamDone = true;
			genStatus = controller.signal.aborted ? "idle" : "failed";
			setGenStatus(
				controller.signal.aborted
					? "Generation cancelled — curated fallback ready."
					: `Generation failed: ${error instanceof Error ? error.message : String(error)} — curated fallback still works.`,
			);
		} finally {
			if (genAbort === controller) genAbort = null;
			updateGenControls(lastSnapshot);
		}
	}

	function maybeAutoGenerate(snap) {
		if (!generatedMode || genStatus === "generating" || snap.nextLotQueued) return;
		if (snap.phase !== "pivot" || snap.lotNumber >= snap.runLength) return;
		const signature = `${snap.lotNumber}|${snap.lot.id}`;
		if (autoGenForLot === signature) return;
		autoGenForLot = signature;
		void generateNextLot();
	}

	function updateGenControls(snap) {
		const generating = genStatus === "generating";
		refs.genToggle.disabled = generating;
		const lastLotClosed = snap.phase === "closed" && snap.lotNumber >= snap.runLength;
		refs.genButton.hidden =
			!generatedMode || generating || snap.nextLotQueued || snap.phase === "run-complete" || lastLotClosed;
		refs.genCancel.hidden = !generating;
		if (!generating) {
			refs.genPreview.hidden = genStatus !== "ready";
			if (genStatus === "ready") refs.genPreview.open = false;
		}
		// First-impression hero: offer live generation whenever the current
		// lot is curated, nothing is queued or streaming, and the player is
		// between pitches. Failure paths leave it visible for a retry.
		refs.hero.hidden =
			generating ||
			snap.nextLotQueued ||
			snap.lot?.source === "generated" ||
			snap.phase === "run-complete" ||
			lastLotClosed ||
			(snap.phase !== "ready" && snap.phase !== "closed");
	}

	refs.genToggle.addEventListener("change", () => {
		generatedMode = refs.genToggle.checked;
		if (!generatedMode) {
			genAbort?.abort();
			setGenStatus("Generated lots off — curated deck.");
		} else {
			setGenStatus("Generated lots on. The next lot will be a live ShowScript; curated remains the fallback.");
		}
		updateGenControls(lastSnapshot);
	});
	refs.genHero.addEventListener("click", () => {
		generatedMode = true;
		refs.genToggle.checked = true;
		void generateNextLot();
	});
	refs.genButton.addEventListener("click", () => void generateNextLot());
	refs.genCancel.addEventListener("click", () => genAbort?.abort());

	// --- performance input: optional mic level, hold-to-project fallback ---
	let micStream = null;
	let audioContext = null;
	let analyser = null;
	let holdActive = false;

	function stopMic() {
		for (const track of micStream?.getTracks() ?? []) track.stop();
		micStream = null;
		analyser = null;
		void audioContext?.close().catch(() => {});
		audioContext = null;
		refs.mic.textContent = "Enable microphone (optional)";
	}

	async function toggleMic() {
		if (micStream) {
			stopMic();
			refs.micNote.textContent = "Microphone off. Hold-to-project still works at full parity.";
			return;
		}
		try {
			micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
			audioContext = new AudioContext();
			const source = audioContext.createMediaStreamSource(micStream);
			analyser = audioContext.createAnalyser();
			analyser.fftSize = 512;
			source.connect(analyser);
			refs.mic.textContent = "Microphone on — tap to stop";
			refs.micNote.textContent = "Listening for volume only, locally. Pitch aloud and watch the energy meter.";
		} catch {
			stopMic();
			refs.micNote.textContent = "Microphone unavailable or declined — classic mode continues. Hold-to-project works.";
		}
	}

	function readMicLevel() {
		if (!analyser) return 0;
		const buffer = new Uint8Array(analyser.fftSize);
		analyser.getByteTimeDomainData(buffer);
		let sum = 0;
		for (const value of buffer) {
			const centred = (value - 128) / 128;
			sum += centred * centred;
		}
		return Math.sqrt(sum / buffer.length);
	}

	function readMicVoiced() {
		return readMicLevel() > VOICE_RMS_THRESHOLD;
	}

	const isVoiced = () => holdActive || (analyser ? readMicVoiced() : false);

	// --- Livewire-shaped telemetry bridge (replay fixture or external events) ---
	const bridge = createTelemetryBridge();
	let replaySource = null;
	const onExternalTelemetry = (event) => bridge.ingest(event.detail, Date.now(), "external");
	addEventListener(TELEMETRY_EVENT, onExternalTelemetry);
	refs.teleReplay.addEventListener("click", async () => {
		if (replaySource) {
			await replaySource.stop();
			replaySource = null;
			bridge.reset();
			refs.teleReplay.textContent = "Start Livewire replay (scripted)";
			return;
		}
		replaySource = createReplayLivewireSource({ intervalMs: 200 });
		refs.teleReplay.textContent = "Stop Livewire replay";
		await replaySource.start({
			now: () => Date.now(),
			signal: () => {},
			emit: (sample) => bridge.ingest(sample, Date.now(), "replay"),
		});
	});
	if (daily) {
		refs.dailyLink.href = "?mode=solo";
		refs.dailyLink.textContent = "All solo lots";
	}

	refs.mic.addEventListener("click", () => void toggleMic());
	for (const eventName of ["pointerdown"]) {
		refs.hold.addEventListener(eventName, (event) => {
			event.preventDefault();
			holdActive = true;
		});
	}
	for (const eventName of ["pointerup", "pointerleave", "pointercancel"]) {
		refs.hold.addEventListener(eventName, () => {
			holdActive = false;
		});
	}
	refs.start.addEventListener("click", () => game.startPitch());

	// --- transmission + embodiment: the broadcast as a living medium ---
	const transmission = createTransmission(refs.transmission);
	const voiceBands = createVoiceBands();
	let bandState = { level: 0, bass: 0, mid: 0, treble: 0 };

	// One embodiment loop drives all voice-reactive surfaces: the shader
	// field, the css strain variables and the highway texture. Runs
	// continuously but costs nothing when silent — bands decay to zero and
	// the var writes are no-ops.
	let embodyRaf = 0;
	let embodyLast = 0;
	let lastWarp = "";
	function embody(now) {
		embodyRaf = requestAnimationFrame(embody);
		const dt = embodyLast ? Math.min(0.1, (now - embodyLast) / 1000) : 0.016;
		embodyLast = now;
		const snap = lastSnapshot;
		const live = snap && (snap.phase === "opening" || snap.phase === "pivot");
		const rawLevel = analyser ? readMicLevel() : 0;
		bandState = voiceBands.update(dt, {
			analyser: live ? analyser : null,
			level: rawLevel,
			holdActive: live && holdActive,
			now,
		});
		transmission.setEnergy(bandState.level * 0.7 + bandState.mid * 0.3, bandState.bass);
		// CSS strain vars — quantized to avoid style recalc spam.
		const warp = `${Math.round(bandState.bass * 20)}|${Math.round(bandState.level * 20)}|${Math.round(bandState.treble * 20)}`;
		if (warp !== lastWarp) {
			lastWarp = warp;
			panel.style.setProperty("--bass", bandState.bass.toFixed(2));
			panel.style.setProperty("--voice", bandState.level.toFixed(2));
			panel.style.setProperty("--treble", bandState.treble.toFixed(2));
		}
	}
	embodyRaf = requestAnimationFrame(embody);

	// --- voice orbit: the radial instrument at the center of the perform
	// scene. One canvas carries clock, conviction arc and voice bloom. ---
	const orbit = createVoiceOrbit(refs.orbit, () => {
		const snap = lastSnapshot;
		const live = snap && (snap.phase === "opening" || snap.phase === "pivot");
		const level = analyser
			? Math.min(1, readMicLevel() * 5)
			: holdActive
				? 0.42 + 0.13 * Math.sin(performance.now() / 1000 * 7.3) * Math.sin(performance.now() / 1000 * 2.9) + 0.06 * Math.sin(performance.now() / 1000 * 13.7)
				: 0;
		return {
			level,
			live,
			danger: live && snap.energy.deadStreakMs > 2000,
			bass: bandState.bass,
			treble: bandState.treble,
			secondsLeft: snap?.secondsLeft ?? 30,
			fraction: snap && snap.phase !== "ready" ? snap.secondsLeft / 30 : 1,
			conviction: snap?.conviction ?? 0,
			threshold: snap?.buyer?.threshold ?? 100,
			revealed: snap?.revealed ?? false,
		};
	});

	// --- voice highway: the performer feedback centrepiece ---
	const highway = createVoiceHighway(refs.highwayCanvas, () => {
		const snap = lastSnapshot;
		const live = snap && (snap.phase === "opening" || snap.phase === "pivot");
		const level = analyser
			? Math.min(1, readMicLevel() * 5)
			: holdActive
				? 0.42 + 0.13 * Math.sin(performance.now() / 1000 * 7.3) * Math.sin(performance.now() / 1000 * 2.9) + 0.06 * Math.sin(performance.now() / 1000 * 13.7) + 0.05 * Math.sin(performance.now() / 1000 * 31.1) * Math.sin(performance.now() / 1000 * 5.3)
				: 0;
		return {
			level,
			live,
			danger: live && snap.energy.deadStreakMs > 2000,
			bass: bandState.bass,
			treble: bandState.treble,
		};
	});

	// --- rendering ---
	let lotSignature = "";
	let cardsSignature = "";
	let cardsGroupKey = "";
	let verdictSignature = "";
	let chartUnmount = null;
	let lastSnapshot = game.snapshot();

	const CARD_ICONS = {
		flaw: "⚠",
		promise: "✦",
		demo: "◉",
		need: "◎",
		generic: "▸",
		forbidden: "✕",
		"close-now": "⚡",
		detail: "✦",
		walkaway: "↩",
	};

	const reducedMotion = () =>
		globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

	let slamAnim = null;
	// the orbital slam as a real spring: mass arrives from above-right along
	// its arc, overshoots the socket and rings into place. damping ratio ~0.5.
	function slamBuyerPlate() {
		slamAnim?.stop();
		if (reducedMotion()) return;
		slamAnim = animate(
			refs.buyerCard,
			{ x: [120, 0], y: [-130, 0], rotate: [24, 1.6], scale: [0.62, 1], opacity: [0, 1] },
			{
				type: "spring",
				stiffness: 160,
				damping: 14,
				mass: 1.05,
				opacity: { duration: 0.1, ease: "easeOut" },
			},
		);
	}

	function cardButton(card, index, chosen, onPick) {
		const button = document.createElement("button");
		button.type = "button";
		const kind = card.kind || card.id;
		button.className = "solo-card";
		button.dataset.kind = kind;
		button.disabled = chosen !== null;
		button.innerHTML = `<span class="solo-card__key">${index + 1}</span><span class="solo-card__icon" aria-hidden="true">${CARD_ICONS[kind] || "▸"}</span><strong></strong><small></small>`;
		button.querySelector("strong").textContent = card.label;
		button.querySelector("small").textContent = card.sub;
		if (chosen === card.id) button.classList.add("solo-card--chosen");
		button.addEventListener("click", () => {
			onPick();
			button.blur();
		});
		return button;
	}

	function renderCards(snap) {
		const group = snap.phase === "opening"
			? { cards: snap.openingCards, chosen: snap.choices.opening, pick: (id) => game.chooseOpening(id), label: "OPENING TACTIC" }
			: snap.closeWindowOpen && !snap.choices.closer
				? { cards: snap.closerCards, chosen: snap.choices.closer, pick: (id) => game.chooseCloser(id), label: "CLOSER — FINAL WINDOW" }
				: snap.revealed && snap.phase === "pivot"
					? { cards: snap.pivotCards, chosen: snap.choices.pivot, pick: (id) => game.choosePivot(id), label: "PIVOT — ANSWER THE NEED" }
					: null;
		const groupKey = group ? `${group.label}|${group.cards.map((c) => c.id).join(",")}` : snap.phase;
		const signature = `${groupKey}|${group?.chosen ?? ""}`;
		if (signature === cardsSignature) return;
		const entering = groupKey !== cardsGroupKey;
		cardsGroupKey = groupKey;
		cardsSignature = signature;
		refs.cards.textContent = "";
		if (!group) return;
		const heading = document.createElement("p");
		heading.className = "solo-cards__heading";
		heading.textContent = group.label;
		refs.cards.append(heading);
		group.cards.forEach((card, index) => {
			const wrap = document.createElement("div");
			wrap.className = "solo-fancard";
			wrap.append(cardButton(card, index, group.chosen, () => group.pick(card.id)));
			refs.cards.append(wrap);
			if (entering && !reducedMotion()) {
				// staggered spring arrivals: the hand deals itself onto the table
				wrap.style.opacity = "0";
				wrap.style.transform = "translateY(96px)";
				animate(
					wrap,
					{ y: [96, 0], opacity: [0, 1] },
					{
						type: "spring",
						stiffness: 240,
						damping: 21,
						delay: 0.05 + index * 0.06,
						opacity: { duration: 0.14, ease: "easeOut" },
					},
				);
			} else if (!entering && group.chosen === card.id && !reducedMotion()) {
				// the pick flicks upward and settles with a bounce
				animate(wrap, { y: [-20, 0] }, { type: "spring", stiffness: 380, damping: 13 });
			}
		});
	}

	function renderVerdict(snap) {
		const signature = snap.phase === "run-complete"
			? `run|${snap.runScore}|${snap.results.length}`
			: snap.result
				? `lot|${snap.result.lotId}|${snap.lotNumber}|${snap.result.lotScore}`
				: "";
		if (signature === verdictSignature) return;
		verdictSignature = signature;
		refs.verdict.hidden = !signature;
		if (!signature) return;
		if (snap.phase === "run-complete") {
			rememberScore(snap.runScore);
			const soldCount = snap.results.filter((result) => result.sold).length;
			refs.verdict.innerHTML = `
				<span class="solo-verdict__tag">RUN COMPLETE</span>
				<h2></h2>
				<p class="solo-verdict__score"></p>
				<ul class="solo-verdict__breakdown"></ul>
				<div class="solo-verdict__actions">
					<button type="button" data-again>Play again</button>
					<button type="button" data-copy>Copy score</button>
				</div>`;
			refs.verdict.querySelector("h2").textContent = `${snap.rank} seller`;
			refs.verdict.querySelector(".solo-verdict__score").textContent =
				`SOLD ${soldCount}/${snap.runLength} · ${snap.runScore} pts · Best ${bestScore()}`;
			const list = refs.verdict.querySelector("ul");
			for (const result of snap.results) {
				const item = document.createElement("li");
				item.textContent = `${result.sold ? "SOLD" : "UNSOLD"} — ${result.product}: ${result.lotScore} pts (conviction ${Math.round(result.conviction)} vs threshold ${result.threshold})`;
				list.append(item);
			}
			refs.verdict.querySelector("[data-again]").addEventListener("click", () => game.newRun());
			refs.verdict.querySelector("[data-copy]").addEventListener("click", async (event) => {
				const text = daily
					? `plotwist solo daily ${dailyKey} — SOLD ${soldCount}/${snap.runLength} · ${snap.runScore} pts · Rank: ${snap.rank}`
					: `plotwist solo — SOLD ${soldCount}/${snap.runLength} · ${snap.runScore} pts · Rank: ${snap.rank}`;
				try {
					await navigator.clipboard.writeText(text);
					event.currentTarget.textContent = "Copied!";
				} catch {
					event.currentTarget.textContent = "Copy unavailable";
				}
			});
			return;
		}
		const result = snap.result;
		const b = result.breakdown;
		const stats = result.stats;
		const verdictLine = result.sold ? snap.lot.soldOutLine : snap.lot.flopLine;
		refs.verdict.innerHTML = `
			<div class="solo-verdict__stampwrap"><span class="solo-verdict__stamp" data-sold="${result.sold}">${result.sold ? "SOLD" : "UNSOLD"}</span></div>
			<h2></h2>
			<p class="solo-verdict__score"></p>
			<div class="solo-verdict__chart" data-chart></div>
			<ul class="solo-verdict__breakdown"></ul>
			<p class="solo-verdict__stats"></p>
			<div class="solo-verdict__actions">
				<button type="button" data-next>${snap.lotNumber >= snap.runLength ? "See run result" : "Next lot"}</button>
			</div>`;
		refs.verdict.querySelector("h2").textContent = verdictLine ||
			(result.sold ? "The simulated buyer said yes." : "The simulated buyer walked.");
		// The verdict is the last thing the showrunner writes this lot — it
		// compiles too, stamp first like a slammed approval form.
		decodeText(refs.verdict.querySelector(".solo-verdict__stamp"), result.sold ? "SOLD" : "UNSOLD", {
			duration: 500,
		});
		decodeText(refs.verdict.querySelector("h2"), refs.verdict.querySelector("h2").textContent, {
			duration: 800,
		});
		refs.verdict.querySelector(".solo-verdict__score").textContent =
			`${Math.round(result.conviction)} conviction vs ${result.threshold} needed · ${result.lotScore} pts`;
		const rows = [
			`Opening tactic +${b.openingPoints}`,
			`Voice energy +${b.energyPoints}`,
			`Warmth bonus +${b.warmthPoints ?? 0}`,
			`Pivot ${b.pivotPoints >= 0 ? "+" : ""}${b.pivotPoints}${result.forbiddenUsed ? " (forbidden claim!)" : ""}`,
			`Closer +${b.closerPoints}`,
			`Dead air −${b.deadAirPenalty}`,
		];
		const list = refs.verdict.querySelector("ul");
		for (const row of rows) {
			const item = document.createElement("li");
			item.textContent = row;
			list.append(item);
		}
		const pivotNote = stats.timeToPivotMs === null
			? "no pivot played"
			: `pivot in ${(stats.timeToPivotMs / 1000).toFixed(1)}s`;
		refs.verdict.querySelector(".solo-verdict__stats").textContent =
			`Peak conviction ${Math.round(stats.peakConviction)} · dead air ${stats.deadAirCount}× (longest ${(stats.longestDeadMs / 1000).toFixed(1)}s) · ${pivotNote}`;
		refs.verdict.querySelector("[data-next]").addEventListener("click", () => game.nextLot());

		// OpenUI primitive island: the receipt as a real react-ui BarChart.
		// Plaintext rows above remain the receipt of record if the chart
		// chunk cannot load (offline curated path).
		const chartRows = [
			{ label: "Opening", points: b.openingPoints },
			{ label: "Voice energy", points: b.energyPoints },
			{ label: "Warmth", points: b.warmthPoints ?? 0 },
			{ label: "Pivot", points: b.pivotPoints },
			{ label: "Closer", points: b.closerPoints },
			{ label: "Dead air", points: -b.deadAirPenalty },
		];
		const container = refs.verdict.querySelector("[data-chart]");
		void import("./verdict-chart.jsx")
			.then(({ mountVerdictChart }) => {
				if (!container.isConnected) return;
				chartUnmount?.();
				chartUnmount = mountVerdictChart(container, chartRows, { accent: "#e0641f" });
			})
			.catch(() => {
				container.hidden = true;
			});
	}

	function render(snap) {
		const prev = lastSnapshot;
		lastSnapshot = snap;
		const best = bestScore();
		refs.runline.textContent =
			`Lot ${snap.lotNumber} of ${snap.runLength} · Run score ${snap.runScore}${best ? ` · Best ${best}` : ""}${daily ? ` · DAILY ${dailyKey} (UTC)` : ""}${practice ? " · Practice" : ""}`;
		setText(refs.clock, String(snap.secondsLeft));
		setText(refs.clockLabel, snap.phase === "ready" ? "SECONDS" : (snap.lot.countdownLabel || "SECONDS LEFT"));
		setText(refs.orbitClock, String(snap.secondsLeft));
		setText(refs.orbitClockLabel, snap.phase === "ready" ? "SECONDS" : (snap.lot.countdownLabel || "SECONDS LEFT"));
		const RING_LENGTH = 326.73;
		const ringFraction = snap.phase === "ready" ? 1 : Math.max(0, Math.min(1, snap.secondsLeft / 30));
		refs.ring.style.strokeDasharray = `${ringFraction * RING_LENGTH} ${RING_LENGTH}`;
		refs.ring.classList.toggle("solo-ring__fg--low", snap.secondsLeft <= 5 && snap.phase !== "ready");
		const isLive = snap.phase === "opening" || snap.phase === "pivot";
		refs.live.hidden = !isLive;
		refs.stage.dataset.phase = snap.phase;
		panel.dataset.phase = snap.phase;
		const scene = snap.phase === "opening" || snap.phase === "pivot"
			? "perform"
			: snap.phase === "closed" || snap.phase === "run-complete"
				? "verdict"
				: "deal";
		if (panel.dataset.scene !== scene) {
			panel.dataset.scene = scene;
			window.scrollTo({ top: 0, behavior: "instant" });
			// Broadcasts don't fade — the signal cuts. A static burst and a
			// vertical-lock shudder as the new scene's transmission locks in.
			if (prev && prev.phase !== snap.phase) {
				sfx.cut();
				refs.cut.classList.remove("solo-cut--active");
				panel.classList.remove("solo-shell--locking");
				void refs.cut.offsetWidth;
				refs.cut.classList.add("solo-cut--active");
				panel.classList.add("solo-shell--locking");
			}
		}
		panel.classList.toggle("solo-shell--closing", snap.closeWindowOpen === true);
		refs.neverTag.hidden = scene !== "perform";
		refs.howto.hidden = snap.phase !== "ready";
		const stepIndex = stepIndexFor(snap);
		refs.steps.forEach((step, index) => {
			step.classList.toggle("is-done", index < stepIndex);
			step.classList.toggle("is-current", index === stepIndex);
			if (index === stepIndex) step.setAttribute("aria-current", "step");
			else step.removeAttribute("aria-current");
		});
		refs.buyerMood.textContent = moodFor(snap);

		const signature = `${snap.lot.id}|${snap.lotNumber}`;
		if (signature !== lotSignature) {
			lotSignature = signature;
			refs.motif.textContent = snap.lot.motif;
			refs.stage.dataset.palette = snap.lot.palette || "ember";
			panel.dataset.palette = snap.lot.palette || "ember";
			transmission.setPalette(snap.lot.palette || "ember");
			// The deal compiles into existence: everything the showrunner wrote
			// descrambles rather than appearing. Curated lots decode too — the
			// language of the interface is authorship, not provenance.
			decodeText(refs.product, snap.lot.product, { duration: 700 });
			decodeText(refs.flaw, snap.lot.flaw, { duration: 900 });
			decodeText(refs.promise, snap.lot.promise, { duration: 1000 });
			decodeText(refs.persona, snap.lot.persona, { duration: 800 });
			decodeText(refs.hiddenFlaw, snap.lot.hiddenFlaw, { duration: 950 });
			decodeText(refs.forbidden, snap.lot.forbiddenClaim, { duration: 900 });
			decodeText(refs.recovery, snap.lot.recoveryLine, { duration: 1000 });
			decodeText(refs.neverClaim, snap.lot.forbiddenClaim, { duration: 700 });
			refs.watermark.textContent = snap.lot.product;
			refs.source.textContent = snap.lot.source === "generated" ? "GENERATED LOT · LIVE AI SHOWSCRIPT" : "CURATED LOT";
			refs.source.dataset.source = snap.lot.source;
			refs.voiceLabel.textContent = snap.lot.voiceLabel ? `${snap.lot.voiceLabel} ENERGY` : "VOICE ENERGY";
		}

		if (snap.buyer) {
			refs.buyerCard.dataset.state = "revealed";
			writeLive(refs.buyerTag, `SIMULATED BUYER · BUYS AT ${snap.buyer.threshold}`);
			// On the reveal frame the buyer's identity compiles out of glyph
			// noise — the showrunner writes them into the show in real time.
			if (prev && !prev.revealed && snap.revealed) {
				decodeText(refs.buyerTag, `SIMULATED BUYER · BUYS AT ${snap.buyer.threshold}`, { duration: 650 });
				decodeText(refs.buyerName, snap.buyer.archetype, { duration: 800 });
				decodeText(refs.buyerNeed, snap.buyer.need, { duration: 1100 });
				decodeText(refs.buyerObjection, snap.buyer.objection, { duration: 1000 });
			}
			writeLive(refs.buyerName, snap.buyer.archetype);
			writeLive(refs.buyerNeed, snap.buyer.need);
			refs.buyerObjection.hidden = false;
			writeLive(refs.buyerObjection, snap.buyer.objection);
			refs.thresholdMarker.hidden = false;
			refs.thresholdMarker.style.left = `${snap.buyer.threshold}%`;
			refs.thresholdLabel.hidden = false;
			refs.thresholdLabel.textContent = `buys at ${snap.buyer.threshold}`;
			refs.thresholdLabel.style.left = `${snap.buyer.threshold}%`;
		} else {
			refs.buyerCard.dataset.state = "hidden";
			refs.buyerTag.textContent = "UNKNOWN BUYER";
			refs.buyerName.textContent = "Reveals at 10 seconds. Keep selling.";
			refs.buyerNeed.textContent = "Pitch like anyone could walk in. Because one will.";
			refs.buyerObjection.hidden = true;
			refs.thresholdMarker.hidden = true;
			refs.thresholdLabel.hidden = true;
		}

		setText(refs.convictionText, String(snap.conviction));
		refs.convictionBar.style.width = `${snap.conviction}%`;
		setText(refs.reaction, snap.revealed ? snap.reaction : "Conviction builds before the reveal, too.");

		const live = snap.phase === "opening" || snap.phase === "pivot";
		refs.hold.disabled = !live;
		const tele2 = bridge.read(Date.now());
		const voiced = isVoiced() || tele2.talking === true;
		void voiced;
		setText(refs.energyText, live ? `+${snap.energy.points} pts` : "—");
		setText(refs.energyHint, !live
			? "Energy counts while the pitch is live."
			: snap.energy.deadStreakMs > 2000
				? `Dead air ${(snap.energy.deadStreakMs / 1000).toFixed(1)}s — conviction draining!`
				: analyser || holdActive
					? "Voice live. Keep it alive."
					: analyser
						? "Speak up — the mic hears nothing yet."
						: "Silent so far — hold the project button or SPACE to project.");
		refs.energyHint.classList.toggle("solo-energy-hint--danger", live && snap.energy.deadStreakMs > 2000);

		const tele = bridge.read(Date.now());
		refs.teleNote.textContent =
			tele.source === "none"
				? "Livewire bridge: none — mic/hold only."
				: tele.signal === "stale"
					? `Livewire bridge: stale (${tele.source}) — ignored, mic/hold still work.`
					: `Livewire bridge (${tele.source}): ${tele.talking ? "talking" : "silent"} · happy ${tele.happy ?? "—"} · warmth bonus +${snap.energy.warmthBonusPoints} pts${tele.source === "replay" ? " · scripted fixture, not camera evidence" : ""}`;

		refs.start.hidden = snap.phase !== "ready";
		refs.actionHint.textContent =
			snap.phase === "ready"
				? "Deal read. When you start, the buyer stays hidden for 10 seconds — then everything changes."
				: snap.phase === "run-complete"
					? ""
					: snap.phase === "closed"
						? "Pitch closed. The receipt explains the verdict."
						: snap.closeWindowOpen
							? "Final window: play a closer now for the timing bonus."
							: snap.revealed
								? snap.choices.pivot
									? "Pivot played. Keep the energy alive to the buzzer."
									: "Buyer revealed. Answer the need with a pivot card."
								: snap.choices.opening
									? "Opening played. Keep talking until the reveal."
									: "Choose an opening tactic, then keep talking.";

		renderCards(snap);
		const decisionLive = snap.phase === "opening"
			|| (snap.closeWindowOpen && !snap.choices.closer)
			|| (snap.revealed && snap.phase === "pivot" && !snap.choices.pivot);
		refs.tray.classList.toggle("solo-tray--live", decisionLive);
		renderVerdict(snap);
		updateGenControls(snap);

		// Moment feedback: reveal slam, card ticks, tier-up blips, verdict sting.
		if (prev && !prev.revealed && snap.revealed) {
			sfx.reveal();
			slamBuyerPlate();
		}
		if (
			prev &&
			(prev.choices.opening !== snap.choices.opening ||
				prev.choices.pivot !== snap.choices.pivot ||
				prev.choices.closer !== snap.choices.closer)
		) {
			sfx.card();
		}
		if (prev && snap.revealed && tierIndex(snap.conviction) > tierIndex(prev.conviction)) {
			sfx.tierUp();
		}
		if (prev && !prev.result && snap.result) {
			if (snap.result.sold) sfx.sold();
			else sfx.unsold();
		}
	}

	const unsubscribe = game.subscribe(render);
	const driver = setInterval(() => {
		const snap = lastSnapshot;
		if (snap.phase === "opening" || snap.phase === "pivot") {
			const tele = bridge.read(Date.now());
			game.tick(Date.now(), isVoiced() || tele.talking === true, tele.happy ?? 0);
		}
		maybeAutoGenerate(lastSnapshot);
	}, 200);

	function onKeyDown(event) {
		const tag = event.target?.tagName;
		const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
		if (event.code === "Space" && !event.repeat && !typing) {
			event.preventDefault();
			holdActive = true;
		}
		const index = ["Digit1", "Digit2", "Digit3"].indexOf(event.code);
		if (index >= 0) {
			const buttons = refs.cards.querySelectorAll("button:not([disabled])");
			buttons[index]?.click();
		}
	}
	function onKeyUp(event) {
		if (event.code === "Space") holdActive = false;
	}
	addEventListener("keydown", onKeyDown);
	addEventListener("keyup", onKeyUp);

	root.append(panel);
	return () => {
		slamAnim?.stop();
		clearInterval(driver);
		highway.dispose();
		orbit.dispose();
		transmission.dispose();
		cancelAnimationFrame(embodyRaf);
		chartUnmount?.();
		genAbort?.abort();
		removeEventListener(TELEMETRY_EVENT, onExternalTelemetry);
		void replaySource?.stop();
		bridge.reset();
		removeEventListener("keydown", onKeyDown);
		removeEventListener("keyup", onKeyUp);
		stopMic();
		unsubscribe();
		game.dispose();
		root.classList.remove("solo-route");
		root.textContent = "";
	};
}
