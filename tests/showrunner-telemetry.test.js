import assert from "node:assert/strict";
import test from "node:test";
import { createLivewireController } from "../src/livewire/controller.js";
import { createShowrunnerStore } from "../src/showrunner/store.js";
import { createShowrunnerTelemetry } from "../src/showrunner/telemetry.js";

test("Livewire reducer snapshots reach showrunner telemetry as coarse display state", async () => {
	const store = createShowrunnerStore({ autoTimer: false });
	let clockAt = 1_000;
	const controller = createLivewireController({ now: () => clockAt });
	const telemetry = createShowrunnerTelemetry(store, { controller });
	const startedAt = clockAt;
	const source = {
		mode: "replay",
		async start(callbacks) {
			callbacks.signal("replay", startedAt);
			callbacks.emit({ at: startedAt, talking: true, happy: 0.85, signal: "replay" });
			callbacks.emit({ at: startedAt + 3_000, talking: true, happy: 0.85, signal: "replay" });
		},
		async stop() {},
	};

	await telemetry.controller.start(source);
	const snap = store.snapshot.telemetry;
	assert.equal(snap.signal, "replay");
	assert.equal(snap.source, "replay");
	assert.equal(snap.talking, true);
	assert.equal(snap.deadAir, false);
	assert.ok(snap.warmth >= 30);
	assert.equal(typeof snap.warmth, "number");

	clockAt = startedAt + 3_000;
	await telemetry.dispose();
	store.dispose();
});
