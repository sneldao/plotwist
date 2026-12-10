import { createLiveShow } from "./show/index.js";
import "./entry.css";

// Optional Agent A/C surfaces, loaded lazily so this file still builds and
// runs if they are not committed yet.
const surfaces = import.meta.glob(["./stage/index.js", "./remote/index.js"]);

const CODE_RE = /^[A-Z0-9]{8}$/;
const params = new URLSearchParams(location.search);
const app = document.querySelector("#app") ?? document.body;

let liveShow = null;
addEventListener("pagehide", (e) => {
	if (!e.persisted) liveShow?.dispose();
});

function normalizeCode(raw) {
	const code = String(raw ?? "")
		.trim()
		.toUpperCase();
	return CODE_RE.test(code) ? code : null;
}

function joinByCode(raw) {
	const code = normalizeCode(raw);
	if (!code) return false;
	location.assign(`?room=${encodeURIComponent(code)}`);
	return true;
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
	// Room-not-found gets friendly wording; config/network errors keep theirs.
	p.textContent =
		message === "No such room"
			? "Room not found. Check the code on the big screen."
			: `Error: ${message}`;
	root.append(p);
}

function retryLink(root, label, href) {
	const a = document.createElement("a");
	a.href = href;
	a.textContent = label;
	root.append(a);
}

async function loadSurface(name) {
	const load = surfaces[name];
	if (!load) return null;
	const mod = await load();
	return mod;
}

// Minimal standalone fallback when a surface module is absent.
function mountFallback(root, show) {
	const el = document.createElement("section");
	root.append(el);
	return show.subscribe((s) => {
		if (!s) return;
		const lines = [
			s.roomCode ? `room: ${s.roomCode}` : null,
			s.joinUrl ? `join: ${s.joinUrl}` : null,
			`phase: ${s.phase}`,
			s.winner ? `winner: ${s.winner}` : null,
			s.myVote ? `my vote: ${s.myVote}` : null,
			s.error ? `error: ${s.error}` : null,
		].filter(Boolean);
		for (const n of el.querySelectorAll("p[data-state]")) n.remove();
		for (const line of lines) {
			const p = document.createElement("p");
			p.dataset.state = "1";
			p.textContent = line;
			el.append(p);
		}
	});
}

async function boot() {
	app.textContent = "";

	// Sales-first: the homepage, ?host=1 and ?join=1 all open the shopping
	// game. The original channel game stays on explicit ?mode=channels and
	// unqualified ?room=CODE / ?host=CODE links.
	const mode = params.get("mode");
	const roomParam = params.get("room");
	const hostParam = params.get("host");
	const sales =
		mode === "sell" ||
		(mode !== "channels" &&
			roomParam === null &&
			(hostParam === null || hostParam === "1"));
	if (sales) {
		const { bootSales } = await import("./show/sales-route.js");
		liveShow = await bootSales(app, params);
		return;
	}

	if (roomParam !== null) {
		const code = normalizeCode(roomParam);
		if (!code) {
			showError(app, "Bad room code");
			retryLink(app, "Enter another room code", "?mode=channels&join=1");
			return;
		}
		const status = setStatus(app, "Connecting your remote…");
		try {
			liveShow = await createLiveShow({ code });
			status.remove();
			const remote = await loadSurface("./remote/index.js");
			if (typeof remote?.mountRemote === "function") {
				remote.mountRemote(app, liveShow);
			} else {
				mountFallback(app, liveShow);
			}
		} catch (err) {
			status.remove();
			showError(app, err);
			retryLink(app, "Enter another room code", "?mode=channels&join=1");
		}
		return;
	}

	if (hostParam !== null) {
		// ?host=1 creates a room; ?host=CODE restores one; anything else errors.
		const code = hostParam === "1" ? null : normalizeCode(hostParam);
		if (hostParam !== "1" && !code) {
			showError(app, "Bad host link (expected ?host=1 or ?host=CODE)");
			return;
		}
		const status = setStatus(app, "Opening the studio…");
		try {
			liveShow = await createLiveShow(code ? { code, host: true } : { host: true });
			status.remove();
			if (!code) {
				history.replaceState(null, "", `?host=${liveShow.snapshot.roomCode}`);
			}
			const stage = await loadSurface("./stage/index.js");
			if (typeof stage?.mountStage === "function") {
				stage.mountStage(app, liveShow);
			} else {
				mountFallback(app, liveShow);
			}
		} catch (err) {
			status.remove();
			showError(app, err);
		}
		return;
	}

	// Homepage: sales-game banner above the legacy solo preview. Only shown
	// on the bare homepage so ?join=1 keeps opening straight to the code form.
	if (!params.has("join")) {
		const banner = document.createElement("section");
		banner.className = "pt-pitch-entry";
		banner.innerHTML = `
			<p class="pt-pitch-entry__kicker">LIVE ROOM GAME</p>
			<h2 class="pt-pitch-entry__title">Sell me this lamp</h2>
			<p class="pt-pitch-entry__copy">One seller has 30 seconds. Tap "I'd buy it" from your phone when you're convinced. No money changes hands.</p>
			<p class="pt-pitch-entry__links"><a class="pt-pitch-entry__cta" href="?mode=sell&host=1">Host on the projector</a> <a class="pt-pitch-entry__link" href="?mode=sell&join=1">Join as a buyer</a></p>`;
		app.append(banner);
	}

	// Homepage: solo animated preview when stage is present. ?join=1 reopens
	// the same preview with the room-code form expanded (no new server path).
	const stage = await loadSurface("./stage/index.js");
	if (typeof stage?.mountPreview === "function") {
		stage.mountPreview(app, {
			onHost: () => location.assign("?mode=channels&host=1"),
			onJoin: joinByCode,
			joinOpen: params.has("join"),
		});
	} else {
		const a = document.createElement("a");
		a.href = "?mode=channels&host=1";
		a.textContent = "Host a live room";
		a.style.cssText = "display:block;font-size:1.4em;margin:1em 0";
		app.append(a);
		const p = document.createElement("p");
		p.textContent = "Tell a story. The audience changes the channel.";
		app.append(p);
	}
}

boot().catch((err) => showError(app, err));
