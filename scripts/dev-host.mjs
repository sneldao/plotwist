import { spawn } from "node:child_process";

const port = 5173;
const hostUrl = new URL(`http://127.0.0.1:${port}/?mode=sell&host=1`);
const cliArgs = process.argv.slice(2);
if (cliArgs.includes("--livewire-lab")) hostUrl.searchParams.set("livewireLab", "1");
const scenarioArg = cliArgs.find((arg) => arg.startsWith("--livewire-scenario="));
if (scenarioArg) hostUrl.searchParams.set("livewireScenario", scenarioArg.slice("--livewire-scenario=".length));
const children = new Set();
let stopping = false;

function run(command, args, options = {}) {
	const child = spawn(command, args, { stdio: "inherit", ...options });
	children.add(child);
	child.on("exit", () => children.delete(child));
	return child;
}

function stop() {
	if (stopping) return;
	stopping = true;
	for (const child of children) child.kill("SIGTERM");
}

process.on("SIGINT", () => {
	stop();
	process.exit(130);
});
process.on("SIGTERM", stop);

async function waitForServer(url, timeoutMs = 15000) {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		try {
			const response = await fetch(url);
			if (response.ok) return;
		} catch {}
		await new Promise((resolve) => setTimeout(resolve, 250));
	}
	throw new Error(`Timed out waiting for ${url}`);
}

const vite = run("npm", ["run", "dev", "--", "--host", "127.0.0.1", "--port", String(port), "--strictPort"]);
vite.on("exit", (code) => {
	if (!stopping && code !== 0 && code !== null) process.exitCode = code;
});

try {
	await waitForServer(`http://127.0.0.1:${port}/`);
	const electronCommand = process.platform === "win32" ? "electron.cmd" : "electron";
	run(electronCommand, ["."], {
		env: { ...process.env, PLOTWIST_HOST_URL: hostUrl.toString() },
		shell: process.platform === "win32",
	});
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	stop();
	process.exitCode = 1;
}
