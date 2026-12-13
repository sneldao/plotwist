import { normalizeSmartSpectraFace } from "./normalize.js";

const PRESAGE_ENDPOINTS = [
	"https://api.physiology.presagetech.com",
	"https://cont-api.physiology.presagetech.com",
];

async function prewarmPresageNetwork() {
	if (typeof window !== "undefined" && typeof window.__plotwistHost?.prewarmPresage === "function") {
		try {
			await window.__plotwistHost.prewarmPresage();
			return;
		} catch {
			// Startup still proceeds; the native SDK performs the authoritative check.
		}
	}
	await Promise.all(
		PRESAGE_ENDPOINTS.map(async (url) => {
			try {
				await fetch(url, {
					method: "HEAD",
					mode: "no-cors",
					cache: "no-store",
					signal: AbortSignal.timeout(3500),
				});
			} catch {
				// The SDK still performs its own authoritative entitlement check.
			}
		}),
	);
}

export function smartSpectraSampleForGame(metrics, receivedAt) {
	const sample = normalizeSmartSpectraFace(metrics, receivedAt);
	if (!sample) return null;
	return {
		...sample,
		measuredAt: sample.at,
		at: receivedAt,
	};
}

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
			await prewarmPresageNetwork();
			sdk = new SmartSpectraSDK({
				apiKey,
				requestedMetrics: [...faceMetrics],
				enableAccumulatedOutput: false,
				enableTelemetry: false,
			});
			sdk.on("metrics", (buffer, timestampUs) => {
				if (!measurementValid) return;
				try {
					const receivedAt = callbacks.now();
					const sample = smartSpectraSampleForGame(decodeMetrics(buffer), receivedAt);
					if (sample) {
						sample.measuredCallbackAt = Number.isFinite(timestampUs) ? timestampUs / 1000 : null;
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
