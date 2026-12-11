function parseSseBlock(block) {
	const data = [];
	for (const line of block.split(/\r?\n/)) {
		if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
	}
	if (!data.length) return null;
	const payload = data.join("\n");
	if (payload === "[DONE]") return { type: "done" };
	return JSON.parse(payload);
}

export async function* parseResponsesEvents(stream) {
	const reader = stream.getReader();
	const decoder = new TextDecoder();
	let buffer = "";

	function takeBlocks(final = false) {
		const parts = buffer.split(/\r?\n\r?\n/);
		const complete = final ? parts : parts.slice(0, -1);
		buffer = final ? "" : (parts.at(-1) ?? "");
		return complete.map((block) => block.trim()).filter(Boolean).map(parseSseBlock).filter(Boolean);
	}

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		buffer += decoder.decode(value, { stream: true });
		for (const event of takeBlocks()) yield event;
	}
	buffer += decoder.decode();
	for (const event of takeBlocks(true)) yield event;
}

export function extractTwistIds(source) {
	return Array.from(
		String(source ?? "").matchAll(/TwistOption\(\s*"([a-z0-9-]{2,24})"/g),
		(match) => match[1],
	).slice(0, 2);
}

async function responseError(response) {
	const text = await response.text();
	try {
		const parsed = JSON.parse(text);
		return parsed.error ?? parsed.message ?? text ?? `Generation failed (${response.status})`;
	} catch {
		return text || `Generation failed (${response.status})`;
	}
}

export async function streamShowrunnerGeneration({
	supabaseUrl,
	publishableKey,
	accessToken,
	brief,
	chaos = 7,
	signal,
	onText,
	endpoint,
	fetchFn = fetch,
}) {
	const url = endpoint ?? `${String(supabaseUrl).replace(/\/$/, "")}/functions/v1/showrunner`;
	const response = await fetchFn(url, {
		method: "POST",
		headers: {
			authorization: `Bearer ${accessToken}`,
			apikey: publishableKey,
			"content-type": "application/json",
			accept: "text/event-stream",
		},
		body: JSON.stringify({ brief, chaos }),
		signal,
	});
	if (!response.ok) throw new Error(await responseError(response));
	if (!response.body) throw new Error("Generation stream was empty");

	let output = "";
	let sawTerminal = false;
	for await (const event of parseResponsesEvents(response.body)) {
		if (event.type === "response.output_text.delta" && typeof event.delta === "string") {
			output += event.delta;
			onText?.(output, event);
		} else if (event.type === "response.output_text.done" && typeof event.text === "string" && event.text.length > output.length) {
			output = event.text;
			onText?.(output, event);
		} else if (event.type === "response.completed") {
			sawTerminal = true;
		} else if (event.type === "response.failed" || event.type === "error") {
			throw new Error(event.message ?? event.response?.error?.message ?? "OpenUI generation failed");
		}
	}
	if (!sawTerminal) throw new Error("OpenUI generation ended before completion");
	const text = output.trim();
	if (!text) throw new Error("OpenUI generation returned no program");
	return {
		text,
		generationId: response.headers.get("x-showrunner-generation"),
	};
}
