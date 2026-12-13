import { SHOWRUNNER_PROGRAM } from "./program.js";

/**
 * Pure decisions for next-show pregeneration and program provenance.
 *
 * Pregeneration streams the *next* seller's ShowScript on the host console
 * only (host-local state) while the current pitch is live. The completed
 * program is armed automatically when the next pitch becomes ready, so the
 * room never waits on inference between sellers. Nothing here touches the
 * synced store until `armProgram` is called with a validated program.
 */

export function isDemoFixtureProgram(program) {
	return typeof program === "string" && program.trim() === SHOWRUNNER_PROGRAM.trim();
}

/**
 * Honest provenance label for whatever program a surface is showing.
 * A persisted curated fixture must never be presented as live generation.
 */
export function programSource({ program, programStatus, persistedSource } = {}) {
	if (persistedSource) return persistedSource;
	if (programStatus === "generating") return "generating";
	if (isDemoFixtureProgram(program)) return "demo-fixture";
	if (programStatus === "generated") return "generated";
	return "fixture-fallback";
}

export function shouldAutoPregenerate({
	autoEnabled,
	phase,
	twistRevealed,
	roundId,
	armedRoundId,
	pregenStatus,
	pregenForRoundId,
} = {}) {
	if (!autoEnabled || !roundId) return false;
	if (phase !== "live" || twistRevealed !== true) return false;
	if (roundId === armedRoundId) return false;
	if (pregenStatus === "generating" || pregenStatus === "ready") return false;
	// One attempt per round: a failed generation must not retry-loop mid-pitch.
	if (pregenForRoundId === roundId) return false;
	return true;
}

export function pregenReadyToArm({ phase, roundId, armedRoundId, pregenStatus, pregenText } = {}) {
	return (
		phase === "ready" &&
		Boolean(roundId) &&
		roundId !== armedRoundId &&
		pregenStatus === "ready" &&
		typeof pregenText === "string" &&
		pregenText.trim().length > 0
	);
}

export function canArmDemoShow(phase) {
	return phase === "ready";
}
