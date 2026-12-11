import { createParser } from "@openuidev/lang-core";
import { showrunnerLibrary } from "./library.jsx";

let parser = null;

function getParser() {
	if (!parser) parser = createParser(showrunnerLibrary.toJSONSchema());
	return parser;
}

function checkLength(value, path, min, max, errors) {
	if (typeof value !== "string") {
		errors.push(`${path} must be a string`);
		return;
	}
	if (value.length < min || value.length > max) errors.push(`${path} must be ${min}-${max} characters`);
}

function actionSteps(value) {
	if (!value) return [];
	if (value.name === "Action") {
		const steps = value.args?.[0]?.els;
		return Array.isArray(steps) ? steps.flatMap((step) => actionSteps(step)) : [];
	}
	return [value];
}

function findAction(value, expected) {
	return actionSteps(value).find((step) => step.name === expected) ?? null;
}

function requireAction(value, expected, path, errors) {
	if (!value) {
		errors.push(`${path} missing @${expected}`);
		return null;
	}
	const found = findAction(value, expected);
	if (!found) errors.push(`${path} must use @${expected}`);
	return found;
}

function actionTwistId(action) {
	return action?.mappedProps?.twistId?.v ?? action?.args?.[0]?.v ?? null;
}

function validateContract(root, errors) {
	const props = root?.props;
	if (!props) return;
	const stage = props.stage?.props ?? {};
	checkLength(stage.productName, "stage.productName", 3, 72, errors);
	checkLength(stage.productPromise, "stage.productPromise", 3, 110, errors);
	checkLength(stage.visualMotif, "stage.visualMotif", 1, 8, errors);
	checkLength(stage.countdownLabel, "stage.countdownLabel", 2, 24, errors);
	if (!["ember", "cobalt", "verdant", "bone"].includes(stage.palette)) errors.push("stage.palette must be ember, cobalt, verdant or bone");

	const seller = props.seller?.props ?? {};
	checkLength(seller.persona, "seller.persona", 3, 64, errors);
	checkLength(seller.hiddenFlaw, "seller.hiddenFlaw", 3, 120, errors);
	checkLength(seller.forbiddenClaim, "seller.forbiddenClaim", 3, 120, errors);
	checkLength(seller.recoveryLine, "seller.recoveryLine", 3, 120, errors);

	const audience = props.audience?.props ?? {};
	checkLength(audience.buyerActionLabel, "audience.buyerActionLabel", 2, 32, errors);
	checkLength(audience.buyerConfirmation, "audience.buyerConfirmation", 2, 64, errors);
	requireAction(audience.buy, "BuyIn", "audience.buy", errors);

	const twists = [audience.twistA, audience.twistB].filter(Boolean);
	const ids = [];
	for (const [index, twist] of twists.entries()) {
		const twistProps = twist.props ?? {};
		const path = `audience.twist${index === 0 ? "A" : "B"}`;
		checkLength(twistProps.id, `${path}.id`, 2, 24, errors);
		if (typeof twistProps.id === "string" && !/^[a-z0-9-]+$/.test(twistProps.id)) errors.push(`${path}.id must use lowercase letters, numbers and hyphens`);
		checkLength(twistProps.label, `${path}.label`, 3, 64, errors);
		checkLength(twistProps.sellerCue, `${path}.sellerCue`, 3, 140, errors);
		const voteAction = requireAction(twistProps.select, "VoteTwist", `${path}.select`, errors);
		if (voteAction && actionTwistId(voteAction) !== twistProps.id) errors.push(`${path}.select must vote for its own id`);
		if (typeof twistProps.id === "string") ids.push(twistProps.id);
	}
	if (twists.length !== 2) errors.push("audience must contain exactly two TwistOption components");
	if (new Set(ids).size !== ids.length) errors.push("twist ids must be distinct");

	const telemetry = props.telemetry?.props ?? {};
	checkLength(telemetry.voiceLabel, "telemetry.voiceLabel", 2, 24, errors);
	checkLength(telemetry.warmthLabel, "telemetry.warmthLabel", 2, 24, errors);
	checkLength(telemetry.deadAirLabel, "telemetry.deadAirLabel", 2, 24, errors);
	checkLength(telemetry.brightIdea, "telemetry.brightIdea", 3, 90, errors);

	const control = props.control?.props ?? {};
	checkLength(control.startLabel, "control.startLabel", 2, 32, errors);
	checkLength(control.nextLabel, "control.nextLabel", 2, 32, errors);
	requireAction(control.start, "StartPitch", "control.start", errors);
	requireAction(control.next, "NextSeller", "control.next", errors);

	const verdict = props.verdict?.props ?? {};
	checkLength(verdict.soldOutLine, "verdict.soldOutLine", 3, 90, errors);
	checkLength(verdict.flopLine, "verdict.flopLine", 3, 90, errors);
	checkLength(verdict.nextSellerCue, "verdict.nextSellerCue", 3, 110, errors);
}

export function inspectShowrunnerProgram(source) {
	const result = getParser().parse(String(source ?? ""));
	const errors = [];
	if (!result.root) errors.push("no rendered root");
	if (result.meta.incomplete) errors.push("incomplete program");
	for (const error of result.meta.errors) errors.push(`${error.code} ${error.path || ""}: ${error.message}`);
	for (const name of result.meta.unresolved) errors.push(`unresolved reference: ${name}`);
	for (const name of result.meta.orphaned) errors.push(`orphaned statement: ${name}`);
	validateContract(result.root, errors);
	const audience = result.root?.props?.audience?.props;
	const twistIds = [audience?.twistA?.props?.id, audience?.twistB?.props?.id].filter((id) => typeof id === "string");
	return { result, errors, twistIds };
}
