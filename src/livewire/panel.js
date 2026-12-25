import { createLivewireController } from "./controller.js";
import { createReplayLivewireSource } from "./replay.js";
import { createSmartSpectraLivewireSource } from "./smartspectra.js";
import "./panel.css";

function publicError(state) {
	if (!state.error) return "";
	if (state.mode === "replay") return "Replay unavailable — classic mode continues.";
	return "Livewire unavailable — classic mode continues.";
}

function framingMessage(state, gamePhase) {
	if (state.mode === "replay") return "Scripted replay armed. This is a rehearsal signal, not live camera evidence.";
	if (state.signal === "starting") return "Warming the camera and checking the Presage service.";
	if (state.validation?.hint && state.validation.code !== 0) return state.validation.hint;
	if (state.signal === "lost") return "The camera lost the seller. Face the host camera and check the lighting.";
	if (state.signal === "degraded") return "Adjust the seller, lighting, or framing until the signal is steady.";
	if (state.signal === "ok" && gamePhase !== "ready") return "Seller framed. Reset the pitch clock before starting.";
	if (state.signal === "ok") return "Seller framed. Start when they are ready.";
	return "Frame the seller in the outline.";
}

function receiptLine(state) {
	if (state.mode === "replay") return "Replay rehearsal complete — use this to check the board, not as live evidence.";
	if (state.brightIdeaUnlocked) return "Fully charged. The pitch reached Bright Idea.";
	if (state.deadAirCount > 1) return "The lamp faded during silence — tighten the pace.";
	if (state.deadAirCount === 1) return "One dead-air sag cost the lamp charge.";
	if (state.unlockedCards.length === 0) return "The lamp never warmed — keep talking and smile through the details.";
	return "The lamp warmed, but the next secret stayed out of reach.";
}

function seconds(ms) {
	return `${(ms / 1000).toFixed(1)}s`;
}

async function copyText(text) {
	if (navigator.clipboard?.writeText) {
		await navigator.clipboard.writeText(text);
		return;
	}
	const area = document.createElement("textarea");
	area.value = text;
	area.style.position = "fixed";
	area.style.opacity = "0";
	document.body.append(area);
	area.select();
	const copied = document.execCommand("copy");
	area.remove();
	if (!copied) throw new Error("Clipboard copy failed");
}

export function mountLivewirePanel({ onState, onPitchAction } = {}) {
	const query = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
	const labMode = query.has("livewireLab");
	const controller = createLivewireController({
		evidenceScenario: query.get("livewireScenario") || "unlabelled-live-capture",
	});
	const el = document.createElement("section");
	el.className = "pt-livewire";
	el.dataset.open = "false";
	el.dataset.stage = "off";
	el.innerHTML = `
		<div class="pt-livewire__sheet" role="dialog" aria-modal="true" aria-labelledby="pt-livewire-title">
			<header class="pt-livewire__head">
				<div>
					<span class="pt-livewire__eyebrow">LIVEWIRE</span>
					<h2 id="pt-livewire-title">Livewire setup</h2>
				</div>
				<span class="pt-livewire__badge">HOST SETUP</span>
			</header>

			<section class="pt-livewire__step pt-livewire__setup">
				<p class="pt-livewire__lead">Operator setup stays backstage. Enter the SmartSpectra key once, then hand the flow to the seller.</p>
				<label class="pt-livewire__key-label">SmartSpectra API key
					<input class="pt-livewire__key" type="password" autocomplete="off" spellcheck="false" />
				</label>
				<p class="pt-livewire__privacy">Telemetry is disabled. Presage is contacted to validate the key and usage. In the desktop host the key is stored with operating-system encryption and Forget key deletes it; plotwist uses only coarse game state. Optional evidence mode exports coarse talking/expression sample metadata only when the operator explicitly copies it.</p>
				<p class="pt-livewire__error" role="alert" hidden></p>
				<details class="pt-livewire__diagnostics" hidden><summary>Diagnostics</summary><pre></pre></details>
				<p class="pt-livewire__desktop-note" hidden>Live camera mode needs the Livewire desktop host. Scripted replay remains available.</p>
				<div class="pt-livewire__actions">
					<button type="button" class="pt-livewire__primary pt-livewire__continue">Continue to seller check</button>
					<button type="button" class="pt-livewire__secondary pt-livewire__replay">Use scripted replay</button>
					<button type="button" class="pt-livewire__tertiary pt-livewire__forget">Forget key</button>
					<button type="button" class="pt-livewire__tertiary pt-livewire__close">Close</button>
				</div>
			</section>

			<section class="pt-livewire__step pt-livewire__consent" hidden>
				<p class="pt-livewire__lead">Read this aloud before the camera starts.</p>
				<ul class="pt-livewire__consent-list">
					<li>Camera video is processed on this computer to detect talking and facial expression.</li>
					<li>plotwist does not upload or store video, images, landmarks, or physiological vital-sign time series.</li>
					<li>Optional operator evidence mode can export only coarse talking/expression sample metadata, and only when the operator explicitly copies it.</li>
					<li>Only lamp warmth, dead-air state, and unlocks affect the game.</li>
					<li>The camera can be stopped whenever it is armed.</li>
				</ul>
				<div class="pt-livewire__actions">
					<button type="button" class="pt-livewire__primary pt-livewire__agree">Seller agrees — start camera</button>
					<button type="button" class="pt-livewire__secondary pt-livewire__classic">Use classic mode</button>
					<button type="button" class="pt-livewire__tertiary pt-livewire__back">Back</button>
				</div>
			</section>

			<section class="pt-livewire__step pt-livewire__framing" hidden>
				<div class="pt-livewire__framing-grid">
					<div class="pt-livewire__frame">
						<video class="pt-livewire__preview" muted playsinline hidden></video>
						<div class="pt-livewire__outline" aria-hidden="true"></div>
						<div class="pt-livewire__replay-visual" hidden>REPLAY<br/>SIGNAL</div>
					</div>
					<div class="pt-livewire__frame-copy">
						<p class="pt-livewire__hint"></p>
						<ul class="pt-livewire__checks">
							<li class="pt-livewire__check-camera">Camera on</li>
							<li class="pt-livewire__check-signal">Signal steady</li>
							<li class="pt-livewire__check-pitch">Pitch clock ready</li>
						</ul>
						<div class="pt-livewire__actions pt-livewire__actions--stack">
							<button type="button" class="pt-livewire__primary pt-livewire__start-pitch">Start 30-second pitch</button>
							<button type="button" class="pt-livewire__secondary pt-livewire__stop-setup">Stop camera</button>
							<button type="button" class="pt-livewire__tertiary pt-livewire__copy-evidence" hidden>Copy evidence JSON</button>
							<button type="button" class="pt-livewire__tertiary pt-livewire__classic-framing">Use classic mode</button>
						</div>
					</div>
				</div>
			</section>

			<section class="pt-livewire__step pt-livewire__receipt" hidden>
				<p class="pt-livewire__lead pt-livewire__receipt-line"></p>
				<div class="pt-livewire__receipt-grid">
					<div><span>Peak warmth</span><b class="pt-livewire__peak">0</b></div>
					<div><span>Dead air</span><b class="pt-livewire__dead-count">0</b></div>
					<div><span>Longest sag</span><b class="pt-livewire__dead-longest">0.0s</b></div>
					<div><span>Secrets</span><b class="pt-livewire__secrets">0/3</b></div>
				</div>
				<div class="pt-livewire__actions">
					<button type="button" class="pt-livewire__primary pt-livewire__next-seller">Next seller</button>
					<button type="button" class="pt-livewire__secondary pt-livewire__stop-receipt">Stop camera</button>
					<button type="button" class="pt-livewire__tertiary pt-livewire__copy-evidence" hidden>Copy evidence JSON</button>
				</div>
			</section>
		</div>`;

	const launcher = document.createElement("button");
	launcher.type = "button";
	launcher.className = "pt-livewire-launcher";
	launcher.textContent = "Livewire setup";

	const stopButton = document.createElement("button");
	stopButton.type = "button";
	stopButton.className = "pt-livewire-stop";
	stopButton.hidden = true;
	stopButton.textContent = "Camera off";

	const cardsElement = document.createElement("div");
	cardsElement.className = "pt-livewire-cards";
	cardsElement.setAttribute("aria-live", "polite");

	const pipElement = document.createElement("div");
	pipElement.className = "pt-livewire-pip";
	pipElement.hidden = true;
	pipElement.innerHTML = `
		<video class="pt-livewire-pip__video" muted playsinline></video>
		<span class="pt-livewire-pip__label">LOCAL CAMERA · ON-DEVICE · DRAG</span>`;

	const ui = {
		title: el.querySelector("#pt-livewire-title"),
		badge: el.querySelector(".pt-livewire__badge"),
		setup: el.querySelector(".pt-livewire__setup"),
		consent: el.querySelector(".pt-livewire__consent"),
		framing: el.querySelector(".pt-livewire__framing"),
		receipt: el.querySelector(".pt-livewire__receipt"),
		key: el.querySelector(".pt-livewire__key"),
		error: el.querySelector(".pt-livewire__error"),
		diagnostics: el.querySelector(".pt-livewire__diagnostics"),
		diagnosticText: el.querySelector(".pt-livewire__diagnostics pre"),
		desktopNote: el.querySelector(".pt-livewire__desktop-note"),
		continue: el.querySelector(".pt-livewire__continue"),
		replay: el.querySelector(".pt-livewire__replay"),
		close: el.querySelector(".pt-livewire__close"),
		forget: el.querySelector(".pt-livewire__forget"),
		agree: el.querySelector(".pt-livewire__agree"),
		classic: el.querySelector(".pt-livewire__classic"),
		back: el.querySelector(".pt-livewire__back"),
		preview: el.querySelector(".pt-livewire__preview"),
		outline: el.querySelector(".pt-livewire__outline"),
		replayVisual: el.querySelector(".pt-livewire__replay-visual"),
		hint: el.querySelector(".pt-livewire__hint"),
		checkCamera: el.querySelector(".pt-livewire__check-camera"),
		checkSignal: el.querySelector(".pt-livewire__check-signal"),
		checkPitch: el.querySelector(".pt-livewire__check-pitch"),
		startPitch: el.querySelector(".pt-livewire__start-pitch"),
		stopSetup: el.querySelector(".pt-livewire__stop-setup"),
		classicFraming: el.querySelector(".pt-livewire__classic-framing"),
		receiptLine: el.querySelector(".pt-livewire__receipt-line"),
		peak: el.querySelector(".pt-livewire__peak"),
		deadCount: el.querySelector(".pt-livewire__dead-count"),
		deadLongest: el.querySelector(".pt-livewire__dead-longest"),
		secrets: el.querySelector(".pt-livewire__secrets"),
		nextSeller: el.querySelector(".pt-livewire__next-seller"),
		stopReceipt: el.querySelector(".pt-livewire__stop-receipt"),
		copyEvidence: [...el.querySelectorAll(".pt-livewire__copy-evidence")],
	};

	const pipVideo = pipElement.querySelector("video");
	pipElement.dataset.position = "top-right";
	let pipDrag = null;
	pipElement.addEventListener("pointerdown", (event) => {
		if (pipElement.hidden) return;
		const parent = pipElement.offsetParent;
		if (!parent) return;
		const rect = pipElement.getBoundingClientRect();
		pipDrag = {
			pointerId: event.pointerId,
			parent,
			offsetX: event.clientX - rect.left,
			offsetY: event.clientY - rect.top,
		};
		pipElement.setPointerCapture(event.pointerId);
		pipElement.dataset.dragging = "true";
		event.preventDefault();
		event.stopPropagation();
	});
	pipElement.addEventListener("click", (event) => {
		event.preventDefault();
		event.stopPropagation();
	});
	pipElement.addEventListener("pointermove", (event) => {
		if (!pipDrag || event.pointerId !== pipDrag.pointerId) return;
		const parentRect = pipDrag.parent.getBoundingClientRect();
		const rect = pipElement.getBoundingClientRect();
		const x = Math.min(Math.max(event.clientX - parentRect.left - pipDrag.offsetX, 0), parentRect.width - rect.width);
		const y = Math.min(Math.max(event.clientY - parentRect.top - pipDrag.offsetY, 0), parentRect.height - rect.height);
		pipElement.style.left = `${x}px`;
		pipElement.style.top = `${y}px`;
		pipElement.style.right = "auto";
		pipElement.style.bottom = "auto";
	});
	function finishPipDrag(event) {
		if (!pipDrag || event.pointerId !== pipDrag.pointerId) return;
		const parentRect = pipDrag.parent.getBoundingClientRect();
		const rect = pipElement.getBoundingClientRect();
		const centerX = rect.left + rect.width / 2 - parentRect.left;
		const centerY = rect.top + rect.height / 2 - parentRect.top;
		const horizontal = centerX < parentRect.width / 2 ? "left" : "right";
		const vertical = centerY < parentRect.height / 2 ? "top" : "bottom";
		pipElement.dataset.position = `${vertical}-${horizontal}`;
		pipElement.style.left = "";
		pipElement.style.top = "";
		pipElement.style.right = "";
		pipElement.style.bottom = "";
		pipElement.dataset.dragging = "false";
		pipDrag = null;
	}
	pipElement.addEventListener("pointerup", finishPipDrag);
	pipElement.addEventListener("pointercancel", finishPipDrag);

	ui.key.addEventListener("input", () => {
		renderOverlay(latestState ?? controller.snapshot());
	});
	if (typeof window.__plotwistHost?.getSmartSpectraKey === "function") {
		window.__plotwistHost.getSmartSpectraKey().then((storedKey) => {
			if (storedKey && !ui.key.value) {
				ui.key.value = storedKey;
				renderOverlay(latestState ?? controller.snapshot());
			}
		}).catch(() => {});
	}
	let stage = "off";
	let gamePhase = "ready";
	let latestState = null;
	let lastStream = null;
	let lastCardKey = "";
	let disposed = false;
	let busy = false;
	const desktopBridge = typeof window !== "undefined" && !!window.__smartspectraBridge;

	function canStartPitch(state) {
		if (!state?.running || gamePhase !== "ready") return false;
		if (state.mode === "replay") return true;
		return state.signal === "ok";
	}

	function syncStage(state) {
		if (!state.running) {
			if (stage !== "hostSetup" && stage !== "sellerConsent") stage = "off";
			return;
		}
		if (gamePhase === "live") {
			stage = "live";
			return;
		}
		if (gamePhase === "closed" && (stage === "live" || stage === "ready" || stage === "framing" || stage === "starting")) {
			stage = "receipt";
			return;
		}
		if (gamePhase !== "ready") return;
		if (state.mode === "replay" && stage !== "hostSetup" && stage !== "sellerConsent") {
			stage = "ready";
			return;
		}
		if (stage === "starting" && (state.stream || state.signal === "ok" || state.signal === "degraded")) {
			stage = "framing";
		}
		if ((stage === "framing" || stage === "off") && state.signal === "ok") stage = "ready";
		if (stage === "ready" && state.mode === "live" && state.signal !== "ok") stage = "framing";
	}

	function renderCards(state) {
		const key = state.running ? state.unlockedCards.map((card) => card.id).join("|") : "";
		if (key === lastCardKey) return;
		lastCardKey = key;
		cardsElement.replaceChildren();
		if (!key) return;
		state.unlockedCards.forEach((card, index) => {
			const item = document.createElement("article");
			item.className = "pt-livewire-card";
			item.style.setProperty("--card-index", String(index));
			const label = document.createElement("span");
			label.textContent = `SECRET ${String(index + 1).padStart(2, "0")}`;
			const title = document.createElement("b");
			title.textContent = card.title;
			item.append(label, title);
			cardsElement.append(item);
		});
	}

	function renderOverlay(state) {
		const open = stage !== "off" && stage !== "live";
		el.dataset.open = String(open);
		el.dataset.stage = stage;
		ui.setup.hidden = stage !== "hostSetup";
		ui.consent.hidden = stage !== "sellerConsent";
		ui.framing.hidden = !(stage === "starting" || stage === "framing" || stage === "ready");
		ui.receipt.hidden = stage !== "receipt";

		const titles = {
			hostSetup: "Livewire setup",
			sellerConsent: "Seller camera check",
			starting: "Starting Livewire",
			framing: "Frame the seller",
			ready: state.mode === "replay" ? "Replay armed" : "Seller is live-ready",
			receipt: "Pitch receipt",
		};
		ui.title.textContent = titles[stage] ?? "Livewire setup";
		const badges = {
			hostSetup: "HOST SETUP",
			sellerConsent: "SELLER CHECK",
			starting: "STARTING",
			framing: "FRAMING",
			ready: state.mode === "replay" ? "REPLAY" : "READY",
			receipt: state.mode === "replay" ? "REPLAY RECEIPT" : "RECEIPT",
		};
		ui.badge.textContent = badges[stage] ?? "LIVEWIRE";

		const errorText = publicError(state);
		ui.error.hidden = !errorText;
		ui.error.textContent = errorText;
		ui.diagnostics.hidden = !state.error;
		ui.diagnosticText.textContent = state.error ?? "";
		ui.desktopNote.hidden = desktopBridge;
		ui.continue.disabled = busy || !desktopBridge || !ui.key.value.trim();
		ui.replay.disabled = busy || state.running;
		ui.agree.disabled = busy || !desktopBridge;
		ui.startPitch.disabled = busy || !canStartPitch(state);
		ui.nextSeller.disabled = gamePhase !== "closed";

		if (state.stream !== lastStream) {
			lastStream = state.stream;
			ui.preview.srcObject = state.stream;
			pipVideo.srcObject = state.stream;
			if (state.stream) {
				ui.preview.play().catch(() => {});
				pipVideo.play().catch(() => {});
			}
		}
		pipElement.hidden = !(
			state.running &&
			state.mode === "live" &&
			state.stream &&
			stage === "live"
		);
		const replayMode = state.mode === "replay";
		ui.preview.hidden = !state.stream || replayMode;
		ui.outline.hidden = replayMode;
		ui.replayVisual.hidden = !replayMode;
		ui.hint.textContent = framingMessage(state, gamePhase);
		ui.checkCamera.dataset.ok = String(state.running);
		ui.checkSignal.dataset.ok = String(replayMode || state.signal === "ok");
		ui.checkPitch.dataset.ok = String(gamePhase === "ready");
		ui.checkCamera.textContent = replayMode ? "Replay source" : state.running ? "Camera on" : "Camera off";
		ui.checkSignal.textContent = replayMode ? "Scripted signal" : state.signal === "ok" ? "Signal steady" : "Signal not steady";
		ui.checkPitch.textContent = gamePhase === "ready" ? "Pitch clock ready" : "Pitch clock not ready";
		ui.stopSetup.textContent = replayMode ? "Stop replay" : "Stop camera";

		ui.receiptLine.textContent = receiptLine(state);
		ui.peak.textContent = String(Math.round(state.peakWarmth));
		ui.deadCount.textContent = String(state.deadAirCount);
		ui.deadLongest.textContent = seconds(state.longestDeadAirMs);
		ui.secrets.textContent = `${state.unlockedCards.length}/3`;
		ui.stopReceipt.textContent = replayMode ? "Stop replay" : "Stop camera";
		for (const button of ui.copyEvidence) {
			button.hidden = !labMode;
			button.disabled = busy || !controller.hasValidationReport();
		}
	}

	function renderLauncher(state) {
		launcher.hidden = state.running;
		launcher.disabled = busy;
		launcher.textContent = state.error ? "Livewire unavailable" : "Livewire setup";
		stopButton.hidden = !state.running;
		stopButton.textContent = state.mode === "replay" ? "Stop replay" : "Camera off";
	}

	function render(state) {
		latestState = state;
		syncStage(state);
		el.dataset.signal = state.signal;
		el.dataset.talking = state.talking === null ? "null" : String(state.talking);
		el.dataset.happy = state.happy === null ? "" : state.happy.toFixed(2);
		el.dataset.warmth = String(Math.round(state.warmth * 10) / 10);
		el.dataset.activeCharge = String(state.activeCharge === true);
		renderCards(state);
		renderOverlay(state);
		renderLauncher(state);
		onState?.(state);
	}

	async function startSource(source, readyStage) {
		if (busy) return;
		busy = true;
		renderOverlay(latestState ?? controller.snapshot());
		renderLauncher(latestState ?? controller.snapshot());
		try {
			await controller.start(source);
			stage = readyStage;
			renderOverlay(controller.snapshot());
		} catch {
			stage = "hostSetup";
			renderOverlay(controller.snapshot());
		} finally {
			busy = false;
			if (latestState) {
				renderOverlay(latestState);
				renderLauncher(latestState);
			}
		}
	}

	launcher.addEventListener("click", () => {
		stage = "hostSetup";
		if (latestState) renderOverlay(latestState);
		ui.key.focus();
	});
	ui.close.addEventListener("click", () => {
		stage = "off";
		if (latestState) renderOverlay(latestState);
	});
	ui.forget.addEventListener("click", async () => {
		try {
			await window.__plotwistHost?.clearSmartSpectraKey?.();
		} catch {}
		ui.key.value = "";
		renderOverlay(latestState ?? controller.snapshot());
	});
	ui.continue.addEventListener("click", async () => {
		const apiKey = ui.key.value.trim();
		if (!apiKey) return;
		ui.error.hidden = true;
		try {
			await window.__plotwistHost?.storeSmartSpectraKey?.(apiKey);
		} catch {
			ui.error.textContent = "The key could not be stored in encrypted host storage. It was not saved.";
			ui.error.hidden = false;
			renderOverlay(latestState ?? controller.snapshot());
			return;
		}
		stage = "sellerConsent";
		if (latestState) renderOverlay(latestState);
	});
	ui.back.addEventListener("click", () => {
		stage = "hostSetup";
		if (latestState) renderOverlay(latestState);
	});
	ui.agree.addEventListener("click", () => {
		stage = "starting";
		startSource(createSmartSpectraLivewireSource({ apiKey: ui.key.value.trim() }), "framing");
	});
	ui.replay.addEventListener("click", () => {
		stage = "starting";
		startSource(createReplayLivewireSource(), "ready");
	});
	ui.startPitch.addEventListener("click", () => {
		onPitchAction?.("startPitch");
	});
	ui.nextSeller.addEventListener("click", () => {
		onPitchAction?.("nextSeller");
	});
	ui.classic.addEventListener("click", () => {
		stage = "off";
		if (latestState) renderOverlay(latestState);
	});
	ui.classicFraming.addEventListener("click", () => {
		controller.stop().catch(() => {});
		stage = "off";
		if (latestState) renderOverlay(latestState);
	});
	ui.stopSetup.addEventListener("click", () => {
		controller.stop().catch(() => {});
	});
	ui.stopReceipt.addEventListener("click", () => {
		controller.stop().catch(() => {});
	});
	for (const button of ui.copyEvidence) {
		button.addEventListener("click", async () => {
			const report = controller.validationReport({ includeSamples: true, includeSnapshots: true });
			if (!report) return;
			const original = button.textContent;
			button.disabled = true;
			try {
				await copyText(JSON.stringify(report, null, 2));
				button.textContent = "Evidence copied";
			} catch {
				button.textContent = "Copy failed";
			} finally {
				setTimeout(() => {
					button.textContent = original;
					button.disabled = false;
				}, 1600);
			}
		});
	}
	stopButton.addEventListener("click", () => {
		controller.stop().catch(() => {});
	});

	const unsubscribe = controller.subscribe(render);
	const previousShutdown = window.__plotwistShutdown;
	window.__plotwistShutdown = async () => {
		await controller.stop();
		if (typeof previousShutdown === "function") await previousShutdown();
	};

	return {
		element: el,
		launcher,
		stopButton,
		cardsElement,
		pipElement,
		controller,
		reset() {
			controller.reset();
		},
		setScoringActive(active) {
			controller.setScoringActive(active);
		},
		setGamePhase(phase) {
			gamePhase = phase;
			if (latestState) render(latestState);
		},
		stop() {
			return controller.stop();
		},
		dispose() {
			if (disposed) return;
			disposed = true;
			unsubscribe();
			controller.stop().catch(() => {});
			if (window.__plotwistShutdown) delete window.__plotwistShutdown;
			el.remove();
			launcher.remove();
			stopButton.remove();
			cardsElement.remove();
			pipElement.remove();
		},
	};
}
