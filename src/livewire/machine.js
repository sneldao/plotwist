export const LIVEWIRE_CARDS = Object.freeze([
	Object.freeze({
		id: "snooze-memory",
		threshold: 30,
		title: "It remembers every snooze.",
	}),
	Object.freeze({
		id: "lie-detector",
		threshold: 65,
		title: "It brightens when you lie to it.",
	}),
	Object.freeze({
		id: "afraid-dark",
		threshold: 100,
		title: "It is afraid of the dark.",
	}),
]);

export const LIVEWIRE_TUNING = Object.freeze({
	deadAirMs: 2500,
	smileThreshold: 0.6,
	chargePerSecond: 10,
	decayPerSecond: 1.5,
	drainPerSecond: 14,
	inputTimeoutMs: 1200,
	maxStepMs: 5000,
	maxWarmth: 100,
});

const SIGNALS = new Set(["offline", "starting", "ok", "degraded", "lost", "replay"]);

function clamp(value, min, max) {
	return Math.min(max, Math.max(min, value));
}

function finiteTime(value) {
	return Number.isFinite(value) && value >= 0;
}

function rounded(value) {
	return Math.round(value * 10) / 10;
}

export function createLivewireMachine(options = {}) {
	const tuning = { ...LIVEWIRE_TUNING, ...options };
	const cards = [...LIVEWIRE_CARDS].sort((a, b) => a.threshold - b.threshold);
	const state = {
		signal: "offline",
		talking: null,
		happy: null,
		smiling: false,
		deadAir: false,
		activeCharge: false,
		warmth: 0,
		silenceMs: 0,
		unlockedIds: [],
		brightIdeaUnlocked: false,
		peakWarmth: 0,
		deadAirCount: 0,
		currentDeadAirMs: 0,
		longestDeadAirMs: 0,
		scoringActive: true,
		seenInput: false,
		lastInputAt: null,
		lastAt: null,
	};

	function unlockCards() {
		for (const card of cards) {
			if (state.warmth >= card.threshold && !state.unlockedIds.includes(card.id)) {
				state.unlockedIds.push(card.id);
			}
		}
		const finalCard = cards.at(-1);
		if (finalCard && state.unlockedIds.includes(finalCard.id)) {
			state.brightIdeaUnlocked = true;
		}
	}

	function advance(at) {
		if (!finiteTime(at)) throw new Error("Livewire time must be a non-negative number");
		if (state.lastAt === null) {
			state.lastAt = at;
			return;
		}
		if (at < state.lastAt) throw new Error("Livewire time cannot move backwards");
		const dt = Math.min(at - state.lastAt, tuning.maxStepMs);
		state.lastAt = at;
		if (!state.seenInput) return;

		state.smiling = state.happy !== null && state.happy >= tuning.smileThreshold;
		if (state.signal !== "ok" && state.signal !== "replay") {
			state.activeCharge = false;
			return;
		}
		if (!state.scoringActive) {
			state.activeCharge = false;
			return;
		}

		if (state.talking === true) state.silenceMs = 0;
		else if (state.talking === false) state.silenceMs += dt;
		else state.silenceMs = 0;

		const wasDeadAir = state.deadAir;
		state.deadAir = state.talking === false && state.silenceMs >= tuning.deadAirMs;
		state.activeCharge = state.talking === true && state.smiling && !state.deadAir;
		if (state.deadAir) {
			if (!wasDeadAir) state.deadAirCount += 1;
			state.currentDeadAirMs = state.silenceMs - tuning.deadAirMs;
			state.longestDeadAirMs = Math.max(state.longestDeadAirMs, state.currentDeadAirMs);
		} else {
			state.currentDeadAirMs = 0;
		}

		if (dt > 0) {
			if (state.activeCharge) {
				state.warmth += tuning.chargePerSecond * (dt / 1000);
			} else if (state.deadAir) {
				state.warmth -= tuning.drainPerSecond * (dt / 1000);
			} else if (state.talking !== null) {
				state.warmth -= tuning.decayPerSecond * (dt / 1000);
			}
		}
		state.warmth = clamp(state.warmth, 0, tuning.maxWarmth);
		state.peakWarmth = Math.max(state.peakWarmth, state.warmth);
		unlockCards();
	}

	function snapshot() {
		const unlockedCards = cards.filter((card) => state.unlockedIds.includes(card.id));
		return {
			signal: state.signal,
			talking: state.talking,
			happy: state.happy,
			smiling: state.smiling,
			deadAir: state.deadAir,
			activeCharge: state.activeCharge,
			warmth: rounded(state.warmth),
			silenceMs: Math.round(state.silenceMs),
			unlockedCards,
			nextCard: cards.find((card) => !state.unlockedIds.includes(card.id)) ?? null,
			brightIdeaUnlocked: state.brightIdeaUnlocked,
			peakWarmth: rounded(state.peakWarmth),
			deadAirCount: state.deadAirCount,
			longestDeadAirMs: Math.round(state.longestDeadAirMs),
			scoringActive: state.scoringActive,
		};
	}

	return {
		input(sample) {
			if (!sample || typeof sample !== "object") throw new Error("Livewire input must be an object");
			const at = sample.at;
			if (!finiteTime(at)) throw new Error("Livewire input needs a non-negative timestamp");
			if (sample.signal !== undefined && !SIGNALS.has(sample.signal)) throw new Error("Unknown Livewire signal state");
			if (
				sample.talking !== undefined &&
				sample.talking !== null &&
				typeof sample.talking !== "boolean"
			) {
				throw new Error("Livewire talking must be true, false, or null");
			}
			if (
				sample.happy !== undefined &&
				sample.happy !== null &&
				(!Number.isFinite(sample.happy) || sample.happy < 0 || sample.happy > 1)
			) {
				throw new Error("Livewire happy score must be null or between 0 and 1");
			}

			if (state.lastAt === null) state.lastAt = at;
			else advance(at);

			state.signal = sample.signal !== undefined ? sample.signal : "ok";
			if (sample.talking !== undefined) {
				state.talking = sample.talking;
				state.seenInput = true;
			}
			if (sample.happy !== undefined) {
				state.happy = sample.happy;
				state.seenInput = true;
			}
			if (state.seenInput) state.lastInputAt = at;
			advance(at);
			return snapshot();
		},
		setSignal(signal, at = state.lastAt ?? 0) {
			if (!SIGNALS.has(signal)) throw new Error("Unknown Livewire signal state");
			advance(at);
			state.signal = signal;
			advance(at);
			return snapshot();
		},
		setScoringActive(active, at = state.lastAt ?? 0) {
			if (typeof active !== "boolean") throw new Error("Livewire scoring state must be boolean");
			if (!finiteTime(at)) throw new Error("Livewire scoring time must be a non-negative number");
			if (active === state.scoringActive) return snapshot();
			if (!active) {
				advance(at);
				state.scoringActive = false;
				state.activeCharge = false;
			} else {
				state.scoringActive = true;
				state.silenceMs = 0;
				state.lastAt = at;
			}
			return snapshot();
		},
		tick(at) {
			if (!finiteTime(at)) throw new Error("Livewire tick needs a non-negative timestamp");
			const inputWentStale =
				state.seenInput &&
				state.lastInputAt !== null &&
				at - state.lastInputAt > tuning.inputTimeoutMs &&
				(state.signal === "ok" || state.signal === "replay");
			if (inputWentStale) {
				const lostAt = state.lastInputAt + tuning.inputTimeoutMs;
				if (state.lastAt !== null && lostAt > state.lastAt) advance(lostAt);
				state.signal = "lost";
			}
			advance(at);
			return snapshot();
		},
		reset(at = 0) {
			state.signal = "offline";
			state.talking = null;
			state.happy = null;
			state.smiling = false;
			state.deadAir = false;
			state.activeCharge = false;
			state.warmth = 0;
			state.silenceMs = 0;
			state.unlockedIds = [];
			state.brightIdeaUnlocked = false;
			state.peakWarmth = 0;
			state.deadAirCount = 0;
			state.currentDeadAirMs = 0;
			state.longestDeadAirMs = 0;
			state.scoringActive = true;
			state.seenInput = false;
			state.lastInputAt = null;
			state.lastAt = finiteTime(at) ? at : 0;
			return snapshot();
		},
		snapshot,
	};
}
