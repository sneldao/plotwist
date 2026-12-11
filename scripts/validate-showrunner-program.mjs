import { readFile } from "node:fs/promises";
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
	const { inspectShowrunnerProgram } = await server.ssrLoadModule("/src/showrunner/validate.js");
	const inspection = inspectShowrunnerProgram(source);
	const result = inspection.result;
	const problems = inspection.errors;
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
