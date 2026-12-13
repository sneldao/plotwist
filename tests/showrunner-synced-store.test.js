import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";
import { SHOWRUNNER_PROGRAM } from "../src/showrunner/program.js";

let server;
let createSyncedShowrunnerStore;

test.before(async () => {
	server = await createServer({
		server: { middlewareMode: true },
		appType: "custom",
		logLevel: "silent",
	});
	({ createSyncedShowrunnerStore } = await server.ssrLoadModule("/src/showrunner/synced-store.js"));
});

test.after(async () => {
	await server.close();
});

function createMockShow(initial) {
	const listeners = new Set();
	const calls = [];
	const show = {
		snapshot: { ...initial },
		calls,
		subscribe(listener) {
			listeners.add(listener);
			listener({ ...show.snapshot });
			return () => listeners.delete(listener);
		},
		emit(patch = {}) {
			show.snapshot = { ...show.snapshot, ...patch };
			for (const listener of listeners) listener({ ...show.snapshot });
		},
		startPitch: async () => calls.push(["startPitch"]),
		nextSeller: async () => calls.push(["nextSeller"]),
		buy: async () => calls.push(["buy"]),
		voteTwist: async (twistId) => {
			calls.push(["voteTwist", twistId]);
			show.emit({ myTwistVote: twistId });
		},
		setShowscript: async (showscript, twistIds) => {
			calls.push(["setShowscript", showscript, twistIds]);
			show.emit({ showscript, twistIds });
		},
		refresh: async () => calls.push(["refresh"]),
		dispose() {},
	};
	return show;
}

function liveSnapshot(at) {
	return {
		roomCode: "ABCDEFGH",
		joinUrl: "https://example.test/?mode=showrunner&room=ABCDEFGH",
		pitchId: "pitch-1",
		pitchNumber: 1,
		phase: "live",
		endsAt: new Date(at + 30_000).toISOString(),
		serverNow: new Date(at).toISOString(),
		clockOffsetMs: 0,
		soldCount: 0,
		boughtByMe: false,
		isHost: true,
		showscript: SHOWRUNNER_PROGRAM,
		twistIds: ["crime", "ex"],
		twistLeader: "ex",
		twistWinner: null,
		twistRevealed: false,
		myTwistVote: null,
		error: null,
	};
}

test("synced store maps the persisted generated program and room state", () => {
	const at = 1_700_000_000_000;
	const show = createMockShow(liveSnapshot(at));
	const store = createSyncedShowrunnerStore(show, { now: () => at, autoTimer: false });
	const snap = store.snapshot;
	assert.equal(snap.roomCode, "ABCDEFGH");
	assert.equal(snap.programStatus, "generated");
	// The curated fixture persisted verbatim stays labelled as a demo fixture.
	assert.equal(snap.programSource, "demo-fixture");
	assert.equal(snap.program, SHOWRUNNER_PROGRAM);
	assert.deepEqual(snap.twistIds, ["crime", "ex"]);
	assert.equal(snap.phase, "live");
	assert.equal(snap.sellerNumber, 1);
	store.dispose();
});

test("synced store reveals the server twist leader at the local deadline", () => {
	let at = 1_700_000_000_000;
	const show = createMockShow(liveSnapshot(at));
	const store = createSyncedShowrunnerStore(show, { now: () => at, autoTimer: false });
	assert.equal(store.snapshot.twistRevealed, false);
	assert.equal(store.snapshot.twistWinner, null);

	at += 9_999;
	store.tick(at);
	assert.equal(store.snapshot.twistRevealed, false);
	at += 1;
	store.tick(at);
	assert.equal(store.snapshot.twistRevealed, true);
	assert.equal(store.snapshot.twistWinner, "ex");
	assert.ok(show.calls.some(([name]) => name === "refresh"));
	store.dispose();
});

test("synced generated actions delegate to the room adapter", async () => {
	const at = 1_700_000_000_000;
	const show = createMockShow(liveSnapshot(at));
	const store = createSyncedShowrunnerStore(show, { now: () => at, autoTimer: false });
	await store.voteTwist("crime");
	await store.buyIn();
	await store.startPitch();
	await store.nextSeller();
	assert.deepEqual(
		show.calls.map(([name]) => name).filter((name) => name !== "refresh"),
		["voteTwist", "buy", "startPitch", "nextSeller"],
	);
	assert.equal(store.snapshot.myTwistVote, "crime");
	store.dispose();
});

test("arming a program persists it through the room adapter", async () => {
	const at = 1_700_000_000_000;
	const show = createMockShow({ ...liveSnapshot(at), phase: "ready", endsAt: null, showscript: null, twistIds: [] });
	const store = createSyncedShowrunnerStore(show, { now: () => at, autoTimer: false });
	await store.armProgram(SHOWRUNNER_PROGRAM, { twistIds: ["crime", "ex"] });
	assert.deepEqual(show.calls.at(-1), ["setShowscript", SHOWRUNNER_PROGRAM, ["crime", "ex"]]);
	assert.equal(store.snapshot.programStatus, "generated");
	assert.equal(store.snapshot.programSource, "demo-fixture");
	store.dispose();
});

test("invalid stored ShowScript falls back to the fixture visibly", () => {
	const at = 1_700_000_000_000;
	const show = createMockShow({ ...liveSnapshot(at), showscript: "root = ShowScript()", twistIds: ["crime", "ex"] });
	const store = createSyncedShowrunnerStore(show, { now: () => at, autoTimer: false });
	assert.equal(store.snapshot.programStatus, "fixture");
	assert.match(store.snapshot.programError, /Stored ShowScript invalid/);
	store.dispose();
});

test("synced store counts fired generated actions for host telemetry", async () => {
	const at = 1_700_000_000_000;
	const show = createMockShow(liveSnapshot(at));
	const store = createSyncedShowrunnerStore(show, { now: () => at, autoTimer: false });
	await store.voteTwist("crime");
	await store.buyIn();
	await store.startPitch();
	await store.nextSeller();
	store.tick(at);
	assert.deepEqual(store.snapshot.actionCounts, { vote: 1, buy: 1, start: 1, next: 1 });
	store.dispose();
});

test("synced twist counts are gated until the reveal, then pass through", () => {
	const at = 1_700_000_000_000;
	const show = createMockShow({ ...liveSnapshot(at), twistCounts: { crime: 2, ex: 5 } });
	const store = createSyncedShowrunnerStore(show, { now: () => at, autoTimer: false });
	assert.deepEqual(store.snapshot.twistCounts, {}, "pre-reveal counts must not leak");
	store.tick(at + 10_000);
	assert.deepEqual(store.snapshot.twistCounts, { crime: 2, ex: 5 });
	store.dispose();
});
