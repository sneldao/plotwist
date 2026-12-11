import { createLivewireMachine } from "./machine.js";

export function createLivewireController({ machine = createLivewireMachine(), tickMs = 200, now = () => Date.now() } = {}) {
	const listeners = new Set();
	let source = null;
	let timer = null;
	let stream = null;
	let validation = null;
	let error = null;
	let running = false;
	let scoringActive = true;
	let mode = "off";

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
			machine.reset(now());
			machine.setScoringActive(scoringActive, now());
			machine.setSignal("starting", now());
			emit();
			source = nextSource;
			try {
				await source.start({
					now,
					emit(sample) {
						machine.input(sample);
						emit();
					},
					signal(signal, at = now()) {
						machine.setSignal(signal, at);
						emit();
					},
					validation(event) {
						validation = event;
						emit();
					},
					error(err, details = {}) {
						error = err instanceof Error ? err.message : String(err);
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
						emit();
					},
				});
			} catch (err) {
				error = err instanceof Error ? err.message : String(err);
				running = false;
				mode = "off";
				machine.setSignal("offline", now());
				emit();
				throw err;
			}
			if (source === nextSource) timer = setInterval(tick, tickMs);
		},
		async stop() {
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
			machine.setScoringActive(scoringActive, now());
			emit();
		},
		reset() {
			if (source && typeof source.reset === "function") source.reset();
			machine.reset(now());
			machine.setScoringActive(scoringActive, now());
			emit();
		},
		snapshot: current,
	};
}
