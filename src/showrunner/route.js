import { createSalesShow } from "../show/sales.js";

const CODE_RE = /^[A-Z0-9]{8}$/;
const SURFACES = new Set(["audience", "projector", "seller"]);

function normalizeCode(raw) {
	const code = String(raw ?? "").trim().toUpperCase();
	return CODE_RE.test(code) ? code : null;
}

function setStatus(root, text) {
	const p = document.createElement("p");
	p.className = "pt-boot-status";
	p.textContent = text;
	root.append(p);
	return p;
}

function showError(root, error) {
	const message = error instanceof Error ? error.message : String(error);
	const p = document.createElement("p");
	p.className = "sr-entry__error";
	p.textContent = message === "No such room" ? "Room not found. Check the code on the host screen." : `Error: ${message}`;
	root.append(p);
}

function mountEntry(root) {
	root.textContent = "";
	root.classList.add("showrunner-route");
	const el = document.createElement("main");
	el.className = "sr-shell sr-entry";
	el.innerHTML = `
		<section class="sr-entry__card">
			<span class="sr-hero__eyebrow">OPENUI SHOWRUNNER</span>
			<h1>One prompt becomes the room.</h1>
			<p>Host a generated game show, open the projector surface, and let audience phones join by QR code.</p>
			<div class="sr-entry__actions">
				<a class="sr-entry__primary" href="?mode=showrunner&host=1">Host a showrunner room</a>
				<a href="?mode=showrunner&spike=1">Open the single-device spike</a>
			</div>
			<form class="sr-entry__join">
				<label for="sr-room-code">Join as audience</label>
				<div><input id="sr-room-code" maxlength="8" minlength="8" autocapitalize="characters" autocomplete="off" placeholder="ROOM CODE" /><button type="submit">Join</button></div>
				<p class="sr-entry__error" hidden></p>
			</form>
		</section>`;
	const form = el.querySelector("form");
	const input = el.querySelector("input");
	const error = el.querySelector(".sr-entry__error");
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		const code = normalizeCode(input.value);
		if (!code) {
			error.hidden = false;
			error.textContent = "Enter the 8 letters or numbers shown on the host screen.";
			return;
		}
		location.assign(`?mode=showrunner&room=${encodeURIComponent(code)}`);
	});
	root.append(el);
	return () => {
		el.remove();
		root.classList.remove("showrunner-route");
	};
}

async function mountRoom(root, { code = null, host = false, surface = "audience" }) {
	const status = setStatus(root, host ? "Opening the showrunner room…" : "Connecting to the showrunner room…");
	try {
		const show = await createSalesShow({ code, host, joinMode: "showrunner" });
		status.remove();
		if (host && !code) {
			history.replaceState(null, "", `?mode=showrunner&host=${show.snapshot.roomCode}`);
		}
		const { mountShowrunnerRoom } = await import("./room.jsx");
		return mountShowrunnerRoom(root, { show, surface });
	} catch (error) {
		status.remove();
		showError(root, error);
		return () => {};
	}
}

export async function mountShowrunnerRoute(root) {
	const params = new URLSearchParams(location.search);
	if (params.has("spike")) {
		const { mountShowrunnerSpike } = await import("./mount.jsx");
		return mountShowrunnerSpike(root);
	}

	const hostParam = params.get("host");
	if (hostParam !== null) {
		const code = hostParam === "1" ? null : normalizeCode(hostParam);
		if (hostParam !== "1" && !code) {
			showError(root, new Error("Bad host link (expected &host=1 or &host=CODE)"));
			return () => {};
		}
		return mountRoom(root, { code, host: true, surface: "host" });
	}

	const roomParam = params.get("room");
	if (roomParam !== null) {
		const code = normalizeCode(roomParam);
		if (!code) {
			showError(root, new Error("Bad room code"));
			return () => {};
		}
		const requested = params.get("surface") ?? "audience";
		const surface = SURFACES.has(requested) ? requested : "audience";
		return mountRoom(root, { code, surface });
	}

	return mountEntry(root);
}
