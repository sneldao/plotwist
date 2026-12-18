const DEFAULT_FIBER_RPC_URL = "http://127.0.0.1:8227/";
const MAX_DESCRIPTION_LENGTH = 639;

function decimalQuantityHex(value, name) {
	if (typeof value !== "string" || !/^[1-9][0-9]{0,38}$/.test(value)) {
		throw new Error(`Bad ${name}`);
	}
	return `0x${BigInt(value).toString(16)}`;
}

function integerQuantityHex(value, name, { min, max }) {
	if (!Number.isInteger(value) || value < min || value > max) {
		throw new Error(`Bad ${name}`);
	}
	return `0x${value.toString(16)}`;
}

function validatePaymentHash(paymentHash) {
	if (typeof paymentHash !== "string" || !/^0x[0-9a-f]{64}$/.test(paymentHash)) {
		throw new Error("Bad payment hash");
	}
	return paymentHash;
}

function validateCurrency(currency) {
	if (typeof currency !== "string" || !/^[A-Za-z]{3,12}$/.test(currency)) {
		throw new Error("Bad payment currency");
	}
	return currency;
}

function validateDescription(description) {
	if (description == null) return undefined;
	if (typeof description !== "string" || description.length > MAX_DESCRIPTION_LENGTH) {
		throw new Error("Bad invoice description");
	}
	return description;
}

function resolveRpcUrl(rpcUrl) {
	return typeof rpcUrl === "string" && rpcUrl.trim() ? rpcUrl.trim() : DEFAULT_FIBER_RPC_URL;
}

async function fiberRpc({ rpcUrl, method, params }) {
	const response = await fetch(resolveRpcUrl(rpcUrl), {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: [params ?? {}] }),
		signal: AbortSignal.timeout(10_000),
	});
	let payload = null;
	try {
		payload = await response.json();
	} catch {
		throw new Error(`Fiber RPC returned HTTP ${response.status}`);
	}
	if (!response.ok) {
		throw new Error(payload?.error?.message ?? `Fiber RPC returned HTTP ${response.status}`);
	}
	if (payload?.error) {
		throw new Error(payload.error.message ?? "Fiber RPC error");
	}
	return payload?.result;
}

async function fiberNodeInfo({ rpcUrl } = {}) {
	return fiberRpc({ rpcUrl, method: "node_info" });
}

async function fiberCreateInvoice({
	rpcUrl,
	amountShannons,
	currency,
	description,
	expirySeconds,
}) {
	const params = {
		amount: decimalQuantityHex(amountShannons, "payment amount"),
		currency: validateCurrency(currency),
		expiry: integerQuantityHex(expirySeconds, "invoice expiry", { min: 30, max: 3600 }),
	};
	const safeDescription = validateDescription(description);
	if (safeDescription) params.description = safeDescription;
	return fiberRpc({ rpcUrl, method: "new_invoice", params });
}

async function fiberGetInvoice({ rpcUrl, paymentHash }) {
	return fiberRpc({
		rpcUrl,
		method: "get_invoice",
		params: { payment_hash: validatePaymentHash(paymentHash) },
	});
}

module.exports = {
	DEFAULT_FIBER_RPC_URL,
	decimalQuantityHex,
	fiberCreateInvoice,
	fiberGetInvoice,
	fiberNodeInfo,
	fiberRpc,
};
