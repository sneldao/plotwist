// Explicit opt-in: creates three anonymous sessions and one new room per mode.
// node --env-file=.env.local tests/sales-live.mjs --project-ref <ref>
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";

const [, , flag, ref] = process.argv;
const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
assert(flag === "--project-ref" && /^[a-z]{20}$/.test(ref), "Explicit project ref required");
assert.equal(url, `https://${ref}.supabase.co`);
assert(key?.startsWith("sb_publishable_"), "Only a publishable key is supported");
const makeClient = () => createClient(url, key, {
	auth: { persistSession: false, autoRefreshToken: false, storageKey: crypto.randomUUID() },
});
const [host, a, b] = Array.from({ length: 3 }, makeClient);
async function ok(query) {
	const { data, error } = await query;
	if (error) throw new Error(error.message);
	return data;
}
function signal() {
	let resolve;
	const promise = new Promise((r) => { resolve = r; });
	return { promise, resolve };
}
async function within(promise, label) {
	let timer;
	try {
		return await Promise.race([promise, new Promise((_, reject) => {
			timer = setTimeout(() => reject(new Error(`Timed out: ${label}`)), 12000);
		})]);
	} finally {
		clearTimeout(timer);
	}
}
async function waitForClose(snapshot) {
	const remaining = Date.parse(snapshot.endsAt) - Date.parse(snapshot.serverNow);
	assert(remaining > 0 && remaining <= 30000);
	await sleep(remaining + 250);
}

try {
	const ids = await Promise.all([host, a, b].map(async (c) =>
		(await ok(c.auth.signInAnonymously())).user.id));
	assert.equal(new Set(ids).size, 3);
	const code = await ok(host.rpc("pt_sales_enter", {}));
	const state = (c) => ok(c.rpc("pt_sales_state", { p_code: code }));
	const act = (c, pitch, op) => ok(c.rpc("pt_sales_act", {
		p_code: code, p_pitch: pitch, p_op: op,
	}));
	assert.equal(await state(a), null);
	await Promise.all([a, b].map((c) => ok(c.rpc("pt_sales_enter", { p_code: code }))));
	const first = await state(a);
	assert.equal(first.phase, "ready");
	assert.equal(first.soldCount, 0);
	assert.equal(first.pitchNumber, 1);
	assert.equal(first.isHost, false);
	assert.equal(first.boughtByMe, false);
	assert.equal((await state(host)).isHost, true);
	await assert.rejects(act(a, first.pitchId, "start"), /Host only/);
	await assert.rejects(act(a, first.pitchId, "buy"), /not live/);

	const ready = signal(), firstSale = signal();
	host.channel(`sales-proof-${code}`)
		.on("system", {}, (p) => {
			if (p.status === "ok" && /postgres/i.test(p.message)) ready.resolve();
		})
		.on("postgres_changes", {
			event: "*", schema: "public", table: "pt_sales_pitches", filter: `code=eq.${code}`,
		}, (event) => {
			if (event.new?.id === first.pitchId && event.new.sold_count === 1) firstSale.resolve();
		}).subscribe();
	await within(ready.promise, "host Realtime stream");
	await act(host, first.pitchId, "start");
	const started = await state(host);
	assert.equal(started.phase, "live");
	assert(Date.parse(started.endsAt) - Date.parse(started.serverNow) > 27000);
	await Promise.all([act(a, first.pitchId, "buy"), act(a, first.pitchId, "buy")]);
	await within(firstSale.promise, "first sale on projector stream");
	assert.equal((await state(host)).soldCount, 1);
	assert.equal((await state(a)).boughtByMe, true);
	assert.equal((await state(b)).boughtByMe, false);
	await act(b, first.pitchId, "buy");
	assert.equal((await state(host)).soldCount, 2);
	const receipts = await ok(a.from("pt_sales_receipts").select("buyer_id").eq("pitch_id", first.pitchId));
	assert.deepEqual(receipts.map((x) => x.buyer_id), [ids[1]]);
	console.log("PASS: independent buyers, private receipts, duplicate tap = one sale, Realtime SOLD 1 then database SOLD 2");

	const paymentId = await ok(a.rpc("pt_sales_payment_request", {
		p_code: code, p_pitch: first.pitchId,
	}));
	const requested = await state(a);
	assert.equal(requested.myPayment.id, paymentId);
	assert.equal(requested.myPayment.status, "requested");
	assert.equal(requested.myPayment.amountShannons, "1000000");
	assert.equal((await state(host)).paymentRequests.length, 1);
	await assert.rejects(ok(host.rpc("pt_sales_payment_update_status", {
		p_code: code, p_request: paymentId, p_status: "paid",
	})), /before invoice creation/);
	const paymentHash = `0x${"c".repeat(64)}`;
	await ok(host.rpc("pt_sales_payment_attach_invoice", {
		p_code: code,
		p_request: paymentId,
		p_invoice_address: `fibt-hosted-smoke-${paymentId}`,
		p_payment_hash: paymentHash,
		p_expiry_seconds: 300,
	}));
	assert.equal((await state(a)).myPayment.status, "invoice_created");
	await ok(host.rpc("pt_sales_payment_update_status", {
		p_code: code, p_request: paymentId, p_status: "paid",
	}));
	const paid = await state(host);
	assert.equal(paid.paidApplauseCount, 1);
	assert.equal(paid.paidApplauseShannons, "1000000");
	assert.equal(paid.roomPaidApplauseCount, 1);
	assert.equal(paid.roomPaidApplauseShannons, "1000000");
	assert.equal((await state(b)).paidApplauseCount, 1);
	console.log("PASS: payment request, host-only invoice attach and paid applause aggregate");

	await waitForClose(await state(host));
	assert.equal((await state(host)).phase, "closed");
	await act(a, first.pitchId, "buy"); // Retry of a previously committed receipt.
	await act(host, first.pitchId, "next");
	const second = await state(b);
	assert.equal(second.roomCode, code);
	assert.equal(second.pitchNumber, 2);
	assert.notEqual(second.pitchId, first.pitchId);
	assert.equal(second.phase, "ready");
	assert.equal(second.soldCount, 0);
	assert.equal(second.boughtByMe, false);
	await assert.rejects(act(a, first.pitchId, "buy"), /Pitch has changed/);
	await act(host, second.pitchId, "start");
	await waitForClose(await state(host));
	await assert.rejects(act(b, second.pitchId, "buy"), /not live/);
	const closed = await state(a);
	assert.equal(closed.phase, "closed");
	assert.equal(closed.soldCount, 0);
	console.log("PASS: server deadlines even without host actions, next seller same room, empty pitch stays at zero");

	const legacyCode = await ok(host.rpc("pt_enter", {}));
	await assert.rejects(ok(a.rpc("pt_enter", { p_code: code })), /No such room/);
	await assert.rejects(ok(a.rpc("pt_sales_enter", { p_code: legacyCode })), /No such room/);
	const old = await ok(host.from("pt_rooms").select("round_id,phase").eq("code", legacyCode).single());
	assert.equal(old.phase, "join");
	for (const op of ["open", "reveal"]) {
		await ok(host.rpc("pt_act", { p_code: legacyCode, p_round: old.round_id, p_op: op }));
	}
	const result = await ok(host.from("pt_rooms").select("phase,winner").eq("code", legacyCode).single());
	assert.deepEqual(result, { phase: "reveal", winner: "news" });
	console.log("PASS: isolated legacy room still runs its original channel game");
} finally {
	await Promise.all([host, a, b].map((c) => c.removeAllChannels()));
}
