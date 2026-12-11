import assert from "node:assert/strict";
import test from "node:test";
import { extractTwistIds, parseResponsesEvents, streamShowrunnerGeneration } from "../src/showrunner/gateway-client.js";

function streamFromChunks(chunks) {
	return new ReadableStream({
		start(controller) {
			for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
			controller.close();
		},
	});
}

test("Responses SSE parser handles split events and ignores comments", async () => {
	const stream = streamFromChunks([
		': keepalive\n\nevent: response.output_text.delta\ndata: {"type":"response.output_text.delta","delta":"root = ',
		'ShowScript"}\n\ndata: {"type":"response.completed"}\n\n',
	]);
	const events = [];
	for await (const event of parseResponsesEvents(stream)) events.push(event);
	assert.deepEqual(events, [
		{ type: "response.output_text.delta", delta: "root = ShowScript" },
		{ type: "response.completed" },
	]);
});

test("generation client accumulates output text and returns the final program", async () => {
	const sse = [
		'data: {"type":"response.output_text.delta","delta":"twistA = TwistOption(\\"crime\\""}',
		'\n\n',
		'data: {"type":"response.output_text.delta","delta":",\\"Crime\\",\\"Cue\\")"}',
		'\n\n',
		'data: {"type":"response.completed"}',
		'\n\n',
	].join("");
	const seen = [];
	const result = await streamShowrunnerGeneration({
		endpoint: "https://example.test/function",
		publishableKey: "anon",
		accessToken: "token",
		brief: "test brief",
		onText: (text) => seen.push(text),
		fetchFn: async () => new Response(streamFromChunks([sse]), {
			status: 200,
			headers: { "x-showrunner-generation": "gen-1" },
		}),
	});
	assert.equal(result.text, 'twistA = TwistOption("crime","Crime","Cue")');
	assert.equal(result.generationId, "gen-1");
	assert.equal(seen.length, 2);
});

test("twist id extraction follows generated component order", () => {
	const source = 'a = TwistOption("mirror-oracle", "A", "Cue")\nb = TwistOption("tiny-crime", "B", "Cue")';
	assert.deepEqual(extractTwistIds(source), ["mirror-oracle", "tiny-crime"]);
});
