/**
 * Livewire-shaped telemetry bridge for solo.
 *
 * Sources (labelled by `source`, never conflated):
 * - "replay": the scripted fixture from src/livewire/replay.js — renderer /
 *   reducer evidence only, NOT camera evidence.
 * - "external": CustomEvents named "plotwist:telemetry" dispatched on
 *   window with detail { talking, happy, signal }. A future Electron solo
 *   host running SmartSpectra could publish the same shape; the browser
 *   solo path itself captures no camera and makes no clinical claims.
 *
 * Samples go stale after STALE_MS so a dead source degrades to
 * hold-to-project / mic instead of fabricating voice or warmth.
 */

export const TELEMETRY_STALE_MS = 1500;
export const TELEMETRY_EVENT = "plotwist:telemetry";

export function createTelemetryBridge() {
	let sample = { talking: null, happy: null, signal: "none" };
	let source = "none";
	let updatedAt = 0;

	return {
		ingest(candidate, at = Date.now(), nextSource = "external") {
			if (!candidate || typeof candidate !== "object") return false;
			const talking =
				typeof candidate.talking === "boolean" ? candidate.talking : null;
			const happy =
				typeof candidate.happy === "number" && Number.isFinite(candidate.happy)
					? Math.max(0, Math.min(1, candidate.happy))
					: null;
			if (talking === null && happy === null) return false;
			sample = {
				talking,
				happy,
				signal: typeof candidate.signal === "string" ? candidate.signal : nextSource,
			};
			source = nextSource;
			updatedAt = at;
			return true;
		},
		read(at = Date.now()) {
			if (source === "none" || at - updatedAt > TELEMETRY_STALE_MS) {
				return { talking: null, happy: null, signal: source === "none" ? "none" : "stale", source };
			}
			return { ...sample, source };
		},
		reset() {
			sample = { talking: null, happy: null, signal: "none" };
			source = "none";
			updatedAt = 0;
		},
	};
}
