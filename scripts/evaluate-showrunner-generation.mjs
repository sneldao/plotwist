import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { generateSystemPrompt } from "@openuidev/lang-core";
import { createServer } from "vite";
import { parseResponsesEvents } from "../src/showrunner/gateway-client.js";
import { SHOWRUNNER_GENERATION_INSTRUCTIONS } from "../src/showrunner/generation-instructions.js";

const DEFAULT_BRIEFS = [
	"Office Christmas party. Cursed smart-home objects.",
	"Family dinner. Haunted kitchen gadgets.",
	"Startup retreat. Unnecessary wellness technology.",
	"Birthday party. Dramatic pet accessories.",
	"New Year's Eve. Counterfeit luxury household objects.",
	"Village fete. Suspicious gardening inventions.",
	"Flatwarming party. Furniture with secrets.",
	"Halloween office party. Objects that feel like evidence.",
	"Wedding shower. Romantic objects with terrible catches.",
	"Snowed-in cabin. Absurd survival luxuries.",
	"Housemate meeting. Chore-avoidance technology.",
	"Beach holiday. A cooler with a dark past.",
	"Book club. Stationery that knows too much.",
	"Film club. Noir household props.",
	"Camping trip. Comfort objects for people who hate nature.",
	"Game night. Competitive objects that escalate petty rivalries.",
	"Housewarming. Gifts nobody should have brought.",
	"Winter market. Handmade objects with implausible powers.",
	"Neighborhood watch party. Mundane objects under suspicion.",
	"Chaos ten. Office party, cursed objects, maximum theatrical nonsense.",
];

function optionValue(name, fallback) {
	const index = process.argv.indexOf(name);
	return index >= 0 ? process.argv[index + 1] : fallback;
}

const count = Math.max(1, Math.min(DEFAULT_BRIEFS.length, Number(optionValue("--count", "20")) || 20));
const outDir = optionValue("--out", "/tmp/plotwist-showrunner-eval");
const inference = process.env.NEBIUS_API_KEY
	? {
			name: "Nebius Token Factory",
			apiKey: process.env.NEBIUS_API_KEY,
			url: `${(process.env.NEBIUS_BASE_URL ?? "https://api.tokenfactory.nebius.com/v1").replace(/\/$/, "")}/responses`,
			model: process.env.NEBIUS_MODEL ?? "deepseek-ai/DeepSeek-V4.1-Flash-1017-fast",
			extra: {
				max_output_tokens: Number(process.env.NEBIUS_MAX_OUTPUT_TOKENS ?? "4096"),
				reasoning: { effort: process.env.NEBIUS_REASONING_EFFORT ?? "none" },
				chat_template_kwargs: { thinking: false },
			},
		}
	: {
			name: "OpenUI Gateway",
			apiKey: process.env.THESYS_API_KEY,
			url: "https://api.thesys.dev/v1/responses",
			model: process.env.OPENUI_MODEL ?? "openai/gpt-5",
			extra: {},
		};
if (!inference.apiKey) {
	console.error("NEBIUS_API_KEY or THESYS_API_KEY is required. Keys stay local and are never printed.");
	process.exit(2);
}

const server = await createServer({
	server: { middlewareMode: true },
	appType: "custom",
	logLevel: "silent",
});

async function generateOne({ brief, chaos, instructions }) {
	const started = performance.now();
	let firstDeltaMs = null;
	const response = await fetch(inference.url, {
		method: "POST",
		headers: {
			authorization: `Bearer ${inference.apiKey}`,
			"content-type": "application/json",
			accept: "text/event-stream",
		},
		body: JSON.stringify({
			model: inference.model,
			input: `Host brief: ${brief}\nChaos level: ${chaos}/10\nGenerate one ShowScript now.`,
			instructions,
			stream: true,
			store: false,
			...inference.extra,
		}),
	});
	if (!response.ok) throw new Error(`${inference.name} rejected generation (${response.status})`);
	let output = "";
	let terminal = false;
	for await (const event of parseResponsesEvents(response.body)) {
		if (event.type === "response.output_text.delta" && typeof event.delta === "string") {
			if (firstDeltaMs === null) firstDeltaMs = performance.now() - started;
			output += event.delta;
		} else if (event.type === "response.output_text.done" && typeof event.text === "string" && event.text.length > output.length) {
			output = event.text;
		} else if (event.type === "response.completed") {
			terminal = true;
		} else if (event.type === "response.failed" || event.type === "error") {
			throw new Error(event.message ?? event.response?.error?.message ?? "OpenUI generation failed");
		}
	}
	if (!terminal) throw new Error("Generation ended before completion");
	return {
		text: output.trim(),
		firstDeltaMs,
		totalMs: performance.now() - started,
	};
}

try {
	const { showrunnerLibrary } = await server.ssrLoadModule("/src/showrunner/library.jsx");
	const spec = showrunnerLibrary.toSpec();
	const instructions = generateSystemPrompt({
		cloud: inference.name === "OpenUI Gateway",
		library: spec,
		instructions: SHOWRUNNER_GENERATION_INSTRUCTIONS,
		promptOptions: {
			additionalRules: SHOWRUNNER_GENERATION_INSTRUCTIONS.split("\n").filter(Boolean),
		},
	});
	const { inspectShowrunnerProgram } = await server.ssrLoadModule("/src/showrunner/validate.js");
	await mkdir(outDir, { recursive: true });
	const rows = [];

	for (const [index, brief] of DEFAULT_BRIEFS.slice(0, count).entries()) {
		const chaos = [3, 7, 9][index % 3];
		const row = { index: index + 1, brief, chaos, valid: false };
		try {
			const generated = await generateOne({ brief, chaos, instructions });
			const inspection = inspectShowrunnerProgram(generated.text);
			row.firstDeltaMs = Math.round(generated.firstDeltaMs ?? generated.totalMs);
			row.totalMs = Math.round(generated.totalMs);
			row.characters = generated.text.length;
			row.statements = inspection.result.meta.statementCount;
			row.valid = inspection.errors.length === 0;
			row.errors = inspection.errors;
			const file = join(outDir, `${String(index + 1).padStart(2, "0")}.openui`);
			await writeFile(file, `${generated.text}\n`);
			row.file = file;
		} catch (error) {
			row.error = error instanceof Error ? error.message : String(error);
		}
		rows.push(row);
		console.log(`${row.valid ? "valid" : "invalid"} ${index + 1}/${count}: ${row.totalMs ?? "?"}ms total, first delta ${row.firstDeltaMs ?? "?"}ms${row.error ? ` — ${row.error}` : ""}`);
	}

	await writeFile(join(outDir, "summary.json"), `${JSON.stringify({ provider: inference.name, model: inference.model, generatedAt: new Date().toISOString(), rows }, null, 2)}\n`);
	const validCount = rows.filter((row) => row.valid).length;
	console.log(`Showrunner evaluation: ${validCount}/${rows.length} valid. Summary: ${join(outDir, "summary.json")}`);
	if (validCount < Math.ceil(rows.length * 0.9)) process.exitCode = 1;
} finally {
	await server.close();
}
