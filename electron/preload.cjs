require("@smartspectra/node-sdk/preload");

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("__plotwistHost", {
	prewarmPresage() {
		return ipcRenderer.invoke("plotwist:prewarm-presage");
	},
});
