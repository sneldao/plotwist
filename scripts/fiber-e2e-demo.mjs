// Explicit opt-in live-network proof: creates one hosted room, one anonymous
// buyer, one real testnet invoice and one real Fiber payment.
// node --env-file=.env.local scripts/fiber-e2e-demo.mjs --project-ref <ref>
import { spawn } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

process.env.NO_PROXY = [process.env.NO_PROXY, "127.0.0.1", "localhost"].filter(Boolean).join(",");
process.env.no_proxy = process.env.NO_PROXY;

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const usage = `Usage:
  node --env-file=.env.local scripts/fiber-e2e-demo.mjs --project-ref <ref> [options]

Options:
  --host-rpc <url>    Host/payee Fiber RPC (default http://127.0.0.1:8227)
  --payer-rpc <url>   Buyer/payer Fiber RPC (default http://127.0.0.1:8237)
  --port <port>       Vite port (default 5273)
  --cdp-port <port>   Electron CDP port (default 9333)
`;

function parseArgs(argv) {
	const options = {
		hostRpc: "http://127.0.0.1:8227",
		payerRpc: "http://127.0.0.1:8237",
		port: 5273,
		cdpPort: 9333,
	};
	for (let index = 0; index < argv.length; index += 1) {
		const flag = argv[index];
		const value = argv[index + 1];
		if (flag === "--help" || flag === "-h") return { help: true };
		if (!value) throw new Error(`Missing value for ${flag}\n\n${usage}`);
		if (flag === "--project-ref") options.projectRef = value;
		else if (flag === "--host-rpc") options.hostRpc = value;
		else if (flag === "--payer-rpc") options.payerRpc = value;
		else if (flag === "--port") options.port = Number(value);
		else if (flag === "--cdp-port") options.cdpPort = Number(value);
		else throw new Error(`Unknown option ${flag}\n\n${usage}`);
		index += 1;
	}
	return options;
}

function fail(message) {
	throw new Error(`${message}\n\n${usage}`);
}

function validOptions(options) {
	if (options.help) return options;
	if (!/^[a-z]{20}$/.test(options.projectRef ?? "")) fail("An explicit --project-ref is required");
	if (!Number.isInteger(options.port) || options.port <= 0 || options.port > 65535) fail("Invalid --port");
	if (!Number.isInteger(options.cdpPort) || options.cdpPort <= 0 || options.cdpPort > 65535) fail("Invalid --cdp-port");
	for (const [name, rpc] of [["host", options.hostRpc], ["payer", options.payerRpc]]) {
		try {
			new URL(rpc);
		} catch {
			fail(`Invalid ${name} Fiber RPC URL`);
		}
	}
	return options;
}

function npmCommand() {
	return process.platform === "win32" ? "npm.cmd" : "npm";
}

function electronCommand() {
	const binary = process.platform === "win32" ? "electron.cmd" : "electron";
	return path.join(projectRoot, "node_modules", ".bin", binary);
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
		if (result.exceptionDetails) {
			throw new Error(result.exceptionDetails.text ?? "Page evaluation failed");
		}
		return result.result?.value;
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
	}, "Electron CDP page target", 15000, 200);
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
	const supabaseUrl = process.env.VITE_SUPABASE_URL;
	const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
	if (supabaseUrl !== `https://${options.projectRef}.supabase.co`) {
		fail(`VITE_SUPABASE_URL does not match --project-ref ${options.projectRef}`);
	}
	if (!publishableKey?.startsWith("sb_publishable_")) {
		fail("VITE_SUPABASE_PUBLISHABLE_KEY must be a publishable key");
	}

	await Promise.all([
		assertFiberNode(options.hostRpc, "host/payee"),
		assertFiberNode(options.payerRpc, "buyer/payer"),
	]);
	console.log("PASS: both local Fiber RPC nodes are reachable");

	const hostUrl = `http://127.0.0.1:${options.port}/?mode=sell&host=1`;
	const viteOutput = { output: "" };
	const electronOutput = { output: "" };
	let vite;
	let electron;
	let page;
	let buyer;
	let roomCode;
	try {
		vite = spawn(npmCommand(), [
			"run", "dev", "--", "--host", "127.0.0.1", "--port", String(options.port), "--strictPort",
		], { cwd: projectRoot, stdio: ["ignore", "pipe", "pipe"] });
		captureOutput(vite, viteOutput);
		await waitForServer(`http://127.0.0.1:${options.port}/`, 20000);

		electron = spawn(electronCommand(), [
			`--remote-debugging-port=${options.cdpPort}`,
			".",
		], {
			cwd: projectRoot,
			env: { ...process.env, PLOTWIST_HOST_URL: hostUrl },
			shell: process.platform === "win32",
			stdio: ["ignore", "pipe", "pipe"],
		});
		captureOutput(electron, electronOutput);
		const target = await cdpTarget(options.cdpPort);
		page = await CdpPage.connect(target.webSocketDebuggerUrl);
		await page.send("Runtime.enable");
		await page.send("Page.enable");

		roomCode = await waitFor(async () => {
			const code = await page.evaluate("new URL(location.href).searchParams.get('host')");
			return code && code !== "1" ? code : null;
		}, "host room code", 20000);
		console.log(`PASS: Electron host created room ${roomCode}`);

		const fiberLabel = await waitFor(async () => {
			const text = await page.evaluate("document.querySelector('.pt-sales__fiber')?.textContent ?? ''");
			return text.includes("FIBER LIVE") ? text : null;
		}, "host Fiber bridge to come online", 20000);
		console.log(`PASS: host payment bridge reports ${fiberLabel}`);

		await waitFor(async () => {
			return page.evaluate("!document.querySelector('.pt-sales__action')?.hidden && !document.querySelector('.pt-sales__action')?.disabled");
		}, "start-pitch control", 15000);
		await page.evaluate("document.querySelector('.pt-sales__action').click()");
		await waitFor(async () => {
			return page.evaluate("document.querySelector('.pt-sales')?.dataset.phase === 'live'");
		}, "pitch to go live", 12000);
		console.log("PASS: host started a live 30-second pitch");

		buyer = createClient(supabaseUrl, publishableKey, {
			auth: { persistSession: false, autoRefreshToken: false, storageKey: crypto.randomUUID() },
		});
		const { error: authError } = await buyer.auth.signInAnonymously();
		if (authError) throw authError;
		const { error: enterError } = await buyer.rpc("pt_sales_enter", { p_code: roomCode });
		if (enterError) throw new Error(enterError.message);
		const state = async () => {
			const { data, error } = await buyer.rpc("pt_sales_state", { p_code: roomCode });
			if (error) throw new Error(error.message);
			return data;
		};
		const live = await waitFor(async () => {
			const row = await state();
			return row.phase === "live" ? row : null;
		}, "buyer to observe live pitch", 10000);
		const { data: paymentId, error: requestError } = await buyer.rpc("pt_sales_payment_request", {
			p_code: roomCode,
			p_pitch: live.pitchId,
		});
		if (requestError) throw new Error(requestError.message);
		console.log(`PASS: buyer created payment request ${paymentId}`);

		const invoicePayment = await waitFor(async () => {
			const row = await state();
			return row.myPayment?.status === "invoice_created" && row.myPayment.invoiceAddress
				? row.myPayment
				: null;
		}, "Electron host to attach a Fiber invoice", 20000, 400);
		console.log(`PASS: host attached invoice with payment hash ${invoicePayment.paymentHash}`);

		const sendResult = await fiberRpc(options.payerRpc, "send_payment", [{ invoice: invoicePayment.invoiceAddress }]);
		console.log("PASS: payer node accepted the invoice payment");

		const payerPayment = await waitFor(async () => {
			const payment = await fiberRpc(options.payerRpc, "get_payment", [{ payment_hash: invoicePayment.paymentHash }]);
			if (payment?.status === "Success") return payment;
			if (payment?.status === "Failed") throw new Error(`Payer payment failed: ${payment.failed_error ?? "unknown"}`);
			return null;
		}, "payer payment success", 20000, 400);

		const applauseCount = await waitFor(async () => {
			const text = await page.evaluate("document.querySelector('.pt-sales__applausenum')?.textContent ?? ''");
			return text === "1" ? text : null;
		}, "projector paid applause count", 25000, 500);
		const applauseTotal = await page.evaluate("document.querySelector('.pt-sales__applause-total')?.textContent ?? ''");
		const finalPayment = await waitFor(async () => {
			const row = await state();
			return row.myPayment?.status === "paid" ? row.myPayment : null;
		}, "buyer paid receipt state", 10000, 400);

		console.log("PASS: projector and buyer receipt show final paid applause");
		console.log(JSON.stringify({
			roomCode,
			pitchId: live.pitchId,
			paymentRequestId: paymentId,
			paymentHash: invoicePayment.paymentHash,
			payerStatus: payerPayment.status,
			payerPreimage: payerPayment.payment_preimage ?? null,
			sendResult,
			projectorApplauseCount: applauseCount,
			projectorApplauseTotal: applauseTotal,
			buyerPaidAt: finalPayment.paidAt ?? null,
		}, null, 2));
	} catch (error) {
		if (viteOutput.output) console.error(`\n--- vite output tail ---\n${viteOutput.output}`);
		if (electronOutput.output) console.error(`\n--- electron output tail ---\n${electronOutput.output}`);
		throw error;
	} finally {
		page?.close();
		if (buyer) await buyer.removeAllChannels();
		await stopChild(electron);
		await stopChild(vite);
	}
}

await main();
