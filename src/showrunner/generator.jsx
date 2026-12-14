import { useEffect, useRef, useState } from "react";
import { extractTwistIds } from "./gateway-client.js";
import { generateShowrunnerProgram } from "./generate.js";
import { SHOWRUNNER_PROGRAM } from "./program.js";
import {
	canArmDemoShow,
	isDemoFixtureProgram,
	pregenReadyToArm,
	programSource,
	shouldAutoPregenerate,
} from "./pregen.js";
import { useStoreSnapshot } from "./react-shared.jsx";
import { inspectShowrunnerProgram } from "./validate.js";

const DEMO_TWIST_IDS = inspectShowrunnerProgram(SHOWRUNNER_PROGRAM).twistIds;
const IDLE_PREGEN = { status: "idle", text: "", twistIds: [], error: null, ms: null, forRoundId: null };

const BRIEF_PRESETS = [
	{ label: "Office party", brief: "Office Christmas party. Cursed smart-home objects." },
	{ label: "Wedding chaos", brief: "Wedding reception. The cake is sentient and the best man is nervous." },
	{ label: "Space station", brief: "Space station yard sale. Gravity is negotiable." },
	{ label: "Family reunion", brief: "Family reunion talent show. Uncle is about to do the speech." },
];

function chaosWord(value) {
	if (value <= 3) return "Mild";
	if (value <= 6) return "Rowdy";
	if (value <= 8) return "Unhinged";
	return "Lawless";
}

function secondsLabel(ms) {
	return ms === null || ms === undefined ? "" : ` in ${(ms / 1000).toFixed(1)}s`;
}

export function ProgramGenerator({ store }) {
	const state = useStoreSnapshot(store);
	const [brief, setBrief] = useState("Office Christmas party. Cursed smart-home objects.");
	const [chaos, setChaos] = useState(7);
	const [autoPregen, setAutoPregen] = useState(true);
	const [pregen, setPregen] = useState(IDLE_PREGEN);
	const [armedRoundId, setArmedRoundId] = useState(null);
	const [lastGeneration, setLastGeneration] = useState(null);
	const [streamHidden, setStreamHidden] = useState(false);
	const [demoError, setDemoError] = useState(null);
	const abortRef = useRef(null);
	const pregenAbortRef = useRef(null);
	const armingRef = useRef(false);
	const generating = state.programStatus === "generating";
	const pregenGenerating = pregen.status === "generating";
	const locked = state.phase !== "ready";
	// A program persisted by an earlier session counts as armed for its round.
	const effectiveArmedRoundId =
		armedRoundId ?? (state.programStatus === "generated" ? state.roundId : null);
	const source = programSource({
		program: state.program,
		programStatus: state.programStatus,
		persistedSource: state.programSource,
	});

	async function submit(event) {
		event.preventDefault();
		if (generating || locked || pregenGenerating) return;
		const previousProgram = state.program ?? SHOWRUNNER_PROGRAM;
		const previousTwistIds = state.twistIds;
		const controller = new AbortController();
		abortRef.current = controller;
		store.setProgram("", { status: "generating", twistIds: [] });
		try {
			const startedAt = performance.now();
			const result = await generateShowrunnerProgram({
				brief,
				chaos,
				signal: controller.signal,
				onText: (text) => store.setProgram(text, { status: "generating", twistIds: extractTwistIds(text) }),
			});
			const inspection = inspectShowrunnerProgram(result.text);
			if (inspection.errors.length) throw new Error(inspection.errors[0]);
			await store.armProgram(result.text, { twistIds: inspection.twistIds });
			setArmedRoundId(state.roundId);
			setLastGeneration({ source: "generated", ms: Math.round(performance.now() - startedAt) });
			setStreamHidden(false);
			setPregen(IDLE_PREGEN);
			setDemoError(null);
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

	async function startPregen() {
		if (pregenGenerating || generating || pregen.status === "ready") return;
		const controller = new AbortController();
		pregenAbortRef.current = controller;
		const forRoundId = state.roundId;
		setPregen({ status: "generating", text: "", twistIds: [], error: null, ms: null, forRoundId });
		try {
			const startedAt = performance.now();
			const result = await generateShowrunnerProgram({
				brief,
				chaos,
				signal: controller.signal,
				onText: (text) =>
					setPregen((current) =>
						current.status === "generating"
							? { ...current, text, twistIds: extractTwistIds(text) }
							: current,
					),
			});
			const inspection = inspectShowrunnerProgram(result.text);
			if (inspection.errors.length) throw new Error(inspection.errors[0]);
			setPregen({
				status: "ready",
				text: result.text,
				twistIds: inspection.twistIds,
				error: null,
				ms: Math.round(performance.now() - startedAt),
				forRoundId,
			});
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			setPregen({
				status: controller.signal.aborted ? "idle" : "failed",
				text: "",
				twistIds: [],
				error: controller.signal.aborted ? null : message,
				ms: null,
				forRoundId,
			});
		} finally {
			if (pregenAbortRef.current === controller) pregenAbortRef.current = null;
		}
	}

	const startPregenRef = useRef(startPregen);
	startPregenRef.current = startPregen;

	// Kick off background generation once per round, right after the twist
	// reveal, so the next show is ready before the room needs it.
	useEffect(() => {
		if (
			shouldAutoPregenerate({
				autoEnabled: autoPregen,
				phase: state.phase,
				twistRevealed: state.twistRevealed,
				roundId: state.roundId,
				armedRoundId: effectiveArmedRoundId,
				pregenStatus: pregen.status,
				pregenForRoundId: pregen.forRoundId,
			})
		) {
			void startPregenRef.current();
		}
	}, [
		autoPregen,
		effectiveArmedRoundId,
		pregen.forRoundId,
		pregen.status,
		state.phase,
		state.roundId,
		state.twistRevealed,
	]);

	// Arm the pregenerated show as soon as the next pitch is ready.
	useEffect(() => {
		if (armingRef.current) return;
		if (
			!pregenReadyToArm({
				phase: state.phase,
				roundId: state.roundId,
				armedRoundId: effectiveArmedRoundId,
				pregenStatus: pregen.status,
				pregenText: pregen.text,
			})
		) {
			return;
		}
		armingRef.current = true;
		const roundId = state.roundId;
		const { text, twistIds, ms } = pregen;
		void (async () => {
			try {
				await store.armProgram(text, { twistIds });
				setArmedRoundId(roundId);
				setLastGeneration({ source: "generated", ms });
				setStreamHidden(false);
				setPregen(IDLE_PREGEN);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				setPregen({ status: "failed", text: "", twistIds: [], error: message, ms: null, forRoundId: null });
			} finally {
				armingRef.current = false;
			}
		})();
	}, [effectiveArmedRoundId, pregen, state.phase, state.roundId, store]);

	useEffect(
		() => () => {
			abortRef.current?.abort();
			pregenAbortRef.current?.abort();
		},
		[],
	);

	async function armDemoShow() {
		if (generating || pregenGenerating || !canArmDemoShow(state.phase)) return;
		setDemoError(null);
		try {
			if (state.roomCode) {
				// Synced room: persist the curated fixture so twist voting works
				// without inference. It stays labelled demo-fixture everywhere.
				await store.armProgram(SHOWRUNNER_PROGRAM, { twistIds: DEMO_TWIST_IDS });
			} else {
				store.setProgram(SHOWRUNNER_PROGRAM, { status: "fixture", twistIds: DEMO_TWIST_IDS });
			}
			setArmedRoundId(state.roundId);
			setLastGeneration({ source: "demo", ms: null });
			setStreamHidden(true);
			setPregen(IDLE_PREGEN);
		} catch (error) {
			setDemoError(error instanceof Error ? error.message : String(error));
		}
	}

	const statusCopy = generating
		? "Streaming OpenUI through the server proxy…"
		: pregenGenerating
			? "Pre-generating the next show in the background…"
			: lastGeneration?.source === "demo" || (source === "demo-fixture" && !lastGeneration)
				? state.roomCode
					? "Curated demo show armed (persisted — not live generation)"
					: "Curated demo ShowScript loaded (fixture — not live generation)"
				: lastGeneration?.source === "generated"
					? `Live generation armed${secondsLabel(lastGeneration.ms)} · OpenUI parser + game contract validated`
					: source === "generated"
						? "Generated program armed"
						: "Fixture fallback armed";
	const showPregenPreview = pregenGenerating || pregen.status === "ready";
	const showStream = generating || (lastGeneration?.source === "generated" && !streamHidden);

	return (
		<section className="sr-generator" aria-label="OpenUI program generation">
			<div className="sr-generator__copy">
				<strong>SHOWRUNNER CONTROL</strong>
				<span>{statusCopy}</span>
			</div>
			<form onSubmit={submit}>
				<fieldset className="sr-generator__chips" aria-label="Brief presets">
					{BRIEF_PRESETS.map((preset) => (
						<button
							key={preset.label}
							type="button"
							className="sr-chip"
							disabled={generating}
							onClick={() => setBrief(preset.brief)}
						>
							{preset.label}
						</button>
					))}
				</fieldset>
				<label>
					Party brief
					<textarea value={brief} onChange={(event) => setBrief(event.target.value)} rows={2} maxLength={280} disabled={generating} />
				</label>
				<label>
					Chaos · {chaosWord(chaos)} {chaos}
					<input
						type="range"
						min={1}
						max={10}
						step={1}
						value={chaos}
						onChange={(event) => setChaos(Number(event.target.value))}
						disabled={generating}
					/>
				</label>
				{generating ? (
					<button type="button" onClick={() => abortRef.current?.abort()}>Cancel</button>
				) : (
					<button type="submit" disabled={locked || pregenGenerating || brief.trim().length < 3}>Generate show</button>
				)}
			</form>
			<div className="sr-generator__actions">
				<label className="sr-generator__autopregen">
					<input
						type="checkbox"
						checked={autoPregen}
						onChange={(event) => setAutoPregen(event.target.checked)}
						disabled={generating || pregenGenerating}
					/>
					Auto-pregenerate next show during the pitch
				</label>
				{locked && pregen.status !== "ready" ? (
					pregenGenerating ? (
						<button type="button" onClick={() => pregenAbortRef.current?.abort()}>Cancel pre-generation</button>
					) : (
						<button type="button" disabled={generating} onClick={() => void startPregen()}>Pre-generate next show</button>
					)
				) : null}
				{!locked ? (
					<button
						type="button"
						disabled={generating || pregenGenerating || isDemoFixtureProgram(state.program)}
						onClick={() => void armDemoShow()}
					>
						Arm curated demo show
					</button>
				) : null}
			</div>
			{locked ? <p>Finish or advance the current seller before regenerating. The next show can be pre-generated now.</p> : null}
			{pregen.status === "ready" ? (
				<p>Next show ready{secondsLabel(pregen.ms)} — it arms automatically when the next seller is ready.</p>
			) : null}
			{pregen.error ? <p role="alert">Pre-generation failed: {pregen.error}. The current show is unaffected.</p> : null}
			{demoError ? <p role="alert">Could not arm the demo show: {demoError}</p> : null}
			{state.programError ? <p role="alert">Generation failed: {state.programError}. The previous program remains armed.</p> : null}
			{showStream ? (
				<section className="sr-generator__stream" aria-label="Live OpenUI Lang stream" data-live={generating ? "true" : "false"}>
					<div className="sr-generator__streamhead">
						<strong>{generating ? "LIVE OPENUI LANG STREAM" : "GENERATED OPENUI LANG · VALIDATED"}</strong>
						{generating ? null : (
							<button type="button" onClick={() => setStreamHidden(true)}>Hide</button>
						)}
					</div>
					<pre>{state.program}</pre>
				</section>
			) : null}
			{showPregenPreview ? (
				<details className="sr-generator__pregen" open={pregenGenerating}>
					<summary>{pregenGenerating ? "Streaming next ShowScript…" : "Next ShowScript (pre-generated)"}</summary>
					<pre>{pregen.text}</pre>
				</details>
			) : null}
		</section>
	);
}
