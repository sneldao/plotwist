// Routing for the sales-mode game (?mode=sell). Kept separate from the
// legacy channel-game paths in main.js; returns the live show (or null
// when only a form/error was mounted) for pagehide disposal.

import { createSalesShow } from "./sales.js";

// Optional Agent A/C surfaces; glob keeps the build green while they land.
const surfaces = import.meta.glob(["../stage/sales.js", "../remote/buyer.js"]);

const CODE_RE = /^[A-Z0-9]{8}$/;

function normalizeCode(raw) {
	const code = String(raw ?? "")
		.trim()
		.toUpperCase();
	return CODE_RE.test(code) ? code : null;
}

function setStatus(root, text) {
	const p = document.createElement("p");
	p.className = "pt-boot-status";
	p.textContent = text;
	root.append(p);
	return p;
}

function showError(root, err) {
	const message = err instanceof Error ? err.message : String(err);
	const p = document.createElement("p");
	p.textContent =
		message === "No such room"
			? "Room not found. Check the code on the big screen."
			: `Error: ${message}`;
	root.append(p);
}

function retryLink(root) {
	const a = document.createElement("a");
	a.href = "?mode=sell&join=1";
	a.textContent = "Enter another room code";
	root.append(a);
}

async function loadSurface(name) {
	const load = surfaces[name];
	return load ? load() : null;
}

// Functional fallback while A/C surfaces are landing: renders live
// snapshots and the needed buttons, never a legacy screen.
function mountSalesFallback(root, show) {
	const el = document.createElement("section");
	const status = document.createElement("p");
	const note = document.createElement("p");
	const action = document.createElement("button");
	action.type = "button";
	el.append(status, note, action);
	root.append(el);
	action.addEventListener("click", async () => {
		action.disabled = true;
		try {
			if (show.snapshot.isHost) {
				if (show.snapshot.phase === "ready") await show.startPitch();
				else if (show.snapshot.phase === "closed") await show.nextSeller();
			} else {
				await show.buy();
			}
		} catch (err) {
			note.textContent = err instanceof Error ? err.message : String(err);
		}
	});
	return show.subscribe((s) => {
		if (!s) return;
		const parts = [
			s.roomCode ? `room: ${s.roomCode}` : null,
			s.joinUrl ? `join: ${s.joinUrl}` : null,
			s.product?.title ?? null,
			`phase: ${s.phase}`,
			`sold: ${s.soldCount}`,
			s.boughtByMe ? "bought by me" : null,
			s.error ? `error: ${s.error}` : null,
		].filter(Boolean);
		status.textContent = parts.join(" · ");
		if (s.isHost) {
			action.hidden = s.phase === "live";
			action.disabled = false;
			action.textContent =
				s.phase === "ready" ? "Start the pitch" : "Next seller";
		} else {
			action.hidden = s.boughtByMe;
			action.disabled = s.phase !== "live";
			action.textContent =
				s.phase === "live" ? "I'd buy it" : "Wait for the pitch";
		}
	});
}

function mountJoinForm(root) {
	const panel = document.createElement("section");
	panel.className = "sales-join-panel";
	const heading = document.createElement("h1");
	heading.className = "sales-join__title";
	heading.textContent = "Join as a buyer";
	const intro = document.createElement("p");
	intro.className = "sales-join__intro";
	intro.textContent =
		"Enter the code on the projector. When the pitch starts, tap once if you'd buy it. Paid applause is optional.";
	const form = document.createElement("form");
	form.className = "sales-join";
	form.noValidate = true;
	const label = document.createElement("label");
	label.htmlFor = "sales-room-code";
	label.textContent = "Room code";
	const input = document.createElement("input");
	input.id = "sales-room-code";
	input.name = "room";
	input.required = true;
	input.minLength = 8;
	input.maxLength = 8;
	input.autocomplete = "off";
	input.setAttribute("autocapitalize", "characters");
	input.setAttribute("aria-describedby", "sales-room-code-hint");
	const hint = document.createElement("small");
	hint.id = "sales-room-code-hint";
	hint.textContent = "Use the 8-character code on the big screen.";
	const err = document.createElement("p");
	err.hidden = true;
	err.setAttribute("role", "alert");
	const submit = document.createElement("button");
	submit.type = "submit";
	submit.textContent = "Join";
	form.append(label, input, hint, submit, err);
	form.addEventListener("submit", (e) => {
		e.preventDefault();
		const code = normalizeCode(input.value);
		if (!code) {
			err.hidden = false;
			err.textContent =
				"Enter the 8 letters or numbers shown on the host screen.";
			return;
		}
		location.assign(`?mode=sell&room=${encodeURIComponent(code)}`);
	});
	const back = document.createElement("a");
	back.className = "sales-join__back";
	back.href = "./";
	back.textContent = "Back to plotwist";
	panel.append(heading, intro, form, back);
	root.append(panel);
	input.focus();
}

export async function bootSales(root, params) {
	if (params.get("rehearse") === "1") {
		const [{ createSalesRehearsal }, { mountSalesStage }] = await Promise.all([
			import("./sales-rehearsal.js"),
			import("../stage/sales.js"),
		]);
		const show = createSalesRehearsal();
		const unmount = mountSalesStage(root, show, { rehearsal: true });
		return { dispose() { unmount(); show.dispose(); } };
	}

	const hostParam = params.get("host");
	const roomParam = params.get("room");

	if (hostParam !== null) {
		const code = hostParam === "1" ? null : normalizeCode(hostParam);
		if (hostParam !== "1" && !code) {
			showError(root, "Bad host link (expected ?mode=sell&host=1 or &host=CODE)");
			return null;
		}
		const status = setStatus(root, "Opening the studio…");
		try {
			const show = await createSalesShow(
				code ? { code, host: true } : { host: true },
			);
			status.remove();
			if (!code) {
				history.replaceState(
					null,
					"",
					`?mode=sell&host=${show.snapshot.roomCode}`,
				);
			}
			const stage = await loadSurface("../stage/sales.js");
			if (typeof stage?.mountSalesStage === "function") {
				stage.mountSalesStage(root, show);
			} else {
				mountSalesFallback(root, show);
			}
			return show;
		} catch (err) {
			status.remove();
			showError(root, err);
			return null;
		}
	}

	if (roomParam !== null) {
		const code = normalizeCode(roomParam);
		if (!code) {
			showError(root, "Bad room code");
			retryLink(root);
			return null;
		}
		const status = setStatus(root, "Connecting your remote…");
		try {
			const show = await createSalesShow({ code });
			status.remove();
			const remote = await loadSurface("../remote/buyer.js");
			if (typeof remote?.mountBuyerRemote === "function") {
				remote.mountBuyerRemote(root, show);
			} else {
				mountSalesFallback(root, show);
			}
			return show;
		} catch (err) {
			status.remove();
			showError(root, err);
			retryLink(root);
			const legacy = document.createElement("a");
			legacy.className = "sales-join__back";
			legacy.href = "?mode=channels&join=1";
			legacy.textContent = "Playing the original channel game?";
			root.append(legacy);
			return null;
		}
	}

	// ?mode=sell&join=1: manual room-code entry. Bare homepage mounts the
	// sales home card instead — no server traffic until a real route.
	if (params.has("join")) {
		await import("../stage/sales-home.css");
		mountJoinForm(root);
		return null;
	}
	const { mountSalesHome } = await import("../stage/sales-home.js");
	mountSalesHome(root);
	return null;
}
