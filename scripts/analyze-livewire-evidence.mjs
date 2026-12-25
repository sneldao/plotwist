import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { analyzeLivewireValidation } from "../src/livewire/validation.js";

function usage() {
	console.error("Usage: node scripts/analyze-livewire-evidence.mjs <evidence.json> [--out=<summary.md>] [--json=<report.json>]");
	process.exit(2);
}

function percent(value) {
	return value === null || value === undefined ? "—" : `${Math.round(value * 100)}%`;
}

function number(value, digits = 1) {
	return Number.isFinite(value) ? value.toFixed(digits) : "—";
}

function distText(dist) {
	if (!dist?.count) return "—";
	return `median ${number(dist.median)}ms, p90 ${number(dist.p90)}ms, max ${number(dist.max)}ms`;
}

const inputPath = process.argv[2];
if (!inputPath || inputPath.startsWith("--")) usage();
const outFlag = process.argv.find((arg) => arg.startsWith("--out="));
const jsonFlag = process.argv.find((arg) => arg.startsWith("--json="));
const raw = await readFile(inputPath, "utf8");
let recording;
try {
	recording = JSON.parse(raw);
} catch (error) {
	throw new Error(`Evidence file must be the JSON object exported by Livewire evidence mode: ${error.message}`);
}
if (!Array.isArray(recording.samples)) {
	throw new Error("Evidence file does not contain a samples array. Export the full JSON from Livewire evidence mode.");
}

const report = analyzeLivewireValidation(recording, { includeSamples: false, includeSnapshots: false });
const outcome = report.outcome.finalSnapshot ?? {};
const markdown = `# Livewire evidence analysis

Source: \`${path.basename(inputPath)}\`
Scenario: \`${report.scenario}\`
Mode: \`${report.mode}\`

> Metrics-only export analysis. This file contains no video, audio, images, landmarks or vitals. It summarizes coarse talking/expression sample metadata and game outcomes.

| Measure | Result |
|---|---|
| Duration | ${number(report.durationMs / 1000)}s |
| Samples | ${report.input.sampleCount} (${number(report.input.sampleRateHz, 2)}/s) |
| Talking channel coverage | ${percent(report.input.talkingChannelCoverage)} |
| Talking coverage when measured | ${percent(report.input.talkingCoverage)} |
| Talking transitions | ${report.input.talkingTransitions} |
| Expression channel coverage | ${percent(report.input.happyCoverage)} |
| Input gaps | ${distText(report.input.gapMs)} |
| Measurement transport lag | ${distText(report.input.transportLagMs)} |
| Callback lag | ${distText(report.input.callbackLagMs)} |
| Missing talking packets | ${report.input.missingTalkingCount} |
| Missing expression packets | ${report.input.missingHappyCount} |
| Gaps over 1s | ${report.input.inputGapsOver1s} |
| Peak warmth | ${number(outcome.peakWarmth, 0)} |
| Dead-air stretches | ${outcome.deadAirCount ?? "—"} |
| Longest dead-air stretch | ${number((outcome.longestDeadAirMs ?? 0) / 1000)}s |
| Secrets unlocked | ${outcome.unlockedCount ?? "—"}/3 |
| Bright Idea | ${outcome.brightIdeaUnlocked ? "unlocked" : "not unlocked"} |

Warnings: ${report.warnings.length ? report.warnings.map((warning) => `\`${warning}\``).join(", ") : "none"}
`;

if (jsonFlag) {
	await writeFile(jsonFlag.slice("--json=".length), `${JSON.stringify(report, null, 2)}\n`);
}
if (outFlag) {
	await writeFile(outFlag.slice("--out=".length), markdown);
} else {
	process.stdout.write(markdown);
}
