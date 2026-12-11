import { createParser } from "@openuidev/lang-core";
import { showrunnerLibrary } from "./library.jsx";

let parser = null;

function getParser() {
	if (!parser) parser = createParser(showrunnerLibrary.toJSONSchema());
	return parser;
}

export function inspectShowrunnerProgram(source) {
	const result = getParser().parse(String(source ?? ""));
	const errors = [];
	if (!result.root) errors.push("no rendered root");
	if (result.meta.incomplete) errors.push("incomplete program");
	for (const error of result.meta.errors) errors.push(`${error.code} ${error.path || ""}: ${error.message}`);
	for (const name of result.meta.unresolved) errors.push(`unresolved reference: ${name}`);
	for (const name of result.meta.orphaned) errors.push(`orphaned statement: ${name}`);
	const audience = result.root?.props?.audience?.props;
	const twistIds = [audience?.twistA?.props?.id, audience?.twistB?.props?.id].filter((id) => typeof id === "string");
	return { result, errors, twistIds };
}
