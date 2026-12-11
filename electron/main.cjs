const path = require("node:path");
const { app, BrowserWindow, session } = require("electron");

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

function localUrl(url) {
	return url.startsWith("file://") || /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(?:\/|$)/.test(url);
}

function createWindow() {
	const win = new BrowserWindow({
		width: 1440,
		height: 920,
		backgroundColor: "#f6ead0",
		webPreferences: {
			preload: require.resolve("@smartspectra/node-sdk/preload"),
			contextIsolation: true,
			sandbox: true,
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
