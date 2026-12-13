import { SHOWRUNNER_PROGRAM } from "./program.js";
import { inspectShowrunnerProgram } from "./validate.js";

const TICK_MS = 250;
const TWIST_REVEAL_BEFORE_END_MS = 20_000;
const FIXTURE_INSPECTION = inspectShowrunnerProgram(SHOWRUNNER_PROGRAM);

function initialTelemetry() {
	return {
		signal: "offline",
		talking: null,
		deadAir: false,
		warmth: 0,
		source: "none",
	};
}

function validGeneratedProgram(showscript, storedTwistIds) {
	if (typeof showscript !== "string" || !showscript.trim()) {
		return {
			program: SHOWRUNNER_PROGRAM,
			programStatus: "fixture",
			programSource: "fixture-fallback",
			programError: null,
			twistIds: FIXTURE_INSPECTION.twistIds,
		};
	}
	const inspection = inspectShowrunnerProgram(showscript);
	const ids = Array.isArray(storedTwistIds) ? storedTwistIds.filter((id) => typeof id === "string") : [];
	if (!inspection.errors.length && (ids.length !== 2 || ids.some((id, index) => id !== inspection.twistIds[index]))) {
		inspection.errors.push("stored twist ids do not match the ShowScript");
	}
	if (inspection.errors.length) {
		return {
			program: SHOWRUNNER_PROGRAM,
			programStatus: "fixture",
			programSource: "fixture-fallback",
			programError: `Stored ShowScript invalid: ${inspection.errors[0]}`,
			twistIds: FIXTURE_INSPECTION.twistIds,
		};
	}
	return {
		program: showscript,
		programStatus: "generated",
		// The curated fixture may be deliberately persisted as an offline-safe
		// demo show; keep its provenance honest instead of calling it generated.
		programSource: showscript.trim() === SHOWRUNNER_PROGRAM.trim() ? "demo-fixture" : "generated",
		programError: null,
		twistIds: ids,
	};
}

/**
 * Room-backed showrunner store. The shape intentionally mirrors the local
 * spike store, but all game-changing actions are RPCs against the sales
// room state and every render is derived from the latest authoritative
 * snapshot. Generation streaming is host-local until the completed program
 * is validated and persisted onto the current pitch.
 */
export function createSyncedShowrunnerStore(show, {
	now = () => Date.now(),
	autoTimer = true,
} = {}) {
	let latestShow = show.snapshot;
	let generation = null;
	let state = null;
	let timer = null;
	let revealRefreshPitch = null;
	// Component-level telemetry (host-local): generated actions fired.
	const actionCounts = { vote: 0, buy: 0, start: 0, next: 0 };
	const listeners = new Set();

	function serverNow(at = now()) {
		return at + (Number.isFinite(latestShow?.clockOffsetMs) ? latestShow.clockOffsetMs : 0);
	}

	function endsAtMs() {
		const parsed = Date.parse(latestShow?.endsAt ?? "");
		return Number.isFinite(parsed) ? parsed : null;
	}

	function isTwistRevealed(at = now()) {
		if (latestShow?.twistRevealed === true || latestShow?.phase === "closed") return true;
		const end = endsAtMs();
		return latestShow?.phase === "live" && end !== null && serverNow(at) >= end - TWIST_REVEAL_BEFORE_END_MS;
	}

	function derive(at = now()) {
		const persisted = validGeneratedProgram(latestShow?.showscript, latestShow?.twistIds);
		const streaming = generation?.status === "generating";
		const twistRevealed = isTwistRevealed(at);
		const fallbackTwistId = persisted.twistIds[0] ?? null;
		const leader = typeof latestShow?.twistLeader === "string" ? latestShow.twistLeader : fallbackTwistId;
		const winner = typeof latestShow?.twistWinner === "string" ? latestShow.twistWinner : leader;
		return {
			phase: latestShow?.phase ?? "ready",
			sellerNumber: latestShow?.pitchNumber ?? 1,
			roundId: latestShow?.pitchId ?? null,
			endsAt: endsAtMs(),
			clockOffsetMs: latestShow?.clockOffsetMs ?? 0,
			twistWinner: twistRevealed ? winner : null,
			twistCounts: twistRevealed
				? Object.fromEntries(
						Object.entries(latestShow?.twistCounts ?? {}).filter(
							([id, count]) => typeof id === "string" && Number.isFinite(count) && count >= 0,
						),
					)
				: {},
			twistRevealed,
			soldCount: latestShow?.soldCount ?? 0,
			boughtByMe: latestShow?.boughtByMe === true,
			myTwistVote: latestShow?.myTwistVote ?? null,
			isHost: latestShow?.isHost === true,
			roomCode: latestShow?.roomCode ?? null,
			joinUrl: latestShow?.joinUrl ?? null,
			program: streaming ? generation.program : persisted.program,
			programStatus: streaming ? "generating" : persisted.programStatus,
			programSource: streaming ? "generating" : persisted.programSource,
			actionCounts: { ...actionCounts },
			programError: generation?.error ?? persisted.programError,
			twistIds: streaming ? generation.twistIds : persisted.twistIds,
			fallbackTwistId,
			telemetry: state?.telemetry ?? initialTelemetry(),
			error: latestShow?.error ?? null,
		};
	}

	function emit(at = now()) {
		state = derive(at);
		for (const listener of listeners) listener(state);
	}

	function stopTimer() {
		if (timer !== null) {
			clearInterval(timer);
			timer = null;
		}
	}

	function tick(at = now()) {
		if (!state) emit(at);
		const end = endsAtMs();
		if (
			latestShow?.phase === "live" &&
			end !== null &&
			serverNow(at) >= end - TWIST_REVEAL_BEFORE_END_MS &&
			revealRefreshPitch !== latestShow.pitchId
		) {
			revealRefreshPitch = latestShow.pitchId;
			void show.refresh?.();
		}
		emit(at);
		ensureTimer();
		return state;
	}

	function ensureTimer() {
		if (!autoTimer) return;
		if (latestShow?.phase === "live" && timer === null) {
			timer = setInterval(() => tick(), TICK_MS);
			if (typeof timer.unref === "function") timer.unref();
		} else if (latestShow?.phase !== "live") {
			stopTimer();
		}
	}

	async function perform(operation) {
		try {
			const result = await operation();
			return result ?? state;
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			latestShow = { ...latestShow, error: message };
			emit();
			throw error;
		}
	}

	const unsubscribe = show.subscribe((snapshot) => {
		latestShow = snapshot;
		if (snapshot.phase !== "live") revealRefreshPitch = null;
		emit();
		ensureTimer();
	});

	return {
		show,
		get snapshot() {
			if (!state) emit();
			return state;
		},
		subscribe(listener) {
			listeners.add(listener);
			listener(state ?? derive());
			return () => listeners.delete(listener);
		},
		startPitch() {
			actionCounts.start += 1;
			return perform(() => show.startPitch());
		},
		nextSeller() {
			actionCounts.next += 1;
			return perform(() => show.nextSeller());
		},
		buyIn() {
			actionCounts.buy += 1;
			return perform(() => show.buy());
		},
		voteTwist(twistId) {
			actionCounts.vote += 1;
			return perform(() => show.voteTwist(twistId));
		},
		refresh() {
			return show.refresh?.() ?? Promise.resolve();
		},
		setProgram(program, { status = "generated", error = null, twistIds = [] } = {}) {
			if (status === "generating") {
				generation = {
					status,
					program: String(program ?? ""),
					error: null,
					twistIds: Array.isArray(twistIds) ? twistIds : [],
				};
			} else {
				// For a synced room the server pitch owns the armed program. This
				// path clears a host-local stream after failure/cancellation while
				// preserving the previously persisted program for everyone.
				generation = error ? { status: "idle", program: "", error, twistIds: [] } : null;
			}
			emit();
		},
		async armProgram(program, { twistIds = [] } = {}) {
			await perform(() => show.setShowscript(program, twistIds));
			generation = null;
			emit();
			return state;
		},
		setTelemetry(patch) {
			state = {
				...derive(),
				telemetry: {
					...(state?.telemetry ?? initialTelemetry()),
					...patch,
				},
			};
			for (const listener of listeners) listener(state);
		},
		tick,
		dispose() {
			stopTimer();
			unsubscribe();
			listeners.clear();
		},
	};
}
