import { normalizeSmartSpectraFace } from "./normalize.js";

export function createSmartSpectraLivewireSource({ apiKey } = {}) {
	let sdk = null;
	let stopping = false;
	let measurementValid = false;

	async function destroySdk() {
		const active = sdk;
		sdk = null;
		if (!active) return;
		try {
			await active.stop();
		} catch {}
		await new Promise((resolve) => setTimeout(resolve, 350));
		try {
			active.destroy();
		} catch {}
	}

	return {
		mode: "live",
		async start(callbacks) {
			if (!apiKey) throw new Error("SmartSpectra API key is required");
			if (typeof window === "undefined" || !window.__smartspectraBridge) {
				throw new Error("SmartSpectra is available only in the Livewire desktop host");
			}
			const [{ SmartSpectraSDK, ProcessingStatus, ValidationCode, faceMetrics }, { decodeMetrics }] = await Promise.all([
				import("@smartspectra/node-sdk/renderer"),
				import("@smartspectra/node-sdk/messages"),
			]);
			stopping = false;
			sdk = new SmartSpectraSDK({
				apiKey,
				requestedMetrics: [...faceMetrics],
				enableAccumulatedOutput: false,
				enableTelemetry: false,
			});
			sdk.on("metrics", (buffer, timestampUs) => {
				if (!measurementValid) return;
				try {
					const eventAt = Number.isFinite(timestampUs) ? timestampUs / 1000 : callbacks.now();
					const sample = normalizeSmartSpectraFace(decodeMetrics(buffer), eventAt);
					if (sample) {
						sample.at = eventAt;
						callbacks.emit(sample);
					}
				} catch (err) {
					callbacks.error(err);
				}
			});
			sdk.on("processingStatus", (status) => {
				if (status === ProcessingStatus.kRunning) {
					callbacks.signal(measurementValid ? "ok" : "degraded");
				}
			});
			sdk.on("validationStatus", (code, timestampUs, hint) => {
				measurementValid = code === ValidationCode.kOk;
				callbacks.validation({ code, timestampUs, hint });
				callbacks.signal(measurementValid ? "ok" : "degraded");
			});
			sdk.on("error", (_code, message, retryable) => {
				callbacks.error(message, { fatal: !retryable });
			});
			sdk.on("streamAvailable", (stream) => callbacks.stream(stream));
			await sdk.start();
		},
		async stop() {
			if (stopping) return;
			stopping = true;
			await destroySdk();
		},
	};
}
