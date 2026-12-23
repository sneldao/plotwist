require("@smartspectra/node-sdk/preload");

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("__plotwistHost", {
	prewarmPresage() {
		return ipcRenderer.invoke("plotwist:prewarm-presage");
	},
	storeSmartSpectraKey(apiKey) {
		return ipcRenderer.invoke("plotwist:store-smartspectra-key", apiKey);
	},
	getSmartSpectraKey() {
		return ipcRenderer.invoke("plotwist:get-smartspectra-key");
	},
	clearSmartSpectraKey() {
		return ipcRenderer.invoke("plotwist:clear-smartspectra-key");
	},
	fiberNodeInfo() {
		return ipcRenderer.invoke("plotwist:fiber-node-info");
	},
	fiberCreateInvoice(args) {
		return ipcRenderer.invoke("plotwist:fiber-create-invoice", args);
	},
	fiberGetInvoice(paymentHash) {
		return ipcRenderer.invoke("plotwist:fiber-get-invoice", paymentHash);
	},
});
