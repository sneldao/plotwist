import { createLivewireMachine } from "./machine.js";

function inputStep(durationMs, sample, label) {
	return { type: "input", durationMs, sample, ...(label ? { label } : {}) };
}

function tickStep(durationMs, label) {
	return { type: "tick", durationMs, ...(label ? { label } : {}) };
}

function controlStep(control, label) {
	return { type: "control", control, ...(label ? { label } : {}) };
}

function metric(result, id) {
	if (id in result.final) return result.final[id];
	if (id in result.derived) return result.derived[id];
	return undefined;
}

function checkExpectation(result, expectation) {
	const actual = metric(result, expectation.metric);
	let pass = false;
	if (expectation.op === "eq") pass = actual === expectation.value;
	if (expectation.op === "min") pass = Number.isFinite(actual) && actual >= expectation.value;
	if (expectation.op === "max") pass = Number.isFinite(actual) && actual <= expectation.value;
	if (expectation.op === "within") pass = Number.isFinite(actual) && Math.abs(actual - expectation.value) <= expectation.tolerance;
	return {
		...expectation,
		actual: actual === undefined ? null : actual,
		pass,
	};
}

function eventOfType(events, type) {
	return events.find((event) => event.type === type) ?? null;
}

export const LIVEWIRE_VALIDATION_SCENARIOS = Object.freeze([
	Object.freeze({
		id: "continuous-warm-talking",
		title: "Continuous warm talking charges the lamp",
		evidenceClass: "deterministic reducer input — not camera evidence",
		summary: "Thirty seconds of talking with warm expression should reach full charge, unlock all three secrets, and produce no dead air.",
		steps: Object.freeze([inputStep(30000, { talking: true, happy: 0.82 })]),
		expectations: Object.freeze([
			Object.freeze({ metric: "peakWarmth", op: "eq", value: 100 }),
			Object.freeze({ metric: "finalWarmth", op: "eq", value: 100 }),
			Object.freeze({ metric: "deadAirCount", op: "eq", value: 0 }),
			Object.freeze({ metric: "unlockedCount", op: "eq", value: 3 }),
			Object.freeze({ metric: "brightIdeaUnlocked", op: "eq", value: true }),
			Object.freeze({ metric: "activeChargeSeen", op: "eq", value: true }),
		]),
	}),
	Object.freeze({
		id: "continuous-neutral-speech",
		title: "Continuous neutral speech does not charge",
		evidenceClass: "deterministic reducer input — not camera evidence",
		summary: "Talking alone keeps the input alive but must not fabricate warmth when expression stays neutral.",
		steps: Object.freeze([inputStep(30000, { talking: true, happy: 0.2 })]),
		expectations: Object.freeze([
			Object.freeze({ metric: "peakWarmth", op: "eq", value: 0 }),
			Object.freeze({ metric: "finalWarmth", op: "eq", value: 0 }),
			Object.freeze({ metric: "activeChargeSeen", op: "eq", value: false }),
			Object.freeze({ metric: "unlockedCount", op: "eq", value: 0 }),
		]),
	}),
	Object.freeze({
		id: "natural-two-second-pause",
		title: "A natural two-second pause stays inside the grace window",
		evidenceClass: "deterministic reducer input — not camera evidence",
		summary: "A conversational pause shorter than 2.5 seconds should not count as dead air or collapse the performance.",
		steps: Object.freeze([
			inputStep(4000, { talking: true, happy: 0.82 }),
			inputStep(2000, { talking: false, happy: 0.2 }, "natural pause"),
			inputStep(2000, { talking: true, happy: 0.82 }),
		]),
		expectations: Object.freeze([
			Object.freeze({ metric: "deadAirSeen", op: "eq", value: false }),
			Object.freeze({ metric: "deadAirCount", op: "eq", value: 0 }),
			Object.freeze({ metric: "finalWarmth", op: "min", value: 50 }),
			Object.freeze({ metric: "activeChargeSeen", op: "eq", value: true }),
		]),
	}),
	Object.freeze({
		id: "deliberate-five-second-silence",
		title: "Deliberate five-second silence crosses dead air after grace",
		evidenceClass: "deterministic reducer input — not camera evidence",
		summary: "Silence should become dead air only after the 2.5 second grace window, then drain warmth while it continues.",
		steps: Object.freeze([
			inputStep(4000, { talking: true, happy: 0.82 }),
			inputStep(5000, { talking: false, happy: 0.2 }, "deliberate silence"),
		]),
		expectations: Object.freeze([
			Object.freeze({ metric: "deadAirSeen", op: "eq", value: true }),
			Object.freeze({ metric: "firstDeadAirMs", op: "within", value: 6500, tolerance: 120 }),
			Object.freeze({ metric: "deadAirCount", op: "eq", value: 1 }),
			Object.freeze({ metric: "longestDeadAirMs", op: "within", value: 2500, tolerance: 120 }),
			Object.freeze({ metric: "finalWarmth", op: "max", value: 2 }),
		]),
	}),
	Object.freeze({
		id: "sustained-smile-without-speech",
		title: "A smile without speech cannot charge the lamp",
		evidenceClass: "deterministic reducer input — not camera evidence",
		summary: "Expression is a modifier, not a substitute for performance: silence still becomes dead air even with a warm face.",
		steps: Object.freeze([inputStep(8000, { talking: false, happy: 0.9 })]),
		expectations: Object.freeze([
			Object.freeze({ metric: "activeChargeSeen", op: "eq", value: false }),
			Object.freeze({ metric: "deadAirSeen", op: "eq", value: true }),
			Object.freeze({ metric: "peakWarmth", op: "eq", value: 0 }),
			Object.freeze({ metric: "unlockedCount", op: "eq", value: 0 }),
		]),
	}),
	Object.freeze({
		id: "expression-packets-drop-out",
		title: "Missing expression packets retain the last measured channel",
		evidenceClass: "deterministic reducer input — not camera evidence",
		summary: "SmartSpectra packets can carry one face channel without the other. Missing expression data must not overwrite the last measured state with null.",
		steps: Object.freeze([
			inputStep(2000, { talking: true, happy: 0.82 }),
			inputStep(5000, { talking: true }, "expression channel absent"),
		]),
		expectations: Object.freeze([
			Object.freeze({ metric: "activeChargeSeen", op: "eq", value: true }),
			Object.freeze({ metric: "finalWarmth", op: "min", value: 60 }),
			Object.freeze({ metric: "deadAirCount", op: "eq", value: 0 }),
		]),
	}),
	Object.freeze({
		id: "face-leaves-frame-stale-input",
		title: "When the face leaves frame, stale input is lost rather than scored",
		evidenceClass: "deterministic reducer input — not camera evidence",
		summary: "If packets stop arriving, the freshness timer marks the signal lost, freezes scoring, and recovers only when fresh input returns.",
		steps: Object.freeze([
			inputStep(2000, { talking: true, happy: 0.82 }),
			tickStep(2000, "camera input absent"),
			inputStep(1000, { talking: true, happy: 0.82 }, "fresh input returns"),
		]),
		expectations: Object.freeze([
			Object.freeze({ metric: "lostSignalSeen", op: "eq", value: true }),
			Object.freeze({ metric: "recoveredSignalSeen", op: "eq", value: true }),
			Object.freeze({ metric: "warmthFrozenWhileLost", op: "eq", value: true }),
			Object.freeze({ metric: "finalSignal", op: "eq", value: "ok" }),
		]),
	}),
	Object.freeze({
		id: "degraded-low-light-freezes-scoring",
		title: "Degraded framing/low light freezes scoring instead of guessing",
		evidenceClass: "deterministic reducer input — not camera evidence",
		summary: "A degraded validation state should neither charge nor drain the lamp; scoring resumes only when the signal is OK again.",
		steps: Object.freeze([
			inputStep(2000, { talking: true, happy: 0.82 }),
			inputStep(2000, { talking: true, happy: 0.82, signal: "degraded" }, "degraded framing"),
			inputStep(1000, { talking: true, happy: 0.82, signal: "ok" }, "signal recovered"),
		]),
		expectations: Object.freeze([
			Object.freeze({ metric: "degradedSignalSeen", op: "eq", value: true }),
			Object.freeze({ metric: "warmthFrozenWhileDegraded", op: "eq", value: true }),
			Object.freeze({ metric: "finalWarmth", op: "min", value: 25 }),
		]),
	}),
	Object.freeze({
		id: "prearmed-camera-does-not-score",
		title: "Camera warmup before the pitch does not score",
		evidenceClass: "deterministic reducer input — not camera evidence",
		summary: "The seller can be framed before the clock starts without banking warmth or accumulating dead air.",
		steps: Object.freeze([
			controlStep("pauseScoring"),
			inputStep(3000, { talking: true, happy: 0.82 }, "framing before pitch"),
			controlStep("resumeScoring", "pitch starts"),
			inputStep(2000, { talking: true, happy: 0.82 }),
		]),
		expectations: Object.freeze([
			Object.freeze({ metric: "warmthFrozenWhilePaused", op: "eq", value: true }),
			Object.freeze({ metric: "finalWarmth", op: "min", value: 15 }),
			Object.freeze({ metric: "deadAirCount", op: "eq", value: 0 }),
		]),
	}),
	Object.freeze({
		id: "pitch-end-freezes-the-receipt",
		title: "End of pitch freezes the receipt",
		evidenceClass: "deterministic reducer input — not camera evidence",
		summary: "When scoring is disarmed, continued camera input may update status but cannot change the pitch outcome.",
		steps: Object.freeze([
			inputStep(3000, { talking: true, happy: 0.82 }),
			controlStep("pauseScoring", "pitch ends"),
			inputStep(3000, { talking: true, happy: 0.82 }, "post-pitch camera still live"),
		]),
		expectations: Object.freeze([
			Object.freeze({ metric: "warmthFrozenWhilePaused", op: "eq", value: true }),
			Object.freeze({ metric: "activeChargeSeen", op: "eq", value: true }),
			Object.freeze({ metric: "finalActiveCharge", op: "eq", value: false }),
		]),
	}),
]);

export function runLivewireValidationScenario(scenario, { stepMs = 100 } = {}) {
	const machine = createLivewireMachine();
	const timeline = [];
	const events = [];
	let at = 0;
	let previous = machine.snapshot();
	let lastInputAt = null;
	let lastStepLabel = null;

	function note(type, snap, detail = {}) {
		events.push({
			type,
			at,
			warmth: snap.warmth,
			label: lastStepLabel,
			...detail,
		});
	}

	function observe(snap) {
		if (!previous.activeCharge && snap.activeCharge) note("active-charge-start", snap);
		if (previous.activeCharge && !snap.activeCharge) note("active-charge-stop", snap);
		if (!previous.deadAir && snap.deadAir) note("dead-air-start", snap);
		if (previous.deadAir && !snap.deadAir) note("dead-air-stop", snap);
		if (previous.signal !== snap.signal) {
			note("signal-change", snap, { from: previous.signal, to: snap.signal });
		}
		const previousIds = new Set(previous.unlockedCards.map((card) => card.id));
		for (const card of snap.unlockedCards) {
			if (!previousIds.has(card.id)) note("secret-unlocked", snap, { cardId: card.id, title: card.title });
		}
		if (!previous.brightIdeaUnlocked && snap.brightIdeaUnlocked) note("bright-idea-unlocked", snap);
		timeline.push({
			at,
			label: lastStepLabel,
			signal: snap.signal,
			talking: snap.talking,
			happy: snap.happy,
			activeCharge: snap.activeCharge,
			deadAir: snap.deadAir,
			warmth: snap.warmth,
			peakWarmth: snap.peakWarmth,
			deadAirCount: snap.deadAirCount,
			longestDeadAirMs: snap.longestDeadAirMs,
			unlockedCount: snap.unlockedCards.length,
			scoringActive: snap.scoringActive,
		});
		previous = snap;
	}

	function applyInput(sample) {
		lastInputAt = at;
		observe(machine.input({ at, ...sample }));
	}

	for (const step of scenario.steps) {
		lastStepLabel = step.label ?? null;
		if (step.type === "input") {
			const start = at;
			for (let offset = 0; offset < step.durationMs; offset += stepMs) {
				at = start + offset;
				applyInput(step.sample);
			}
			at = start + step.durationMs;
			continue;
		}
		if (step.type === "tick") {
			const start = at;
			for (let offset = 0; offset < step.durationMs; offset += stepMs) {
				at = start + offset;
				observe(machine.tick(at));
			}
			at = start + step.durationMs;
			continue;
		}
		if (step.type === "control") {
			const before = machine.snapshot();
			let snap = before;
			if (step.control === "pauseScoring") snap = machine.setScoringActive(false, at);
			if (step.control === "resumeScoring") snap = machine.setScoringActive(true, at);
			if (before.scoringActive !== snap.scoringActive) {
				note(step.control === "pauseScoring" ? "scoring-paused" : "scoring-resumed", snap);
			}
			previous = snap;
		}
	}

	const final = machine.snapshot();
	const firstDeadAir = eventOfType(events, "dead-air-start");
	const firstActiveCharge = eventOfType(events, "active-charge-start");
	const lostEvent = events.find((event) => event.type === "signal-change" && event.to === "lost");
	const recoveryAfterLoss = lostEvent
		? events.find((event) => event.type === "signal-change" && event.at > lostEvent.at && event.to === "ok")
		: null;
	const degradedEvent = events.find((event) => event.type === "signal-change" && event.to === "degraded");
	const degradedRecovery = degradedEvent
		? events.find((event) => event.type === "signal-change" && event.at > degradedEvent.at && event.to === "ok")
		: null;
	const pauseEvent = eventOfType(events, "scoring-paused");
	const resumeEvent = eventOfType(events, "scoring-resumed");
	const pauseEnd = resumeEvent ?? (pauseEvent ? { warmth: final.warmth } : null);

	const result = {
		id: scenario.id,
		title: scenario.title,
		evidenceClass: scenario.evidenceClass,
		summary: scenario.summary,
		stepMs,
		durationMs: at,
		lastInputAt,
		final: {
			signal: final.signal,
			finalWarmth: final.warmth,
			peakWarmth: final.peakWarmth,
			deadAirCount: final.deadAirCount,
			longestDeadAirMs: final.longestDeadAirMs,
			unlockedCount: final.unlockedCards.length,
			brightIdeaUnlocked: final.brightIdeaUnlocked,
			finalActiveCharge: final.activeCharge,
			finalSignal: final.signal,
		},
		derived: {
			activeChargeSeen: firstActiveCharge !== null,
			deadAirSeen: firstDeadAir !== null,
			firstActiveChargeMs: firstActiveCharge?.at ?? null,
			firstDeadAirMs: firstDeadAir?.at ?? null,
			lostSignalSeen: lostEvent != null,
			recoveredSignalSeen: recoveryAfterLoss != null,
			degradedSignalSeen: degradedEvent != null,
			warmthFrozenWhileLost: lostEvent == null ? false : timeline
				.filter((entry) => entry.at >= lostEvent.at && entry.at <= (recoveryAfterLoss?.at ?? at))
				.every((entry) => entry.warmth === lostEvent.warmth),
			warmthFrozenWhileDegraded: degradedEvent == null || degradedRecovery == null ? false : timeline
				.filter((entry) => entry.at >= degradedEvent.at && entry.at <= degradedRecovery.at)
				.every((entry) => entry.warmth === degradedEvent.warmth),
			warmthFrozenWhilePaused: pauseEvent == null || pauseEnd == null ? false : pauseEvent.warmth === pauseEnd.warmth,
		},
		events,
		timeline,
	};
	result.checks = scenario.expectations.map((expectation) => checkExpectation(result, expectation));
	result.passed = result.checks.every((check) => check.pass);
	return result;
}
