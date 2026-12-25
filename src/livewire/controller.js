import { createLivewireMachine } from "./machine.js";
import { createLivewireValidationRecorder } from "./validation.js";

export function createLivewireController({
	machine = createLivewireMachine(),
	tickMs = 200,
	now = () => Date.now(),
	evidenceScenario = "unlabelled-live-capture",
} = {}) {
	const listeners = new Set();
	let source = null;
	let timer = null;
	let stream = null;
	let validation = null;
	let error = null;
	let running = false;
	let scoringActive = true;
	let mode = "off";
	let recorder = null;

	function current() {
		return {
			...machine.snapshot(),
			mode,
			running,
			stream,
			validation,
			error,
		};
	}

	function emit() {
		const snap = current();
		for (const listener of listeners) listener(snap);
	}

	function tick() {
		machine.tick(now());
		emit();
	}

	async function stopSource() {
		const active = source;
		source = null;
		if (active) await active.stop();
	}

	return {
		subscribe(listener) {
			listeners.add(listener);
			listener(current());
			return () => listeners.delete(listener);
		},
		async start(nextSource) {
			if (!nextSource || typeof nextSource.start !== "function") throw new Error("Livewire needs a source");
			await stopSource();
			if (timer !== null) clearInterval(timer);
			stream = null;
			validation = null;
			error = null;
			running = true;
			mode = nextSource.mode === "replay" ? "replay" : "live";
			const startedAt = now();
			recorder = createLivewireValidationRecorder({ mode, startedAt, scenario: evidenceScenario });
			recorder.noteEvent("session-start", startedAt, { mode });
			machine.reset(startedAt);
			machine.setScoringActive(scoringActive, now());
			machine.setSignal("starting", now());
			emit();
			source = nextSource;
			try {
				await source.start({
					now,
					emit(sample) {
						recorder?.noteSample(sample);
						const snap = machine.input(sample);
						recorder?.noteSnapshot(snap, sample?.at ?? now());
						emit();
					},
					signal(signal, at = now()) {
						recorder?.noteEvent("signal-change", at, { signal });
						machine.setSignal(signal, at);
						emit();
					},
					validation(event) {
						validation = event;
						recorder?.noteValidation(event, now());
						emit();
					},
					error(err, details = {}) {
						error = err instanceof Error ? err.message : String(err);
						recorder?.noteEvent("source-error", now(), {
							message: error,
							fatal: details.fatal === true,
						});
						if (details.fatal && running) {
							const active = source;
							source = null;
							if (timer !== null) clearInterval(timer);
							timer = null;
							running = false;
							mode = "off";
							stream = null;
							machine.setSignal("offline", now());
							if (active) active.stop().catch(() => {});
						}
						emit();
					},
					stream(nextStream) {
						stream = nextStream;
						recorder?.noteEvent("stream-available", now());
						emit();
					},
				});
			} catch (err) {
				error = err instanceof Error ? err.message : String(err);
				recorder?.noteEvent("source-error", now(), { message: error, fatal: true });
				running = false;
				mode = "off";
				machine.setSignal("offline", now());
				emit();
				throw err;
			}
			if (source === nextSource) timer = setInterval(tick, tickMs);
		},
		async stop() {
			recorder?.noteEvent("session-stop", now(), { mode });
			if (timer !== null) clearInterval(timer);
			timer = null;
			await stopSource();
			running = false;
			mode = "off";
			stream = null;
			machine.setSignal("offline", now());
			emit();
		},
		setScoringActive(active) {
			scoringActive = active === true;
			recorder?.noteEvent(scoringActive ? "scoring-resumed" : "scoring-paused", now());
			machine.setScoringActive(scoringActive, now());
			emit();
		},
		reset() {
			if (source && typeof source.reset === "function") source.reset();
			const resetAt = now();
			recorder?.noteEvent("session-reset", resetAt, { mode });
			machine.reset(resetAt);
			machine.setScoringActive(scoringActive, now());
			emit();
		},
		hasValidationReport() {
			return recorder !== null;
		},
		validationReport(options = {}) {
			if (!recorder) return null;
			return recorder.report(now(), options);
		},
		snapshot: current,
	};
}
