const PITCH_MS = 30_000;
const REVEAL_MS = 10_000;
const LOTS = [
	["Umbrella", "Only opens indoors.", "Haunted-house operators", "Need a surprise that resets between tours."],
	["Doorbell", "Whispers instead of ringing.", "Night-shift nurses", "Need to call for help without waking the ward."],
	["Alarm clock", "Only goes off when you fall asleep.", "Overnight librarians", "Need to stay awake without shushing each other."],
	["Toaster", "Prints an apology on every slice.", "Wedding caterers", "Need a way to make up for a late breakfast."],
	["Suitcase", "Rolls only when pulled backward.", "Theater stagehands", "Need to move props without turning their backs on the stage."],
	["Desk fan", "Blows air in one short burst.", "Birthday party hosts", "Need to blow out every candle at once."],
	["Kitchen timer", "Claps when time is up.", "Talent show judges", "Need a friendly way to cut short an act that runs long."],
	["Flashlight", "Lights up shoes, nothing else.", "Museum night guards", "Need to spot visitors without lighting up the exhibits."],
];

function shuffledLots(random, previousLot) {
	const deck = [...LOTS];
	for (let index = deck.length - 1; index > 0; index -= 1) {
		const swap = Math.floor(random() * (index + 1));
		[deck[index], deck[swap]] = [deck[swap], deck[index]];
	}
	if (deck.at(-1) === previousLot) [deck[0], deck[deck.length - 1]] = [deck.at(-1), deck[0]];
	return deck;
}

export function createSalesRehearsal({ now = Date.now, random = Math.random, schedule = setTimeout, cancel = clearTimeout } = {}) {
	const listeners = new Set();
	let deck = shuffledLots(random);
	let lot = deck.pop();
	let pitchNumber = 1;
	let startedAt = null;
	let bought = false;
	let timer = null;

	function snapshot(at = now()) {
		const endsAt = startedAt === null ? null : startedAt + PITCH_MS;
		const phase = endsAt === null ? "ready" : at < endsAt ? "live" : "closed";
		const revealed = startedAt !== null && at >= startedAt + REVEAL_MS;
		return {
			isHost: true,
			pitchId: `rehearsal-${pitchNumber}`,
			pitchNumber,
			phase,
			endsAt: endsAt === null ? null : new Date(endsAt).toISOString(),
			product: { title: lot[0], feature: lot[1] },
			buyer: revealed ? { name: lot[2], need: lot[3] } : null,
			soldCount: Number(bought),
		};
	}

	function publish() {
		if (timer !== null) cancel(timer);
		timer = null;
		const at = now();
		const state = snapshot(at);
		if (state.phase === "live") {
			const nextAt = startedAt + (state.buyer ? PITCH_MS : REVEAL_MS);
			timer = schedule(publish, nextAt - at);
		}
		for (const listener of listeners) listener(state);
	}

	return {
		subscribe(listener) {
			listeners.add(listener);
			listener(snapshot());
			return () => listeners.delete(listener);
		},
		startPitch() {
			if (startedAt !== null) return;
			startedAt = now();
			publish();
		},
		buy() {
			const state = snapshot();
			if (state.phase !== "live" || !state.buyer || bought) return;
			bought = true;
			publish();
		},
		nextSeller() {
			if (snapshot().phase !== "closed") return;
			if (!deck.length) deck = shuffledLots(random, lot);
			lot = deck.pop();
			pitchNumber += 1;
			startedAt = null;
			bought = false;
			publish();
		},
		dispose() {
			if (timer !== null) cancel(timer);
			timer = null;
			listeners.clear();
		},
	};
}
