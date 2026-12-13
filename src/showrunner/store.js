const ROUND_MS = 30_000;
const TWIST_AFTER_MS = 10_000;
const TICK_MS = 250;

function zeroCounts(ids) {
	return Object.fromEntries((ids ?? []).map((id) => [id, 0]));
}

function initialTelemetry() {
	return {
		signal: "offline",
		talking: null,
		deadAir: false,
		warmth: 0,
		source: "none",
	};
}

function initialRound(sellerNumber = 1) {
	return {
		phase: "ready",
		sellerNumber,
		roundId: `demo-${sellerNumber}`,
		startedAt: null,
		endsAt: null,
		twistWinner: null,
		twistRevealed: false,
		myTwistVote: null,
		soldCount: 0,
		boughtByMe: false,
		telemetry: initialTelemetry(),
	};
}

/**
 * Local showrunner spike store. It deliberately mirrors the shape of the
 * future room contract without depending on Supabase: generated OpenUI
 * actions mutate this store, and every role surface re-renders from it.
 */
export function createShowrunnerStore({
	now = () => Date.now(),
	autoTimer = true,
	program = null,
	programStatus = "fixture",
	twistIds = ["crime", "ex"],
} = {}) {
	let state = {
		...initialRound(),
		error: null,
		program,
		programStatus,
		programError: null,
		actionCounts: { vote: 0, buy: 0, start: 0, next: 0 },
		voteCounts: zeroCounts(twistIds),
		twistCounts: {},
		twistIds,
		fallbackTwistId: twistIds[0] ?? null,
	};
	let timer = null;
	const listeners = new Set();

	function snapshot() {
		return state;
	}

	function emit() {
		for (const listener of listeners) listener(state);
	}

	function remainingMs(at = now()) {
		if (!state.endsAt) return null;
		return Math.max(0, state.endsAt - at);
	}

	function bumpAction(key) {
		setState({ actionCounts: { ...state.actionCounts, [key]: (state.actionCounts?.[key] ?? 0) + 1 } });
	}

	function setState(patch) {
		state = {
			...state,
			...patch,
			telemetry: patch.telemetry ? { ...patch.telemetry } : state.telemetry,
		};
		emit();
	}

	function stopTimer() {
		if (timer !== null) {
			clearInterval(timer);
			timer = null;
		}
	}

	function closePitch(at = now()) {
		if (state.phase !== "live") return snapshot();
		stopTimer();
		setState({ phase: "closed", endsAt: state.endsAt ?? at });
		return snapshot();
	}

	function tick(at = now()) {
		if (state.phase !== "live") return snapshot();
		const patch = {};
		if (!state.twistRevealed && state.startedAt !== null && at - state.startedAt >= TWIST_AFTER_MS) {
			patch.twistRevealed = true;
			patch.twistCounts = { ...state.voteCounts };
			if (!state.twistWinner) patch.twistWinner = state.fallbackTwistId;
		}
		if (Object.keys(patch).length) setState(patch);
		if (remainingMs(at) <= 0) closePitch(at);
		return snapshot();
	}

	function ensureTimer() {
		if (!autoTimer || timer !== null) return;
		timer = setInterval(() => tick(), TICK_MS);
		if (typeof timer.unref === "function") timer.unref();
	}

	return {
		get snapshot() {
			return snapshot();
		},
		subscribe(listener) {
			listeners.add(listener);
			listener(snapshot());
			return () => listeners.delete(listener);
		},
		startPitch() {
			if (state.phase !== "ready") {
				setState({ error: "The pitch is already running or closed" });
				return Promise.reject(new Error(state.error));
			}
			const at = now();
			bumpAction("start");
			setState({
				phase: "live",
				startedAt: at,
				endsAt: at + ROUND_MS,
				error: null,
			});
			ensureTimer();
			return Promise.resolve(snapshot());
		},
		voteTwist(twistId) {
			if (typeof twistId !== "string" || !/^[a-z0-9-]{2,24}$/.test(twistId) || !state.twistIds.includes(twistId)) {
				setState({ error: "Unknown twist" });
				return Promise.reject(new Error("Unknown twist"));
			}
			if (state.twistRevealed || state.phase === "closed") {
				setState({ error: "The twist is already fixed" });
				return Promise.reject(new Error(state.error));
			}
			bumpAction("vote");
			const voteCounts = { ...state.voteCounts };
			if (state.myTwistVote && state.myTwistVote !== twistId) {
				voteCounts[state.myTwistVote] = Math.max(0, (voteCounts[state.myTwistVote] ?? 0) - 1);
			}
			if (state.myTwistVote !== twistId) voteCounts[twistId] = (voteCounts[twistId] ?? 0) + 1;
			setState({ twistWinner: twistId, myTwistVote: twistId, voteCounts, error: null });
			return Promise.resolve(snapshot());
		},
		buyIn() {
			if (state.phase !== "live" || !state.twistRevealed) {
				setState({ error: "Wait for the plot twist" });
				return Promise.reject(new Error(state.error));
			}
			if (state.boughtByMe) return Promise.resolve(snapshot());
			bumpAction("buy");
			setState({
				soldCount: state.soldCount + 1,
				boughtByMe: true,
				error: null,
			});
			return Promise.resolve(snapshot());
		},
		nextSeller() {
			if (state.phase !== "closed") {
				setState({ error: "Wait for the final count" });
				return Promise.reject(new Error(state.error));
			}
			stopTimer();
			const sellerNumber = state.sellerNumber + 1;
			bumpAction("next");
			setState({ ...initialRound(sellerNumber), error: null, actionCounts: state.actionCounts, voteCounts: zeroCounts(state.twistIds), twistCounts: {} });
			return Promise.resolve(snapshot());
		},
		tick,
		closePitch,
		setTelemetry(patch) {
			setState({
				telemetry: {
					...state.telemetry,
					...patch,
				},
			});
		},
		armProgram(program, { twistIds: nextTwistIds = null } = {}) {
			const hasNextIds = Array.isArray(nextTwistIds);
			const validIds = hasNextIds ? nextTwistIds.filter((id) => /^[a-z0-9-]{2,24}$/.test(id)).slice(0, 2) : [];
			setState({
				program,
				programStatus: "generated",
				programError: null,
				twistIds: hasNextIds ? validIds : state.twistIds,
				fallbackTwistId: hasNextIds ? (validIds[0] ?? null) : state.fallbackTwistId,
				voteCounts: hasNextIds ? zeroCounts(validIds) : state.voteCounts,
				twistCounts: hasNextIds ? {} : state.twistCounts,
			});
			return Promise.resolve(snapshot());
		},
		setProgram(program, { status = "generated", error = null, twistIds: nextTwistIds = null } = {}) {
			const hasNextIds = Array.isArray(nextTwistIds);
			const validIds = hasNextIds ? nextTwistIds.filter((id) => /^[a-z0-9-]{2,24}$/.test(id)).slice(0, 2) : [];
			setState({
				program,
				programStatus: status,
				programError: error,
				twistIds: hasNextIds ? validIds : state.twistIds,
				fallbackTwistId: hasNextIds ? (validIds[0] ?? null) : state.fallbackTwistId,
				voteCounts: hasNextIds ? zeroCounts(validIds) : state.voteCounts,
				twistCounts: hasNextIds ? {} : state.twistCounts,
			});
		},
		dispose() {
			stopTimer();
			listeners.clear();
		},
	};
}

export function handleShowrunnerAction(store, event) {
	if (!event || typeof event.type !== "string") return;
	if (event.type === "VoteTwist") {
		void store.voteTwist(event.params?.twistId);
	} else if (event.type === "BuyIn") {
		void store.buyIn();
	} else if (event.type === "StartPitch") {
		void store.startPitch();
	} else if (event.type === "NextSeller") {
		void store.nextSeller();
	}
}
