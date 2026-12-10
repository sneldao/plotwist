// Shared show interface for plotwist (Agent B).
// createDemoShow() runs entirely in memory for the homepage preview and
// offline playtests. createLiveShow({ code, host }) talks to Supabase:
// anonymous auth, RPC-only writes, Realtime + polling reads.

const CHANNELS = new Set(["news", "wildlife"]);
const SIGNED_URL_TTL_SECONDS = 3600;
const SIGNED_URL_REFRESH_MS = 55 * 60 * 1000;
const PROP_MAX_BYTES = 3 * 1024 * 1024;
const PROP_TYPES = new Map([
	["image/jpeg", "jpg"],
	["image/png", "png"],
	["image/webp", "webp"],
]);
const POLL_MS = 5000;

// crypto.randomUUID is secure-context only; getRandomValues works on plain
// HTTP venue IPs, so fall back to a random 128-bit hex id there.
const randomId = () =>
	globalThis.crypto.randomUUID?.() ??
	Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (byte) =>
		byte.toString(16).padStart(2, "0"),
	).join("");

function tally(ballots) {
	const counts = { news: 0, wildlife: 0 };
	for (const choice of ballots.values()) counts[choice] += 1;
	if (counts.news === 0 && counts.wildlife === 0) return "news";
	return counts.news >= counts.wildlife ? "news" : "wildlife";
}

export function createDemoShow() {
	const listeners = new Set();
	const ballots = new Map();
	const state = {
		configured: false,
		mode: "demo",
		roomCode: null,
		joinUrl: "",
		roundId: randomId(),
		phase: "join",
		winner: null,
		propUrl: null,
		propObjectUrl: null,
		myVote: null,
		isHost: true,
		error: null,
	};
	const emit = () => {
		const snap = { ...state };
		for (const fn of listeners) fn(snap);
	};
	const fail = (message) => Promise.reject(new Error(message));
	const show = {
		configured: false,
		get snapshot() {
			return { ...state };
		},
		subscribe(fn) {
			listeners.add(fn);
			fn({ ...state });
			return () => listeners.delete(fn);
		},
		async openVote() {
			if (state.phase !== "join") return fail("Cannot open voting now");
			state.phase = "vote";
			emit();
		},
		async reveal() {
			if (state.phase === "reveal") return;
			if (state.phase !== "vote") return fail("Nothing to reveal");
			state.phase = "reveal";
			state.winner = tally(ballots);
			emit();
		},
		async replay() {
			if (state.phase !== "reveal") return fail("Cannot replay yet");
			state.phase = "join";
			state.winner = null;
			state.myVote = null;
			state.roundId = randomId();
			ballots.clear();
			emit();
		},
		async vote(channel) {
			if (!CHANNELS.has(channel)) return fail("Bad choice");
			if (state.phase !== "vote") return fail("Voting is not open");
			ballots.set("me", channel);
			state.myVote = channel;
			emit();
		},
		async uploadProp(file) {
			if (state.phase !== "join") return fail("Cannot set prop now");
			if (!file || !PROP_TYPES.has(file.type)) return fail("Bad prop type");
			if (file.size > PROP_MAX_BYTES) return fail("Prop too large");
			if (state.propObjectUrl) URL.revokeObjectURL(state.propObjectUrl);
			state.propObjectUrl = URL.createObjectURL(file);
			state.propUrl = state.propObjectUrl;
			emit();
		},
		dispose() {
			listeners.clear();
			if (state.propObjectUrl) URL.revokeObjectURL(state.propObjectUrl);
			state.propObjectUrl = null;
		},
	};
	return show;
}

export async function createLiveShow({ code = null, host = false } = {}) {
	const url = import.meta.env?.VITE_SUPABASE_URL;
	const key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY;
	if (!url || !key) {
		throw new Error("Supabase is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY)");
	}
	const { createClient } = await import("@supabase/supabase-js");
	const supabase = createClient(url, key);

	const existing = await supabase.auth.getSession();
	const anon = existing.data.session
		? null
		: await supabase.auth.signInAnonymously();
	const session = existing.data.session ?? anon?.data.session;
	const user = session?.user;
	if (!user) {
		throw new Error(
			existing.error?.message ?? anon?.error?.message ?? "Anonymous sign-in failed",
		);
	}

	let roomCode;
	if (code) {
		roomCode = await rpc(supabase, "pt_enter", { p_code: code });
	} else {
		roomCode = await rpc(supabase, "pt_enter", {});
	}

	const row = await readRoom(supabase, roomCode);
	if (host && row.host_id !== user.id) {
		throw new Error("This room belongs to a different host");
	}

	const listeners = new Set();
	const state = {
		configured: true,
		mode: "live",
		roomCode,
		joinUrl: makeJoinUrl(roomCode),
		roundId: row.round_id,
		phase: row.phase,
		winner: row.winner,
		propUrl: null,
		myVote: null,
		isHost: row.host_id === user.id,
		error: null,
	};
	let propPath = row.prop_path;
	let propSignedAt = 0;
	let pollTimer = null;
	let channel = null;
	let refreshing = false;
	let dirty = false;
	let disposed = false;
	let seq = 0;

	const emit = () => {
		const snap = { ...state };
		for (const fn of listeners) fn(snap);
	};
	const fail = (message) => Promise.reject(new Error(message));

	async function refresh() {
		if (disposed) return;
		if (refreshing) {
			dirty = true;
			return;
		}
		refreshing = true;
		const mySeq = ++seq;
		try {
			const next = await readRoom(supabase, roomCode);
			if (disposed || mySeq < seq) return;
			const roundChanged = next.round_id !== state.roundId;
			state.roundId = next.round_id;
			state.phase = next.phase;
			state.winner = next.winner;
			if (roundChanged || next.prop_path !== propPath) {
				propSignedAt = 0;
				state.propUrl = null;
			}
			propPath = next.prop_path;
			const { data: ballot, error: ballotError } = await supabase
				.from("pt_ballots")
				.select("choice")
				.eq("round_id", next.round_id)
				.eq("uid", user.id)
				.maybeSingle();
			if (ballotError) throw new Error(ballotError.message);
			if (disposed || mySeq < seq) return;
			state.myVote = ballot?.choice ?? null;
			if (propPath && Date.now() - propSignedAt > SIGNED_URL_REFRESH_MS) {
				const { data: signed, error: signError } = await supabase.storage
					.from("pt-props")
					.createSignedUrl(propPath, SIGNED_URL_TTL_SECONDS);
				if (signError) throw new Error(signError.message);
				if (disposed || mySeq < seq) return;
				state.propUrl = signed.signedUrl;
				propSignedAt = Date.now();
			} else if (!propPath) {
				state.propUrl = null;
				propSignedAt = 0;
			}
			state.error = null;
			emit();
		} catch (err) {
			if (!disposed) {
				state.error = err instanceof Error ? err.message : String(err);
				emit();
			}
		} finally {
			refreshing = false;
			if (dirty) {
				dirty = false;
				void refresh();
			}
		}
	}

	function startPolling() {
		if (pollTimer) return;
		pollTimer = setInterval(() => {
			if (!document.hidden) void refresh();
		}, POLL_MS);
	}

	channel = supabase
		.channel(`pt_rooms:${roomCode}`)
		.on(
			"postgres_changes",
			{ event: "UPDATE", schema: "public", table: "pt_rooms", filter: `code=eq.${roomCode}` },
			() => void refresh(),
		)
		.on("system", {}, (payload) => {
			// Postgres stream is live: pull the authoritative row so we never
			// miss an UPDATE that landed between SUBSCRIBED and stream-ready.
			if (payload.status === "ok" && /postgres/i.test(payload.message ?? "")) {
				void refresh();
			}
		})
		.subscribe((status) => {
			if (status === "SUBSCRIBED") void refresh();
		});
	startPolling();
	const onVisible = () => {
		if (!document.hidden) void refresh();
	};
	document.addEventListener("visibilitychange", onVisible);

	const act = (op, arg = null) =>
		rpc(supabase, "pt_act", {
			p_code: roomCode,
			p_round: state.roundId,
			p_op: op,
			p_arg: arg,
		});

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
		async openVote() {
			await act("open");
			await refresh();
		},
		async reveal() {
			// The SDK attaches the current token/apikey; no stale capture.
			const { error } = await supabase.functions.invoke("reveal", {
				body: { code: roomCode, roundId: state.roundId },
			});
			if (error) throw error;
			await refresh();
		},
		async replay() {
			await act("replay");
			await refresh();
		},
		async vote(choice) {
			if (!CHANNELS.has(choice)) return fail("Bad choice");
			await act("vote", choice);
			state.myVote = choice;
			emit();
		},
		async uploadProp(file) {
			if (!file || !PROP_TYPES.has(file.type)) return fail("Bad prop type");
			if (file.size > PROP_MAX_BYTES) return fail("Prop too large");
			const path = `${roomCode}/${state.roundId}/${randomId()}.${PROP_TYPES.get(file.type)}`;
			const { error } = await supabase.storage.from("pt-props").upload(path, file);
			if (error) throw new Error(error.message);
			await act("prop", path);
			propSignedAt = 0;
			await refresh();
		},
		dispose() {
			disposed = true;
			listeners.clear();
			document.removeEventListener("visibilitychange", onVisible);
			if (pollTimer) clearInterval(pollTimer);
			pollTimer = null;
			if (channel) void supabase.removeChannel(channel);
			channel = null;
		},
	};

	await refresh();
	return show;
}

function makeJoinUrl(code) {
	const join = new URL(globalThis.location?.pathname ?? "/", globalThis.location?.origin ?? "http://localhost");
	join.search = `?room=${code}`;
	return join.toString();
}

async function rpc(supabase, fn, args) {
	const { data, error } = await supabase.rpc(fn, args);
	if (error) throw new Error(error.message);
	return data;
}

async function readRoom(supabase, code) {
	const { data, error } = await supabase
		.from("pt_rooms")
		.select("code,host_id,round_id,phase,winner,prop_path")
		.eq("code", code)
		.single();
	if (error) throw new Error(error.message);
	return data;
}
