import { SOLO_LOTS } from "./deck.js";

/**
 * Daily lot: one curated lot per UTC date, identical for every player.
 * Deterministic by construction (hash of the date key into the deck), so
 * the daily is a shared, fair target — generated lots are deliberately not
 * used here because their copy differs per player and per generation.
 */

export function utcDateKey(date = new Date()) {
	const year = date.getUTCFullYear();
	const month = String(date.getUTCMonth() + 1).padStart(2, "0");
	const day = String(date.getUTCDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

function hashText(text) {
	let hash = 2166136261;
	for (let index = 0; index < text.length; index += 1) {
		hash = Math.imul(hash ^ text.charCodeAt(index), 16777619) >>> 0;
	}
	return hash;
}

export function dailyLotForDate(dateKey, lots = SOLO_LOTS) {
	const key = String(dateKey ?? utcDateKey());
	return lots[hashText(key) % lots.length];
}
