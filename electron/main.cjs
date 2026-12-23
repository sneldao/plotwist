const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow, ipcMain, safeStorage, session } = require("electron");

if (app.isPackaged && !process.env.SMARTSPECTRA_CAPI_PATH) {
	const lib = {
		darwin: "libsmartspectra_capi.dylib",
		win32: "smartspectra_capi.dll",
		linux: "libsmartspectra_capi.so",
	}[process.platform];
	if (lib) {
		process.env.SMARTSPECTRA_CAPI_PATH = path.join(process.resourcesPath, "smartspectra", lib);
	}
}

const { bindSmartSpectraIpc } = require("@smartspectra/node-sdk/main");
const {
	fiberCreateInvoice,
	fiberGetInvoice,
	fiberNodeInfo,
} = require("./fiber-rpc.cjs");


function smartSpectraKeyStorePath() {
	return path.join(app.getPath("userData"), "smartspectra-api-key.enc");
}

async function storeSmartSpectraKey(apiKey) {
	const normalized = typeof apiKey === "string" ? apiKey.trim() : "";
	if (normalized.length < 12 || normalized.length > 512 || /\s/.test(normalized)) {
		throw new Error("SmartSpectra API key is missing or malformed");
	}
	if (!safeStorage.isEncryptionAvailable()) {
		throw new Error("Operating-system encryption is unavailable");
	}
	const encrypted = safeStorage.encryptString(normalized);
	const destination = smartSpectraKeyStorePath();
	const temporary = `${destination}.${process.pid}.tmp`;
	await fs.promises.mkdir(path.dirname(destination), { recursive: true, mode: 0o700 });
	await fs.promises.writeFile(temporary, encrypted, { mode: 0o600 });
	await fs.promises.rename(temporary, destination);
	await fs.promises.chmod(destination, 0o600).catch(() => {});
}

async function readSmartSpectraKey() {
	try {
		const encrypted = await fs.promises.readFile(smartSpectraKeyStorePath());
		if (!safeStorage.isEncryptionAvailable()) return "";
		return safeStorage.decryptString(encrypted);
	} catch {
		return "";
	}
}

const PRESAGE_ENDPOINTS = [
	"https://api.physiology.presagetech.com",
	"https://cont-api.physiology.presagetech.com",
];

async function prewarmPresageNetwork() {
	const results = await Promise.all(
		PRESAGE_ENDPOINTS.map(async (url) => {
			const started = Date.now();
			try {
				const response = await fetch(url, {
					method: "HEAD",
					signal: AbortSignal.timeout(5000),
				});
				return { url, ok: true, status: response.status, latencyMs: Date.now() - started };
			} catch (error) {
				return {
					url,
					ok: false,
					status: null,
					latencyMs: Date.now() - started,
					error: error instanceof Error ? error.message : "Network error",
				};
			}
		}),
	);
	return { ok: results.some((result) => result.ok), endpoints: results };
}

ipcMain.handle("plotwist:prewarm-presage", () => prewarmPresageNetwork());
ipcMain.handle("plotwist:store-smartspectra-key", (_event, apiKey) => storeSmartSpectraKey(apiKey));
ipcMain.handle("plotwist:get-smartspectra-key", () => readSmartSpectraKey());
ipcMain.handle("plotwist:clear-smartspectra-key", async () => {
	await fs.promises.rm(smartSpectraKeyStorePath(), { force: true });
	return { cleared: true };
});
ipcMain.handle("plotwist:fiber-node-info", () =>
	fiberNodeInfo({ rpcUrl: process.env.FIBER_RPC_URL }),
);
ipcMain.handle("plotwist:fiber-create-invoice", (_event, args) =>
	fiberCreateInvoice({ ...(args ?? {}), rpcUrl: process.env.FIBER_RPC_URL }),
);
ipcMain.handle("plotwist:fiber-get-invoice", (_event, paymentHash) =>
	fiberGetInvoice({ rpcUrl: process.env.FIBER_RPC_URL, paymentHash }),
);

function localUrl(url) {
	return url.startsWith("file://") || /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(?:\/|$)/.test(url);
}

function createWindow() {
	const win = new BrowserWindow({
		width: 1440,
		height: 920,
		backgroundColor: "#f6ead0",
		webPreferences: {
			preload: path.join(__dirname, "preload.cjs"),
			contextIsolation: true,
			// sandbox:false is required by @smartspectra/node-sdk: its preload
			// does `require("@smartspectra/node-sdk/preload")`, which a
			// sandboxed preload cannot load. Compensating controls: context
			// isolation on, nodeIntegration off, window-open denied,
			// navigation restricted to local URLs (below), and camera
			// permission only for local origins.
			sandbox: false,
			nodeIntegration: false,
		},
	});

	bindSmartSpectraIpc(win);
	win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
	win.webContents.on("will-navigate", (event, url) => {
		if (!localUrl(url)) event.preventDefault();
	});

	let closing = false;
	win.on("close", (event) => {
		if (closing) return;
		closing = true;
		event.preventDefault();
		Promise.resolve(
			win.webContents.executeJavaScript(
				"window.__plotwistShutdown ? window.__plotwistShutdown() : Promise.resolve()",
			),
		)
			.catch(() => {})
			.finally(() => {
				setTimeout(() => {
					win.destroy();
					app.quit();
				}, 400);
			});
	});

	const devUrl = process.env.PLOTWIST_HOST_URL;
	if (devUrl) {
		win.loadURL(devUrl);
	} else {
		win.loadFile(path.join(__dirname, "../dist/index.html"), { search: "mode=sell&host=1" });
	}
}

app.whenReady().then(() => {
	session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
		const url = details?.requestingUrl || contents?.getURL() || "";
		const mediaTypes = details?.mediaTypes || [];
		const cameraOnly = mediaTypes.length === 1 && mediaTypes[0] === "video";
		callback(permission === "media" && cameraOnly && localUrl(url));
	});

	createWindow();
	app.on("activate", () => {
		if (BrowserWindow.getAllWindows().length === 0) createWindow();
	});
});

app.on("window-all-closed", () => {
	if (process.platform !== "darwin") app.quit();
});
