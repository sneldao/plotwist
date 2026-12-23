const HAPPY_TYPE = 5;

function timestampMs(value) {
	if (value == null) return null;
	if (typeof value === "number") return value / 1000;
	if (typeof value === "bigint") return Number(value) / 1000;
	if (typeof value.toNumber === "function") return value.toNumber() / 1000;
	const numeric = Number(value);
	return Number.isFinite(numeric) ? numeric / 1000 : null;
}

function lastSample(list) {
	return Array.isArray(list) && list.length ? list[list.length - 1] : null;
}

function expressionType(value) {
	if (typeof value === "number") return value;
	if (typeof value === "string") {
		const name = value.toUpperCase();
		if (name === "HAPPY" || name.endsWith(".HAPPY")) return HAPPY_TYPE;
	}
	return null;
}

function happyScore(expression) {
	if (!expression || !Array.isArray(expression.scores)) return null;
	for (const score of expression.scores) {
		if (expressionType(score?.type) === HAPPY_TYPE && Number.isFinite(score?.confidence)) {
			return Math.min(1, Math.max(0, score.confidence / 100));
		}
	}
	return null;
}

export function normalizeSmartSpectraFace(metrics, fallbackAt) {
	const talkingSample = lastSample(metrics?.face?.talking);
	const expressionSample = lastSample(metrics?.face?.expression);
	if (!talkingSample && !expressionSample) return null;

	const timestamps = [timestampMs(talkingSample?.timestamp), timestampMs(expressionSample?.timestamp)].filter(
		(value) => Number.isFinite(value),
	);
	const at = timestamps.length ? Math.max(...timestamps) : fallbackAt;
	if (!Number.isFinite(at) || at < 0) return null;

	const talking = talkingSample && typeof talkingSample.detected === "boolean" ? talkingSample.detected : null;
	const happy = happyScore(expressionSample);
	if (talking === null && happy === null) return null;

	return {
		at,
		...(talking === null ? {} : { talking }),
		...(happy === null ? {} : { happy }),
		signal: "ok",
		talkingStable: talkingSample?.stable ?? null,
		expressionStable: expressionSample?.stable ?? null,
	};
}
