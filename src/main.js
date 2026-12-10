import { createLiveShow } from "./show/index.js";

// Optional Agent A/C surfaces, loaded lazily so this file still builds and
// runs if they are not committed yet.
const surfaces = import.meta.glob(["./stage/index.js", "./remote/index.js"]);

const CODE_RE = /^[A-Z0-9]{4,32}$/;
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

function showError(root, err) {
	const p = document.createElement("p");
	p.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
	root.append(p);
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

// B-owned host prop picker: stage has no upload control of its own. Shown
// only while the room is in the join phase, next to the stage surface.
function mountPropInput(root, show) {
	const box = document.createElement("section");
	const label = document.createElement("label");
	label.textContent = "Prop photo (optional): ";
	const input = document.createElement("input");
	input.type = "file";
	input.accept = "image/jpeg,image/png,image/webp";
	const status = document.createElement("p");
	label.append(input);
	box.append(label, status);
	root.append(box);
	const unsub = show.subscribe((s) => {
		box.hidden = !(s?.isHost && s.phase === "join");
	});
	input.addEventListener("change", async () => {
		const file = input.files?.[0];
		if (!file) return;
		status.textContent = "Uploading…";
		try {
			await show.uploadProp(file);
			status.textContent = "Prop photo set.";
		} catch (err) {
			status.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
		}
	});
	return () => {
		unsub();
		box.remove();
	};
}

async function boot() {
	app.textContent = "";
	const roomParam = params.get("room");
	const hostParam = params.get("host");

	if (roomParam !== null) {
		const code = normalizeCode(roomParam);
		if (!code) {
			showError(app, "Bad room code");
			return;
		}
		try {
			liveShow = await createLiveShow({ code });
			const remote = await loadSurface("./remote/index.js");
			if (typeof remote?.mountRemote === "function") {
				remote.mountRemote(app, liveShow);
			} else {
				mountFallback(app, liveShow);
			}
		} catch (err) {
			showError(app, err);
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
		try {
			liveShow = await createLiveShow(code ? { code, host: true } : { host: true });
			if (!code) {
				history.replaceState(null, "", `/?host=${liveShow.snapshot.roomCode}`);
			}
			const stage = await loadSurface("./stage/index.js");
			if (typeof stage?.mountStage === "function") {
				stage.mountStage(app, liveShow);
			} else {
				mountFallback(app, liveShow);
			}
			mountPropInput(app, liveShow);
		} catch (err) {
			showError(app, err);
		}
		return;
	}

	// Homepage: solo animated preview when stage is present; the preview owns
	// its host call to action, so no extra link is added alongside it.
	const stage = await loadSurface("./stage/index.js");
	if (typeof stage?.mountPreview === "function") {
		stage.mountPreview(app, { onHost: () => location.assign("/?host=1") });
	} else {
		const a = document.createElement("a");
		a.href = "/?host=1";
		a.textContent = "Host a live room";
		a.style.cssText = "display:block;font-size:1.4em;margin:1em 0";
		app.append(a);
		const p = document.createElement("p");
		p.textContent = "Tell a story. The audience changes the channel.";
		app.append(p);
	}
}

boot().catch((err) => showError(app, err));
