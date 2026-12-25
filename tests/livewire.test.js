import assert from "node:assert/strict";
import test from "node:test";
import { createLivewireMachine, LIVEWIRE_CARDS } from "../src/livewire/machine.js";

function feed(machine, { start = 0, end, step = 100, talking, happy, signal }) {
	let snap;
	for (let at = start; at <= end; at += step) {
		snap = machine.input({ at, talking, happy, signal });
	}
	return snap;
}

test("livewire starts offline with no warmth or unlocked cards", () => {
	const machine = createLivewireMachine();
	const snap = machine.snapshot();
	assert.equal(snap.signal, "offline");
	assert.equal(snap.warmth, 0);
	assert.equal(snap.deadAir, false);
	assert.deepEqual(snap.unlockedCards, []);
	assert.equal(snap.nextCard.id, LIVEWIRE_CARDS[0].id);
	assert.equal(snap.brightIdeaUnlocked, false);
});

test("sustained warm talking charges the lamp and unlocks cards in order", () => {
	const machine = createLivewireMachine();
	let snap = feed(machine, { start: 0, end: 3200, talking: true, happy: 0.8 });
	assert.ok(snap.warmth >= 30);
	assert.deepEqual(
		snap.unlockedCards.map((card) => card.id),
		["snooze-memory"],
	);
	assert.equal(snap.activeCharge, true);
	assert.equal(snap.deadAir, false);

	snap = feed(machine, { start: 3300, end: 10500, talking: true, happy: 0.8 });
	assert.equal(snap.warmth, 100);
	assert.deepEqual(
		snap.unlockedCards.map((card) => card.id),
		["snooze-memory", "lie-detector", "afraid-dark"],
	);
	assert.equal(snap.nextCard, null);
	assert.equal(snap.brightIdeaUnlocked, true);
});

test("neutral speech does not charge the lamp", () => {
	const machine = createLivewireMachine();
	const snap = feed(machine, { start: 0, end: 10000, talking: true, happy: 0.2 });
	assert.equal(snap.warmth, 0);
	assert.equal(snap.activeCharge, false);
	assert.deepEqual(snap.unlockedCards, []);
});

test("dead air waits for the grace window then drains warmth", () => {
	const machine = createLivewireMachine();
	feed(machine, { start: 0, end: 4000, talking: true, happy: 0.8 });
	const warmed = machine.snapshot().warmth;
	assert.ok(warmed > 0);

	let snap = feed(machine, { start: 4100, end: 6500, talking: false, happy: 0.1 });
	assert.equal(snap.deadAir, false);
	snap = machine.input({ at: 6600, talking: false, happy: 0.1 });
	assert.equal(snap.deadAir, true);
	assert.ok(snap.warmth < warmed);

	snap = feed(machine, { start: 6700, end: 9000, talking: false, happy: 0.1 });
	assert.equal(snap.deadAir, true);
	assert.ok(snap.warmth < 10);
});

test("unlocked cards and Bright Idea stay unlocked if warmth later drops", () => {
	const machine = createLivewireMachine();
	feed(machine, { start: 0, end: 10500, talking: true, happy: 0.8 });
	assert.equal(machine.snapshot().brightIdeaUnlocked, true);
	const snap = feed(machine, { start: 10600, end: 20000, talking: false, happy: 0 });
	assert.equal(snap.warmth, 0);
	assert.equal(snap.brightIdeaUnlocked, true);
	assert.equal(snap.unlockedCards.length, 3);
});

test("lost signal freezes warmth instead of fabricating charge or decay", () => {
	const machine = createLivewireMachine();
	feed(machine, { start: 0, end: 4000, talking: true, happy: 0.8 });
	const warmed = machine.snapshot().warmth;
	machine.setSignal("lost", 4100);
	const frozenAtLoss = machine.snapshot().warmth;
	assert.ok(frozenAtLoss >= warmed);
	const frozen = machine.tick(6000);
	assert.equal(frozen.signal, "lost");
	assert.equal(frozen.activeCharge, false);
	assert.equal(frozen.warmth, frozenAtLoss);
});

test("stale input is marked lost by the freshness timer", () => {
	const machine = createLivewireMachine();
	machine.input({ at: 0, talking: true, happy: 0.8 });
	const snap = machine.tick(1301);
	assert.equal(snap.signal, "lost");
});

test("reset returns the machine to a clean offline pitch", () => {
	const machine = createLivewireMachine();
	feed(machine, { start: 0, end: 4000, talking: true, happy: 0.8 });
	const snap = machine.reset();
	assert.equal(snap.signal, "offline");
	assert.equal(snap.warmth, 0);
	assert.deepEqual(snap.unlockedCards, []);
	assert.equal(snap.brightIdeaUnlocked, false);
});

test("invalid inputs fail loudly", () => {
	const machine = createLivewireMachine();
	assert.throws(() => machine.input({ at: -1, talking: true }), /timestamp/);
	assert.throws(() => machine.input({ at: 0, talking: "yes" }), /talking/);
	assert.throws(() => machine.input({ at: 0, happy: 2 }), /happy/);
	assert.throws(() => machine.setSignal("great"), /signal/);
});

test("inactive scoring updates inputs without charging or draining warmth", () => {
	const machine = createLivewireMachine();
	feed(machine, { start: 0, end: 4000, talking: true, happy: 0.8 });
	const warmed = machine.snapshot().warmth;
	machine.setScoringActive(false, 4000);
	let snap = feed(machine, { start: 4100, end: 8000, talking: true, happy: 0.8 });
	assert.equal(snap.warmth, warmed);
	assert.equal(snap.talking, true);
	assert.equal(snap.activeCharge, false);
	machine.setScoringActive(true, 8000);
	snap = feed(machine, { start: 8100, end: 9000, talking: true, happy: 0.8 });
	assert.ok(snap.warmth > warmed);
	assert.ok(snap.warmth < warmed + 12);
});

test("pitch receipt statistics track peak warmth and dead-air stretches", () => {
	const machine = createLivewireMachine();
	feed(machine, { start: 0, end: 4000, talking: true, happy: 0.9 });
	assert.equal(machine.snapshot().peakWarmth, 40);
	let snap = feed(machine, { start: 4100, end: 7500, talking: false, happy: 0.2 });
	assert.equal(snap.deadAir, true);
	assert.equal(snap.deadAirCount, 1);
	assert.equal(snap.longestDeadAirMs, 900);
	feed(machine, { start: 7600, end: 7700, talking: true, happy: 0.9 });
	snap = feed(machine, { start: 7800, end: 10300, talking: false, happy: 0.2 });
	assert.equal(snap.deadAirCount, 2);
	assert.equal(snap.longestDeadAirMs, 1000);
});
