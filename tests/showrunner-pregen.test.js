import assert from "node:assert/strict";
import test from "node:test";
import {
	canArmDemoShow,
	isDemoFixtureProgram,
	pregenReadyToArm,
	programSource,
	shouldAutoPregenerate,
} from "../src/showrunner/pregen.js";
import { SHOWRUNNER_PROGRAM } from "../src/showrunner/program.js";

test("curated fixture is recognised and never labelled live-generated", () => {
	assert.equal(isDemoFixtureProgram(SHOWRUNNER_PROGRAM), true);
	assert.equal(isDemoFixtureProgram(`\n${SHOWRUNNER_PROGRAM}  `), true);
	assert.equal(isDemoFixtureProgram("root = ShowScript()"), false);
	assert.equal(isDemoFixtureProgram(null), false);
	assert.equal(programSource({ program: SHOWRUNNER_PROGRAM, programStatus: "generated" }), "demo-fixture");
	assert.equal(programSource({ program: "root = Other()", programStatus: "generated" }), "generated");
	assert.equal(programSource({ program: "root = Other()", programStatus: "generating" }), "generating");
	assert.equal(programSource({ program: SHOWRUNNER_PROGRAM, programStatus: "fixture" }), "demo-fixture");
	assert.equal(programSource({ persistedSource: "generated" }), "generated");
});

test("auto-pregeneration starts once per live round after the twist reveal", () => {
	// armedRoundId mirrors the host console's effectiveArmedRoundId, which is
	// always the current round once a show is armed — auto-pregen must still
	// fire on real generated rounds.
	const base = {
		autoEnabled: true,
		phase: "live",
		twistRevealed: true,
		roundId: "pitch-2",
		armedRoundId: "pitch-2",
		pregenStatus: "idle",
		pregenForRoundId: null,
	};
	assert.equal(shouldAutoPregenerate(base), true);
	assert.equal(shouldAutoPregenerate({ ...base, twistRevealed: false }), false);
	assert.equal(shouldAutoPregenerate({ ...base, phase: "ready" }), false);
	assert.equal(shouldAutoPregenerate({ ...base, autoEnabled: false }), false);
	assert.equal(shouldAutoPregenerate({ ...base, pregenStatus: "generating" }), false);
	assert.equal(shouldAutoPregenerate({ ...base, pregenStatus: "ready" }), false);
	assert.equal(shouldAutoPregenerate({ ...base, pregenForRoundId: "pitch-2" }), false);
	// A failed attempt for this round must not loop.
	assert.equal(shouldAutoPregenerate({ ...base, pregenStatus: "failed", pregenForRoundId: "pitch-2" }), false);
	// ...but a failure from an earlier round does not block this round.
	assert.equal(shouldAutoPregenerate({ ...base, pregenStatus: "failed", pregenForRoundId: "pitch-1" }), true);
});

test("a ready pregenerated show arms only on the next ready, unarmed pitch", () => {
	const base = {
		phase: "ready",
		roundId: "pitch-2",
		armedRoundId: "pitch-1",
		pregenStatus: "ready",
		pregenText: "root = ShowScript()",
	};
	assert.equal(pregenReadyToArm(base), true);
	assert.equal(pregenReadyToArm({ ...base, phase: "live" }), false);
	assert.equal(pregenReadyToArm({ ...base, armedRoundId: "pitch-2" }), false);
	assert.equal(pregenReadyToArm({ ...base, pregenStatus: "generating" }), false);
	assert.equal(pregenReadyToArm({ ...base, pregenText: "  " }), false);
});

test("demo show can only be armed while the pitch is ready", () => {
	assert.equal(canArmDemoShow("ready"), true);
	assert.equal(canArmDemoShow("live"), false);
	assert.equal(canArmDemoShow("closed"), false);
});
