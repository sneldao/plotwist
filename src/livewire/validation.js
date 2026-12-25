export const LIVEWIRE_EVIDENCE_SCHEMA = "plotwist-livewire-evidence/v1";

function finiteNumber(value) {
	return Number.isFinite(value) ? value : null;
}

function round1(value) {
	return Number.isFinite(value) ? Math.round(value * 10) / 10 : null;
}

function round2(value) {
	return Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
}

function sortedNumbers(values) {
	return values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
}

function percentile(values, fraction) {
	const sorted = sortedNumbers(values);
	if (!sorted.length) return null;
	const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * fraction) - 1));
	return sorted[index];
}

function distribution(values) {
	const sorted = sortedNumbers(values);
	if (!sorted.length) {
		return { count: 0, min: null, median: null, p90: null, max: null, mean: null };
	}
	const sum = sorted.reduce((total, value) => total + value, 0);
	return {
		count: sorted.length,
		min: round1(sorted[0]),
		median: round1(percentile(sorted, 0.5)),
		p90: round1(percentile(sorted, 0.9)),
		max: round1(sorted[sorted.length - 1]),
		mean: round1(sum / sorted.length),
	};
}

function present(sample, key) {
	return Object.hasOwn(sample, key) && sample[key] !== undefined;
}

function cloneJson(value) {
	return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

export function createLivewireValidationRecorder({
	scenario = "unlabelled-live-capture",
	mode = "live",
	startedAt = 0,
	maxSamples = 12000,
	maxSnapshots = 12000,
} = {}) {
	const samples = [];
	const snapshots = [];
	const validationEvents = [];
	const sessionEvents = [];
	let truncatedSamples = 0;
	let truncatedSnapshots = 0;

	function noteSample(sample) {
		if (!sample || typeof sample !== "object") return;
		if (samples.length >= maxSamples) {
			truncatedSamples += 1;
			return;
		}
		const measuredAt = finiteNumber(sample.measuredAt);
		const measuredCallbackAt = finiteNumber(sample.measuredCallbackAt);
		const at = finiteNumber(sample.at);
		samples.push({
			at,
			measuredAt,
			measuredCallbackAt,
			transportLagMs: at !== null && measuredAt !== null ? round1(at - measuredAt) : null,
			callbackLagMs: at !== null && measuredCallbackAt !== null ? round1(at - measuredCallbackAt) : null,
			talkingPresent: present(sample, "talking"),
			talking: typeof sample.talking === "boolean" ? sample.talking : null,
			happyPresent: present(sample, "happy"),
			happy: finiteNumber(sample.happy),
			signal: typeof sample.signal === "string" ? sample.signal : null,
			talkingStable: typeof sample.talkingStable === "boolean" ? sample.talkingStable : null,
			expressionStable: typeof sample.expressionStable === "boolean" ? sample.expressionStable : null,
		});
	}

	function noteSnapshot(snapshot, at = null) {
		if (!snapshot || typeof snapshot !== "object") return;
		if (snapshots.length >= maxSnapshots) {
			truncatedSnapshots += 1;
			return;
		}
		snapshots.push({
			at: finiteNumber(at),
			signal: snapshot.signal,
			talking: snapshot.talking,
			happy: finiteNumber(snapshot.happy),
			deadAir: snapshot.deadAir === true,
			activeCharge: snapshot.activeCharge === true,
			warmth: finiteNumber(snapshot.warmth),
			peakWarmth: finiteNumber(snapshot.peakWarmth),
			deadAirCount: finiteNumber(snapshot.deadAirCount),
			longestDeadAirMs: finiteNumber(snapshot.longestDeadAirMs),
			unlockedCount: Array.isArray(snapshot.unlockedCards) ? snapshot.unlockedCards.length : 0,
			brightIdeaUnlocked: snapshot.brightIdeaUnlocked === true,
			scoringActive: snapshot.scoringActive !== false,
		});
	}

	function noteValidation(event, at = null) {
		if (!event || typeof event !== "object") return;
		validationEvents.push({ at: finiteNumber(at), ...cloneJson(event) });
	}

	function noteEvent(type, at = null, detail = {}) {
		if (!type) return;
		sessionEvents.push({ type, at: finiteNumber(at), ...cloneJson(detail) });
	}

	function report(endedAt = null, { includeSamples = true, includeSnapshots = true } = {}) {
		return analyzeLivewireValidation({
			schema: LIVEWIRE_EVIDENCE_SCHEMA,
			scenario,
			mode,
			startedAt: finiteNumber(startedAt),
			endedAt: finiteNumber(endedAt),
			samples,
			snapshots,
			validationEvents,
			sessionEvents,
			truncatedSamples,
			truncatedSnapshots,
			privacy: {
				containsVideo: false,
				containsAudio: false,
				containsImages: false,
				containsLandmarks: false,
				containsVitals: false,
				operatorExported: true,
			},
		}, { includeSamples, includeSnapshots });
	}

	return { noteSample, noteSnapshot, noteValidation, noteEvent, report };
}

export function analyzeLivewireValidation(recording, { includeSamples = true, includeSnapshots = true } = {}) {
	const sourceSamples = Array.isArray(recording?.samples) ? recording.samples : [];
	const sourceSnapshots = Array.isArray(recording?.snapshots) ? recording.snapshots : [];
	const validationEvents = Array.isArray(recording?.validationEvents) ? recording.validationEvents : [];
	const sessionEvents = Array.isArray(recording?.sessionEvents) ? recording.sessionEvents : [];
	const ats = sourceSamples.map((sample) => sample.at).filter((value) => Number.isFinite(value));
	const startedAt = Number.isFinite(recording?.startedAt) ? recording.startedAt : ats[0] ?? null;
	const derivedEnd = ats.length ? ats[ats.length - 1] : startedAt;
	const endedAt = Number.isFinite(recording?.endedAt) ? recording.endedAt : derivedEnd;
	const durationMs = Number.isFinite(startedAt) && Number.isFinite(endedAt) ? Math.max(0, endedAt - startedAt) : null;

	const gaps = [];
	let outOfOrderCount = 0;
	for (let index = 1; index < sourceSamples.length; index += 1) {
		const before = sourceSamples[index - 1].at;
		const after = sourceSamples[index].at;
		if (!Number.isFinite(before) || !Number.isFinite(after)) continue;
		if (after < before) outOfOrderCount += 1;
		else gaps.push(after - before);
	}

	const talkingKnown = sourceSamples.filter((sample) => sample.talkingPresent && typeof sample.talking === "boolean");
	const talkingTrue = talkingKnown.filter((sample) => sample.talking === true).length;
	const happyKnown = sourceSamples.filter((sample) => sample.happyPresent && Number.isFinite(sample.happy));
	const talkingStableKnown = sourceSamples.filter((sample) => typeof sample.talkingStable === "boolean");
	const expressionStableKnown = sourceSamples.filter((sample) => typeof sample.expressionStable === "boolean");
	const transportLags = sourceSamples.map((sample) => sample.transportLagMs).filter((value) => Number.isFinite(value));
	const callbackLags = sourceSamples.map((sample) => sample.callbackLagMs).filter((value) => Number.isFinite(value));
	const negativeTransportLagCount = transportLags.filter((value) => value < 0).length;
	const missingTalkingCount = sourceSamples.filter((sample) => !sample.talkingPresent).length;
	const missingHappyCount = sourceSamples.filter((sample) => !sample.happyPresent).length;
	const longGaps = gaps.filter((gap) => gap > 1000).length;

	let talkingTransitions = 0;
	let previousTalking = null;
	for (const sample of talkingKnown) {
		if (previousTalking !== null && sample.talking !== previousTalking) talkingTransitions += 1;
		previousTalking = sample.talking;
	}

	const finalSnapshot = sourceSnapshots.at(-1) ?? null;
	const firstSnapshot = sourceSnapshots[0] ?? null;
	const validationCounts = {};
	for (const event of validationEvents) {
		const key = String(event.code ?? "unknown");
		validationCounts[key] = (validationCounts[key] ?? 0) + 1;
	}

	const warnings = [];
	if (!sourceSamples.length) warnings.push("no-samples");
	if (outOfOrderCount) warnings.push("out-of-order-samples");
	if (negativeTransportLagCount) warnings.push("negative-measurement-lag");
	if (longGaps) warnings.push("input-gaps-over-1s");
	if (missingTalkingCount) warnings.push("packets-missing-talking-channel");
	if (missingHappyCount) warnings.push("packets-missing-expression-channel");
	if (recording?.truncatedSamples) warnings.push("sample-log-truncated");
	if (recording?.truncatedSnapshots) warnings.push("snapshot-log-truncated");

	const report = {
		schema: recording?.schema ?? LIVEWIRE_EVIDENCE_SCHEMA,
		scenario: recording?.scenario ?? "unlabelled-live-capture",
		mode: recording?.mode ?? "live",
		startedAt,
		endedAt,
		durationMs: round1(durationMs),
		privacy: recording?.privacy ?? {
			containsVideo: false,
			containsAudio: false,
			containsImages: false,
			containsLandmarks: false,
			containsVitals: false,
			operatorExported: true,
		},
		input: {
			sampleCount: sourceSamples.length,
			sampleRateHz: durationMs ? round2((sourceSamples.length / durationMs) * 1000) : null,
			talkingKnownCount: talkingKnown.length,
			talkingTrueCount: talkingTrue,
			talkingChannelCoverage: sourceSamples.length ? round2(talkingKnown.length / sourceSamples.length) : null,
			talkingCoverage: talkingKnown.length ? round2(talkingTrue / talkingKnown.length) : null,
			talkingTransitions,
			happyKnownCount: happyKnown.length,
			happyCoverage: sourceSamples.length ? round2(happyKnown.length / sourceSamples.length) : null,
			talkingStableCoverage: talkingStableKnown.length
				? round2(talkingStableKnown.filter((sample) => sample.talkingStable).length / talkingStableKnown.length)
				: null,
			expressionStableCoverage: expressionStableKnown.length
				? round2(expressionStableKnown.filter((sample) => sample.expressionStable).length / expressionStableKnown.length)
				: null,
			gapMs: distribution(gaps),
			transportLagMs: distribution(transportLags),
			callbackLagMs: distribution(callbackLags),
			outOfOrderCount,
			negativeTransportLagCount,
			missingTalkingCount,
			missingHappyCount,
			inputGapsOver1s: longGaps,
		},
		smartSpectraValidation: {
			eventCount: validationEvents.length,
			byCode: validationCounts,
		},
		outcome: {
			firstSnapshot,
			finalSnapshot,
			peakWarmth: finalSnapshot?.peakWarmth ?? null,
			deadAirCount: finalSnapshot?.deadAirCount ?? null,
			longestDeadAirMs: finalSnapshot?.longestDeadAirMs ?? null,
			unlockedCount: finalSnapshot?.unlockedCount ?? null,
			brightIdeaUnlocked: finalSnapshot?.brightIdeaUnlocked ?? null,
		},
		sessionEventCount: sessionEvents.length,
		warnings,
	};
	if (includeSamples) report.samples = cloneJson(sourceSamples);
	if (includeSnapshots) report.snapshots = cloneJson(sourceSnapshots);
	if (validationEvents.length) report.validationEvents = cloneJson(validationEvents);
	if (sessionEvents.length) report.sessionEvents = cloneJson(sessionEvents);
	return report;
}
