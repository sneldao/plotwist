import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";
import { SHOWRUNNER_PROGRAM } from "../src/showrunner/program.js";

let server;
let inspectShowrunnerProgram;

test.before(async () => {
	server = await createServer({
		server: { middlewareMode: true },
		appType: "custom",
		logLevel: "silent",
	});
	({ inspectShowrunnerProgram } = await server.ssrLoadModule("/src/showrunner/validate.js"));
});

test.after(async () => {
	await server.close();
});

test("fixture ShowScript satisfies the parser and game contract", () => {
	const inspection = inspectShowrunnerProgram(SHOWRUNNER_PROGRAM);
	assert.deepEqual(inspection.errors, []);
	assert.deepEqual(inspection.twistIds, ["crime", "ex"]);
});

test("game contract rejects a missing buyer action", () => {
	const source = SHOWRUNNER_PROGRAM.replace(", @BuyIn())", ")");
	const inspection = inspectShowrunnerProgram(source);
	assert.ok(inspection.errors.some((error) => error.includes("/buy") && error.includes("missing required field")));
});

test("game contract accepts an Action wrapper around the buyer step", () => {
	const source = SHOWRUNNER_PROGRAM.replace(", @BuyIn())", ", Action([@BuyIn()]))");
	const inspection = inspectShowrunnerProgram(source);
	assert.deepEqual(inspection.errors, []);
});

test("game contract rejects a twist action bound to the wrong id", () => {
	const source = SHOWRUNNER_PROGRAM.replace('@VoteTwist("crime")', '@VoteTwist("ex")');
	const inspection = inspectShowrunnerProgram(source);
	assert.ok(inspection.errors.includes("audience.twistA.select must vote for its own id"));
});

test("game contract rejects interface copy that exceeds component limits", () => {
	const source = SHOWRUNNER_PROGRAM.replace('"◐"', '"very long motif"');
	const inspection = inspectShowrunnerProgram(source);
	assert.ok(inspection.errors.includes("stage.visualMotif must be 1-8 characters"));
});
