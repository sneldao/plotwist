import { createLivewireController } from "../livewire/controller.js";
import { createReplayLivewireSource } from "../livewire/replay.js";

/**
 * Bridge the deterministic Livewire reducer into the generated OpenUI
 * telemetry component. The reducer remains the owner of warmth/dead-air
 * logic; the showrunner store receives only coarse display state.
 */
export function createShowrunnerTelemetry(store, { controller = createLivewireController() } = {}) {
	const unsubscribe = controller.subscribe((state) => {
		store.setTelemetry({
			signal: state.mode === "off" ? "offline" : state.signal,
			talking: state.talking,
			deadAir: state.deadAir,
			warmth: state.warmth,
			source: state.mode,
		});
	});

	return {
		controller,
		startReplay() {
			return controller.start(createReplayLivewireSource());
		},
		reset() {
			controller.reset();
		},
		stop() {
			return controller.stop();
		},
		dispose() {
			unsubscribe();
			return controller.stop();
		},
	};
}
