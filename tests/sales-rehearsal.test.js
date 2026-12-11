import assert from "node:assert/strict";
import test from "node:test";
import { createSalesRehearsal } from "../src/show/sales-rehearsal.js";

test("rehearsal reveals without resetting time, gates one practice sale, and reshuffles without repeats", () => {
	let now = 0;
	let tick = null;
	const show = createSalesRehearsal({
		now: () => now,
		random: () => 0,
		schedule(callback, delay) {
			tick = { callback, at: now + delay };
			return tick;
		},
		cancel() { tick = null; },
	});
	let state;
	show.subscribe((next) => { state = next; });
	function advance(at) {
		now = at;
		if (tick && tick.at <= at) tick.callback();
	}
	const seen = new Set([state.product.title]);
	assert.equal(state.buyer, null);
	show.startPitch();
	const endsAt = state.endsAt;
	advance(9_999);
	show.buy();
	show.nextSeller();
	assert.equal(state.pitchNumber, 1);
	assert.equal(state.soldCount, 0);
	assert.equal(state.buyer, null);
	advance(10_000);
	assert.ok(state.buyer.name && state.buyer.need);
	assert.equal(state.endsAt, endsAt);
	show.buy();
	show.buy();
	assert.equal(state.soldCount, 1);
	advance(30_000);
	assert.equal(state.phase, "closed");
	for (let i = 1; i < 8; i += 1) {
		show.nextSeller();
		assert.equal(state.phase, "ready");
		assert.equal(state.buyer, null);
		assert.equal(state.soldCount, 0);
		assert.equal(seen.has(state.product.title), false);
		seen.add(state.product.title);
		show.startPitch();
		advance(now + 30_000);
		assert.equal(state.phase, "closed");
		show.buy();
		assert.equal(state.soldCount, 0);
	}
	const last = state.product.title;
	show.nextSeller();
	assert.notEqual(state.product.title, last);
	show.startPitch();
	show.dispose();
	assert.equal(tick, null);
});
