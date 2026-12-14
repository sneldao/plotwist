# Fiber hackathon submission draft

**Status:** internal draft — eligibility confirmed; final video and team details still required  
**Deadline:** 2026-12-18 23:59 UTC  
**Working product name:** Plotwist Live — Fiber-paid audience actions

This file is written to be paste-ready where possible, but square-bracketed items still need human input. Do not invent team, traction, or user-research claims when filling them in.

## Submission copy draft

### Project name

Plotwist Live — Fiber-paid audience actions

### Project summary

Plotwist Live turns a projected event room into a micro-paid interactive stage. A host opens a live sales or performance room, audience members join from a QR code or short link, and a verified Fiber payment lets them amplify the moment with paid applause.

The prototype demonstrates one narrow action end-to-end: a 0.01 testnet CKB applause payment. The audience member taps once, receives a real Fiber invoice, pays it with a Fiber-compatible payer, and the projector increments only after the host's Fiber node reports the invoice paid. Free participation remains separate: a free “I would buy it” tap never becomes a payment, and a paid applause payment never becomes a purchase.

Unlike a static tip jar, payment state becomes part of the live room. The audience sees a pending invoice and final receipt, while the projector shows a paid-applause count and running testnet CKB total beside the performance.

### Target audience

The first audience is small live-event hosts who already use a shared screen or projector and want lightweight audience participation without building a platform business first:

- open-mic, comedy, music and performance hosts;
- meetup and community-event organisers;
- live sales, pitch-event and product-demo hosts;
- small streamers or event operators running custom/off-platform rooms.

The host is the initial customer. Audience members are participants brought in by the host, which gives the product a host-led acquisition loop.

### Problem and product-market-fit argument

Live audiences already pay small amounts to participate visibly. Twitch Bits typically pay a streamer one cent per Bit used to cheer, YouTube Supers share confirmed revenue with creators after taxes and app-store fees, and TikTok LIVE gifts turn audience appreciation into visible real-time interactions. Those platforms prove the behaviour, but they are tied to large platform accounts, platform-specific virtual goods, geographic eligibility rules and payout systems.

The underserved wedge is the independent physical or custom-hosted room: a host with a projector, a phone-carrying audience and no native monetised interaction layer. Card rails are a poor fit for very small frequent actions because fixed fees and minimums dominate the payment. Existing tipping links are also mostly static checkout pages; they do not become a verified part of the live room state.

Plotwist Live tests whether direct payment-channel micro-actions can make that independent-room interaction economically and experientially viable.

Current validation is deliberately honest: the interactive room primitive has been browser-tested and the real Fiber payment path has been machine-verified, but no paid physical-room user study has been completed. The submission should not imply validated demand beyond the working prototype, browser testing, market analogues and machine-verified payment proof.

### Why Fiber

Fiber is not decorative here. The product depends on payment properties that traditional card checkout does not provide well:

- very small payments can happen inside a live interaction rather than as a separate donation checkout;
- payment-channel settlement is fast enough to affect the room while the moment is still alive;
- direct payer-to-host payment avoids making the application a custodian of audience funds;
- verified invoice state can be used as a live-room input, not just a back-office payment record.

The prototype uses CKB Pudge testnet only. It does not ask users for mainnet funds.

### User acquisition and go-to-market strategy

The acquisition loop is host-led:

1. A host creates a room and projects the join QR.
2. Audience members join without installing a Plotwist app.
3. The audience sees the host receive visible payment-backed applause.
4. A host/performer can reuse the room format for the next event.

Initial distribution should start where testnet experimentation is acceptable and feedback cycles are short:

- CKB/Fiber community events and developer meetups;
- local open-mic or comedy rooms willing to pilot testnet participation;
- hackathon/demo audiences;
- small event organisers already comfortable with QR interaction.

The first activation metric should be **time from room creation to first verified paid applause**. Important follow-up metrics are payer completion rate, repeat paid actions per room, host repeat usage and audience-to-host conversion.

The prototype does not yet take a platform fee. A plausible post-hackathon model is host tooling subscriptions or event-organiser plans; payment splitting or service-fee invoices should only be added after a clearer legal/commercial design.

### Technical breakdown

The payment path is real Fiber testnet infrastructure:

1. The host runs the Plotwist Electron host and a local Fiber Network Node (`fnn`).
2. Supabase coordinates anonymous room membership and payment-request state through security-definer RPCs.
3. When an audience member requests paid applause, the host Electron process creates a real invoice through localhost-only Fiber RPC.
4. Invoice metadata is written back to the room without exposing Fiber RPC publicly.
5. The payer pays the invoice externally.
6. The host node polls `get_invoice`; only a final `Paid` invoice is written back as paid.
7. Database aggregates derive applause totals only from rows whose final status is `paid`.

Important trust boundaries:

- Fiber RPC remains localhost-only in Electron.
- No Supabase service-role key, wallet key, node key or payment preimage is stored in Supabase.
- Supabase is coordination/state storage, not the payment verifier.
- Free purchase intent and paid applause are separate actions.
- Payment reconciliation continues even when the host document is hidden, so projector visibility does not control payment finality.

Verified evidence from the repeatable end-to-end runner on 2026-12-14:

```text
room: 80487455
payment request: f9d56237-e587-4c15-8e61-21ad3da228fa
payment hash: 0x07bef06111ab50c08918c86abdd8ca10180cc7dda87d6d326d6d920a74a2f22f
payer status: Success
projector result: PAID APPLAUSE 1 — 0.01 this pitch · 0.01 total testnet CKB
```

The runner is `npm run verify:fiber-e2e -- --project-ref tuuovvoleibwwmlpownk`; it intentionally requires an explicit project ref and live local Fiber nodes.

### Hosted interface

https://plotwist-fiber.tiiny.site/

This public Fiber-branch interface was deployed on 2026-12-14. It is a static product interface for room creation, joining and rehearsal. The video is still required because the complete payment loop cannot be honestly represented by a static hosted page alone: the payee side intentionally uses a local Electron host plus a localhost Fiber node.

### What is fully working

- hosted anonymous room creation/joining and live sales-room state;
- Electron host bridge to a local FNN node;
- buyer payment request and invoice display;
- real invoice creation through the host/payee node;
- real testnet payment from a second payer node;
- host-side payment status verification;
- paid-only applause aggregation on the projector;
- buyer final receipt state;
- automated repeatable end-to-end proof script;
- local SQL, hosted smoke and unit/integration test coverage.

### What is mocked, simulated or not yet built

- No embedded buyer wallet exists yet. In the automated proof, a second local FNN node acts as the external payer. A production user would need a Fiber-compatible wallet/payer experience.
- The static hosted interface does not itself run the payee Fiber node; the Electron host is part of the product architecture.
- Only CKB testnet `Fibt`/CKB-style payments are demonstrated. No mainnet funds or stablecoin flow is claimed.
- There is no payout splitting, merchant settlement dashboard, fiat accounting, tax handling or platform-fee implementation.
- Hold invoices are proven in the underlying spike but not used by this product slice.
- No physical-room paid user study has been completed yet.

### Roadmap

Near term:

1. integrate or interoperate with a real browser/mobile Fiber wallet experience;
2. reduce first-payer channel setup friction through documented wallet/LSP onboarding;
3. run a moderated physical-event pilot and measure payer completion;
4. add host-configurable action amounts and end-of-event receipt export;
5. add paid question boosts, audience milestones and host-approved actions using hold invoices where appropriate.

Longer term:

- stablecoin-denominated audience actions where supported;
- performer/organiser revenue splitting;
- non-custodial payout and receipts dashboard;
- event discovery and reusable host room templates.

### Team

`[TEAM NAME]`  
`[TEAM MEMBERS, ROLES AND CONTACTS]`

### Prior-work and eligibility disclosure

Plotwist's interactive room/codebase began during the hackathon window but was not originally Fiber-specific. The Fiber payment requests, Electron payment bridge, invoice orchestration, buyer payment UI, projector payment state, tests and end-to-end payment proof are new hackathon work. The organisers have confirmed that this enhancement boundary is eligible; keep this disclosure explicit rather than presenting the whole pre-existing codebase as Fiber work.

### AI allowance

AI-assisted development was used for research, implementation and documentation. Claim amount, if applicable: up to `$20`.

---

## Demo video script — target 105–120 seconds

| Time | Screen | Narration |
|---:|---|---|
| 0:00–0:08 | Projector/room cold open | “This is a live Plotwist room: one host screen, audience phones, thirty-second sales pitches. We added a payment-backed audience action using Fiber.” |
| 0:08–0:18 | Electron host, `FIBER LIVE` badge visible | “The host is running a local Fiber node. Fiber RPC never leaves localhost; the Electron host creates and verifies invoices.” |
| 0:18–0:28 | Audience phone/browser joins by QR | “An audience member joins with the QR link — no Plotwist install.” |
| 0:28–0:38 | Host starts the 30-second pitch | “During the live pitch there are two separate actions: free purchase intent, and optional paid applause.” |
| 0:38–0:48 | Buyer taps paid applause; invoice appears | “The tap does not count as applause. It creates a payment request, the host node returns a real Fiber invoice, and the buyer sees the invoice QR and copyable invoice.” |
| 0:48–1:02 | Payer wallet/node pays invoice; show status | “A separate Fiber payer pays the 0.01 testnet CKB invoice. In this prototype the automated proof uses a second local FNN node as the external payer.” |
| 1:02–1:14 | Projector increments; buyer receipt appears | “Only after the host node reports the invoice paid does the room change: paid applause increments on the projector and the buyer receives the receipt.” |
| 1:14–1:28 | Terminal/output showing payment hash and e2e PASS lines | “This is repeatable testnet evidence, not a mocked counter. The end-to-end script creates a room, attaches a real invoice, pays it and verifies the projector state.” |
| 1:28–1:45 | Host/room wide shot or product slide | “The wedge is independent live rooms: open mics, meetups, pitch events and custom streams that do not have platform-native gifting. Fiber makes payment part of the live interaction instead of a separate tip checkout.” |
| 1:45–2:00 | Limitations/roadmap slide | “Current limits are explicit: testnet only, no embedded buyer wallet yet, and no payout splitting. Next is wallet integration, a physical-event pilot and additional host-controlled paid actions.” |

If the final video must be shorter, cut 0:08–0:18 and 1:28–1:45 into on-screen captions rather than narration.

## Payer-side demo command

When using the existing two-node testnet payer, the manual command shape is:

```sh
/tmp/plotwist-fiber-spike/bin/fnn-cli \
  -u http://127.0.0.1:8237 \
  payment send_payment \
  --invoice '<paste invoice here>'
```

Optional proof lookup:

```sh
/tmp/plotwist-fiber-spike/bin/fnn-cli \
  -u http://127.0.0.1:8237 \
  payment get_payment \
  --payment-hash '<payment hash>'
```

Do not show `fnn-password`, node keys, `.env` values or any service-role key in the recording.

## Pre-record checklist

1. Confirm both local nodes are still running and their direct channel is ready.
2. Run the automated proof once: `npm run verify:fiber-e2e -- --project-ref tuuovvoleibwwmlpownk`.
3. Restart/reload the Electron host so the recording starts cleanly.
4. Prepare a second browser/profile or phone as the buyer.
5. Prepare the payer terminal enlarged enough to read, with no secrets visible.
6. Start a fresh room; do not reuse the automated-proof room.
7. Record host and buyer side by side if possible. If using separate captures, keep the invoice/payment hash visible so the edit proves continuity.
8. Show the final projector applause count and buyer receipt before stopping.
9. Save the payment hash, room code and uncut backup recording even if they are not all in the final edit.

## Before submission

- Replace team placeholders.
- Keep the honest no-paid-user-study limitation rather than fabricating traction.
- State explicitly that the automated payer is a second FNN node and that embedded wallet UX is roadmap work.
