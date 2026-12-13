import { createReplayLivewireSource } from "../livewire/replay.js";
import { generateShowrunnerProgram } from "../showrunner/generate.js";
import { dailyLotForDate, utcDateKey } from "./daily.js";
import { adaptShowScriptToSoloLot, briefForTheme, pickTheme } from "./generated-lot.js";
import { createSoloGame } from "./machine.js";
import { createTelemetryBridge, TELEMETRY_EVENT } from "./telemetry.js";
import "./solo.css";

const BEST_KEY = "plotwist-solo-best";
const VOICE_RMS_THRESHOLD = 0.02;

function el(html) {
	const template = document.createElement("template");
	template.innerHTML = html.trim();
	return template.content.firstElementChild;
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
		<main class="solo-shell">
			<header class="solo-mast">
				<div>
					<span class="solo-eyebrow">PLOTWIST SOLO · SIMULATED BUYER</span>
					<h1>One lamp. Thirty seconds. Nobody to hide behind.</h1>
					<p class="solo-runline" data-runline></p>
				</div>
				<div class="solo-clock" aria-live="off">
					<span data-clock-label>SECONDS LEFT</span>
					<strong data-clock>30</strong>
				</div>
			</header>

			<section class="solo-stage">
				<div class="solo-product">
					<span class="solo-motif" data-motif aria-hidden="true"></span>
					<h2 data-product></h2>
					<p class="solo-flaw" data-flaw></p>
					<p class="solo-promise" data-promise></p>
					<p class="solo-source" data-source>CURATED LOT</p>
				</div>
				<aside class="solo-brief" aria-label="Seller brief">
					<span class="solo-brief__tag">SELLER BRIEF — ALWAYS YOURS</span>
					<strong data-persona></strong>
					<dl>
						<div><dt>Hidden flaw</dt><dd data-hidden-flaw></dd></div>
						<div><dt>Never claim</dt><dd data-forbidden></dd></div>
						<div><dt>If cornered</dt><dd data-recovery></dd></div>
					</dl>
				</aside>
				<aside class="solo-buyer" data-buyer-card aria-label="Buyer">
					<span class="solo-buyer__tag" data-buyer-tag>UNKNOWN BUYER</span>
					<strong data-buyer-name>Reveals at 10 seconds. Keep selling.</strong>
					<p data-buyer-need>Pitch like anyone could walk in. Because one will.</p>
					<p class="solo-buyer__objection" data-buyer-objection hidden></p>
				</aside>
			</section>

			<section class="solo-meters" aria-label="Performance">
				<div class="solo-meter solo-meter--conviction">
					<div class="solo-meter__row">
						<span>BUYER CONVICTION</span>
						<strong data-conviction-text>20</strong>
					</div>
					<div class="solo-bar solo-bar--conviction">
						<span data-conviction-bar></span>
						<i data-threshold-marker hidden></i>
					</div>
					<p class="solo-reaction" data-reaction aria-live="polite"></p>
				</div>
				<div class="solo-meter solo-meter--energy">
					<div class="solo-meter__row">
						<span>VOICE ENERGY</span>
						<strong data-energy-text>—</strong>
					</div>
					<p class="solo-energy-hint" data-energy-hint>
						Speak aloud, or hold the project button (or SPACE). Dead air drains conviction.
					</p>
					<div class="solo-energy-actions">
						<button type="button" class="solo-hold" data-hold disabled>Hold to project</button>
						<button type="button" class="solo-mic" data-mic>Enable microphone (optional)</button>
					</div>
					<p class="solo-mic-note" data-mic-note>Mic level only, processed locally. Nothing is recorded or uploaded.</p>
					<div class="solo-tele-actions">
						<button type="button" class="solo-tele-replay" data-tele-replay>Start Livewire replay (scripted)</button>
					</div>
					<p class="solo-mic-note" data-tele-note>Livewire bridge: none — mic/hold only.</p>
				</div>
			</section>

			<section class="solo-action">
				<button type="button" class="solo-start" data-start>Start 30-second pitch</button>
				<p class="solo-action__hint" data-action-hint></p>
				<div class="solo-cards" data-cards role="group" aria-label="Tactic cards"></div>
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
			</section>

			<section class="solo-verdict" data-verdict hidden aria-live="polite"></section>

			<footer class="solo-foot">
				<a href="./">Back to plotwist</a>
				<a href="?mode=solo&daily=1" data-daily-link>Daily lot</a>
				<span>Simulated buyer — deterministic, no AI judging your words.</span>
			</footer>
		</main>`);

	const refs = {
		runline: panel.querySelector("[data-runline]"),
		clock: panel.querySelector("[data-clock]"),
		clockLabel: panel.querySelector("[data-clock-label]"),
		motif: panel.querySelector("[data-motif]"),
		product: panel.querySelector("[data-product]"),
		flaw: panel.querySelector("[data-flaw]"),
		promise: panel.querySelector("[data-promise]"),
		persona: panel.querySelector("[data-persona]"),
		hiddenFlaw: panel.querySelector("[data-hidden-flaw]"),
		forbidden: panel.querySelector("[data-forbidden]"),
		recovery: panel.querySelector("[data-recovery]"),
		buyerTag: panel.querySelector("[data-buyer-tag]"),
		buyerName: panel.querySelector("[data-buyer-name]"),
		buyerNeed: panel.querySelector("[data-buyer-need]"),
		buyerObjection: panel.querySelector("[data-buyer-objection]"),
		convictionText: panel.querySelector("[data-conviction-text]"),
		convictionBar: panel.querySelector("[data-conviction-bar]"),
		thresholdMarker: panel.querySelector("[data-threshold-marker]"),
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
		genToggle: panel.querySelector("[data-gen-toggle]"),
		genButton: panel.querySelector("[data-gen-button]"),
		genCancel: panel.querySelector("[data-gen-cancel]"),
		genStatus: panel.querySelector("[data-gen-status]"),
		genPreview: panel.querySelector("[data-gen-preview]"),
		genText: panel.querySelector("[data-gen-text]"),
		verdict: panel.querySelector("[data-verdict]"),
	};

	// --- Phase 3: generated lots through the existing ShowScript pipeline ---
	let generatedMode = false;
	let genStatus = "idle"; // idle | generating | ready | failed
	let genAbort = null;
	let lastThemeId = null;
	let autoGenForLot = "";

	function setGenStatus(text) {
		refs.genStatus.textContent = text;
	}

	async function generateNextLot() {
		if (genStatus === "generating") return;
		const controller = new AbortController();
		genAbort = controller;
		genStatus = "generating";
		const theme = pickTheme({ excludeId: lastThemeId });
		refs.genPreview.hidden = false;
		refs.genText.textContent = "";
		setGenStatus(`Generating a lot for ${theme.archetype}…`);
		updateGenControls(lastSnapshot);
		try {
			const result = await generateShowrunnerProgram({
				brief: briefForTheme(theme),
				chaos: 7,
				signal: controller.signal,
				onText: (text) => {
					refs.genText.textContent = text;
				},
			});
			const lot = adaptShowScriptToSoloLot(result.text, { theme });
			if (!game.queueLot(lot)) throw new Error("Generated lot failed the solo shape check");
			lastThemeId = theme.id;
			genStatus = "ready";
			setGenStatus(`Generated lot queued for ${theme.archetype} — it deals as GENERATED.`);
			const snap = game.snapshot();
			if (snap.phase === "ready" && snap.results.length === 0) game.newRun();
			else if (snap.phase === "closed") game.nextLot();
		} catch (error) {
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
		if (!generating) refs.genPreview.hidden = genStatus !== "ready";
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

	function readMicVoiced() {
		if (!analyser) return false;
		const buffer = new Uint8Array(analyser.fftSize);
		analyser.getByteTimeDomainData(buffer);
		let sum = 0;
		for (const value of buffer) {
			const centred = (value - 128) / 128;
			sum += centred * centred;
		}
		return Math.sqrt(sum / buffer.length) > VOICE_RMS_THRESHOLD;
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

	// --- rendering ---
	let lotSignature = "";
	let cardsSignature = "";
	let verdictSignature = "";
	let lastSnapshot = game.snapshot();

	function cardButton(card, index, chosen, onPick) {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "solo-card";
		button.disabled = chosen !== null;
		button.innerHTML = `<span class="solo-card__key">${index + 1}</span><strong></strong><small></small>`;
		button.querySelector("strong").textContent = card.label;
		button.querySelector("small").textContent = card.sub;
		if (chosen === card.id) button.classList.add("solo-card--chosen");
		button.addEventListener("click", onPick);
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
		const signature = group
			? `${group.label}|${group.cards.map((c) => c.id).join(",")}|${group.chosen}`
			: snap.phase;
		if (signature === cardsSignature) return;
		cardsSignature = signature;
		refs.cards.textContent = "";
		if (!group) return;
		const heading = document.createElement("p");
		heading.className = "solo-cards__heading";
		heading.textContent = group.label;
		refs.cards.append(heading);
		group.cards.forEach((card, index) => {
			refs.cards.append(cardButton(card, index, group.chosen, () => group.pick(card.id)));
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
		refs.verdict.innerHTML = `
			<span class="solo-verdict__tag">${result.sold ? "SOLD" : "UNSOLD"}</span>
			<h2></h2>
			<p class="solo-verdict__score"></p>
			<ul class="solo-verdict__breakdown"></ul>
			<p class="solo-verdict__stats"></p>
			<div class="solo-verdict__actions">
				<button type="button" data-next>${snap.lotNumber >= snap.runLength ? "See run result" : "Next lot"}</button>
			</div>`;
		refs.verdict.querySelector("h2").textContent = result.sold
			? "The simulated buyer said yes."
			: "The simulated buyer walked.";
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
	}

	function render(snap) {
		lastSnapshot = snap;
		const best = bestScore();
		refs.runline.textContent =
			`Lot ${snap.lotNumber} of ${snap.runLength} · Run score ${snap.runScore}${best ? ` · Best ${best}` : ""}${daily ? ` · DAILY ${dailyKey} (UTC)` : ""}${practice ? " · Practice" : ""}`;
		refs.clock.textContent = String(snap.secondsLeft);
		refs.clockLabel.textContent = snap.phase === "ready" ? "SECONDS IN PITCH" : "SECONDS LEFT";

		const signature = `${snap.lot.id}|${snap.lotNumber}`;
		if (signature !== lotSignature) {
			lotSignature = signature;
			refs.motif.textContent = snap.lot.motif;
			refs.product.textContent = snap.lot.product;
			refs.flaw.textContent = snap.lot.flaw;
			refs.promise.textContent = snap.lot.promise;
			refs.persona.textContent = snap.lot.persona;
			refs.hiddenFlaw.textContent = snap.lot.hiddenFlaw;
			refs.forbidden.textContent = snap.lot.forbiddenClaim;
			refs.recovery.textContent = snap.lot.recoveryLine;
			refs.source.textContent = snap.lot.source === "generated" ? "GENERATED LOT · LIVE AI SHOWSCRIPT" : "CURATED LOT";
			refs.source.dataset.source = snap.lot.source;
		}

		if (snap.buyer) {
			refs.buyerTag.textContent = `SIMULATED BUYER · BUYS AT ${snap.buyer.threshold}`;
			refs.buyerName.textContent = snap.buyer.archetype;
			refs.buyerNeed.textContent = snap.buyer.need;
			refs.buyerObjection.hidden = false;
			refs.buyerObjection.textContent = snap.buyer.objection;
			refs.thresholdMarker.hidden = false;
			refs.thresholdMarker.style.left = `${snap.buyer.threshold}%`;
		} else {
			refs.buyerTag.textContent = "UNKNOWN BUYER";
			refs.buyerName.textContent = "Reveals at 10 seconds. Keep selling.";
			refs.buyerNeed.textContent = "Pitch like anyone could walk in. Because one will.";
			refs.buyerObjection.hidden = true;
			refs.thresholdMarker.hidden = true;
		}

		refs.convictionText.textContent = String(snap.conviction);
		refs.convictionBar.style.width = `${snap.conviction}%`;
		refs.reaction.textContent = snap.revealed ? snap.reaction : "Conviction builds before the reveal, too.";

		const live = snap.phase === "opening" || snap.phase === "pivot";
		refs.hold.disabled = !live;
		refs.energyText.textContent = live ? `+${snap.energy.points} pts` : "—";
		refs.energyHint.textContent = !live
			? "Energy counts while the pitch is live."
			: snap.energy.deadStreakMs > 2000
				? `Dead air ${(snap.energy.deadStreakMs / 1000).toFixed(1)}s — conviction draining!`
				: analyser || holdActive
					? "Voice live. Keep it alive."
					: "Silent so far — speak aloud, enable the mic, or hold to project.";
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
		renderVerdict(snap);
		updateGenControls(snap);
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
		if (event.code === "Space" && !event.repeat && event.target === document.body) {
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
		clearInterval(driver);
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
