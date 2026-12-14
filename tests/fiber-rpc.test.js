import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const {
	decimalQuantityHex,
	fiberCreateInvoice,
	fiberGetInvoice,
} = require("../electron/fiber-rpc.cjs");

test("decimalQuantityHex encodes positive shannon amounts exactly", () => {
	assert.equal(decimalQuantityHex("1000000", "amount"), "0xf4240");
	assert.equal(decimalQuantityHex("50000000000", "amount"), "0xba43b7400");
	assert.throws(() => decimalQuantityHex("0", "amount"), /Bad amount/);
	assert.throws(() => decimalQuantityHex("1.5", "amount"), /Bad amount/);
});

test("fiberCreateInvoice posts validated hex RPC params", async () => {
	const requests = [];
	const server = http.createServer((_req, res) => {
		let body = "";
		req.on("data", (chunk) => {
			body += chunk;
		});
		req.on("end", () => {
			requests.push(JSON.parse(body));
			res.setHeader("content-type", "application/json");
			res.end(JSON.stringify({
				jsonrpc: "2.0",
				id: 1,
				result: { invoice_address: "fibt-demo", invoice: { amount: "0xf4240" } },
			}));
		});
	});
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	try {
		const url = `http://127.0.0.1:${server.address().port}/`;
		const result = await fiberCreateInvoice({
			rpcUrl: url,
			amountShannons: "1000000",
			currency: "Fibt",
			description: "paid applause",
			expirySeconds: 300,
		});
		assert.equal(result.invoice_address, "fibt-demo");
		assert.equal(requests.length, 1);
		assert.equal(requests[0].method, "new_invoice");
		assert.deepEqual(requests[0].params, [{
			amount: "0xf4240",
			currency: "Fibt",
			expiry: "0x12c",
			description: "paid applause",
		}]);
	} finally {
		await new Promise((resolve) => server.close(resolve));
	}
});

test("fiberGetInvoice validates hash shape and surfaces RPC errors", async () => {
	await assert.rejects(
		fiberGetInvoice({ rpcUrl: "http://127.0.0.1:1/", paymentHash: "0xabc" }),
		/Bad payment hash/,
	);

	const server = http.createServer((_req, res) => {
		res.setHeader("content-type", "application/json");
		res.end(JSON.stringify({
			jsonrpc: "2.0",
			id: 1,
			error: { code: -32000, message: "invoice missing" },
		}));
	});
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	try {
		const url = `http://127.0.0.1:${server.address().port}/`;
		await assert.rejects(
			fiberGetInvoice({ rpcUrl: url, paymentHash: `0x${"a".repeat(64)}` }),
			/invoice missing/,
		);
	} finally {
		await new Promise((resolve) => server.close(resolve));
	}
});
