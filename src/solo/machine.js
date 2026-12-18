import { SOLO_CLOSERS, SOLO_LOTS, SOLO_OPENINGS } from "./deck.js";

/**
 * Single-player reducer: one seller (the player) versus a simulated buyer.
 *
 * Pure and clock-injected like the Livewire reducer and the sales rehearsal:
 * the panel drives `tick(at, voiced)` on an interval; tests drive it with a
 * fake clock. The buyer is deterministic — conviction is derived from
 * opening card, vocal energy, pivot card, closer timing and dead-air
 * penalty, so any loss is explainable from the receipt. No randomness
 * decides the sale; randomness only deals the deck.
 */

export const PITCH_MS = 30_000;
export const REVEAL_MS = 10_000;
export const CLOSE_WINDOW_MS = 25_000;
export const DEAD_AIR_GRACE_MS = 2_000;
export const ENERGY_CAP_POINTS = 20;
export const SALE_BONUS_POINTS = 20;
const BASE_CONVICTION = 20;

function shuffled(lots, random, excludeId = null) {
	const deck = [...lots];
	for (let index = deck.length - 1; index > 0; index -= 1) {
		const swap = Math.floor(random() * (index + 1));
		[deck[index], deck[swap]] = [deck[swap], deck[index]];
	}
	if (excludeId !== null && deck.length > 1 && deck[deck.length - 1].id === excludeId) {
		[deck[0], deck[deck.length - 1]] = [deck[deck.length - 1], deck[0]];
	}
	return deck;
}

export function rankForScore(score, lots) {
	const played = Math.max(1, lots || 1);
	const average = score / played;
	if (average >= 87) return "Legend";
	if (average >= 70) return "Closer";
	if (average >= 50) return "Host";
	return "Busker";
}

export function reactionTier(conviction) {
	if (conviction >= 90) return "Hand raised — sold if the buzzer agrees";
	if (conviction >= 75) return "Wallet out";
	if (conviction >= 50) return "Leaning in";
	if (conviction >= 25) return "Arms crossed, listening";
	return "Skeptical";
}

function openingPoints(lot, choiceId) {
	if (!choiceId) return 0;
	if (choiceId === lot.openingBest) return 18;
	if (choiceId === lot.openingSecond) return 10;
	return 6;
}

function openingCardsFor(lot) {
	const subs = { flaw: lot.flaw, promise: lot.promise, demo: lot.demoLine };
	return SOLO_OPENINGS.map((card) => ({ ...card, sub: subs[card.id] ?? "" }));
}

export function createSoloGame({
	now = () => Date.now(),
	random = Math.random,
	runLength = 3,
	lots = SOLO_LOTS,
} = {}) {
	const listeners = new Set();
	let deck = shuffled(lots, random);
	let lot = deck.pop();
	let lotNumber = 1;
	let results = [];
	let runComplete = false;
	// A validated generated lot waiting to be dealt (see queueLot).
	let pendingLot = null;

	// Per-lot live state, reset by dealNext().
	let startedAt = null;
	let lastTickAt = null;
	let openingChoice = null;
	let pivotChoice = null;
	let closerChoice = null;
	let voicedMs = 0;
	let happyMs = 0;
	let deadStreakMs = 0;
	let deadExcessMs = 0;
	let deadAirCount = 0;
	let longestDeadMs = 0;
	let peakConviction = BASE_CONVICTION;
	let timeToPivotMs = null;
	let finalized = null;

	function elapsedAt(at) {
		if (startedAt === null) return 0;
		return Math.max(0, Math.min(PITCH_MS, at - startedAt));
	}

	function deadAirPenalty() {
		return Math.floor(deadExcessMs / 1000) * 2;
	}

	function energyPoints(at) {
		const elapsed = elapsedAt(at);
		if (elapsed <= 0) return 0;
		return Math.min(ENERGY_CAP_POINTS, Math.round((ENERGY_CAP_POINTS * voicedMs) / elapsed));
	}

	/** Warmth bonus from sustained happy+voiced telemetry (Livewire-shaped). */
	function warmthPoints() {
		if (happyMs >= 10_000) return 10;
		if (happyMs >= 5_000) return 5;
		return 0;
	}

	function pivotPoints() {
		return pivotChoice ? pivotChoice.points : 0;
	}

	function closerPoints() {
		return closerChoice ? closerChoice.points : 0;
	}

	function convictionAt(at) {
		const total =
			BASE_CONVICTION +
			openingPoints(lot, openingChoice) +
			energyPoints(at) +
			warmthPoints() +
			pivotPoints() +
			closerPoints() -
			deadAirPenalty();
		return Math.max(0, Math.min(100, total));
	}

	function notePeak(at) {
		peakConviction = Math.max(peakConviction, convictionAt(at));
	}

	function finalize() {
		if (finalized || startedAt === null) return;
		if (deadStreakMs > DEAD_AIR_GRACE_MS) deadAirCount += 1;
		const endAt = startedAt + PITCH_MS;
		const conviction = convictionAt(endAt);
		const breakdown = {
			openingPoints: openingPoints(lot, openingChoice),
			energyPoints: energyPoints(endAt),
			warmthPoints: warmthPoints(),
			pivotPoints: pivotPoints(),
			closerPoints: closerPoints(),
			deadAirPenalty: deadAirPenalty(),
		};
		const sold = conviction >= lot.buyer.threshold;
		const raw =
			breakdown.openingPoints +
			breakdown.energyPoints +
			breakdown.warmthPoints +
			breakdown.pivotPoints +
			breakdown.closerPoints -
			breakdown.deadAirPenalty;
		const lotScore = Math.max(0, raw) + (sold ? SALE_BONUS_POINTS : 0);
		finalized = {
			sold,
			conviction,
			threshold: lot.buyer.threshold,
			lotScore,
			breakdown,
			stats: {
				peakConviction,
				deadAirCount,
				longestDeadMs,
				timeToPivotMs,
				happyMs,
				voicedFraction: elapsedAt(endAt) > 0 ? voicedMs / elapsedAt(endAt) : 0,
			},
			forbiddenUsed: pivotChoice?.kind === "forbidden",
			product: lot.product,
			lotId: lot.id,
		};
		results = [...results, finalized];
	}

	function phaseAt(at) {
		if (runComplete) return "run-complete";
		if (startedAt === null) return "ready";
		if (finalized) return "closed";
		const elapsed = at - startedAt;
		if (elapsed >= PITCH_MS) return "closed";
		return elapsed < REVEAL_MS ? "opening" : "pivot";
	}

	function snapshot(at = now()) {
		const phase = phaseAt(at);
		const elapsed = elapsedAt(at);
		const revealed = startedAt !== null && elapsed >= REVEAL_MS;
		const runScore = results.reduce((sum, result) => sum + result.lotScore, 0);
		return {
			phase,
			lotNumber,
			runLength,
			runScore,
			results,
			rank: rankForScore(runScore, runComplete ? runLength : Math.max(1, results.length || lotNumber)),
			secondsLeft: startedAt === null ? 30 : Math.max(0, Math.ceil((PITCH_MS - elapsed) / 1000)),
			elapsedMs: elapsed,
			revealed,
			closeWindowOpen: startedAt !== null && elapsed >= CLOSE_WINDOW_MS && phase === "pivot",
			lot: {
				id: lot.id,
				source: lot.source ?? "curated",
				motif: lot.motif,
				product: lot.product,
				flaw: lot.flaw,
				promise: lot.promise,
				persona: lot.persona,
				hiddenFlaw: lot.hiddenFlaw,
				forbiddenClaim: lot.forbiddenClaim,
				recoveryLine: lot.recoveryLine,
			},
			buyer: revealed ? { ...lot.buyer } : null,
			openingCards: openingCardsFor(lot),
			pivotCards: revealed
				? lot.pivots.map(({ id, label, sub, kind }) => ({ id, label, sub, kind }))
				: [],
			closerCards: SOLO_CLOSERS.map(({ id, label, sub }) => ({ id, label, sub })),
			choices: {
				opening: openingChoice,
				pivot: pivotChoice?.id ?? null,
				closer: closerChoice?.id ?? null,
			},
			conviction: Math.round(convictionAt(at)),
			reaction: reactionTier(convictionAt(at)),
			energy: {
				points: energyPoints(at),
				voicedFraction: elapsed > 0 ? voicedMs / elapsed : 0,
				deadStreakMs,
				deadAirPenalty: deadAirPenalty(),
				happyMs,
				warmthBonusPoints: warmthPoints(),
			},
			result: finalized,
			nextLotQueued: pendingLot !== null,
			deckRemaining: deck.length,
		};
	}

	function publish(at = now()) {
		const state = snapshot(at);
		for (const listener of listeners) listener(state);
		return state;
	}

	function resetLot() {
		startedAt = null;
		lastTickAt = null;
		openingChoice = null;
		pivotChoice = null;
		closerChoice = null;
		voicedMs = 0;
		happyMs = 0;
		deadStreakMs = 0;
		deadExcessMs = 0;
		deadAirCount = 0;
		longestDeadMs = 0;
		peakConviction = BASE_CONVICTION;
		timeToPivotMs = null;
		finalized = null;
	}

	function dealNext() {
		if (!deck.length) deck = shuffled(lots, random, lot.id);
		lot = deck.pop();
		resetLot();
	}

	return {
		subscribe(listener) {
			listeners.add(listener);
			listener(snapshot());
			return () => listeners.delete(listener);
		},
		snapshot,
		startPitch(at = now()) {
			if (startedAt !== null || runComplete) return false;
			startedAt = at;
			lastTickAt = at;
			notePeak(at);
			publish(at);
			return true;
		},
		tick(at = now(), voiced = false, happy = 0) {
			if (startedAt === null || finalized || runComplete) return snapshot(at);
			const dt = Math.max(0, at - (lastTickAt ?? at));
			if (voiced) {
				if (deadStreakMs > DEAD_AIR_GRACE_MS) deadAirCount += 1;
				deadStreakMs = 0;
				voicedMs += dt;
				if (happy >= 0.6) happyMs += dt;
			} else {
				const before = deadStreakMs;
				deadStreakMs += dt;
				longestDeadMs = Math.max(longestDeadMs, deadStreakMs);
				deadExcessMs += Math.max(0, deadStreakMs - DEAD_AIR_GRACE_MS) - Math.max(0, before - DEAD_AIR_GRACE_MS);
			}
			lastTickAt = at;
			notePeak(at);
			if (at - startedAt >= PITCH_MS) finalize();
			publish(at);
			return snapshot(at);
		},
		chooseOpening(id, at = now()) {
			if (startedAt === null || finalized || openingChoice) return false;
			if (at - startedAt >= REVEAL_MS) return false;
			if (!SOLO_OPENINGS.some((card) => card.id === id)) return false;
			openingChoice = id;
			notePeak(at);
			publish(at);
			return true;
		},
		choosePivot(id, at = now()) {
			if (startedAt === null || finalized || pivotChoice) return false;
			if (at - startedAt < REVEAL_MS) return false;
			const card = lot.pivots.find((candidate) => candidate.id === id);
			if (!card) return false;
			pivotChoice = card;
			timeToPivotMs = at - startedAt - REVEAL_MS;
			notePeak(at);
			publish(at);
			return true;
		},
		chooseCloser(id, at = now()) {
			if (startedAt === null || finalized || closerChoice) return false;
			if (at - startedAt < CLOSE_WINDOW_MS) return false;
			const card = SOLO_CLOSERS.find((candidate) => candidate.id === id);
			if (!card) return false;
			closerChoice = card;
			notePeak(at);
			publish(at);
			return true;
		},
		/**
		 * Queue a validated lot (generated or otherwise) to be dealt by the
		 * next nextLot()/newRun(). Shape-checked here so a malformed lot can
		 * never enter the reducer; the curated deck stays the fallback.
		 */
		queueLot(candidate) {
			const valid =
				candidate &&
				typeof candidate.product === "string" &&
				typeof candidate.persona === "string" &&
				typeof candidate.buyer?.threshold === "number" &&
				Array.isArray(candidate.pivots) &&
				candidate.pivots.length === 3 &&
				candidate.pivots.every((card) => typeof card.label === "string" && typeof card.points === "number");
			if (!valid) return false;
			pendingLot = candidate;
			publish();
			return true;
		},
		nextLot(at = now()) {
			if (!finalized) return false;
			if (results.length >= runLength) {
				runComplete = true;
				pendingLot = null;
				publish(at);
				return true;
			}
			lotNumber += 1;
			if (pendingLot) {
				lot = pendingLot;
				pendingLot = null;
				resetLot();
			} else {
				dealNext();
			}
			publish(at);
			return true;
		},
		newRun(at = now()) {
			deck = shuffled(lots, random);
			if (pendingLot) {
				lot = pendingLot;
				pendingLot = null;
			} else {
				lot = deck.pop();
			}
			lotNumber = 1;
			results = [];
			runComplete = false;
			resetLot();
			publish(at);
			return snapshot(at);
		},
		dispose() {
			listeners.clear();
		},
	};
}
