import assert from "node:assert/strict";
import test from "node:test";
import { classifyAvatarError, parseOpeningLine, parseSellerPersona, parseTwistCue } from "../src/showrunner/masky-lines.js";
import { SHOWRUNNER_PROGRAM } from "../src/showrunner/program.js";

test("parsers extract persona, opening line and twist cues from a ShowScript", () => {
	assert.equal(parseSellerPersona(SHOWRUNNER_PROGRAM), "Overconfident infomercial host");
	const opening = parseOpeningLine(SHOWRUNNER_PROGRAM);
	assert.ok(opening.includes("Overconfident infomercial host"));
	assert.ok(opening.includes("It refuses to let sunrise win."));
	assert.ok(opening.length <= 500);
	assert.equal(
		parseTwistCue(SHOWRUNNER_PROGRAM, "crime"),
		"Treat every feature like it might be read back in court.",
	);
	assert.equal(parseTwistCue(SHOWRUNNER_PROGRAM, "ex"), "Win them back through lighting choices.");
});

test("classifyAvatarError routes credits/unconfigured failures to fallbacks", () => {
	assert.equal(classifyAvatarError(Object.assign(new Error("needs credits"), { status: 402 })), "insufficient credits");
	assert.equal(classifyAvatarError(Object.assign(new Error("nope"), { code: "not_configured" })), "not configured");
	assert.equal(classifyAvatarError(new Error("Masky is not configured")), "not configured");
	assert.match(classifyAvatarError(new Error("socket hang up")), /socket/);
	assert.equal(classifyAvatarError(null), "unavailable");
});

test("parsers degrade to null on missing or malformed programs", () => {
	assert.equal(parseSellerPersona("root = ShowScript()"), null);
	assert.equal(parseOpeningLine(""), null);
	assert.equal(parseTwistCue(SHOWRUNNER_PROGRAM, "nope"), null);
	assert.equal(parseTwistCue(SHOWRUNNER_PROGRAM, null), null);
	assert.equal(parseTwistCue(null, "crime"), null);
});
