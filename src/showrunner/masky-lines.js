// Pure parsing helpers for the Masky pilot (demo surfaces only).
// Extracts the lines the avatar seller speaks from a ShowScript program:
// the opening is persona + promise; the reveal line is the winning
// twist's sellerCue. Returns null when fields are unavailable so callers
// can fall back to no turn rather than inventing copy.

function quotedArgs(source, component) {
	const match = new RegExp(`${component}\\(([^)]*)\\)`).exec(source ?? "");
	if (!match) return [];
	return [...match[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) =>
		m[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\"),
	);
}

export function parseSellerPersona(program) {
	return quotedArgs(program, "SellerBrief")[0] ?? null;
}

export function parseOpeningLine(program) {
	const persona = parseSellerPersona(program);
	const promise = quotedArgs(program, "StageScene")[1] ?? null;
	if (!persona || !promise) return null;
	const line = `Welcome! I am ${persona}. ${promise}`;
	return line.length <= 500 ? line : line.slice(0, 500);
}

/** Classify a provider failure for fallback routing + honest booth notes. */
export function classifyAvatarError(error) {
	const message = String(error?.message ?? error ?? "");
	const status = error?.status ?? null;
	if (error?.code === "not_configured" || status === 503 || /not configured/i.test(message)) {
		return "not configured";
	}
	if (status === 402 || /credit|insufficient|balance|BYOK/i.test(message)) {
		return "insufficient credits";
	}
	return message ? message.slice(0, 80) : "unavailable";
}

export function parseTwistCue(program, twistId) {
	if (!twistId) return null;
	for (const match of String(program ?? "").matchAll(/TwistOption\(([^)]*)\)/g)) {
		const args = [...match[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) =>
			m[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\"),
		);
		if (args[0] === twistId && args[2]) return args[2].slice(0, 500);
	}
	return null;
}
