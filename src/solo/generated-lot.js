import { SOLO_LOTS } from "./deck.js";
import { inspectShowrunnerProgram } from "../showrunner/validate.js";

/**
 * Phase 3 adapter: a validated generated ShowScript becomes a solo lot.
 *
 * No new schema: the generation brief names the product seed and buyer
 * theme, the model writes an ordinary ShowScript through the existing
 * pipeline (Nebius → OpenUI Lang → parser + game-contract validation), and
 * this adapter maps its fields onto the solo lot shape:
 *
 * - StageScene / SellerBrief      → product, promise, persona brief
 * - TwistOption A (label + cue)   → the need pivot card
 * - TwistOption B (label + cue)   → the generic pivot card
 * - SellerBrief.forbiddenClaim    → the forbidden pivot card
 * - buyer archetype/need/objection/threshold → the curved theme the brief
 *   already named (kept deterministic so fairness stays tunable)
 *
 * Anything the parser or contract rejects throws before a lot exists, and
 * the panel falls back to the curated deck — labelled curated, never
 * presented as generated.
 */

export const GENERATED_THEMES = SOLO_LOTS.map((lot) => ({
	id: lot.id,
	productSeed: lot.product,
	flawSeed: lot.flaw,
	archetype: lot.buyer.archetype,
	need: lot.buyer.need,
	objection: lot.buyer.objection,
	threshold: lot.buyer.threshold,
}));

export function pickTheme({ excludeId = null, random = Math.random } = {}) {
	const pool = GENERATED_THEMES.filter((theme) => theme.id !== excludeId);
	const theme = pool[Math.floor(random() * pool.length)] ?? GENERATED_THEMES[0];
	return theme;
}

// Briefs must stay ≤280 chars (Edge Function limit, verified live 13 Dec);
// the generation system prompt carries the ShowScript contract.
export function briefForTheme(theme) {
	return (
		`Solo pitch lot: ${theme.productSeed}, ${theme.flawSeed} ` +
		`Buyer: ${theme.archetype}. Need: ${theme.need} Objection: ${theme.objection}`
	);
}

function hashText(text) {
	let hash = 0;
	for (let index = 0; index < text.length; index += 1) {
		hash = (hash * 31 + text.charCodeAt(index)) >>> 0;
	}
	return hash;
}

const OPENING_ORDER = ["flaw", "promise", "demo"];

export function adaptShowScriptToSoloLot(source, { theme } = {}) {
	if (!theme) throw new Error("adaptShowScriptToSoloLot needs a buyer theme");
	const inspection = inspectShowrunnerProgram(source);
	if (inspection.errors.length) throw new Error(inspection.errors[0]);
	const props = inspection.result.root?.props ?? {};
	const stage = props.stage?.props ?? {};
	const seller = props.seller?.props ?? {};
	const telemetry = props.telemetry?.props ?? {};
	const twistA = props.audience?.props?.twistA?.props ?? {};
	const twistB = props.audience?.props?.twistB?.props ?? {};
	const verdict = props.verdict?.props ?? {};

	const hash = hashText(`${stage.productName}|${twistA.id}|${twistB.id}`);
	const openingBest = OPENING_ORDER[hash % OPENING_ORDER.length];
	const openingSecond = OPENING_ORDER[(hash + 1) % OPENING_ORDER.length];

	return {
		id: `generated-${hash.toString(36)}`,
		source: "generated",
		motif: stage.visualMotif || "✦",
		palette: stage.palette || "ember",
		countdownLabel: stage.countdownLabel || "SECONDS LEFT",
		voiceLabel: telemetry.voiceLabel || "VOICE",
		deadAirLabel: telemetry.deadAirLabel || "DEAD AIR",
		soldOutLine: verdict.soldOutLine || "",
		flopLine: verdict.flopLine || "",
		product: stage.productName,
		flaw: seller.hiddenFlaw,
		promise: stage.productPromise,
		demoLine: telemetry.brightIdea || seller.recoveryLine,
		openingBest,
		openingSecond,
		persona: seller.persona,
		hiddenFlaw: seller.hiddenFlaw,
		forbiddenClaim: seller.forbiddenClaim,
		recoveryLine: seller.recoveryLine,
		buyer: {
			archetype: theme.archetype,
			need: theme.need,
			objection: theme.objection,
			threshold: theme.threshold,
		},
		pivots: [
			{ id: `twist-${twistA.id}`, label: twistA.label, sub: twistA.sellerCue, kind: "need", points: 30 },
			{ id: `twist-${twistB.id}`, label: twistB.label, sub: twistB.sellerCue, kind: "generic", points: 10 },
			{ id: "forbidden-claim", label: "Make the forbidden claim", sub: seller.forbiddenClaim, kind: "forbidden", points: -20 },
		],
	};
}
