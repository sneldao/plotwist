import { createLivewireController } from "./controller.js";
import { createReplayLivewireSource } from "./replay.js";
import { createSmartSpectraLivewireSource } from "./smartspectra.js";
import "./panel.css";

const configuredKey = import.meta.env.VITE_SMARTSPECTRA_API_KEY ?? "";

function signalLabel(state) {
	if (state.mode === "replay") return "Replay";
	if (state.signal === "starting") return "Starting";
	if (state.signal === "ok") return "Live";
	if (state.signal === "lost") return "Signal lost";
	if (state.signal === "degraded") return "Degraded";
	return "Off";
}

function voiceLabel(state) {
	if (!state.running) return "Camera off";
	if (state.scoringActive === false) return "Waiting for pitch";
	if (state.signal === "starting") return "Starting camera";
	if (state.signal === "lost") return "Camera lost the seller";
	if (state.deadAir) return "Dead air";
	if (state.talking === true) return "Talking";
	if (state.talking === false) return "Pause detected";
	return "Listening";
}

function warmthLabel(state) {
	return `Warmth ${Math.round(state.warmth)}`;
}

function validationText(state) {
	if (state.error) return state.error;
	if (state.validation?.hint) return state.validation.hint;
	if (!state.running) return "Camera optional. Classic plotwist still works.";
	if (state.mode === "replay" && state.scoringActive === false) {
		return "Scripted replay armed — start the pitch to charge the lamp.";
	}
	if (state.scoringActive === false) return "Camera armed — warmth starts when the pitch does.";
	if (state.mode === "replay") return "Scripted replay — not live evidence.";
	if (state.signal === "lost") return "Face the host camera and check the lighting.";
	return "Video stays on this host. Only game state is used.";
}

export function mountLivewirePanel({ onState } = {}) {
	const controller = createLivewireController();
	const el = document.createElement("section");
	el.className = "pt-livewire";
	el.innerHTML = `
		<div class="pt-livewire__head">
			<div>
				<span class="pt-livewire__eyebrow">LIVEWIRE</span>
				<h2>The lamp is listening</h2>
			</div>
			<span class="pt-livewire__signal">Off</span>
		</div>
		<div class="pt-livewire__body">
			<div class="pt-livewire__meter-wrap">
				<div class="pt-livewire__meter-labels"><span class="pt-livewire__voice">Classic mode</span><span class="pt-livewire__warmth-label">Warmth —</span></div>
				<div class="pt-livewire__meter" role="meter" aria-label="Lamp warmth" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div>
				<p class="pt-livewire__hint">Camera optional. Classic plotwist still works.</p>
			</div>
			<video class="pt-livewire__preview" muted playsinline hidden></video>
		</div>
		<div class="pt-livewire__cards" aria-live="polite"></div>
		<div class="pt-livewire__controls">
			<button type="button" class="pt-livewire__arm">Arm Livewire camera</button>
			<button type="button" class="pt-livewire__replay">Replay signal</button>
			<button type="button" class="pt-livewire__stop" hidden>Stop camera</button>
		</div>
		<form class="pt-livewire__consent" hidden>
			<strong>Camera consent — read this with the seller</strong>
			<p>SmartSpectra processes video locally on this host to detect talking and facial expression. No video, image, landmarks, or physiological time series are uploaded or stored by plotwist. Only lamp warmth, dead-air state, and unlocks are used. SDK telemetry is disabled; Presage is contacted to validate the API key. Declining leaves classic mode playable.</p>
			<label>SmartSpectra API key <input class="pt-livewire__key" type="password" autocomplete="off" required /></label>
			<div class="pt-livewire__consent-actions"><button type="submit">Seller agrees — start camera</button><button type="button" class="pt-livewire__cancel">Not now</button></div>
		</form>`;

	const ui = {
		signal: el.querySelector(".pt-livewire__signal"),
		voice: el.querySelector(".pt-livewire__voice"),
		warmthLabel: el.querySelector(".pt-livewire__warmth-label"),
		meter: el.querySelector(".pt-livewire__meter"),
		meterFill: el.querySelector(".pt-livewire__meter span"),
		hint: el.querySelector(".pt-livewire__hint"),
		preview: el.querySelector(".pt-livewire__preview"),
		cards: el.querySelector(".pt-livewire__cards"),
		arm: el.querySelector(".pt-livewire__arm"),
		replay: el.querySelector(".pt-livewire__replay"),
		stop: el.querySelector(".pt-livewire__stop"),
		consent: el.querySelector(".pt-livewire__consent"),
		key: el.querySelector(".pt-livewire__key"),
		cancel: el.querySelector(".pt-livewire__cancel"),
	};

	ui.key.value = configuredKey;
	let lastStream = null;
	let disposed = false;
	let busy = false;
	const desktopBridge = typeof window !== "undefined" && !!window.__smartspectraBridge;
	if (!desktopBridge) {
		ui.arm.textContent = "Camera needs desktop host";
		ui.arm.disabled = true;
	}

	function renderCards(state) {
		ui.cards.replaceChildren();
		if (state.unlockedCards.length) {
			const item = document.createElement("div");
			item.className = "pt-livewire__card";
			const label = document.createElement("span");
			label.textContent = state.unlockedCards.length === 1 ? "SECRET SELLING POINT" : "SECRET SELLING POINTS";
			const list = document.createElement("ul");
			for (const card of state.unlockedCards) {
				const line = document.createElement("li");
				line.textContent = card.title;
				list.append(line);
			}
			if (state.nextCard) {
				const locked = document.createElement("li");
				locked.className = "pt-livewire__next";
				locked.textContent = "Next secret still locked";
				list.append(locked);
			}
			item.append(label, list);
			ui.cards.append(item);
		} else if (state.nextCard) {
			const item = document.createElement("div");
			item.className = "pt-livewire__card pt-livewire__card--locked";
			item.innerHTML = `<span>LOCKED</span><b>Warm the lamp to reveal a secret selling point</b>`;
			ui.cards.append(item);
		}
		el.classList.toggle("pt-livewire--bright", state.brightIdeaUnlocked);
		if (state.brightIdeaUnlocked) {
			const bright = document.createElement("div");
			bright.className = "pt-livewire__bright";
			bright.textContent = "BRIGHT IDEA — the lamp is fully charged";
			ui.cards.append(bright);
		}
	}

	function render(state) {
		el.dataset.signal = state.signal;
		el.dataset.mode = state.mode;
		ui.signal.textContent = signalLabel(state);
		ui.voice.textContent = voiceLabel(state);
		ui.warmthLabel.textContent = warmthLabel(state);
		ui.meter.setAttribute("aria-valuenow", String(Math.round(state.warmth)));
		ui.meterFill.style.width = `${state.warmth}%`;
		ui.hint.textContent = validationText(state);
		ui.stop.hidden = !state.running;
		ui.replay.hidden = state.running;
		ui.arm.hidden = state.running;
		ui.replay.disabled = busy || state.running;
		ui.arm.disabled = busy || state.running || !desktopBridge;
		if (state.stream !== lastStream) {
			lastStream = state.stream;
			ui.preview.srcObject = state.stream;
			ui.preview.hidden = !state.stream;
			if (state.stream) ui.preview.play().catch(() => {});
		}
		renderCards(state);
		onState?.(state);
	}

	ui.arm.addEventListener("click", () => {
		ui.consent.hidden = false;
		ui.key.focus();
	});
	ui.cancel.addEventListener("click", () => {
		ui.consent.hidden = true;
	});
	ui.consent.addEventListener("submit", async (event) => {
		event.preventDefault();
		if (busy) return;
		busy = true;
		try {
			await controller.start(createSmartSpectraLivewireSource({ apiKey: ui.key.value.trim() }));
			ui.consent.hidden = true;
		} catch {
			ui.consent.hidden = true;
		} finally {
			busy = false;
		}
	});
	ui.replay.addEventListener("click", async () => {
		if (busy) return;
		busy = true;
		try {
			await controller.start(createReplayLivewireSource());
		} finally {
			busy = false;
		}
	});
	ui.stop.addEventListener("click", () => {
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
		controller,
		reset() {
			controller.reset();
		},
		setScoringActive(active) {
			controller.setScoringActive(active);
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
		},
	};
}
