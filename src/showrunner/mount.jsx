import { useRef, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { Renderer } from "@openuidev/react-lang";
import { extractTwistIds } from "./gateway-client.js";
import { generateShowrunnerProgram } from "./generate.js";
import { showrunnerLibrary, ShowrunnerProvider } from "./library.jsx";
import { SHOWRUNNER_PROGRAM } from "./program.js";
import { createShowrunnerStore, handleShowrunnerAction } from "./store.js";
import { createShowrunnerTelemetry } from "./telemetry.js";
import { inspectShowrunnerProgram } from "./validate.js";
import "./showrunner.css";

function useStoreSnapshot(store) {
	return useSyncExternalStore(
		(listener) => store.subscribe(listener),
		() => store.snapshot,
	);
}

function SurfacePanel({ surface, title, note, store, program, isStreaming }) {
	const [errors, setErrors] = useState([]);
	return (
		<section className={`sr-surface sr-surface--${surface}`}>
			<header>
				<strong>{title}</strong>
				<span>{note}</span>
			</header>
			<div className="sr-surface__body">
				<ShowrunnerProvider role={surface} store={store}>
					{program?.trim() ? (
						<Renderer
							library={showrunnerLibrary}
							response={program}
							isStreaming={isStreaming}
							onAction={(event) => handleShowrunnerAction(store, event)}
							onError={(nextErrors) => setErrors(nextErrors)}
						/>
					) : (
						<div className="sr-waiting">Waiting for the showrunner program…</div>
					)}
				</ShowrunnerProvider>
			</div>
			{errors.length ? (
				<details className="sr-errors" open>
					<summary>OpenUI parse/runtime errors</summary>
					{errors.map((error) => (
						<p key={`${error.code}-${error.statementId ?? "root"}-${error.message}`}>{error.code}: {error.message}</p>
					))}
				</details>
			) : null}
		</section>
	);
}

function ProgramGenerator({ store }) {
	const state = useStoreSnapshot(store);
	const [brief, setBrief] = useState("Office Christmas party. Cursed smart-home objects.");
	const [chaos, setChaos] = useState(7);
	const abortRef = useRef(null);
	const generating = state.programStatus === "generating";
	const locked = state.phase !== "ready";

	async function submit(event) {
		event.preventDefault();
		if (generating || locked) return;
		const previousProgram = state.program ?? SHOWRUNNER_PROGRAM;
		const previousTwistIds = state.twistIds;
		const controller = new AbortController();
		abortRef.current = controller;
		store.setProgram("", { status: "generating", twistIds: [] });
		try {
			const result = await generateShowrunnerProgram({
				brief,
				chaos,
				signal: controller.signal,
				onText: (text) => store.setProgram(text, { status: "generating", twistIds: extractTwistIds(text) }),
			});
			const inspection = inspectShowrunnerProgram(result.text);
			if (inspection.errors.length) throw new Error(inspection.errors[0]);
			store.setProgram(result.text, { status: "generated", twistIds: inspection.twistIds });
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			store.setProgram(previousProgram, {
				status: previousProgram === SHOWRUNNER_PROGRAM ? "fixture" : "generated",
				error: controller.signal.aborted ? null : message,
				twistIds: previousTwistIds,
			});
		} finally {
			if (abortRef.current === controller) abortRef.current = null;
		}
	}

	return (
		<section className="sr-generator" aria-label="OpenUI program generation">
			<div className="sr-generator__copy">
				<strong>SHOWRUNNER CONTROL</strong>
				<span>{generating ? "Streaming OpenUI through the server proxy…" : state.programStatus === "generated" ? "Generated program armed" : "Fixture program armed"}</span>
			</div>
			<form onSubmit={submit}>
				<label>
					Party brief
					<textarea value={brief} onChange={(event) => setBrief(event.target.value)} rows={2} maxLength={280} disabled={generating} />
				</label>
				<label>
					Chaos
					<select value={chaos} onChange={(event) => setChaos(Number(event.target.value))} disabled={generating}>
						{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => <option key={value} value={value}>{value}</option>)}
					</select>
				</label>
				{generating ? (
					<button type="button" onClick={() => abortRef.current?.abort()}>Cancel</button>
				) : (
					<button type="submit" disabled={locked || brief.trim().length < 3}>Generate show</button>
				)}
			</form>
			{locked ? <p>Finish or advance the current seller before regenerating.</p> : null}
			{state.programError ? <p role="alert">Generation failed: {state.programError}. The previous program remains armed.</p> : null}
		</section>
	);
}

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

function ShowrunnerSpike({ store, telemetry }) {
	const state = useStoreSnapshot(store);
	const program = state.program ?? SHOWRUNNER_PROGRAM;
	const isStreaming = state.programStatus === "generating";
	return (
		<main className="sr-shell">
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

			<div className="sr-grid">
				<SurfacePanel surface="projector" title="Projector" note="public stage" store={store} program={program} isStreaming={isStreaming} />
				<SurfacePanel surface="audience" title="Audience phone" note="twist then buy" store={store} program={program} isStreaming={isStreaming} />
				<SurfacePanel surface="seller" title="Seller cue" note="private brief" store={store} program={program} isStreaming={isStreaming} />
				<SurfacePanel surface="host" title="Host console" note="all sections + controls" store={store} program={program} isStreaming={isStreaming} />
			</div>

			<FixtureControls telemetry={telemetry} />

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
	const reactRoot = createRoot(mount);
	reactRoot.render(<ShowrunnerSpike store={store} telemetry={telemetry} />);
	return () => {
		store.dispose();
		void telemetry.dispose();
		reactRoot.unmount();
		mount.remove();
		root.classList.remove("showrunner-route");
	};
}
