import { useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { qrSvgString } from "../remote/qr.js";
import { AvatarBooth } from "./avatar-booth.jsx";
import { ProgramGenerator } from "./generator.jsx";
import { SurfacePanel, useStoreSnapshot } from "./react-shared.jsx";
import { createSyncedShowrunnerStore } from "./synced-store.js";
import { createShowrunnerTelemetry } from "./telemetry.js";
import "./showrunner.css";

const SURFACES = {
	host: ["Host console", "generate + direct"],
	projector: ["Projector", "public stage"],
	audience: ["Audience phone", "twist then buy"],
	seller: ["Seller cue", "private brief"],
};

function surfaceUrl(roomCode, surface) {
	const url = new URL(globalThis.location?.pathname ?? "/", globalThis.location?.origin ?? "http://localhost");
	url.search = `?mode=showrunner&room=${encodeURIComponent(roomCode)}&surface=${surface}`;
	return url.toString();
}

function JoinQr({ joinUrl, roomCode }) {
	const codeRef = useRef(null);
	const svg = useMemo(() => {
		try {
			return joinUrl ? qrSvgString(joinUrl) : "";
		} catch {
			return "";
		}
	}, [joinUrl]);
	useEffect(() => {
		// qrSvgString emits only the vendored generator's SVG shapes; the URL
		// itself is encoded as QR modules, never interpolated into markup.
		if (codeRef.current) codeRef.current.innerHTML = svg;
	}, [svg]);
	return (
		<figure className="sr-qr">
			{svg ? <div className="sr-qr__code" ref={codeRef} /> : <div className="sr-qr__placeholder">QR loading…</div>}
			<figcaption>
				<strong>{roomCode}</strong>
				<span>Audience scans to join</span>
			</figcaption>
		</figure>
	);
}

function RoomShare({ state }) {
	const projector = surfaceUrl(state.roomCode, "projector");
	const seller = surfaceUrl(state.roomCode, "seller");
	return (
		<section className="sr-share" aria-label="Room links">
			<JoinQr joinUrl={state.joinUrl} roomCode={state.roomCode} />
			<div className="sr-share__links">
				<strong>ROOM SURFACES</strong>
				<a href={projector} target="_blank" rel="noreferrer">Open projector view</a>
				<a href={seller} target="_blank" rel="noreferrer">Open seller cue</a>
				<a href={state.joinUrl} target="_blank" rel="noreferrer">Open audience phone view</a>
				<p>Keep this host console private. The projector view hides seller cues and controls.</p>
			</div>
		</section>
	);
}

function ShowrunnerRoom({ store, surface }) {
	const state = useStoreSnapshot(store);
	const [title, note] = SURFACES[surface] ?? SURFACES.audience;
	const program = state.program;
	const isStreaming = state.programStatus === "generating";
	const avatarEnabled = new URLSearchParams(globalThis.location?.search ?? "").get("avatar") === "1";
	return (
		<main className={`sr-shell sr-room sr-room--${surface}`}>
			{surface === "host" ? (
				<header className="sr-room__mast">
					<div>
						<span className="sr-hero__eyebrow">OPENUI SHOWRUNNER ROOM</span>
						<h1>{title}</h1>
						<p>Room {state.roomCode ?? "····"} · Seller {state.sellerNumber} · {state.programSource === "generating" ? "generating ShowScript" : state.programSource === "demo-fixture" ? "curated demo ShowScript" : state.programStatus === "generated" ? "generated ShowScript" : "fixture fallback"}</p>
					</div>
					<div className="sr-hero__stamp">{state.phase?.toUpperCase() ?? "READY"}</div>
				</header>
			) : null}
			{surface === "audience" || surface === "seller" ? (
				<div className="sr-room__compactbar">
					<span>ROOM {state.roomCode ?? "····"} · SELLER {state.sellerNumber}</span>
					<strong>{state.phase?.toUpperCase() ?? "READY"}</strong>
				</div>
			) : null}
			{surface === "projector" && state.phase === "ready" && state.joinUrl && state.roomCode ? (
				<aside className="sr-projector-qr" aria-label="Join room">
					<JoinQr joinUrl={state.joinUrl} roomCode={state.roomCode} />
				</aside>
			) : null}

			{surface === "host" && state.actionCounts && state.actionCounts.vote + state.actionCounts.buy + state.actionCounts.start + state.actionCounts.next > 0 ? (
				<p className="sr-actioncounts">
					Generated actions fired — Twist votes ×{state.actionCounts.vote} · Starts ×{state.actionCounts.start} · Buys ×{state.actionCounts.buy} · Next seller ×{state.actionCounts.next}
				</p>
			) : null}
			{surface === "host" ? <RoomShare state={state} /> : null}
			{surface === "host" ? <ProgramGenerator store={store} /> : null}
			{surface === "host" && state.programStatus !== "generated" ? (
				<p className="sr-room__warning">Generate a show before starting. The fixture fallback keeps the room playable, but twist voting is degraded.</p>
			) : null}
			{state.error ? <p className="sr-room__error" role="alert">{state.error}</p> : null}
			{avatarEnabled && (surface === "seller" || surface === "host") ? <AvatarBooth store={store} /> : null}

			<div className={surface === "host" ? "sr-room__hostgrid" : "sr-room__single"}>
				<SurfacePanel surface={surface} title={title} note={note} store={store} program={program} isStreaming={isStreaming} hideHeader={surface !== "host"} />
			</div>

			{surface === "host" ? (
				<details className="sr-source">
					<summary>ShowScript persisted for this seller</summary>
					<pre>{program}</pre>
				</details>
			) : null}
		</main>
	);
}

export function mountShowrunnerRoom(root, { show, surface = "audience" }) {
	root.textContent = "";
	root.classList.add("showrunner-route");
	const mount = document.createElement("div");
	root.append(mount);
	const store = createSyncedShowrunnerStore(show);
	const telemetry = createShowrunnerTelemetry(store);
	const reactRoot = createRoot(mount);
	reactRoot.render(<ShowrunnerRoom store={store} surface={SURFACES[surface] ? surface : "audience"} />);
	return () => {
		store.dispose();
		void telemetry.dispose();
		show.dispose();
		reactRoot.unmount();
		mount.remove();
		root.classList.remove("showrunner-route");
	};
}
