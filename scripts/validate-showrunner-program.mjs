import { readFile } from "node:fs/promises";
import { createParser } from "@openuidev/lang-core";
import { createServer } from "vite";
import { SHOWRUNNER_PROGRAM } from "../src/showrunner/program.js";

const file = process.argv[2];
const source = file ? await readFile(file, "utf8") : SHOWRUNNER_PROGRAM;
const server = await createServer({
	server: { middlewareMode: true },
	appType: "custom",
	logLevel: "silent",
});

try {
	const { showrunnerLibrary } = await server.ssrLoadModule("/src/showrunner/library.jsx");
	const parser = createParser(showrunnerLibrary.toJSONSchema());
	const result = parser.parse(source);
	const problems = [];
	if (!result.root) problems.push("no rendered root");
	if (result.meta.incomplete) problems.push("incomplete program");
	for (const error of result.meta.errors) problems.push(`${error.code} ${error.path || ""}: ${error.message}`);
	for (const name of result.meta.unresolved) problems.push(`unresolved reference: ${name}`);
	for (const name of result.meta.orphaned) problems.push(`orphaned statement: ${name}`);
	if (problems.length) {
		console.error(`Invalid ShowScript${file ? ` in ${file}` : ""}:`);
		for (const problem of problems) console.error(`- ${problem}`);
		process.exitCode = 1;
	} else {
		console.log(`Valid ShowScript${file ? ` in ${file}` : ""}: ${result.meta.statementCount} statements, root ${result.root.typeName}`);
	}
} finally {
	await server.close();
}
