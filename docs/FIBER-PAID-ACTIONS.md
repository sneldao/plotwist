# Fiber paid actions — implementation design

**Status:** implemented and end-to-end verified on testnet; final demo video and team details complete; CKBoost submission made 2026-12-15, pending admin review
**Date:** 2026-12-14  
**Payment evidence:** see `docs/FIBER-SPIKE.md`


## Implementation status — 2026-12-14

Implemented locally:

- additive payment-request migration and local Postgres regression tests;
- Electron IPC bridge for `node_info`, `new_invoice`, and `get_invoice`;
- host-side sales-adapter orchestration for invoice creation and final invoice polling;
- realtime refresh on payment-request changes;
- buyer invoice QR/copy/retry/receipt states;
- projector paid-applause count, total and host Fiber-node status;
- hosted smoke-test coverage for the payment RPC lifecycle once the migration is deployed.

Verified against the live local two-node spike:

- host/payee node 1 (`127.0.0.1:8227`) created a 0.01 CKB invoice;
- buyer/payer node 2 (`127.0.0.1:8237`) paid that invoice;
- node 1 reported the invoice `Paid` with zero fee in the direct-channel topology.

Completed after the first local build:

- applied `20261214093000_sales_fiber_payments.sql` to hosted Supabase project `tuuovvoleibwwmlpownk`;
- extended hosted `tests/sales-live.mjs` passed, including payment-request, host-only invoice attachment, final status and applause aggregation;
- ran the complete Electron host room flow against the hosted database: room `579223CB` created a real 0.01 CKB invoice through the host node, node 2 paid it, and the projector changed to `PAID APPLAUSE 1` / `0.01` testnet CKB even while the host document reported itself hidden;
- fixed the important operational bug found by that test: payment finality polling is now independent of browser document visibility, because the normal room poll pauses while hidden;
- added a repeatable opt-in proof runner, `npm run verify:fiber-e2e -- --project-ref tuuovvoleibwwmlpownk`, which creates a fresh hosted room through Electron, attaches a real host invoice, pays it from the payer node and verifies both projector and buyer receipt state;
- deployed the static Fiber-branch interface at <https://plotwist-fiber.tiiny.site/> and verified the deployed entry/home/payment-orchestration chunks byte-match the uploaded `fiber-paid-applause` build, join URLs use that origin, and the misleading “No money changes hands” claim is absent.

Payment hash for the first end-to-end room smoke payment:

```text
0x35d598b992269e8a87c35e6b0004b440a7117be50aac2333a305ac4976b5404f
```

Payment hash for the repeatable-runner proof on 2026-12-14:

```text
0x07bef06111ab50c08918c86abdd8ca10180cc7dda87d6d326d6d920a74a2f22f
```

Completed after capture:

- the final 83-second narrated demo film is published unlisted at https://youtu.be/Pn4e9qA_zUc, using the real captured room `BAED1C38` payment `0xe38ed056153efed31704cebb3307bf3f9352568198717640679fdf914f8eff0d`;
- the editable HyperFrames source is `media-src/fiber-film/`; large binary media assets and the final render are intentionally machine-local/ignored rather than committed.

Still outstanding:

- nothing — CKBoost submission completed 2026-12-15 and is pending campaign-admin review (`docs/FIBER-SUBMISSION.md` and `docs/FIBER-CKBOOST-ANSWERS.md` record the submitted text).

## Product slice

The first Fiber enhancement is **paid applause** inside the existing sales-room flow:

1. The host opens a normal Plotwist sales room through the Electron host.
2. A buyer joins through the existing QR/link flow.
3. During a live pitch, the buyer taps **Pay 0.01 testnet CKB to applaud**.
4. Supabase records a payment request but does **not** count applause.
5. The host's Electron process creates a real Fiber invoice through the host's local FNN node.
6. The buyer receives the invoice in the remote UI and pays it with a Fiber-compatible wallet.
7. The host node observes `Paid` and the host client writes that verified status back to Supabase.
8. Only then does the projector increment the applause meter and the buyer receive a paid receipt.

The first slice deliberately supports one action: `applause`. No wagering, prizes, financial return, subscriptions, or marketplace payouts.

## Payment topology

```text
buyer wallet  ──Fiber payment──>  host/payee FNN node
                                      ^
                                      | localhost RPC
                                Electron host UI
                                      |
                              Supabase room state
                                      ^
                                  buyer remote
```

Important properties:

- The host is the payee and operates the FNN node.
- Fiber RPC stays on localhost; it is never exposed to buyer browsers or the public internet.
- Supabase is a coordination/store layer, not a payment verifier.
- The host browser must remain open during the event; it is the live control surface.
- The platform/application does not custody audience funds.

Ordinary invoices are enough for this slice. Hold invoices are proven in the spike but are reserved for a later host-approval flow.

## Why Electron

Plotwist already has an Electron host for camera-sensitive local capabilities. Reusing that host avoids two bad alternatives:

- exposing the FNN RPC port publicly;
- putting a Supabase service-role key in the browser or committing it to the repo.

The Electron main process exposes a narrow IPC surface for `node_info`, `new_invoice`, and `get_invoice`. It reads `FIBER_RPC_URL`, defaulting to `http://127.0.0.1:8227/`.

A normal browser can still run the room, but paid actions remain unavailable/offline unless a supported host payment bridge is present. The UI must say so honestly rather than silently accepting unpaid taps.

## Database shape

New table: `public.pt_sales_payment_requests`

- `id` — payment request id;
- `pitch_id` — owning sales pitch;
- `buyer_id` — anonymous Supabase user id;
- `action` — initially only `applause`;
- `amount_shannons` — decimal string copied at request time;
- `currency` — initially `Fibt`;
- `status` — `requested`, `invoice_created`, `paid`, `expired`, `failed`, `cancelled`;
- invoice/payment metadata — invoice address, payment hash, expiry, error, timestamps.

Room-level defaults:

- `payment_amount_shannons` default `1000000` (0.01 CKB);
- `payment_currency` default `Fibt`.

Rows are never written directly by clients. Security-definer RPCs enforce membership, host authority, stale-pitch protection, one active request per buyer per pitch, and valid status transitions. Paid rows can accumulate, so a buyer may applaud again after the previous request reaches a final state.

`pt_sales_state` is extended with:

- aggregate current-pitch `paidApplauseCount`/`paidApplauseShannons` plus room-wide `roomPaidApplauseCount`/`roomPaidApplauseShannons`;
- `myPayment` for the buyer's latest payment request on the current pitch;
- `paymentRequests` for the host only, limited to active rows needing orchestration.

## Client orchestration

`src/show/sales.js` remains the shared room adapter. On host snapshots it additionally:

1. finds `requested` rows;
2. asks Electron IPC to create invoices;
3. writes invoice metadata through a host-only RPC;
4. polls `get_invoice` for `invoice_created` rows;
5. writes final `Paid` / `Expired` / `Cancelled` states through a host-only RPC.

Invoice creation and status writes are idempotent at the application level: a refresh may retry a missing invoice, a duplicate status write is harmless, and applause is derived only from rows whose final status is `paid`.

## UI slice

Buyer remote:

- one paid applause button during live pitches;
- clear amount and currency before the tap;
- pending state while invoice creation is awaited;
- invoice QR plus copyable invoice text;
- explicit external-wallet instruction;
- final paid receipt state;
- expired/failed regeneration state.

Projector/stage:

- paid applause count and CKB total beside the existing sold count;
- payment-node offline indicator for the host if Electron/FNN is unavailable;
- no applause count unless the database row is `paid`.

## Explicit non-goals for the first build

- no embedded buyer wallet or key custody;
- no stablecoin/RUSD support in the UI;
- no cross-node payout splitting;
- no host approval/hold-invoice flow;
- no paid voting or priority questions yet;
- no production/mainnet payment guidance.

These are demo-scope constraints, not claims about the final product.
