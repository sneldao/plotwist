# Fiber payment spike — 2026-12-14

**Result:** passed on CKB Pudge testnet with Fiber `v0.10.1`.

This spike proves the minimum payment primitive needed for a Plotwist paid live-action mode:

1. create a Fiber invoice;
2. pay it from a separate node;
3. verify payer-side payment success;
4. verify payee-side invoice status;
5. settle a hold invoice;
6. cancel a received hold invoice;
7. reject payment of an expired invoice.

No keys, passwords, or node data are committed. The local spike workspace is `/tmp/plotwist-fiber-spike` and currently occupies about 102 MB because it contains the downloaded `fnn`/`ckb-cli` binaries and two live node directories.

## Environment

- macOS arm64
- Fiber Node: `fnn Fiber v0.10.1 (d9b6bbd 2026-11-14)`
- Fiber CLI: `fnn-cli 0.10.1`
- CKB CLI: `ckb-cli 1.12.0`
- CKB testnet RPC: `https://testnet.ckbapp.dev/`
- Faucet: `https://faucet.nervos.org` / `https://faucet-api.nervos.org`
- Node 1 RPC: `http://127.0.0.1:8227`
- Node 2 RPC: `http://127.0.0.1:8237`

Both nodes were funded with 10,000 testnet CKB each. A public direct channel was opened from node 1 to node 2 with a nominal 500 CKB funding amount. The spendable local balance shown by Fiber was 400 CKB after reserve/fee accounting.

Channel:

```text
channel_id: 0x71b5f9545e18da6f423da2692208e044f8ecfb44b0f9974591071bf2bff8ba61
channel_outpoint: 0x4f0f64f104701b5ed635405c6e6b0624d87ff6cc0788c239d1edca6944fd239f00000000
state: ChannelReady
```

## Direct invoice payment

A 1 CKB invoice was created on node 2:

```text
description: plotwist paid applause spike
amount: 0x5f5e100
payment_hash: 0x24ff3c28382eddc8cf29f2293c5921464b9b1cc8eb7aa5f97b5d38066015dc45
```

Node 1 paid it. The first payer-side poll already returned:

```text
status: Success
fee: 0x0
payment_preimage: 0xae31a91eb3b4a6a33fa880866d5f08755db88b47679478360a6c0c414c037634
```

Node 2 reported the invoice as:

```text
status: Paid
```

The direct-payment loop therefore works end-to-end and is fast enough for a live-room interaction in the local two-node topology.

## Micro-amount hold invoice: settle path

A 0.01 CKB hold invoice was created on node 2 using SHA-256:

```text
amount: 0xf4240
hash_algorithm: sha256
payment_hash: 0x927a062a96add6574b6a07fca144f2be07e0377543d99125b6b5509f57883dcb
```

After payment from node 1 but before settlement:

```text
payer status: Inflight
payee invoice status: Received
```

After calling `settle_invoice` on node 2 with the preimage:

```text
payer status: Success
payee invoice status: Paid
fee: 0x0
```

This confirms that conditional/held settlement is available if a Plotwist action needs a review, unlock, or operator-controlled completion step.

## Micro-amount hold invoice: cancel path

A second 0.01 CKB hold invoice was paid and then cancelled while in `Received` state:

```text
payment_hash: 0xf9b191745d34fa0c54376c1a9a5e783a97c354e0a28c7c818344881d315a8555
payee invoice status after cancel: Cancelled
payer status: Failed
payer failed_error: InvoiceCancelled
```

The cancelled 0.01 CKB did not change the final channel balances. At the time of capture both sides still showed a pending TLC removal record for that hash, so the implementation should treat cancellation as asynchronous cleanup rather than assuming every internal trace disappears immediately.

## Expired invoice path

A 0.01 CKB invoice with a two-second expiry moved to:

```text
status: Expired
```

Attempting to pay it from node 1 failed before payment creation:

```text
InvalidParameter: Failed to validate payment request: "invoice is expired"
```

This gives us a clean user-facing failure mode: expired payment requests can be regenerated without waiting for a payment timeout.

## Balance evidence

After the successful 1 CKB direct payment and successful 0.01 CKB held payment, the channel balances were:

```text
node1 local_balance: 0x94a2a6cc0 = 398.99 CKB
node2 local_balance: 0x6052340   = 1.01 CKB
```

This exactly matches the two successful payments and excludes the cancelled held payment.


## Host-direction smoke payment

After the original spike, the intended Plotwist direction was also tested: node 1 as host/payee created a 0.01 CKB invoice and node 2 as buyer/payer paid it.

```text
amount: 0xf4240
payment_hash: 0x5c3b8b5a0dfbcf9b9664fd857fec457bd16c542d8a0257493083cb9e58e50491
payee invoice status: Paid
payer status observed during settlement: Inflight
```

This is the same direction the product uses: host node creates the invoice, audience node pays it, and the host node is the verification source.

## Product implications for Plotwist

The simplest reliable product topology is:

- **host/payee node** creates invoices;
- **audience/payer node or payer-aware service** pays invoices;
- Plotwist polls `get_payment` or `get_invoice`;
- the room action is committed only when payment/invoice status is final.

For the first enhancement, ordinary invoices are enough. Hold invoices are a useful second layer if the host needs to approve an action before accepting payment, but they add state-machine complexity.

The most important product rule remains: **never count a tap as paid participation until Fiber reports a final successful payment state**.

## Operational caveats

- The public testnet RPC intermittently timed out in node logs, but the channel and payments still completed.
- Channel opening initially hit a testnet mempool RBF replacement error, then reached `ChannelReady` shortly afterward. Do not treat the first transient broadcast error as final failure.
- `final_expiry_delta` in Fiber `v0.10.1` has a minimum of 9,600,000 ms (160 minutes), even though older generated CLI help says 16 hours.
- This spike used two local nodes with a direct channel. It does not yet prove wallet UX, remote payer onboarding, LSP topology, stablecoin payment, or mainnet operational safety.
