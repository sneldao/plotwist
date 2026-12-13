import assert from "node:assert/strict";
import test from "node:test";
import { SOLO_LOTS } from "../src/solo/deck.js";
import { dailyLotForDate, utcDateKey } from "../src/solo/daily.js";
import { createSoloGame, rankForScore } from "../src/solo/machine.js";
import { createTelemetryBridge } from "../src/solo/telemetry.js";

// random() ~1 keeps Fisher-Yates order stable: deck pops from the end, so
// the first lot dealt is the last deck entry unless a test says otherwise.
function makeGame(overrides = {}) {
	let at = 1_000_000;
	const game = createSoloGame({ now: () => at, random: () => 0.99, ...overrides });
	return {
		game,
		setAt(value) {
			at = value;
		},
		now() {
			return at;
		},
	};
}

function tickVoiced(game, from, to, step = 1000) {
	for (let at = from; at <= to; at += step) game.tick(at, true);
}

test("solo deals a lot with the buyer hidden until the 10s reveal", () => {
	const { game, now } = makeGame();
	const t0 = now();
	const ready = game.snapshot(t0);
	assert.equal(ready.phase, "ready");
	assert.equal(ready.buyer, null);
	assert.equal(ready.pivotCards.length, 0);
	assert.equal(ready.lotNumber, 1);
	assert.equal(ready.runLength, 3);
	assert.ok(SOLO_LOTS.some((lot) => lot.id === ready.lot.id));

	assert.equal(game.startPitch(t0), true);
	game.tick(t0 + 9_999, true);
	assert.equal(game.snapshot(t0 + 9_999).buyer, null);
	assert.equal(game.snapshot(t0 + 9_999).phase, "opening");

	game.tick(t0 + 10_000, true);
	const revealed = game.snapshot(t0 + 10_000);
	assert.equal(revealed.phase, "pivot");
	assert.ok(revealed.buyer.archetype.length > 0);
	assert.equal(revealed.pivotCards.length, 3);
	game.dispose();
});

test("opening, pivot and closer cards score in their windows only", () => {
	const { game, now } = makeGame();
	const t0 = now();
	const lot = game.snapshot(t0).lot;
	const deckLot = SOLO_LOTS.find((candidate) => candidate.id === lot.id);

	assert.equal(game.chooseOpening("flaw", t0), false, "cannot choose before start");
	game.startPitch(t0);
	assert.equal(game.choosePivot(deckLot.pivots[0].id, t0 + 1000), false, "pivot is locked until reveal");
	assert.equal(game.chooseOpening(deckLot.openingBest, t0 + 1000), true);
	assert.equal(game.chooseOpening("flaw", t0 + 2000), false, "opening locks after one choice");

	tickVoiced(game, t0 + 2000, t0 + 10_000);
	assert.equal(game.choosePivot(deckLot.pivots[0].id, t0 + 12_000), true);
	assert.equal(game.choosePivot(deckLot.pivots[1].id, t0 + 13_000), false, "pivot locks after one choice");
	assert.equal(game.chooseCloser("close-now", t0 + 20_000), false, "closer waits for the final window");

	tickVoiced(game, t0 + 13_000, t0 + 25_000);
	assert.equal(game.chooseCloser("close-now", t0 + 26_000), true);

	game.tick(t0 + 30_000, true);
	const closed = game.snapshot(t0 + 30_000);
	assert.equal(closed.phase, "closed");
	assert.equal(closed.result.breakdown.openingPoints, 18);
	assert.equal(closed.result.breakdown.pivotPoints, 30);
	assert.equal(closed.result.breakdown.closerPoints, 10);
	assert.equal(closed.result.breakdown.deadAirPenalty, 0);
	assert.ok(closed.result.breakdown.energyPoints >= 18, "voiced throughout earns near-cap energy");
	assert.equal(closed.result.sold, closed.result.conviction >= deckLot.buyer.threshold);
	assert.equal(closed.result.stats.timeToPivotMs, 2000);
	game.dispose();
});

test("dead air drains conviction after the grace window and is receipted", () => {
	const { game, now } = makeGame();
	const t0 = now();
	game.startPitch(t0);
	// 12 seconds of silence: 2s grace, then 10 excess seconds at -2/sec.
	game.tick(t0 + 12_000, false);
	const snap = game.snapshot(t0 + 12_000);
	assert.equal(snap.energy.deadAirPenalty, 20);
	assert.ok(snap.conviction < 20, "silence alone drops conviction below base");

	// Speaking again ends the streak; it is counted once, over grace.
	game.tick(t0 + 13_000, true);
	game.tick(t0 + 30_000, true);
	const closed = game.snapshot(t0 + 30_000);
	assert.equal(closed.result.stats.deadAirCount, 1);
	assert.ok(closed.result.stats.longestDeadMs >= 12_000);
	game.dispose();
});

test("the forbidden pivot is tempting but costly", () => {
	const { game, now } = makeGame();
	const t0 = now();
	const lotId = game.snapshot(t0).lot.id;
	const deckLot = SOLO_LOTS.find((candidate) => candidate.id === lotId);
	const forbidden = deckLot.pivots.find((card) => card.kind === "forbidden");
	game.startPitch(t0);
	tickVoiced(game, t0 + 1000, t0 + 11_000);
	assert.equal(game.choosePivot(forbidden.id, t0 + 11_500), true);
	game.tick(t0 + 30_000, true);
	const closed = game.snapshot(t0 + 30_000);
	assert.equal(closed.result.breakdown.pivotPoints, -20);
	assert.equal(closed.result.forbiddenUsed, true);
	game.dispose();
});

test("lots never repeat consecutively and a 3-lot run completes into a rank", () => {
	const { game, now } = makeGame();
	let at = now();
	const seen = [];
	for (let lotIndex = 0; lotIndex < 3; lotIndex += 1) {
		const snap = game.snapshot(at);
		seen.push(snap.lot.id);
		assert.equal(snap.phase, "ready");
		game.startPitch(at);
		game.tick(at + 30_000, true);
		assert.equal(game.snapshot(at + 30_000).phase, "closed");
		assert.equal(game.nextLot(at + 30_000), true);
		at += 31_000;
	}
	assert.equal(new Set(seen).size, 3);
	const done = game.snapshot(at);
	assert.equal(done.phase, "run-complete");
	assert.equal(done.results.length, 3);
	assert.equal(done.runScore, done.results.reduce((sum, r) => sum + r.lotScore, 0));
	assert.ok(["Busker", "Host", "Closer", "Legend"].includes(done.rank));

	game.newRun(at);
	assert.equal(game.snapshot(at).phase, "ready");
	assert.equal(game.snapshot(at).runScore, 0);
	game.dispose();
});

test("practice length and rank thresholds", () => {
	const { game, now } = makeGame({ runLength: 1 });
	const t0 = now();
	assert.equal(game.snapshot(t0).runLength, 1);
	game.startPitch(t0);
	game.tick(t0 + 30_000, false);
	game.nextLot(t0 + 30_000);
	assert.equal(game.snapshot(t0 + 30_000).phase, "run-complete");
	game.dispose();

	assert.equal(rankForScore(0, 3), "Busker");
	assert.equal(rankForScore(150, 3), "Host");
	assert.equal(rankForScore(210, 3), "Closer");
	assert.equal(rankForScore(270, 3), "Legend");
});

test("queueLot deals a validated generated lot next and rejects malformed ones", () => {
	const { game, now } = makeGame();
	const t0 = now();
	const generated = {
		...SOLO_LOTS[0],
		id: "generated-test",
		source: "generated",
		product: "Generated Product",
	};
	assert.equal(game.queueLot({ product: "x" }), false);
	assert.equal(game.queueLot(generated), true);
	assert.equal(game.snapshot(t0).nextLotQueued, true);

	game.newRun(t0);
	const first = game.snapshot(t0);
	assert.equal(first.lot.id, "generated-test");
	assert.equal(first.lot.source, "generated");
	assert.equal(first.nextLotQueued, false);

	// And mid-run: queued lot is consumed by nextLot after a close.
	assert.equal(game.queueLot({ ...SOLO_LOTS[1], id: "generated-second", source: "generated" }), true);
	game.startPitch(t0);
	game.tick(t0 + 30_000, true);
	assert.equal(game.nextLot(t0 + 30_000), true);
	assert.equal(game.snapshot(t0 + 30_000).lot.id, "generated-second");
	assert.equal(game.snapshot(t0 + 30_000).lotNumber, 2);
	game.dispose();
});

test("daily lot is deterministic per UTC date and varies across dates", () => {
	assert.match(utcDateKey(new Date(Date.UTC(2026, 11, 13, 23, 59))), /^2026-12-13$/);
	assert.match(utcDateKey(new Date(Date.UTC(2026, 11, 14, 0, 1))), /^2026-12-14$/);
	const a = dailyLotForDate("2026-12-13");
	const b = dailyLotForDate("2026-12-13");
	assert.equal(a.id, b.id);
	assert.ok(SOLO_LOTS.some((lot) => lot.id === a.id));
	const seen = new Set();
	for (let day = 1; day <= 31; day += 1) {
		seen.add(dailyLotForDate(`2026-12-${String(day).padStart(2, "0")}`).id);
	}
	assert.ok(seen.size >= 5, `daily should rotate, saw ${seen.size} lots in December`);
});

test("warmth bonus needs sustained happy while voiced and caps at +10", () => {
	const { game, now } = makeGame();
	const t0 = now();
	game.startPitch(t0);
	// Happy but silent: no charge.
	for (let at = t0 + 1000; at <= t0 + 6000; at += 1000) game.tick(at, false, 0.9);
	assert.equal(game.snapshot(t0 + 6000).energy.happyMs, 0);
	// Voiced + happy builds charge: +5 at 5s, +10 at 10s.
	for (let at = t0 + 7000; at <= t0 + 11_000; at += 1000) game.tick(at, true, 0.8);
	assert.equal(game.snapshot(t0 + 11_000).energy.warmthBonusPoints, 5);
	for (let at = t0 + 12_000; at <= t0 + 16_000; at += 1000) game.tick(at, true, 0.8);
	assert.equal(game.snapshot(t0 + 16_000).energy.warmthBonusPoints, 10);
	game.tick(t0 + 30_000, true, 0.8);
	const closed = game.snapshot(t0 + 30_000);
	assert.equal(closed.result.breakdown.warmthPoints, 10);
	assert.ok(closed.result.stats.happyMs >= 10_000);
	game.dispose();
});

test("telemetry bridge validates samples, labels source and expires stale reads", () => {
	const bridge = createTelemetryBridge();
	assert.equal(bridge.read(1000).source, "none");
	assert.equal(bridge.ingest({ talking: "yes" }, 1000), false);
	assert.equal(bridge.ingest({ talking: true, happy: 0.7, signal: "replay" }, 1000, "replay"), true);
	assert.deepEqual(bridge.read(1200), { talking: true, happy: 0.7, signal: "replay", source: "replay" });
	const stale = bridge.read(1000 + 1501);
	assert.equal(stale.signal, "stale");
	assert.equal(stale.talking, null);
	// Out-of-range happy clamps rather than leaking into scoring.
	assert.equal(bridge.ingest({ happy: 4 }, 5000, "external"), true);
	assert.equal(bridge.read(5000).happy, 1);
	assert.equal(bridge.read(5000).source, "external");
});

test("every curated lot is winnable with best play (fairness floor)", () => {
	for (const deckLot of SOLO_LOTS) {
		const { game, now } = makeGame({ lots: [deckLot], runLength: 1 });
		const t0 = now();
		game.startPitch(t0);
		game.chooseOpening(deckLot.openingBest, t0 + 500);
		tickVoiced(game, t0 + 1000, t0 + 11_000);
		const needCard = deckLot.pivots.find((card) => card.kind === "need");
		game.choosePivot(needCard.id, t0 + 12_000);
		tickVoiced(game, t0 + 13_000, t0 + 25_000);
		game.chooseCloser("close-now", t0 + 26_000);
		game.tick(t0 + 30_000, true);
		const closed = game.snapshot(t0 + 30_000);
		assert.equal(closed.result.sold, true, `${deckLot.id} must be winnable`);
		game.dispose();
	}
});
