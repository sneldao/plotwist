// Captures a synchronized host/projector and buyer-phone Fiber payment demo.
// Writes paired JPEG frames plus payment evidence metadata; no invoice or preimage is saved.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

process.env.NO_PROXY = [process.env.NO_PROXY, "127.0.0.1", "localhost"].filter(Boolean).join(",");
process.env.no_proxy = process.env.NO_PROXY;

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultOut = `/tmp/plotwist-fiber-video-${new Date().toISOString().replaceAll(/[:.]/g, "-")}`;

const usage = `Usage:
  node --env-file=.env.local scripts/fiber-video-capture.mjs --project-ref <ref> [options]

Options:
  --out <dir>         Capture output directory (default ${defaultOut})
  --host-rpc <url>    Host/payee Fiber RPC (default http://127.0.0.1:8227)
  --payer-rpc <url>   Buyer/payer Fiber RPC (default http://127.0.0.1:8237)
  --port <port>       Vite port (default 5274)
  --host-cdp <port>   Electron CDP port (default 9334)
  --buyer-cdp <port>  Headless Chrome CDP port (default 9335)
  --fps <fps>         Paired screenshot cadence (default 4)
`;

function parseArgs(argv) {
	const options = {
		out: defaultOut,
		hostRpc: "http://127.0.0.1:8227",
		payerRpc: "http://127.0.0.1:8237",
		port: 5274,
		hostCdp: 9334,
		buyerCdp: 9335,
		fps: 4,
	};
	for (let index = 0; index < argv.length; index += 1) {
		const flag = argv[index];
		const value = argv[index + 1];
		if (flag === "--help" || flag === "-h") return { help: true };
		if (!value) throw new Error(`Missing value for ${flag}\n\n${usage}`);
		if (flag === "--project-ref") options.projectRef = value;
		else if (flag === "--out") options.out = value;
		else if (flag === "--host-rpc") options.hostRpc = value;
		else if (flag === "--payer-rpc") options.payerRpc = value;
		else if (flag === "--port") options.port = Number(value);
		else if (flag === "--host-cdp") options.hostCdp = Number(value);
		else if (flag === "--buyer-cdp") options.buyerCdp = Number(value);
		else if (flag === "--fps") options.fps = Number(value);
		else throw new Error(`Unknown option ${flag}\n\n${usage}`);
		index += 1;
	}
	return options;
}

function validOptions(options) {
	if (options.help) return options;
	if (!/^[a-z]{20}$/.test(options.projectRef ?? "")) throw new Error(`An explicit --project-ref is required\n\n${usage}`);
	if (process.env.VITE_SUPABASE_URL !== `https://${options.projectRef}.supabase.co`) {
		throw new Error(`VITE_SUPABASE_URL does not match --project-ref ${options.projectRef}`);
	}
	for (const key of ["port", "hostCdp", "buyerCdp"]) {
		if (!Number.isInteger(options[key]) || options[key] <= 0 || options[key] > 65535) throw new Error(`Invalid --${key}`);
	}
	if (!Number.isFinite(options.fps) || options.fps < 1 || options.fps > 10) throw new Error("Invalid --fps");
	return options;
}

function npmCommand() {
	return process.platform === "win32" ? "npm.cmd" : "npm";
}

function electronCommand() {
	const binary = process.platform === "win32" ? "electron.cmd" : "electron";
	return path.join(projectRoot, "node_modules", ".bin", binary);
}

function chromeCommand() {
	if (process.platform === "darwin") return "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
	if (process.platform === "win32") return "chrome";
	return "google-chrome";
}

function captureOutput(child, sink) {
	child.on("error", (error) => {
		sink.output = `${sink.output}\nspawn error: ${error.message}`.slice(-8000);
	});
	child.stdout?.on("data", (chunk) => {
		sink.output = `${sink.output}${chunk}`.slice(-8000);
	});
	child.stderr?.on("data", (chunk) => {
		sink.output = `${sink.output}${chunk}`.slice(-8000);
	});
}

async function stopChild(child) {
	if (!child || child.exitCode !== null || child.signalCode !== null) return;
	child.kill("SIGTERM");
	const exited = await Promise.race([
		once(child, "exit").then(() => true),
		sleep(3000).then(() => false),
	]);
	if (!exited && child.exitCode === null) child.kill("SIGKILL");
}

async function waitForServer(url, timeoutMs = 15000) {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		try {
			const response = await fetch(url);
			if (response.ok) return;
		} catch {}
		await sleep(200);
	}
	throw new Error(`Timed out waiting for ${url}`);
}

async function waitFor(check, label, timeoutMs = 15000, intervalMs = 250) {
	const deadline = Date.now() + timeoutMs;
	let lastError;
	while (Date.now() < deadline) {
		try {
			const value = await check();
			if (value) return value;
		} catch (error) {
			lastError = error;
		}
		await sleep(intervalMs);
	}
	const detail = lastError instanceof Error ? ` Last error: ${lastError.message}` : "";
	throw new Error(`Timed out waiting for ${label}.${detail}`);
}

async function fiberRpc(rpcUrl, method, params = []) {
	const response = await fetch(rpcUrl, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
	});
	if (!response.ok) throw new Error(`${method} HTTP ${response.status}`);
	const body = await response.json();
	if (body.error) throw new Error(`${method}: ${body.error.message ?? JSON.stringify(body.error)}`);
	return body.result;
}

class CdpPage {
	constructor(socket) {
		this.socket = socket;
		this.nextId = 1;
		this.pending = new Map();
		socket.addEventListener("message", (event) => {
			const message = JSON.parse(event.data);
			if (!message.id) return;
			const pending = this.pending.get(message.id);
			if (!pending) return;
			this.pending.delete(message.id);
			if (message.error) pending.reject(new Error(message.error.message ?? JSON.stringify(message.error)));
			else pending.resolve(message.result);
		});
	}

	static async connect(url) {
		const socket = new WebSocket(url);
		await new Promise((resolve, reject) => {
			socket.addEventListener("open", resolve, { once: true });
			socket.addEventListener("error", () => reject(new Error("CDP WebSocket failed")), { once: true });
		});
		return new CdpPage(socket);
	}

	send(method, params = {}) {
		const id = this.nextId;
		this.nextId += 1;
		return new Promise((resolve, reject) => {
			this.pending.set(id, { resolve, reject });
			this.socket.send(JSON.stringify({ id, method, params }));
		});
	}

	async evaluate(expression) {
		const result = await this.send("Runtime.evaluate", {
			expression,
			awaitPromise: true,
			returnByValue: true,
		});
		if (result.exceptionDetails) throw new Error(result.exceptionDetails.text ?? "Page evaluation failed");
		return result.result?.value;
	}

	async screenshot(file) {
		const result = await this.send("Page.captureScreenshot", {
			format: "jpeg",
			quality: 90,
			fromSurface: true,
		});
		await writeFile(file, Buffer.from(result.data, "base64"));
	}

	close() {
		this.socket.close();
	}
}

async function cdpTarget(port) {
	return waitFor(async () => {
		const response = await fetch(`http://127.0.0.1:${port}/json/list`);
		if (!response.ok) return null;
		const targets = await response.json();
		return targets.find((target) => target.type === "page") ?? null;
	}, "CDP page target", 15000, 200);
}

async function assertFiberNode(url, label) {
	const info = await fiberRpc(url, "node_info");
	if (!info?.public_key && !info?.pubkey) throw new Error(`${label} Fiber node returned no public key`);
	return info;
}

async function main() {
	const options = validOptions(parseArgs(process.argv.slice(2)));
	if (options.help) {
		console.log(usage);
		return;
	}

	const hostDir = path.join(options.out, "host");
	const buyerDir = path.join(options.out, "buyer");
	await Promise.all([mkdir(hostDir, { recursive: true }), mkdir(buyerDir, { recursive: true })]);

	await Promise.all([
		assertFiberNode(options.hostRpc, "host/payee"),
		assertFiberNode(options.payerRpc, "buyer/payer"),
	]);
	console.log("PASS: both local Fiber RPC nodes are reachable");

	const viteOutput = { output: "" };
	const electronOutput = { output: "" };
	const chromeOutput = { output: "" };
	let vite;
	let electron;
	let chrome;
	let hostPage;
	let buyerPage;
	try {
		vite = spawn(npmCommand(), [
			"run", "dev", "--", "--host", "127.0.0.1", "--port", String(options.port), "--strictPort",
		], { cwd: projectRoot, stdio: ["ignore", "pipe", "pipe"] });
		captureOutput(vite, viteOutput);
		await waitForServer(`http://127.0.0.1:${options.port}/`, 20000);

		const hostUrl = `http://127.0.0.1:${options.port}/?mode=sell&host=1`;
		electron = spawn(electronCommand(), [
			`--remote-debugging-port=${options.hostCdp}`,
			".",
		], {
			cwd: projectRoot,
			env: { ...process.env, PLOTWIST_HOST_URL: hostUrl },
			shell: process.platform === "win32",
			stdio: ["ignore", "pipe", "pipe"],
		});
		captureOutput(electron, electronOutput);
		hostPage = await CdpPage.connect((await cdpTarget(options.hostCdp)).webSocketDebuggerUrl);
		await hostPage.send("Runtime.enable");
		await hostPage.send("Page.enable");

		const roomCode = await waitFor(async () => {
			const code = await hostPage.evaluate("new URL(location.href).searchParams.get('host')");
			return code && code !== "1" ? code : null;
		}, "host room code", 20000);
		console.log(`PASS: Electron host created room ${roomCode}`);

		await waitFor(async () => {
			const text = await hostPage.evaluate("document.querySelector('.pt-sales__fiber')?.textContent ?? ''");
			return text.includes("FIBER LIVE") ? text : null;
		}, "host Fiber bridge", 20000);
		console.log("PASS: host payment bridge reports FIBER LIVE");

		const buyerUrl = `http://127.0.0.1:${options.port}/?mode=sell&room=${encodeURIComponent(roomCode)}`;
		const profile = path.join(options.out, "chrome-profile");
		chrome = spawn(chromeCommand(), [
			"--headless=new",
			`--remote-debugging-port=${options.buyerCdp}`,
			`--user-data-dir=${profile}`,
			"--no-first-run",
			"--disable-extensions",
			"--disable-gpu",
			"--hide-scrollbars",
			"--window-size=430,880",
			"about:blank",
		], { stdio: ["ignore", "pipe", "pipe"] });
		captureOutput(chrome, chromeOutput);
		buyerPage = await CdpPage.connect((await cdpTarget(options.buyerCdp)).webSocketDebuggerUrl);
		await buyerPage.send("Runtime.enable");
		await buyerPage.send("Page.enable");
		await buyerPage.send("Emulation.setDeviceMetricsOverride", {
			width: 430,
			height: 880,
			deviceScaleFactor: 2,
			mobile: true,
		});
		await buyerPage.send("Page.navigate", { url: buyerUrl });
		await waitFor(async () => {
			const code = await buyerPage.evaluate("document.querySelector('.pb-room-code')?.textContent ?? ''");
			return code.trim().toUpperCase() === roomCode.toUpperCase() ? true : null;
		}, "buyer room join", 20000);
		console.log(`PASS: buyer joined room ${roomCode}`);

		const frameInterval = 1000 / options.fps;
		const startedAt = Date.now();
		const events = [];
		const frameTimes = [];
		let frame = 0;
		let stopCapture = false;
		let captureError = null;
		const note = (type, data = {}) => {
			events.push({ type, atMs: Date.now() - startedAt, frame, ...data });
		};
		const captureLoop = (async () => {
			while (!stopCapture) {
				const tick = Date.now();
				frame += 1;
				const index = frame;
				try {
					await Promise.all([
						hostPage.screenshot(path.join(hostDir, `${String(index).padStart(4, "0")}.jpg`)),
						buyerPage.screenshot(path.join(buyerDir, `${String(index).padStart(4, "0")}.jpg`)),
					]);
					frameTimes.push({ frame: index, atMs: Date.now() - startedAt });
				} catch (error) {
					captureError = error;
					return;
				}
				await sleep(Math.max(0, frameInterval - (Date.now() - tick)));
			}
		})();

		note("capture_started");
		await sleep(2500);
		note("host_ready_buyer_joined");

		await hostPage.evaluate("document.querySelector('.pt-sales__action')?.click()");
		await waitFor(async () => {
			return hostPage.evaluate("document.querySelector('.pt-sales')?.dataset.phase === 'live'");
		}, "pitch to go live", 12000);
		note("pitch_live");
		await sleep(2500);

		await buyerPage.evaluate("document.querySelector('.pb-payment')?.scrollIntoView({ block: 'center' })");
		await sleep(600);
		note("paid_applause_panel_visible");
		await buyerPage.evaluate("document.querySelector('.pb-applause')?.click()");
		note("buyer_tapped_paid_applause");

		const fullInvoice = await waitFor(async () => {
			return buyerPage.evaluate("document.querySelector('.pb-invoice-full code')?.textContent || null");
		}, "buyer Fiber invoice", 20000, 400);
		note("invoice_visible");
		await sleep(2200);

		const sendResult = await fiberRpc(options.payerRpc, "send_payment", [{ invoice: fullInvoice }]);
		const paymentHash = sendResult?.payment_hash;
		if (!paymentHash) throw new Error("Payer node did not return a payment hash");
		note("payer_payment_submitted", { paymentHash });

		const payerPayment = await waitFor(async () => {
			const payment = await fiberRpc(options.payerRpc, "get_payment", [{ payment_hash: paymentHash }]);
			if (payment?.status === "Success") return payment;
			if (payment?.status === "Failed") throw new Error(`Payer payment failed: ${payment.failed_error ?? "unknown"}`);
			return null;
		}, "payer payment success", 20000, 400);
		note("payer_payment_success");

		await waitFor(async () => {
			const count = await hostPage.evaluate("document.querySelector('.pt-sales__applausenum')?.textContent ?? ''");
			return count === "1" ? true : null;
		}, "projector paid applause count", 25000, 500);
		note("projector_paid_applause_counted");
		await waitFor(async () => {
			return buyerPage.evaluate("!!document.querySelector('.pb-payment-receipt')");
		}, "buyer paid receipt", 10000, 400);
		note("buyer_receipt_visible");
		await sleep(5200);
		note("capture_finished");

		stopCapture = true;
		await captureLoop;
		if (captureError) throw captureError;

		const applauseTotal = await hostPage.evaluate("document.querySelector('.pt-sales__applause-total')?.textContent ?? ''");
		const metadata = {
			capturedAt: new Date().toISOString(),
			roomCode,
			paymentHash,
			payerStatus: payerPayment.status,
			payerFee: payerPayment.fee ?? null,
			projectorApplauseTotal: applauseTotal,
			fps: options.fps,
			frames: frame,
			events,
			frameTimes,
		};
		await writeFile(path.join(options.out, "metadata.json"), `${JSON.stringify(metadata, null, 2)}\n`);
		console.log(JSON.stringify({ out: options.out, roomCode, paymentHash, frames: frame, events }, null, 2));
	} catch (error) {
		if (viteOutput.output) console.error(`\n--- vite output tail ---\n${viteOutput.output}`);
		if (electronOutput.output) console.error(`\n--- electron output tail ---\n${electronOutput.output}`);
		if (chromeOutput.output) console.error(`\n--- chrome output tail ---\n${chromeOutput.output}`);
		throw error;
	} finally {
		hostPage?.close();
		buyerPage?.close();
		await stopChild(chrome);
		await stopChild(electron);
		await stopChild(vite);
	}
}

await main();
