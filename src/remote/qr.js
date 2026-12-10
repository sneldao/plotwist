import qrcode from "./vendor-qrcode.js";

/**
 * QR renderer for the stage (Agent A) and the join affordance.
 * Zero npm dependencies: the generator is vendored in ./vendor-qrcode.js
 * (Kazuhiko Arase's qrcode-generator, MIT), so this lane adds no packages.
 *
 * renderJoinQr(el, input, opts) renders a scannable QR code plus an
 * accessible link. `input` is either a join-URL string or a show snapshot
 * ({ joinUrl, roomCode }). Returns a cleanup function.
 *
 * If no join URL is available yet, renders a quiet placeholder instead of
 * throwing, so the stage can mount this before the room exists.
 */
export function renderJoinQr(el, input, opts = {}) {
	const { size = 208, caption = true } = opts;
	const joinUrl = typeof input === "string" ? input : input?.joinUrl;
	const roomCode = typeof input === "string" ? null : input?.roomCode;

	el.innerHTML = "";
	el.classList.add("plotwist-joinqr");

	const cleanup = () => {
		el.innerHTML = "";
	};

	if (!joinUrl) {
		const placeholder = document.createElement("div");
		placeholder.className = "plotwist-joinqr-placeholder";
		placeholder.setAttribute("role", "status");
		placeholder.textContent = roomCode
			? `Room ${roomCode} — link on its way…`
			: "Room link on its way…";
		el.append(placeholder);
		return cleanup;
	}

	let svgString = "";
	try {
		const qr = qrcode(0, "M");
		qr.addData(joinUrl);
		qr.make();
		const cells = qr.getModuleCount();
		const cell = Math.max(2, Math.floor(size / cells));
		svgString = qr.createSvgTag({ cellSize: cell, margin: 4 });
	} catch {
		svgString = "";
	}

	if (svgString) {
		const wrapper = document.createElement("div");
		wrapper.className = "plotwist-joinqr-code";
		wrapper.innerHTML = svgString;
		const svg = wrapper.querySelector("svg");
		if (svg) {
			svg.setAttribute("role", "img");
			svg.setAttribute("aria-label", `Join room QR code${roomCode ? ` for room ${roomCode}` : ""}`);
			svg.style.width = "100%";
			svg.style.height = "auto";
			svg.style.display = "block";
		}
		el.append(wrapper);
	}

	if (caption) {
		const figcaption = document.createElement("div");
		figcaption.className = "plotwist-joinqr-caption";
		if (roomCode) {
			const code = document.createElement("div");
			code.className = "plotwist-joinqr-room";
			code.textContent = roomCode;
			code.setAttribute("aria-label", `Room code ${roomCode}`);
			figcaption.append(code);
		}
		const link = document.createElement("a");
		link.className = "plotwist-joinqr-link";
		link.href = joinUrl;
		link.textContent = "Scan to join";
		figcaption.append(link);
		el.append(figcaption);
	}

	return cleanup;
}

/** Alias — same renderer under the shorter name. */
export const renderQr = renderJoinQr;

/** Raw SVG string for a URL, for hosts that want to embed it themselves. */
export function qrSvgString(text) {
	const qr = qrcode(0, "M");
	qr.addData(text);
	qr.make();
	return qr.createSvgTag({ cellSize: 4, margin: 4 });
}
