export function scriptedLivewireSample(elapsedMs, startedAt = 0) {
	const at = startedAt + elapsedMs;
	if (elapsedMs < 2500) return { at, talking: true, happy: 0.25, signal: "replay" };
	if (elapsedMs < 7500) return { at, talking: true, happy: 0.82, signal: "replay" };
	if (elapsedMs < 11500) return { at, talking: false, happy: 0.2, signal: "replay" };
	if (elapsedMs < 20500) return { at, talking: true, happy: 0.86, signal: "replay" };
	return { at, talking: true, happy: 0.35, signal: "replay" };
}

export function createReplayLivewireSource({ intervalMs = 100, durationMs = 24000 } = {}) {
	let timer = null;
	let startedAt = 0;
	let lastEmittedAt = -Infinity;
	let nowFn = null;
	return {
		mode: "replay",
		async start(callbacks) {
			nowFn = callbacks.now;
			startedAt = nowFn();
			lastEmittedAt = startedAt;
			callbacks.signal("replay", startedAt);
			timer = setInterval(() => {
				const at = Math.max(callbacks.now(), lastEmittedAt);
				const phase = (at - startedAt) % durationMs;
				const sample = scriptedLivewireSample(phase, startedAt);
				sample.at = at;
				lastEmittedAt = at;
				callbacks.emit(sample);
			}, intervalMs);
		},
		reset() {
			if (nowFn === null) return;
			startedAt = nowFn();
			lastEmittedAt = startedAt;
		},
		async stop() {
			if (timer !== null) clearInterval(timer);
			timer = null;
		},
	};
}
