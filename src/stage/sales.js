import { renderJoinQr } from "../remote/qr.js";
import { createStudioAudio } from "./sales-audio.js";
import { mountLivewirePanel } from "../livewire/panel.js";
import lampUrl from "./morning-lamp.svg";
import "./sales.css";

const DEFAULT_TITLE = "A lamp for people who hate mornings";
const LIVE_SECONDS = 30;
const TICK_MS = 250;

function safeJoinUrl(raw, roomCode) {
	if (typeof raw !== "string" || !raw) return null;
	try {
		const url = new URL(raw, document.baseURI);
		if (url.protocol !== "http:" && url.protocol !== "https:") return null;
		if (url.searchParams.get("mode") !== "sell") return null;
		const room = url.searchParams.get("room");
		if (!room || String(roomCode ?? "").toUpperCase() !== room.toUpperCase()) return null;
		if (url.searchParams.has("host")) return null;
		return url.href;
	} catch {
		return null;
	}
}

function safeImage(raw) {
	if (typeof raw !== "string" || !raw) return null;
	try {
		const url = new URL(raw, document.baseURI);
		if (url.protocol !== "http:" && url.protocol !== "https:") return null;
		return url.href;
	} catch {
		return null;
	}
}

function validCount(n) {
	return Number.isInteger(n) && n >= 0 ? n : null;
}

function pad(n) {
	const v = validCount(n);
	return v === null ? "--" : String(v).padStart(2, "0");
}

function formatCkb(shannons) {
	try {
		const n = BigInt(shannons ?? "0");
		const whole = n / 100_000_000n;
		const fraction = (n % 100_000_000n).toString().padStart(8, "0").replace(/0+$/, "");
		return fraction ? `${whole}.${fraction}` : String(whole);
	} catch {
		return "0";
	}
}

function currencyLabel(currency) {
	return currency === "Fibt" ? "testnet CKB" : (currency ?? "testnet CKB");
}

export function mountSalesStage(root, show, { rehearsal = false } = {}) {
	const el = document.createElement("section");
	el.className = "pt-sales";
	el.dataset.phase = "ready";
	if (rehearsal) el.dataset.rehearsal = "true";
	el.innerHTML = `
		<header class="pt-sales__mast">
			<span class="pt-sales__brand">plotwist</span>
			<span class="pt-sales__net">SHOPPING NETWORK</span>
			<span class="pt-sales__onair" hidden aria-hidden="true"><i></i>ON AIR</span>
			<span class="pt-sales__fiber" hidden>FIBER</span>
			<span class="pt-sales__seller">SELLER <b class="pt-sales__pitch">--</b></span>
		</header>
		<div class="pt-sales__airborne" role="status" aria-live="assertive" hidden>
			<span>ON AIR</span>
			<b class="pt-sales__airborne-copy">${rehearsal ? "Sell it now" : "Sell the lamp now"}</b>
		</div>
		<div class="pt-sales__board">
			<figure class="pt-sales__art">
				${rehearsal ? `<div class="pt-sales__lot"><span>MYSTERY LOT</span><h1 class="pt-sales__lot-name"></h1></div><figcaption class="pt-sales__title"></figcaption>` : `<img class="pt-sales__img" alt="" /><figcaption class="pt-sales__title"></figcaption>`}
			</figure>
			<div class="pt-sales__panel">
				<div class="pt-sales__dial">
					<span class="pt-sales__dial-label">STATUS</span>
					<b class="pt-sales__dial-num pt-sales__phase">Ready to pitch</b>
				</div>
				<div class="pt-sales__dial pt-sales__sold" aria-live="polite" aria-atomic="true">
					<span class="pt-sales__dial-label">SOLD</span>
					<b class="pt-sales__dial-num pt-sales__soldnum">--</b>
				</div>
				<div class="pt-sales__dial pt-sales__applause" aria-live="polite" aria-atomic="true">
					<span class="pt-sales__dial-label">PAID APPLAUSE</span>
					<b class="pt-sales__dial-num pt-sales__applausenum">--</b>
					<small class="pt-sales__applause-total">0 CKB</small>
				</div>
				<div class="pt-sales__dial">
					<span class="pt-sales__dial-label">SECONDS LEFT</span>
					<b class="pt-sales__dial-num pt-sales__clock" role="timer">--</b>
				</div>
				<span class="pt-sales__stamp" hidden>FIRST SALE</span>
			</div>
			<aside class="pt-sales__buy">
				${rehearsal ? `
				<h2 class="pt-sales__buy-title">Buyer desk</h2>
				<div class="pt-sales__twist" role="status" aria-atomic="true">
					<p class="pt-sales__buyer-wait">Buyer under wraps. Look here when the clock hits 20.</p>
					<div class="pt-sales__buyer-brief" hidden>
						<span>PLOT TWIST / YOUR BUYERS</span>
						<h3 class="pt-sales__buyer-name"></h3>
						<p class="pt-sales__buyer-need"></p>
					</div>
				</div>
				<button class="pt-sales__trial-buy" type="button" disabled>I'd buy it</button>
				<p class="pt-sales__trial-note">Practice only. No phones or payments.</p>
				` : `
				<h2 class="pt-sales__buy-title">Scan to be a buyer</h2>
				<div class="pt-sales__qr"></div>
				<section class="pt-sales__wire" aria-label="Livewire performance" hidden>
					<div class="pt-sales__wire-head">
						<span>LIVEWIRE</span>
						<b class="pt-sales__wire-state">LISTENING</b>
					</div>
					<div class="pt-sales__wire-meter">
						<div class="pt-sales__wire-meter-top">
							<span>Warmth</span>
							<b class="pt-sales__warmth">0</b>
						</div>
						<div class="pt-sales__wire-bar"><i></i></div>
					</div>
					<div class="pt-sales__wire-lights">
						<span class="pt-sales__wire-light pt-sales__wire-voice"><i class="pt-sales__wire-dot"></i>VOICE</span>
						<span class="pt-sales__wire-light pt-sales__wire-smile"><i class="pt-sales__wire-dot"></i>SMILE</span>
					</div>
					<div class="pt-sales__wire-secrets">
						<span>SECRETS</span>
						<b class="pt-sales__secret-count">0/3</b>
						<div class="pt-sales__secret-pips" aria-hidden="true"><i class="pt-sales__secret-pip"></i><i class="pt-sales__secret-pip"></i><i class="pt-sales__secret-pip"></i></div>
					</div>
				</section>
				`}
			</aside>
		</div>
		<div class="pt-sales__controls">
			<button type="button" class="pt-sales__action" hidden></button>
			<button type="button" class="pt-sales__sound" aria-pressed="false" hidden>Studio sound: off</button>
			<p class="pt-sales__cue"></p>
			${rehearsal ? '<a class="pt-sales__rehearsal-back" href="./">Back to plotwist</a>' : ''}
			<p class="pt-sales__error" role="status" hidden></p>
		</div>`;

	const ui = {
		pitch: el.querySelector(".pt-sales__pitch"),
		img: el.querySelector(".pt-sales__img"),
		title: el.querySelector(".pt-sales__title"),
		phase: el.querySelector(".pt-sales__phase"),
		sold: el.querySelector(".pt-sales__sold"),
		soldnum: el.querySelector(".pt-sales__soldnum"),
		applause: el.querySelector(".pt-sales__applause"),
		applausenum: el.querySelector(".pt-sales__applausenum"),
		applauseTotal: el.querySelector(".pt-sales__applause-total"),
		fiber: el.querySelector(".pt-sales__fiber"),
		clock: el.querySelector(".pt-sales__clock"),
		stamp: el.querySelector(".pt-sales__stamp"),
		qr: el.querySelector(".pt-sales__qr"),
		action: el.querySelector(".pt-sales__action"),
		sound: el.querySelector(".pt-sales__sound"),
		cue: el.querySelector(".pt-sales__cue"),
		error: el.querySelector(".pt-sales__error"),
		wire: el.querySelector(".pt-sales__wire"),
		wireState: el.querySelector(".pt-sales__wire-state"),
		warmth: el.querySelector(".pt-sales__warmth"),
		wireBar: el.querySelector(".pt-sales__wire-bar i"),
		wireVoice: el.querySelector(".pt-sales__wire-voice"),
		wireSmile: el.querySelector(".pt-sales__wire-smile"),
		secretCount: el.querySelector(".pt-sales__secret-count"),
		secretPips: [...el.querySelectorAll(".pt-sales__secret-pips i")],
		onair: el.querySelector(".pt-sales__onair"),
		airborne: el.querySelector(".pt-sales__airborne"),
		lotName: el.querySelector(".pt-sales__lot-name"),
		buyerWait: el.querySelector(".pt-sales__buyer-wait"),
		buyerBrief: el.querySelector(".pt-sales__buyer-brief"),
		buyerName: el.querySelector(".pt-sales__buyer-name"),
		buyerNeed: el.querySelector(".pt-sales__buyer-need"),
		trialBuy: el.querySelector(".pt-sales__trial-buy"),
	};

	root.appendChild(el);

	function renderLivewireEffect(state) {
		const active = state.running === true;
		el.classList.toggle("pt-sales--livewire", active);
		el.classList.toggle("pt-sales--deadair", active && state.deadAir === true);
		el.classList.toggle("pt-sales--bright", active && state.brightIdeaUnlocked === true);
		ui.wire.hidden = !active;
		if (!active) {
			el.style.removeProperty("--lamp-brightness");
			el.style.removeProperty("--lamp-saturate");
			el.style.removeProperty("--lamp-glow-opacity");
			return;
		}
		const power = Math.min(1, Math.max(0, state.warmth / 100));
		const wireMode = state.deadAir
			? "deadair"
			: state.brightIdeaUnlocked
				? "bright"
				: state.activeCharge
					? "charging"
					: "listening";
		ui.wire.dataset.mode = wireMode;
		ui.wireState.textContent = state.deadAir
			? "DEAD AIR"
			: state.brightIdeaUnlocked
				? "BRIGHT IDEA"
				: state.activeCharge
					? "CHARGING"
					: "LISTENING";
		ui.warmth.textContent = String(Math.round(state.warmth));
		ui.wireBar.style.width = `${Math.round(power * 100)}%`;
		ui.wireVoice.dataset.on = String(state.talking === true);
		ui.wireSmile.dataset.on = String(state.smiling === true);
		ui.secretCount.textContent = `${state.unlockedCards.length}/3`;
		ui.secretPips.forEach((pip, index) => {
			pip.dataset.on = String(index < state.unlockedCards.length);
		});
		const brightness = state.deadAir ? 0.58 : 0.68 + power * 0.48;
		const saturate = state.deadAir ? 0.55 : 0.72 + power * 0.35;
		const glow = state.deadAir ? 0.05 : 0.1 + power * 0.65;
		el.style.setProperty("--lamp-brightness", brightness.toFixed(3));
		el.style.setProperty("--lamp-saturate", saturate.toFixed(3));
		el.style.setProperty("--lamp-glow-opacity", glow.toFixed(3));
	}

	const livewire = rehearsal
		? null
		: mountLivewirePanel({
				onState: renderLivewireEffect,
				onPitchAction(method) {
					const action = actionFor(lastSnap, lastEff);
					if (action?.method === method) ui.action.click();
				},
			});
	if (livewire) {
		const controls = el.querySelector(".pt-sales__controls");
		controls.insertBefore(livewire.stopButton, ui.sound);
		controls.insertBefore(livewire.launcher, livewire.stopButton);
		el.querySelector(".pt-sales__art").insertBefore(livewire.cardsElement, ui.title);
		el.querySelector(".pt-sales__art").append(livewire.pipElement);
		el.append(livewire.element);
	}

	ui.trialBuy?.addEventListener("click", () => show.buy());

	let disposed = false;
	let lastQrKey = "";
	let qrCleanup = null;
	let lastImg = "";
	let imgBroken = "";
	let lastPitchId = "";
	let lastSellerKey = null;
	let soldBaseline = null; // null = unobserved; 0 = seen zero (a sale may celebrate); 1 = joined mid-pitch
	let celebrated = false;
	let lastSold = null;
	let timer = null;
	let lastSnap = null;
	let lastEff = "waiting";
	let context = "";
	let pending = null;
	let errorContext = null;
	let lastCueEff = null; // effective phase observed for the current pitch
	const audio = createStudioAudio();
	let audioOn = false;
	let audioBlocked = false;
	let soundPending = false;

	function stopClock() {
		if (timer !== null) {
			clearInterval(timer);
			timer = null;
		}
	}

	function pitchKey(snap) {
		return snap?.pitchId != null ? String(snap.pitchId) : "";
	}

	function sellerKey(snap) {
		return snap?.pitchNumber != null ? `seller:${snap.pitchNumber}` : pitchKey(snap);
	}

	function nowFor(snap) {
		const off = snap?.clockOffsetMs;
		return Date.now() + (Number.isFinite(off) ? off : 0);
	}

	function endsAtMs(snap) {
		const t = Date.parse(snap?.endsAt ?? "");
		return Number.isFinite(t) ? t : NaN;
	}

	// Local display only: valid expiry counts as closed even while snap.phase
	// still says live; anything else unrecognised waits rather than offering a start.
	function effectivePhase(snap) {
		const p = snap?.phase;
		if (p === "closed") return "closed";
		if (p === "live") {
			const t = endsAtMs(snap);
			if (Number.isFinite(t) && Math.ceil((t - nowFor(snap)) / 1000) <= 0) return "closed";
			return "live";
		}
		if (p === "ready") return "ready";
		return "waiting";
	}

	function remainingFor(snap, eff) {
		if (eff === "closed") return 0;
		if (eff === "ready") return LIVE_SECONDS;
		if (eff !== "live") return null;
		const t = endsAtMs(snap);
		if (!Number.isFinite(t)) return null; // still syncing
		return Math.max(0, Math.min(LIVE_SECONDS, Math.ceil((t - nowFor(snap)) / 1000)));
	}

	function phaseCue(eff, buyer) {
		if (rehearsal && eff === "ready") return "Local rehearsal. Sell the mystery lot when you go on air.";
		if (rehearsal && eff === "live") return buyer ? "Keep pitching. Make it work for your new buyers." : "Start selling. Your buyer is still a mystery.";
		if (eff === "ready")
			return "Choose a seller. Start the clock when they're ready.";
		if (eff === "live")
			return "You are on air — sell the lamp now. Buyers: tap when you're convinced.";
		if (eff === "closed") return "Time's up. Bring up the next seller.";
		return "";
	}

	function phaseLabel(eff, remaining) {
		if (eff === "ready") return "Ready to pitch";
		if (eff === "live") return remaining === null ? "Syncing clock" : "On air";
		if (eff === "closed") return "Final count";
		return "Standing by";
	}

	function maybeCelebrate(sold, eff) {
		if (soldBaseline === null) {
			soldBaseline = sold === null ? null : sold > 0 ? 1 : 0;
			if (sold > 0) celebrated = true; // joined mid-pitch: never replay
		}
		if (sold === null || celebrated || soldBaseline !== 0 || sold <= 0) return;
		if (eff !== "live") return;
		celebrated = true;
		if (lastSnap?.isHost === true) audio.play("sale");
		el.classList.add("pt-sales--firstsale");
		ui.stamp.hidden = false;
		ui.sold.classList.remove("pt-sales__sold--settle");
		void ui.sold.offsetWidth;
		ui.sold.classList.add("pt-sales__sold--settle");
	}

	function renderQr(snap) {
		const joinUrl = safeJoinUrl(snap?.joinUrl, snap?.roomCode);
		const key = `${snap?.roomCode ?? ""}|${joinUrl ?? ""}`;
		if (key === lastQrKey) return;
		lastQrKey = key;
		if (qrCleanup) qrCleanup();
		qrCleanup = renderJoinQr(
			ui.qr,
			{ roomCode: snap?.roomCode ?? "", joinUrl: joinUrl ?? "" },
			{ size: 216, caption: true },
		);
	}

	function renderImage(snap) {
		const safe = safeImage(snap?.product?.imageUrl);
		if (safe === imgBroken) {
			if (lastImg !== lampUrl) {
				lastImg = lampUrl;
				ui.img.src = lampUrl;
			}
			return;
		}
		const src = safe ?? lampUrl;
		if (src === lastImg) return;
		lastImg = src;
		ui.img.src = src;
	}

	function renderRehearsal(snap, eff, title) {
		const buyer = snap?.buyer;
		if (ui.lotName.textContent !== title) ui.lotName.textContent = title;
		const feature = snap?.product?.feature ?? "";
		if (ui.title.textContent !== feature) ui.title.textContent = feature;
		ui.buyerWait.hidden = !!buyer;
		if (buyer) {
			if (ui.buyerName.textContent !== buyer.name) ui.buyerName.textContent = buyer.name;
			if (ui.buyerNeed.textContent !== buyer.need) ui.buyerNeed.textContent = buyer.need;
		} else {
			ui.buyerName.textContent = "";
			ui.buyerNeed.textContent = "";
		}
		ui.buyerBrief.hidden = !buyer;
		const bought = snap?.soldCount === 1;
		ui.trialBuy.disabled = !buyer || eff !== "live" || bought;
		ui.trialBuy.textContent = bought ? "Bought!" : "I'd buy it";
	}

	function actionFor(snap, eff) {
		if (snap?.isHost !== true || !pitchKey(snap)) return null;
		if (eff === "ready") return { method: "startPitch", label: "Start 30-second pitch" };
		if (eff === "closed") return { method: "nextSeller", label: "Next seller" };
		return null;
	}

	function paintControls() {
		const action = actionFor(lastSnap, lastEff);
		const ctx = action ? `${pitchKey(lastSnap)}|${action.method}` : "";
		if (ctx !== context) {
			context = ctx;
			pending = null;
			errorContext = null;
		}
		ui.action.hidden = !action;
		ui.action.textContent = action?.label ?? "";
		ui.action.disabled = !action || pending !== null;
		const showError = errorContext !== null && errorContext === context;
		ui.error.hidden = !showError;
		if (showError) ui.error.textContent = "That did not take — press again to retry.";
	}

	function syncSoundControl() {
		ui.sound.hidden = !(lastSnap?.isHost === true);
		ui.sound.disabled = soundPending;
		ui.sound.setAttribute("aria-pressed", String(audioOn));
		ui.sound.textContent = audioOn
			? "Studio sound: on"
			: audioBlocked
				? "Studio sound: blocked — tap to retry"
				: "Studio sound: off";
	}

	ui.sound.addEventListener("click", () => {
		if (disposed || lastSnap?.isHost !== true || soundPending) return;
		if (audioOn) {
			audio.mute();
			audioOn = false;
			syncSoundControl();
			return;
		}
		soundPending = true;
		syncSoundControl();
		// gesture context must reach AudioContext synchronously before awaits
		const attempt = audio.enable();
		Promise.resolve(attempt).then((ok) => {
			soundPending = false;
			if (disposed) {
				if (ok) audio.dispose();
				return;
			}
			if (lastSnap?.isHost !== true) {
				if (ok) audio.mute();
				syncSoundControl();
				return;
			}
			audioOn = ok === true;
			audioBlocked = ok !== true;
			syncSoundControl();
		});
	});

	ui.action.addEventListener("click", async () => {
		if (disposed || pending !== null) return;
		const action = actionFor(lastSnap, lastEff);
		if (!action) return;
		const request = { context };
		pending = request;
		errorContext = null;
		ui.action.disabled = true;
		ui.error.hidden = true;
		try {
			await show[action.method]();
		} catch {
			if (!disposed && pending === request && context === request.context) {
				errorContext = context;
			}
		} finally {
			if (!disposed && pending === request) {
				pending = null;
				paintControls();
			}
		}
	});

	function render(snap, fromResync = false) {
		if (disposed) return;
		lastSnap = snap;
		if (snap?.isHost !== true && (audioOn || soundPending)) {
			audio.mute();
			audioOn = false;
			soundPending = false;
		}
		const pitch = pitchKey(snap);
		const seller = sellerKey(snap);
		const sellerAdvanced = lastSellerKey !== null && seller !== lastSellerKey;
		lastSellerKey = seller;
		if (pitch !== lastPitchId || sellerAdvanced) {
			lastPitchId = pitch;
			soldBaseline = null;
			celebrated = false;
			lastCueEff = null;
			el.classList.remove("pt-sales--firstsale");
			ui.sold.classList.remove("pt-sales__sold--settle");
			ui.stamp.hidden = true;
			errorContext = null;
			livewire?.reset();
			if (sellerAdvanced) livewire?.stop().catch(() => {});
		}

		const eff = effectivePhase(snap);
		const remaining = remainingFor(snap, eff);
		lastEff = eff;

		// Phase cues fire only for transitions observed on the same pitch
		// while the board is live — never on mount, polling, or a catch-up
		// render after the tab was hidden.
		if (!fromResync && snap?.isHost === true && document.visibilityState !== "hidden") {
			if (lastCueEff === "ready" && eff === "live") {
				livewire?.reset();
				audio.play("open");
			} else if (lastCueEff === "live" && eff === "closed") audio.play("close");
		}
		lastCueEff = eff;

		const sold = validCount(snap?.soldCount);
		if (sold !== lastSold) {
			lastSold = sold;
			ui.soldnum.textContent = sold === null ? "--" : String(sold);
		}
		maybeCelebrate(sold, eff);

		const applause = validCount(snap?.paidApplauseCount);
		ui.applausenum.textContent = applause === null ? "--" : String(applause);
		ui.applauseTotal.textContent = `${formatCkb(snap?.paidApplauseShannons)} this pitch · ${formatCkb(snap?.roomPaidApplauseShannons)} total ${currencyLabel(snap?.paymentCurrency)}`;
		const paymentNode = snap?.paymentNode;
		const showFiber = snap?.isHost === true && paymentNode;
		ui.fiber.hidden = !showFiber;
		if (showFiber) {
			const status = paymentNode.status ?? "unavailable";
			ui.fiber.dataset.status = status;
			ui.fiber.textContent = status === "online" ? "FIBER LIVE" : "FIBER OFFLINE";
			ui.fiber.title = paymentNode.error ?? "Host Fiber payment node";
		}

		const pitchText = pad(snap?.pitchNumber ?? 1);
		if (ui.pitch.textContent !== pitchText) ui.pitch.textContent = pitchText;
		const title =
			typeof snap?.product?.title === "string" && snap.product.title.trim()
				? snap.product.title
				: DEFAULT_TITLE;
		if (rehearsal) {
			renderRehearsal(snap, eff, title);
		} else {
			if (ui.title.textContent !== title) ui.title.textContent = title;
			renderImage(snap);
			renderQr(snap);
		}

		const clockText = remaining === null ? "--" : String(remaining);
		if (ui.clock.textContent !== clockText) ui.clock.textContent = clockText;
		const label = phaseLabel(eff, remaining);
		if (ui.phase.textContent !== label) ui.phase.textContent = label;
		el.dataset.phase = eff;
		ui.onair.hidden = eff !== "live";
		ui.airborne.hidden = eff !== "live";
		const cue = phaseCue(eff, snap?.buyer);
		if (ui.cue.textContent !== cue) ui.cue.textContent = cue;
		livewire?.setScoringActive(eff === "live");
		livewire?.setGamePhase(eff);
		paintControls();
		syncSoundControl();

		// countdown is display-only: tick while live with a valid end time
		const liveTick = eff === "live" && remaining !== null && remaining > 0;
		if (liveTick && timer === null) {
			timer = setInterval(() => {
				if (disposed || !lastSnap) return;
				render(lastSnap);
			}, TICK_MS);
		} else if (!liveTick) {
			stopClock();
		}
	}

	const resync = () => {
		if (!disposed && lastSnap) render(lastSnap, true);
	};
	document.addEventListener("visibilitychange", resync);
	window.addEventListener("pageshow", resync);

	ui.img?.addEventListener("error", () => {
		if (!lastImg || lastImg === lampUrl) return;
		imgBroken = lastImg;
		lastImg = lampUrl;
		ui.img.src = lampUrl;
	});

	const unsub = typeof show?.subscribe === "function" ? show.subscribe(render) : null;

	return () => {
		if (disposed) return;
		disposed = true;
		stopClock();
		audio.dispose();
		document.removeEventListener("visibilitychange", resync);
		window.removeEventListener("pageshow", resync);
		if (typeof unsub === "function") unsub();
		if (qrCleanup) qrCleanup();
		livewire?.dispose();
		el.remove();
	};
}
