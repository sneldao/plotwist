import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";
import { SHOWRUNNER_PROGRAM } from "../src/showrunner/program.js";

let server;
let adapter;

test.before(async () => {
	server = await createServer({
		server: { middlewareMode: true },
		appType: "custom",
		logLevel: "silent",
	});
	adapter = await server.ssrLoadModule("/src/showrunner/../solo/generated-lot.js");
});

test.after(async () => {
	await server.close();
});

const THEME = {
	id: "theme-x",
	productSeed: "Whisper Doorbell",
	flawSeed: "Whispers instead of ringing.",
	archetype: "Night-shift nurses",
	need: "Need to call for help without waking the ward.",
	objection: "“Whispers get lost on night rounds.”",
	threshold: 82,
};

test("a validated ShowScript adapts into a solo lot with provenance", () => {
	const lot = adapter.adaptShowScriptToSoloLot(SHOWRUNNER_PROGRAM, { theme: THEME });
	assert.equal(lot.source, "generated");
	assert.equal(lot.product, "A lamp for people who hate mornings");
	assert.equal(lot.promise, "It refuses to let sunrise win.");
	assert.equal(lot.flaw, "The lamp is afraid of the dark.");
	assert.equal(lot.persona, "Overconfident infomercial host");
	assert.equal(lot.forbiddenClaim, "Never claim it cures sleep.");
	assert.equal(lot.buyer.archetype, "Night-shift nurses");
	assert.equal(lot.buyer.threshold, 82);
	assert.equal(lot.pivots.length, 3);
	assert.deepEqual(
		lot.pivots.map((card) => [card.kind, card.points]),
		[
			["need", 30],
			["generic", 10],
			["forbidden", -20],
		],
	);
	assert.equal(lot.pivots[0].label, "The lamp is evidence");
	assert.equal(lot.pivots[1].label, "The lamp belonged to your ex");
	assert.match(lot.pivots[2].sub, /Never claim/);
	assert.ok(["flaw", "promise", "demo"].includes(lot.openingBest));
	assert.notEqual(lot.openingBest, lot.openingSecond);
	assert.match(lot.id, /^generated-/);
});

test("adapter rejects invalid programs and missing themes before any lot exists", () => {
	assert.throws(
		() => adapter.adaptShowScriptToSoloLot("root = ShowScript()", { theme: THEME }),
		/no rendered root|must be|missing/,
	);
	assert.throws(
		() => adapter.adaptShowScriptToSoloLot(SHOWRUNNER_PROGRAM, {}),
		/needs a buyer theme/,
	);
	const broken = SHOWRUNNER_PROGRAM.replace(", @BuyIn())", ")");
	assert.throws(() => adapter.adaptShowScriptToSoloLot(broken, { theme: THEME }));
});

test("themes exclude the previous pick and briefs name product, flaw and buyer", () => {
	const first = adapter.pickTheme({ excludeId: THEME.id, random: () => 0 });
	assert.notEqual(first.id, THEME.id);
	const brief = adapter.briefForTheme(first);
	assert.match(brief, /Solo pitch lot:/);
	// The deployed Edge Function rejects briefs over 280 characters.
	for (const theme of adapter.GENERATED_THEMES) {
		assert.ok(adapter.briefForTheme(theme).length <= 280, `${theme.id} brief must fit the 280-char limit`);
	}
	assert.match(brief, new RegExp(first.archetype.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
	assert.equal(adapter.GENERATED_THEMES.length, 8);
});
