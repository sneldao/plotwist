import assert from "node:assert/strict";
import test from "node:test";
import { createLivewireController } from "../src/livewire/controller.js";
import { LIVEWIRE_VALIDATION_SCENARIOS, runLivewireValidationScenario } from "../src/livewire/scenarios.js";
import { analyzeLivewireValidation, createLivewireValidationRecorder } from "../src/livewire/validation.js";

test("deterministic validation matrix covers the promised reducer behaviors", () => {
	assert.equal(LIVEWIRE_VALIDATION_SCENARIOS.length, 10);
	for (const scenario of LIVEWIRE_VALIDATION_SCENARIOS) {
		const result = runLivewireValidationScenario(scenario);
		assert.equal(result.passed, true, `${scenario.id}: ${JSON.stringify(result.checks.filter((check) => !check.pass))}`);
	}
});

test("validation recorder summarizes coverage, latency, gaps and privacy shape", () => {
	const recorder = createLivewireValidationRecorder({ scenario: "unit-fixture", mode: "live", startedAt: 1000 });
	recorder.noteSample({
		at: 1000,
		measuredAt: 940,
		measuredCallbackAt: 990,
		talking: true,
		happy: 0.82,
		signal: "ok",
		talkingStable: true,
		expressionStable: true,
	});
	recorder.noteSample({ at: 1120, measuredAt: 1070, talking: false, signal: "ok", talkingStable: false });
	recorder.noteSample({ at: 1800, measuredAt: 1900, talking: true, happy: 0.7, signal: "ok" });
	recorder.noteSnapshot({ signal: "ok", warmth: 4, peakWarmth: 4, deadAirCount: 0, longestDeadAirMs: 0, unlockedCards: [] }, 1800);
	recorder.noteValidation({ code: 0, hint: "OK" }, 1000);
	const report = recorder.report(2000);
	assert.equal(report.schema, "plotwist-livewire-evidence/v1");
	assert.equal(report.durationMs, 1000);
	assert.equal(report.input.sampleCount, 3);
	assert.equal(report.input.talkingChannelCoverage, 1);
	assert.equal(report.input.talkingCoverage, 0.67);
	assert.equal(report.input.happyCoverage, 0.67);
	assert.equal(report.input.transportLagMs.count, 3);
	assert.equal(report.input.negativeTransportLagCount, 1);
	assert.equal(report.input.inputGapsOver1s, 0);
	assert.equal(report.outcome.finalSnapshot.warmth, 4);
	assert.equal(report.smartSpectraValidation.byCode["0"], 1);
	assert.equal(report.privacy.containsVideo, false);
	assert.equal(report.privacy.containsLandmarks, false);
	assert.ok(report.warnings.includes("negative-measurement-lag"));
	assert.ok(Array.isArray(report.samples));
});

test("analysis separates missing channels from measured false values", () => {
	const report = analyzeLivewireValidation({
		startedAt: 0,
		endedAt: 1000,
		samples: [
			{ at: 0, talkingPresent: true, talking: false, happyPresent: false, happy: null },
			{ at: 100, talkingPresent: false, talking: null, happyPresent: true, happy: 0.4 },
		],
	});
	assert.equal(report.input.talkingKnownCount, 1);
	assert.equal(report.input.talkingChannelCoverage, 0.5);
	assert.equal(report.input.talkingCoverage, 0);
	assert.equal(report.input.missingTalkingCount, 1);
	assert.equal(report.input.missingHappyCount, 1);
	assert.ok(report.warnings.includes("packets-missing-talking-channel"));
	assert.ok(report.warnings.includes("packets-missing-expression-channel"));
});

test("controller records an exportable metrics-only evidence report without changing source behavior", async () => {
	let callbacks;
	const source = {
		mode: "live",
		start(nextCallbacks) {
			callbacks = nextCallbacks;
		},
		async stop() {},
	};
	let now = 1000;
	const controller = createLivewireController({ now: () => now });
	await controller.start(source);
	callbacks.validation({ code: 0, hint: "OK" });
	callbacks.emit({ at: now, measuredAt: now - 40, talking: true, happy: 0.8, signal: "ok" });
	now += 100;
	callbacks.emit({ at: now, measuredAt: now - 45, talking: true, happy: 0.8, signal: "ok" });
	await controller.stop();
	const report = controller.validationReport();
	assert.equal(report.input.sampleCount, 2);
	assert.equal(report.input.transportLagMs.count, 2);
	assert.equal(report.outcome.finalSnapshot.warmth, 1);
	assert.ok(report.sessionEvents.some((event) => event.type === "session-start"));
	assert.ok(report.sessionEvents.some((event) => event.type === "session-stop"));
	assert.equal(report.privacy.containsVideo, false);
});
