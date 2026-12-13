import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ProgramGenerator } from "./generator.jsx";
import { SHOWRUNNER_PROGRAM } from "./program.js";
import { SurfacePanel, useStoreSnapshot } from "./react-shared.jsx";
import { createShowrunnerStore } from "./store.js";
import { createShowrunnerTelemetry } from "./telemetry.js";
import "./showrunner.css";

function FixtureControls({ telemetry }) {
	return (
		<section className="sr-fixture" aria-label="Telemetry fixture controls">
			<div>
				<strong>LIVEWIRE REPLAY FIXTURE</strong>
				<span>Scripted reducer input for renderer development — not camera evidence.</span>
			</div>
			<button type="button" onClick={() => void telemetry.stop()}>Camera off</button>
			<button type="button" onClick={() => void telemetry.startReplay()}>Start replay</button>
			<button type="button" onClick={() => telemetry.reset()}>Reset replay</button>
		</section>
	);
}

/**
 * Capture-mode loop for demo filming: one click plays the whole causal
 * chain hands-free (start → twist vote at 2.5s → reveal at 10s → buy at
 * 12.5s) while the seller performs to webcam. See docs/BURN-DEMO.md.
 */
function DemoControls({ store }) {
	const timersRef = useRef([]);
	const [running, setRunning] = useState(false);
	useEffect(() => () => {
		for (const timer of timersRef.current) clearTimeout(timer);
	}, []);
	if (running) return null;
	return (
		<section className="sr-fixture" aria-label="Demo loop controls">
			<div>
				<strong>DEMO LOOP</strong>
				<span>Plays start → vote “ex” → reveal → buy hands-free. Perform to the seller cue.</span>
			</div>
			<button
				type="button"
				onClick={() => {
					for (const timer of timersRef.current) clearTimeout(timer);
					timersRef.current = [];
					setRunning(true);
					void store.startPitch().catch(() => {});
					const after = (ms, fn) => timersRef.current.push(setTimeout(fn, ms));
					after(2_500, () => void store.voteTwist("ex").catch(() => {}));
					after(12_500, () => void store.buyIn().catch(() => {}));
					after(15_000, () => setRunning(false));
				}}
			>
				Play demo loop
			</button>
		</section>
	);
}

function ShowrunnerSpike({ store, telemetry, demo = false }) {
	const state = useStoreSnapshot(store);
	const program = state.program ?? SHOWRUNNER_PROGRAM;
	const isStreaming = state.programStatus === "generating";
	return (
		<main className={demo ? "sr-shell sr-shell--demo" : "sr-shell"}>
			<header className="sr-hero">
				<div>
					<span className="sr-hero__eyebrow">OPENUI SHOWRUNNER SPIKE</span>
					<h1>One program. Every interface in the room.</h1>
					<p>
						A ShowScript is rendered independently through the official OpenUI renderer for four
						roles. Generated actions mutate one shared local store.
					</p>
				</div>
				<div className="sr-hero__stamp">WILDCARD / {state.programStatus === "generated" ? "GENERATED" : "FIXTURE"}</div>
			</header>

			<ProgramGenerator store={store} />

			{demo ? <DemoControls store={store} /> : null}

			<div className="sr-grid">
				<SurfacePanel surface="projector" title="Projector" note="public stage" store={store} program={program} isStreaming={isStreaming} />
				<SurfacePanel surface="audience" title="Audience phone" note="twist then buy" store={store} program={program} isStreaming={isStreaming} />
				<SurfacePanel surface="seller" title="Seller cue" note="private brief" store={store} program={program} isStreaming={isStreaming} />
				<SurfacePanel surface="host" title="Host console" note="all sections + controls" store={store} program={program} isStreaming={isStreaming} />
			</div>

			{demo ? null : <FixtureControls telemetry={telemetry} />}

			<details className="sr-source">
				<summary>ShowScript source rendered by every surface</summary>
				<pre>{program}</pre>
			</details>
		</main>
	);
}

export function mountShowrunnerSpike(root) {
	root.textContent = "";
	root.classList.add("showrunner-route");
	const mount = document.createElement("div");
	root.append(mount);
	const store = createShowrunnerStore({ program: SHOWRUNNER_PROGRAM });
	const telemetry = createShowrunnerTelemetry(store);
	const demo = new URLSearchParams(globalThis.location?.search ?? "").get("demo") === "1";
	const reactRoot = createRoot(mount);
	reactRoot.render(<ShowrunnerSpike store={store} telemetry={telemetry} demo={demo} />);
	return () => {
		store.dispose();
		void telemetry.dispose();
		reactRoot.unmount();
		mount.remove();
		root.classList.remove("showrunner-route");
	};
}
