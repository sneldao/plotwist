import assert from "node:assert/strict";
import test from "node:test";
import { createShowrunnerStore, handleShowrunnerAction } from "../src/showrunner/store.js";

function createClock(start = 1_000) {
	let at = start;
	return {
		now: () => at,
		advance(ms) {
			at += ms;
		},
	};
}

test("showrunner store starts ready with camera optional", () => {
	const store = createShowrunnerStore({ autoTimer: false });
	const snap = store.snapshot;
	assert.equal(snap.phase, "ready");
	assert.equal(snap.soldCount, 0);
	assert.equal(snap.twistWinner, null);
	assert.equal(snap.twistRevealed, false);
	assert.equal(snap.telemetry.signal, "offline");
	store.dispose();
});

test("generated actions vote, start, unlock buying and close the pitch", async () => {
	const clock = createClock();
	const store = createShowrunnerStore({ now: clock.now, autoTimer: false });
	handleShowrunnerAction(store, { type: "VoteTwist", params: { twistId: "ex" } });
	assert.equal(store.snapshot.twistWinner, "ex");

	await assert.rejects(store.buyIn(), /plot twist/);
	handleShowrunnerAction(store, { type: "StartPitch", params: {} });
	assert.equal(store.snapshot.phase, "live");

	clock.advance(9_999);
	store.tick();
	assert.equal(store.snapshot.twistRevealed, false);
	clock.advance(1);
	store.tick();
	assert.equal(store.snapshot.twistRevealed, true);

	handleShowrunnerAction(store, { type: "BuyIn", params: {} });
	assert.equal(store.snapshot.soldCount, 1);
	handleShowrunnerAction(store, { type: "BuyIn", params: {} });
	assert.equal(store.snapshot.soldCount, 1);

	clock.advance(20_000);
	store.tick();
	assert.equal(store.snapshot.phase, "closed");
	store.dispose();
});

test("audience abstention falls back to the first fixture twist", () => {
	const clock = createClock();
	const store = createShowrunnerStore({ now: clock.now, autoTimer: false });
	void store.startPitch();
	clock.advance(10_000);
	store.tick();
	assert.equal(store.snapshot.twistWinner, "crime");
	assert.equal(store.snapshot.twistRevealed, true);
	store.dispose();
});

test("next seller resets public round state but keeps camera optional", async () => {
	const clock = createClock();
	const store = createShowrunnerStore({ now: clock.now, autoTimer: false });
	await store.startPitch();
	await store.voteTwist("crime");
	clock.advance(10_000);
	store.tick();
	await store.buyIn();
	clock.advance(20_000);
	store.tick();
	assert.equal(store.snapshot.phase, "closed");

	handleShowrunnerAction(store, { type: "NextSeller", params: {} });
	const snap = store.snapshot;
	assert.equal(snap.sellerNumber, 2);
	assert.equal(snap.phase, "ready");
	assert.equal(snap.soldCount, 0);
	assert.equal(snap.twistWinner, null);
	assert.equal(snap.telemetry.signal, "offline");
	store.dispose();
});

test("invalid twist and premature host transitions reject visibly", async () => {
	const store = createShowrunnerStore({ autoTimer: false });
	await assert.rejects(store.voteTwist("moon"), /Unknown twist/);
	await assert.rejects(store.nextSeller(), /final count/);
	assert.equal(store.snapshot.error, "Wait for the final count");
	store.dispose();
});

test("generated twist ids replace fixture voting and abstention fallback", async () => {
	const clock = createClock();
	const store = createShowrunnerStore({ now: clock.now, autoTimer: false });
	store.setProgram("generated", { twistIds: ["mirror-oracle", "tiny-crime"] });
	await assert.rejects(store.voteTwist("crime"), /Unknown twist/);
	await store.voteTwist("tiny-crime");
	assert.equal(store.snapshot.twistWinner, "tiny-crime");
	store.dispose();

	const fallbackStore = createShowrunnerStore({ now: clock.now, autoTimer: false });
	fallbackStore.setProgram("generated", { twistIds: ["mirror-oracle", "tiny-crime"] });
	await fallbackStore.startPitch();
	clock.advance(10_000);
	fallbackStore.tick();
	assert.equal(fallbackStore.snapshot.twistWinner, "mirror-oracle");
	fallbackStore.dispose();
});

test("component telemetry counts fired generated actions once per success", async () => {
	const store = createShowrunnerStore({ now: () => 1000, autoTimer: false });
	assert.deepEqual(store.snapshot.actionCounts, { vote: 0, buy: 0, start: 0, next: 0 });
	await store.voteTwist("ex");
	await store.voteTwist("crime");
	assert.equal(store.snapshot.actionCounts.vote, 2, "pre-reveal vote switches are successful fired actions");
	await store.startPitch();
	await store.tick(1000 + 10_000);
	await store.buyIn();
	await store.buyIn();
	assert.equal(store.snapshot.actionCounts.buy, 1);
	await store.tick(1000 + 30_000);
	await store.nextSeller();
	assert.deepEqual(
		{ start: store.snapshot.actionCounts.start, buy: store.snapshot.actionCounts.buy, next: store.snapshot.actionCounts.next },
		{ start: 1, buy: 1, next: 1 },
	);
	store.dispose();
});

test("twist counts stay hidden until reveal, then publish the tally", async () => {
	const store = createShowrunnerStore({ now: () => 5000, autoTimer: false });
	await store.voteTwist("ex");
	await store.startPitch();
	assert.deepEqual(store.snapshot.twistCounts, {});
	await store.tick(5000 + 10_000);
	assert.deepEqual(store.snapshot.twistCounts, { crime: 0, ex: 1 });
	assert.equal(store.snapshot.twistRevealed, true);
	store.dispose();
});
