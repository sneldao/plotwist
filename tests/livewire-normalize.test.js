import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSmartSpectraFace } from "../src/livewire/normalize.js";
import { smartSpectraSampleForGame } from "../src/livewire/smartspectra.js";
import { scriptedLivewireSample } from "../src/livewire/replay.js";

const us = (ms) => ms * 1000;

test("normalizes talking and happy expression confidence from SmartSpectra face metrics", () => {
	const sample = normalizeSmartSpectraFace(
		{
			face: {
				talking: [{ detected: true, stable: true, timestamp: us(10000) }],
				expression: [
					{
						stable: true,
						timestamp: us(10020),
						scores: [
							{ type: 6, confidence: 10 },
							{ type: 5, confidence: 82 },
						],
					},
				],
			},
		},
		0,
	);
	assert.equal(sample.at, 10020);
	assert.equal(sample.talking, true);
	assert.equal(sample.happy, 0.82);
	assert.equal(sample.signal, "ok");
});

test("handles enum names and missing expression data", () => {
	const sample = normalizeSmartSpectraFace(
		{
			face: {
				talking: [{ detected: false, stable: false, timestamp: us(20000) }],
				expression: [{ stable: true, timestamp: us(20000), scores: [{ type: "HAPPY", confidence: 55 }] }],
			},
		},
		0,
	);
	assert.equal(sample.talking, false);
	assert.equal(sample.happy, 0.55);
	assert.equal(sample.talkingStable, false);
});


test("packets without one face channel omit it so the reducer keeps the last measured state", () => {
	const expressionOnly = normalizeSmartSpectraFace(
		{
			face: {
				expression: [{ stable: true, timestamp: us(30000), scores: [{ type: 5, confidence: 91 }] }],
			},
		},
		0,
	);
	assert.equal(expressionOnly.happy, 0.91);
	assert.equal("talking" in expressionOnly, false);

	const talkingOnly = normalizeSmartSpectraFace(
		{
			face: {
				talking: [{ detected: true, stable: true, timestamp: us(30100) }],
			},
		},
		0,
	);
	assert.equal(talkingOnly.talking, true);
	assert.equal("happy" in talkingOnly, false);
});

test("returns null for empty or unusable face payloads", () => {
	assert.equal(normalizeSmartSpectraFace({}, 100), null);
	assert.equal(normalizeSmartSpectraFace({ face: { talking: [{}] } }, 100), null);
});

test("replay script covers neutral, warm, silence, and recovery phases", () => {
	assert.deepEqual(scriptedLivewireSample(1000, 500), {
		at: 1500,
		talking: true,
		happy: 0.25,
		signal: "replay",
	});
	assert.equal(scriptedLivewireSample(5000, 0).happy, 0.82);
	assert.equal(scriptedLivewireSample(9000, 0).talking, false);
	assert.equal(scriptedLivewireSample(15000, 0).happy, 0.86);
});

test("replay source follows wall-clock time while looping its script", async (t) => {
	const { mock } = await import("node:test");
	mock.timers.enable({ apis: ["setInterval", "Date"], now: 1000 });
	t.after(() => mock.timers.reset());
	const { createReplayLivewireSource } = await import("../src/livewire/replay.js");
	const emitted = [];
	const source = createReplayLivewireSource();
	await source.start({
		now: () => Date.now(),
		emit: (sample) => emitted.push(sample),
		signal: () => {},
	});
	mock.timers.tick(5000);
	assert.equal(emitted.at(-1).at, 6000);
	assert.equal(emitted.at(-1).happy, 0.82);
	mock.timers.tick(19000);
	assert.equal(emitted.at(-1).at, 25000);
	assert.equal(emitted.at(-1).happy, 0.25);
	source.reset();
	mock.timers.tick(5000);
	assert.equal(emitted.at(-1).at, 30000);
	assert.equal(emitted.at(-1).happy, 0.82);
	for (let index = 1; index < emitted.length; index += 1) {
		assert.ok(emitted[index].at >= emitted[index - 1].at);
	}
	await source.stop();
});

test("live SmartSpectra samples use host arrival time for game ordering", () => {
	const receivedAt = 1_800_000;
	const sample = smartSpectraSampleForGame(
		{
			face: {
				talking: [{ detected: true, stable: true, timestamp: us(10000) }],
				expression: [{ stable: true, timestamp: us(10020), scores: [{ type: 5, confidence: 82 }] }],
			},
		},
		receivedAt,
	);
	assert.equal(sample.at, receivedAt);
	assert.equal(sample.measuredAt, 10020);
	assert.equal(sample.talking, true);
});
