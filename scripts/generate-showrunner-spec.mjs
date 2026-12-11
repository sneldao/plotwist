import { mkdir, writeFile } from "node:fs/promises";
import { generateSystemPrompt } from "@openuidev/lang-core";
import { createServer } from "vite";
import { SHOWRUNNER_GENERATION_INSTRUCTIONS } from "../src/showrunner/generation-instructions.js";

const instructions = SHOWRUNNER_GENERATION_INSTRUCTIONS;

const server = await createServer({
	server: { middlewareMode: true },
	appType: "custom",
	logLevel: "silent",
});

try {
	const { showrunnerLibrary } = await server.ssrLoadModule("/src/showrunner/library.jsx");
	const spec = showrunnerLibrary.toSpec();
	const cloudSystemPrompt = generateSystemPrompt({
		cloud: true,
		library: spec,
		instructions,
	});
	const systemPrompt = generateSystemPrompt({
		cloud: false,
		library: spec,
		promptOptions: {
			additionalRules: instructions.split("\n").filter(Boolean),
		},
	});
	await mkdir("supabase/functions/showrunner", { recursive: true });
	await writeFile("supabase/functions/showrunner/openui.spec.json", `${JSON.stringify(spec, null, 2)}\n`);
	await writeFile(
		"supabase/functions/showrunner/system-prompt.ts",
		`export const SHOWRUNNER_CLOUD_SYSTEM_PROMPT = ${JSON.stringify(cloudSystemPrompt)};\nexport const SHOWRUNNER_SYSTEM_PROMPT = ${JSON.stringify(systemPrompt)};\n`,
	);
	console.log(`Generated showrunner spec (${JSON.stringify(spec).length} bytes), cloud prompt (${cloudSystemPrompt.length} chars) and direct prompt (${systemPrompt.length} chars)`);
} finally {
	await server.close();
}
