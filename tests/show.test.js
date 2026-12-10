import assert from "node:assert/strict";
import test from "node:test";
import { createDemoShow } from "../src/show/index.js";

function watch(show) {
	const seen = [];
	show.subscribe((s) => seen.push(s));
	return seen;
}

test("demo snapshot shape and synchronous subscribe", () => {
	const show = createDemoShow();
	const seen = watch(show);
	assert.equal(seen.length, 1);
	const s = seen[0];
	assert.equal(s.mode, "demo");
	assert.equal(s.configured, false);
	assert.equal(s.phase, "join");
	assert.equal(s.winner, null);
	assert.equal(s.myVote, null);
	assert.equal(s.isHost, true);
	assert.equal(s.joinUrl, "");
	assert.ok(s.roundId);
});

test("demo phase machine: join -> vote -> reveal -> replay", async () => {
	const show = createDemoShow();
	await assert.rejects(show.reveal(), /Nothing to reveal/);
	await assert.rejects(show.vote("news"), /Voting is not open/);
	await show.openVote();
	assert.equal(show.snapshot.phase, "vote");
	await assert.rejects(show.openVote(), /Cannot open voting now/);
	await assert.rejects(show.vote("chaos"), /Bad choice/);
	await show.vote("wildlife");
	await show.reveal();
	assert.equal(show.snapshot.phase, "reveal");
	assert.equal(show.snapshot.winner, "wildlife");
	const firstRound = show.snapshot.roundId;
	await show.replay();
	assert.equal(show.snapshot.phase, "join");
	assert.equal(show.snapshot.winner, null);
	assert.equal(show.snapshot.myVote, null);
	assert.notEqual(show.snapshot.roundId, firstRound);
});

test("vote is changeable while voting is open, one ballot", async () => {
	const show = createDemoShow();
	await show.openVote();
	await show.vote("news");
	assert.equal(show.snapshot.myVote, "news");
	await show.vote("wildlife");
	assert.equal(show.snapshot.myVote, "wildlife");
	await show.reveal();
	assert.equal(show.snapshot.winner, "wildlife");
	await assert.rejects(show.vote("news"), /Voting is not open/);
});

test("empty vote reveals to news; repeat reveal is a safe no-op", async () => {
	const show = createDemoShow();
	await show.openVote();
	await show.reveal();
	assert.equal(show.snapshot.winner, "news");
	await show.reveal();
	assert.equal(show.snapshot.winner, "news");
});

test("replay before reveal is refused; unsubscribe stops updates", async () => {
	const show = createDemoShow();
	await assert.rejects(show.replay(), /Cannot replay yet/);
	let calls = 0;
	const unsub = show.subscribe(() => {
		calls += 1;
	});
	unsub();
	await show.openVote();
	assert.equal(calls, 1); // initial sync push only
});
