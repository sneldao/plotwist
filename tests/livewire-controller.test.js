import assert from "node:assert/strict";
import test from "node:test";
import { createLivewireController } from "../src/livewire/controller.js";

test("retryable source errors are surfaced without stopping the session", async () => {
	const controller = createLivewireController({ now: () => 1000 });
	let callbacks;
	const source = {
		mode: "live",
		start(nextCallbacks) {
			callbacks = nextCallbacks;
		},
		async stop() {},
	};
	await controller.start(source);
	callbacks.error("temporary network trouble", { fatal: false });
	const snap = controller.snapshot();
	assert.equal(snap.running, true);
	assert.equal(snap.mode, "live");
	assert.equal(snap.error, "temporary network trouble");
	await controller.stop();
});

test("fatal source errors stop the camera session and surface the error honestly", async () => {
	const controller = createLivewireController({ now: () => 1000 });
	let callbacks;
	let stopped = false;
	const stream = { id: "stream" };
	const source = {
		mode: "live",
		start(nextCallbacks) {
			callbacks = nextCallbacks;
		},
		async stop() {
			stopped = true;
		},
	};
	await controller.start(source);
	callbacks.stream(stream);
	callbacks.error("authentication failed", { fatal: true });
	const snap = controller.snapshot();
	assert.equal(stopped, true);
	assert.equal(snap.running, false);
	assert.equal(snap.mode, "off");
	assert.equal(snap.signal, "offline");
	assert.equal(snap.stream, null);
	assert.equal(snap.error, "authentication failed");
});
