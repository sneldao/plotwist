import "./buyer.css";
import { qrSvgString } from "./qr.js";

function buzz(pattern) {
	try {
		if (typeof navigator !== "undefined" && "vibrate" in navigator) {
			navigator.vibrate(pattern);
		}
	} catch {
		/* haptics are best-effort */
	}
}

function formatCkb(shannons) {
	try {
		const n = BigInt(shannons);
		const whole = n / 100_000_000n;
		const fraction = (n % 100_000_000n).toString().padStart(8, "0").replace(/0+$/, "");
		return fraction ? `${whole}.${fraction}` : String(whole);
	} catch {
		return "0.01";
	}
}

function currencyLabel(currency) {
	return currency === "Fibt" ? "testnet CKB" : (currency ?? "testnet CKB");
}

function paymentPrice(snapshot) {
	return `${formatCkb(snapshot?.paymentAmountShannons ?? "1000000")} ${currencyLabel(snapshot?.paymentCurrency)}`;
}

function isActivePayment(payment) {
	return payment?.status === "requested" || payment?.status === "invoice_created";
}

function truncateInvoice(invoice) {
	if (typeof invoice !== "string" || invoice.length <= 42) return invoice ?? "";
	return `${invoice.slice(0, 24)}…${invoice.slice(-14)}`;
}

/* Buyer phones stay silent — the seller is speaking. Haptics only. */

/**
 * Mount the buyer remote into `root`.
 *
 * @param {HTMLElement} root
 * @param {object} show — the shared sales interface supplied by Agent B:
 *   show.subscribe(render) replays the current snapshot immediately and
 *   pushes updates; show.buy() resolves after the server accepts or
 *   recognizes the buyer's receipt for the current pitch. Snapshots carry
 *   { roomCode, joinUrl, pitchId, pitchNumber, phase, product, endsAt,
 *   soldCount, boughtByMe, isHost }. Phase is ready | live | closed.
 *   Without a room, show the scan instruction and do not offer a buy button.
 * @returns {() => void} unmount function.
 */
export function mountBuyerRemote(root, show) {
	let snapshot = null;
	let buying = null;
	let buyError = null;
	let paying = null;
	let paymentError = null;
	let copiedInvoice = null;
	/* Pitch the last tap was acknowledged for, receipt still pending. */
	let ackedPitch = null;
	let wakeLock = null;
	let unsub = null;
	let dead = false;

	root.innerHTML = "";
	root.classList.add("plotwist-buyer");

	const roomBar = document.createElement("div");
	roomBar.className = "pb-room";

	const main = document.createElement("div");
	main.className = "pb-main";

	const status = document.createElement("p");
	status.className = "pb-status";
	status.setAttribute("role", "status");
	status.setAttribute("aria-live", "polite");

	root.append(roomBar, status, main);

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

	function productTitle() {
		return snapshot?.product?.title || "this";
	}

	async function buy() {
		if (snapshot?.phase !== "live" || buying) return;
		if (snapshot.boughtByMe) return;
		const pitchId = snapshot.pitchId;
		if (ackedPitch === pitchId) return;
		if (typeof show?.buy !== "function") return;
		const request = { pitchId };
		buying = request;
		buyError = null;
		paint();
		try {
			await show.buy();
			if (dead) return;
			/* Server receipt arrives via snapshot; only celebrate a tap that
			   is still for the pitch it was made on. */
			if (snapshot?.phase === "live" && snapshot.pitchId === pitchId && !snapshot.boughtByMe) {
				/* buy() resolved but the receipt hasn't landed yet — say so
				   instead of faking success. The button stays armed and the
				   snapshot will flip us to Bought. */
				ackedPitch = pitchId;
				buzz(15);
			}
		} catch {
			if (dead) return;
			if (snapshot?.phase === "live" && snapshot.pitchId === pitchId && !snapshot.boughtByMe) {
				buyError = pitchId;
				setStatus("Couldn't send. Tap to retry — you won't buy twice.", "bad");
				buzz([30, 40, 30]);
			}
		} finally {
			if (buying === request) buying = null;
			if (!dead) paint();
		}
	}

	async function applaud() {
		if (snapshot?.phase !== "live" || paying) return;
		if (isActivePayment(snapshot.myPayment)) return;
		if (typeof show?.requestPaidApplause !== "function") return;
		const pitchId = snapshot.pitchId;
		const request = { pitchId };
		paying = request;
		paymentError = null;
		copiedInvoice = null;
		paint();
		try {
			await show.requestPaidApplause();
			if (!dead && snapshot?.pitchId === pitchId) buzz(15);
		} catch {
			if (!dead && snapshot?.pitchId === pitchId) {
				paymentError = pitchId;
				buzz([30, 40, 30]);
			}
		} finally {
			if (paying === request) paying = null;
			if (!dead) paint();
		}
	}

	async function copyInvoice(invoice, button) {
		try {
			await navigator.clipboard.writeText(invoice);
			copiedInvoice = invoice;
			button.textContent = "Copied";
			buzz(10);
		} catch {
			button.textContent = "Copy failed — select the invoice text";
		}
	}

	function applauseButton(label, hint) {
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "pb-applause";
		const strong = document.createElement("b");
		strong.textContent = label;
		const small = document.createElement("span");
		small.textContent = hint;
		btn.append(strong, small);
		btn.addEventListener("click", () => void applaud());
		return btn;
	}

	function renderPaymentPanel() {
		const section = document.createElement("section");
		section.className = "pb-payment";
		const payment = snapshot?.myPayment ?? null;
		const price = paymentPrice(snapshot);
		const title = document.createElement("h2");
		title.className = "pb-payment-title";
		title.textContent = "Paid applause";
		const note = document.createElement("p");
		note.className = "pb-payment-note";
		section.append(title, note);

		if (paymentError) {
			note.textContent = "Could not create the payment request. Tap below to retry.";
			section.append(applauseButton(`Retry · ${price}`, "The unpaid tap never counts as applause."));
			return section;
		}

		if (paying) {
			note.textContent = "Requesting payment…";
			return section;
		}

		if (!payment) {
			note.textContent = `Optional. Pay ${price} over Fiber testnet to make the room react.`;
			section.append(applauseButton(`Applaud · ${price}`, "Payment verified before applause counts."));
			return section;
		}

		if (payment.status === "requested") {
			const ageMs = payment.createdAt ? Date.now() - Date.parse(payment.createdAt) : 0;
			note.textContent = ageMs > 20_000
				? "Still waiting for the host payment node. If this persists, Fiber is offline on the host."
				: "Preparing a Fiber invoice on the host payment node…";
			const wait = document.createElement("div");
			wait.className = "pb-payment-wait";
			wait.textContent = "Invoice incoming";
			section.append(wait);
			return section;
		}

		if (payment.status === "invoice_created") {
			note.textContent = `Pay this Fiber invoice with a compatible wallet. Amount: ${formatCkb(payment.amountShannons)} ${currencyLabel(payment.currency)}.`;
			if (payment.invoiceAddress) {
				const qr = document.createElement("div");
				qr.className = "pb-payment-qr";
				try {
					qr.innerHTML = qrSvgString(payment.invoiceAddress);
					const svg = qr.querySelector("svg");
					if (svg) {
						svg.setAttribute("role", "img");
						svg.setAttribute("aria-label", "Fiber payment invoice QR code");
					}
				} catch {
					qr.textContent = "QR unavailable — copy the invoice below.";
				}
				const copy = document.createElement("button");
				copy.type = "button";
				copy.className = "pb-copy-invoice";
				copy.textContent = copiedInvoice === payment.invoiceAddress ? "Copied" : "Copy invoice";
				copy.addEventListener("click", () => void copyInvoice(payment.invoiceAddress, copy));
				const text = document.createElement("code");
				text.className = "pb-invoice-text";
				text.textContent = truncateInvoice(payment.invoiceAddress);
				const details = document.createElement("details");
				details.className = "pb-invoice-full";
				const summary = document.createElement("summary");
				summary.textContent = "Show full invoice";
				const full = document.createElement("code");
				full.textContent = payment.invoiceAddress;
				details.append(summary, full);
				section.append(qr, copy, text, details);
			}
			return section;
		}

		if (payment.status === "paid") {
			section.classList.add("pb-payment-paid");
			note.textContent = `Paid and counted — ${formatCkb(payment.amountShannons)} ${currencyLabel(payment.currency)} applause received.`;
			const receipt = document.createElement("div");
			receipt.className = "pb-payment-receipt";
			receipt.textContent = "PAID APPLAUSE";
			section.append(receipt);
			if (snapshot?.phase === "live") {
				section.append(applauseButton(`Applaud again · ${price}`, "A new invoice is created for each applause."));
			}
			return section;
		}

		if (payment.status === "expired") {
			note.textContent = "That invoice expired before payment. No applause was counted.";
		} else if (payment.status === "cancelled") {
			note.textContent = "That invoice was cancelled before payment. No applause was counted.";
		} else {
			note.textContent = payment.error
				? `Payment failed: ${payment.error}`
				: "Payment failed before completion. No applause was counted.";
		}
		if (snapshot?.phase === "live") {
			section.append(applauseButton(`Try again · ${price}`, "Only a verified paid invoice counts."));
		}
		return section;
	}

	function renderRoomBar() {
		roomBar.innerHTML = "";
		const label = document.createElement("span");
		label.textContent = snapshot?.roomCode ? "You're a buyer" : "plotwist";
		const code = document.createElement("span");
		code.className = "pb-room-code";
		code.textContent = snapshot?.roomCode ?? "····";
		const pitch = document.createElement("span");
		pitch.className = "pb-pitch";
		pitch.textContent =
			snapshot?.pitchNumber != null ? `Seller ${snapshot.pitchNumber}` : "";
		roomBar.append(label, code, pitch);
	}

	function renderBuyButton() {
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "pb-buy";
		if (buyError) btn.classList.add("pb-buy-error");
		const awaiting = !buying && ackedPitch === snapshot?.pitchId;
		btn.disabled = !!buying || awaiting;
		btn.setAttribute("aria-live", "off");

		const tag = document.createElement("span");
		tag.className = "pb-buy-tag";
		tag.textContent = productTitle();

		const label = document.createElement("span");
		label.className = "pb-buy-label";
		label.textContent = buying
			? "Sending…"
			: awaiting
				? "Waiting for receipt…"
				: buyError
					? "Tap to retry"
					: "I'd buy it";

		const hint = document.createElement("span");
		hint.className = "pb-buy-hint";
		hint.textContent = buying
			? "One tap is enough — hold tight."
			: "One tap per seller. Doing nothing means pass. The buy tap itself is free.";

		btn.append(tag, label, hint);
		btn.addEventListener("click", () => void buy());
		btn.addEventListener("pointerdown", () => {
			if (!btn.disabled) {
				buzz(8);
				/* Codrops ClickEffects bloom: restartable one-shot. */
				btn.classList.remove("pb-buy--pulse");
				void btn.offsetWidth;
				btn.classList.add("pb-buy--pulse");
			}
		});
		btn.addEventListener("animationend", (e) => {
			if (e.animationName === "pb-bloom") btn.classList.remove("pb-buy--pulse");
		});
		return btn;
	}

	function paint() {
		if (dead) return;

		const phase = snapshot?.phase ?? "lobby";
		const bought = snapshot?.boughtByMe === true;
		root.dataset.phase = phase;

		const focusedBuy = main.contains(document.activeElement) && document.activeElement !== main;
		main.innerHTML = "";

		renderRoomBar();

		if (!snapshot) {
			setStatus("Connecting to the room…");
			const p = document.createElement("p");
			p.className = "pb-title";
			p.textContent = "Look up at the projector.";
			main.append(p);
			return;
		}

		if (snapshot.isHost) {
			setStatus("You're the host — run the pitch from the projector.");
			const p = document.createElement("p");
			p.className = "pb-title";
			p.textContent = "This phone is a buyer screen; the stage runs the show.";
			main.append(p);
			return;
		}

		if (phase === "ready") {
			const eyebrow = document.createElement("p");
			eyebrow.className = "pb-eyebrow";
			eyebrow.textContent = "YOU'RE A BUYER";
			const title = document.createElement("p");
			title.className = "pb-title";
			title.textContent =
				"Watch the seller. Your buy button appears when the pitch starts.";
			const product = document.createElement("p");
			product.className = "pb-product";
			product.textContent = `For sale: ${productTitle()}`;
			main.append(eyebrow, title, product);
			if (!bought)
				setStatus(
					"One tap per seller. Buying is free intent; paid applause is optional testnet CKB and verified before it counts.",
				);
			return;
		}

		if (phase === "live") {
			if (bought) {
				const glow = document.createElement("div");
				glow.className = "pb-sold-flash";
				glow.setAttribute("aria-hidden", "true");
				main.append(glow);
				const title = document.createElement("p");
				title.className = "pb-title pb-bought";
				title.textContent = "Bought! Look up.";
				main.append(title);
				setStatus(`You bought ${productTitle()}. Watch the seller.`, "good");
				return;
			}
			const eyebrow = document.createElement("p");
			eyebrow.className = "pb-eyebrow";
			eyebrow.textContent = "THE PITCH IS LIVE";
			main.append(eyebrow, renderBuyButton(), renderPaymentPanel());
			if (focusedBuy) {
				main.querySelector(".pb-buy")?.focus({ preventScroll: true });
			}
			if (buying) {
				setStatus("Sending…");
			} else if (!buyError && ackedPitch !== snapshot?.pitchId) {
				setStatus("Convinced? Tap once.");
			} else if (!buyError) {
				setStatus("Confirmed — waiting for the room…");
			}
			return;
		}

		if (phase === "closed") {
			const eyebrow = document.createElement("p");
			eyebrow.className = "pb-eyebrow";
			eyebrow.textContent = bought ? "SOLD TO YOU" : "PITCH OVER";
			const count = document.createElement("p");
			count.className = "pb-count";
			const n = Number(snapshot.soldCount ?? 0);
			count.textContent = `SOLD ${n}`;
			const stay = document.createElement("p");
			stay.className = "pb-stay";
			stay.textContent = bought
				? "Nice. Stay here for the next seller."
				: "Stay here for the next seller.";
			main.append(eyebrow, count, stay);
			if (snapshot.myPayment) main.append(renderPaymentPanel());
			setStatus(
				bought ? "Your buy is in. Same room, next seller." : "Same room — the next seller is up soon.",
			);
			return;
		}

		setStatus("Look up at the projector.");
	}

	if (!show || typeof show.subscribe !== "function") {
		paint();
		setStatus("No room connected. Scan the buyer QR on the projector.");
	} else unsub = show.subscribe((next) => {
		if (dead) return;
		const pitchChanged = snapshot?.pitchId !== next?.pitchId;
		const newlyBought = next?.boughtByMe && !snapshot?.boughtByMe;
		snapshot = next;
		if (pitchChanged) {
			/* New seller: drop any in-flight buy/payment state; controls re-arm.
			   Receipts come from the server, so a refresh never re-sends. */
			buying = null;
			buyError = null;
			ackedPitch = null;
			paying = null;
			paymentError = null;
			copiedInvoice = null;
		}
		if (next?.boughtByMe && buyError) buyError = null;
		if (next?.boughtByMe) ackedPitch = null;
		if (newlyBought && next?.phase === "live") buzz([20, 60, 20]);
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
		root.removeEventListener("pointerdown", firstGesture);
		root.classList.remove("plotwist-buyer");
		root.innerHTML = "";
	};
}

export default mountBuyerRemote;
