// Sales-mode show adapter (Agent B). Separate pt_sales_* namespace and
// ledger from the channel game: one receipt per (pitch, buyer), aggregate
// sold_count advanced atomically, and the database owns membership, host
// authority and the deadline. Same anonymous session + RPC-only access.

const POLL_MS = 5000;

// Agent A lands the lamp artwork on its own schedule; glob so the build
// works whether or not the file is committed yet.
const images = import.meta.glob("../stage/morning-lamp.svg", {
	eager: true,
	query: "?url",
	import: "default",
});
const PRODUCT = {
	title: "A lamp for people who hate mornings",
	imageUrl: images["../stage/morning-lamp.svg"] ?? null,
};

export async function createSalesShow({ code = null, host = false } = {}) {
	if (!host && !code) throw new Error("A room code is required");
	const url = import.meta.env?.VITE_SUPABASE_URL;
	const key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY;
	if (!url || !key) {
		throw new Error(
			"Supabase is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY)",
		);
	}
	const { createClient } = await import("@supabase/supabase-js");
	const supabase = createClient(url, key);

	const existing = await supabase.auth.getSession();
	const anon = existing.data.session
		? null
		: await supabase.auth.signInAnonymously();
	const session = existing.data.session ?? anon?.data.session;
	if (!session?.user) {
		throw new Error(
			existing.error?.message ??
				anon?.error?.message ??
				"Anonymous sign-in failed",
		);
	}

	const roomCode = await rpc(supabase, "pt_sales_enter", { p_code: code });
	// Timed first read also seeds the server-clock offset estimate.
	const t0 = Date.now();
	const first = await readState(supabase, roomCode);
	const firstRtt = Date.now() - t0;
	if (!first) throw new Error("No such room");
	if (host && !first.isHost) {
		throw new Error("This room belongs to a different host");
	}

	const listeners = new Set();
	const state = {
		configured: true,
		mode: "live",
		roomCode,
		joinUrl: makeJoinUrl(roomCode),
		pitchId: null,
		pitchNumber: null,
		phase: "ready",
		product: { ...PRODUCT },
		endsAt: null,
		soldCount: 0,
		boughtByMe: false,
		isHost: first.isHost,
		clockOffsetMs: 0,
		error: null,
	};
	// Server time minus local time, estimated from each response midpoint.
	let offset = Date.parse(first.serverNow) - (t0 + firstRtt / 2);
	let pollTimer = null;
	let expiryTimer = null;
	let channel = null;
	// One in-flight read plus a trailing queued read for Realtime/visibility
	// bursts; actions run their own post-commit read via readFresh().
	let disposed = false;
	let seq = 0;
	let applied = 0;
	let bg = null;
	let dirty = false;

	const emit = () => {
		const snap = { ...state };
		for (const fn of listeners) fn(snap);
	};
	const fail = (message) => Promise.reject(new Error(message));

	function apply(row) {
		const alreadyClosed = row.pitchId === state.pitchId && state.phase === "closed";
		state.pitchId = row.pitchId;
		state.pitchNumber = row.pitchNumber;
		state.endsAt = row.endsAt;
		state.soldCount = row.soldCount;
		state.boughtByMe = row.boughtByMe === true;
		state.isHost = row.isHost === true;
		state.clockOffsetMs = offset;
		// Recompute the deadline locally so a stale response that started
		// before expiry cannot reopen a pitch we already closed; an already
		// closed pitch never reopens on the same id, and the server's own
		// 'closed' verdict is authoritative.
		if (alreadyClosed) {
			state.phase = "closed";
		} else if (row.endsAt == null) {
			state.phase = "ready";
		} else {
			const ended =
				row.phase === "closed" ||
				Date.parse(row.endsAt) <= Date.now() + offset;
			state.phase = ended ? "closed" : "live";
		}
		armExpiry();
	}

	function armExpiry() {
		if (expiryTimer) {
			clearTimeout(expiryTimer);
			expiryTimer = null;
		}
		if (disposed || state.phase !== "live" || !state.endsAt) return;
		const pitchId = state.pitchId;
		const ms = Date.parse(state.endsAt) - (Date.now() + offset);
		expiryTimer = setTimeout(() => {
			expiryTimer = null;
			if (disposed || state.pitchId !== pitchId) return;
			state.phase = "closed";
			emit();
			void refresh();
		}, Math.max(0, ms));
	}

	async function readFresh() {
		const id = ++seq;
		const t0 = Date.now();
		try {
			const row = await readState(supabase, roomCode);
			if (disposed || id < applied) return;
			if (!row) throw new Error("No such room");
			applied = id;
			offset = Date.parse(row.serverNow) - (t0 + (Date.now() - t0) / 2);
			apply(row);
			state.error = null;
			emit();
		} catch (err) {
			if (!disposed && id >= applied) {
				state.error = err instanceof Error ? err.message : String(err);
				emit();
			}
		}
	}

	function refresh() {
		if (disposed) return Promise.resolve();
		if (bg) {
			dirty = true;
			return bg;
		}
		bg = readFresh().finally(() => {
			bg = null;
			if (dirty && !disposed) {
				dirty = false;
				void refresh();
			}
		});
		return bg;
	}

	channel = supabase
		.channel(`pt_sales_pitches:${roomCode}`)
		.on(
			"postgres_changes",
			{
				event: "*",
				schema: "public",
				table: "pt_sales_pitches",
				filter: `code=eq.${roomCode}`,
			},
			() => void refresh(),
		)
		.on("system", {}, (payload) => {
			if (payload.status === "ok" && /postgres/i.test(payload.message ?? "")) {
				void refresh();
			}
		})
		.subscribe((status) => {
			if (status === "SUBSCRIBED") void refresh();
		});

	pollTimer = setInterval(() => {
		if (!document.hidden) void refresh();
	}, POLL_MS);
	const onVisible = () => {
		if (!document.hidden) void refresh();
	};
	document.addEventListener("visibilitychange", onVisible);

	// Every action re-reads the authoritative state afterwards, even when
	// the write failed (stale pitch id, lost receipt response).
	async function act(op) {
		if (!state.pitchId) return fail("No pitch yet");
		try {
			await rpc(supabase, "pt_sales_act", {
				p_code: roomCode,
				p_pitch: state.pitchId,
				p_op: op,
			});
		} finally {
			// Post-commit authoritative read; a read failure must not mask a
			// legitimate write result, so it never throws back through here.
			await readFresh();
		}
	}

	const show = {
		configured: true,
		get snapshot() {
			return { ...state };
		},
		subscribe(fn) {
			listeners.add(fn);
			fn({ ...state });
			return () => listeners.delete(fn);
		},
		startPitch: () => act("start"),
		nextSeller: () => act("next"),
		buy: () => act("buy"),
		dispose() {
			disposed = true;
			listeners.clear();
			document.removeEventListener("visibilitychange", onVisible);
			if (pollTimer) clearInterval(pollTimer);
			pollTimer = null;
			if (expiryTimer) clearTimeout(expiryTimer);
			expiryTimer = null;
			if (channel) void supabase.removeChannel(channel);
			channel = null;
		},
	};

	apply(first);
	// No redundant read here: `first` is already authoritative and the
	// channel's SUBSCRIBED/postgres-ready handlers refresh on their own.
	return show;
}

function makeJoinUrl(code) {
	const configured = import.meta.env?.VITE_PLOTWIST_PUBLIC_URL;
	const join = configured
		? new URL(configured)
		: new URL(
			globalThis.location?.pathname ?? "/",
			globalThis.location?.origin ?? "http://localhost",
		);
	join.search = `?mode=sell&room=${code}`;
	return join.toString();
}

async function rpc(supabase, fn, args) {
	const { data, error } = await supabase.rpc(fn, args);
	if (error) throw new Error(error.message);
	return data;
}

async function readState(supabase, code) {
	return rpc(supabase, "pt_sales_state", { p_code: code });
}
