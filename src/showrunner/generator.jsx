import { useRef, useState } from "react";
import { extractTwistIds } from "./gateway-client.js";
import { generateShowrunnerProgram } from "./generate.js";
import { SHOWRUNNER_PROGRAM } from "./program.js";
import { useStoreSnapshot } from "./react-shared.jsx";
import { inspectShowrunnerProgram } from "./validate.js";

export function ProgramGenerator({ store }) {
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
			await store.armProgram(result.text, { twistIds: inspection.twistIds });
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
				<span>{generating ? "Streaming OpenUI through the server proxy…" : state.programStatus === "generated" ? "Generated program armed" : "Fixture fallback armed"}</span>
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
