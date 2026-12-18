# Fiber hackathon submission draft

**Status:** submitted — CKBoost registration approved; project-details and project-submission quests submitted 2026-12-15, pending campaign-admin review  
**Deadline:** 2026-12-18 23:59 UTC  
**Working product name:** Plotwist Live — Fiber-paid audience actions

This file is written to be paste-ready where possible. The CKBoost submission was made on 2026-12-15 and is pending review; the actually-submitted wording is recorded in `docs/FIBER-CKBOOST-ANSWERS.md`.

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

The final demo video uses a separately captured real payment run from 2026-12-14:

```text
room: BAED1C38
payment hash: 0xe38ed056153efed31704cebb3307bf3f9352568198717640679fdf914f8eff0d
payer status: Success
payer fee: 0x0
projector result: PAID APPLAUSE 1 — 0.01 this pitch · 0.01 total testnet CKB
buyer receipt: visible after payer success
```

Capture timestamps, metadata and the capture tooling are preserved in `media-src/fiber-film/assets/capture/metadata.json` and `scripts/fiber-video-capture.mjs`.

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

sneldao  
Single-person team. Product design, implementation, Fiber integration, documentation and demo production by the same builder. Use the owner’s real Telegram/email contact in CKBoost; those personal contact details are intentionally not committed here.

### Prior-work and eligibility disclosure

Plotwist's interactive room/codebase began during the hackathon window but was not originally Fiber-specific. The Fiber payment requests, Electron payment bridge, invoice orchestration, buyer payment UI, projector payment state, tests and end-to-end payment proof are new hackathon work. The organisers have confirmed that this enhancement boundary is eligible; keep this disclosure explicit rather than presenting the whole pre-existing codebase as Fiber work.

### AI allowance

AI-assisted development was used for research, implementation and documentation. Claim amount, if applicable: up to `$20`.

---

## Final demo video

Judge-facing delivery: https://youtu.be/Pn4e9qA_zUc (unlisted YouTube). The local production render was `media/plotwist-fiber-demo.mp4`; that binary is intentionally machine-local and not committed to the branch.

- duration: 83 seconds;
- format: 1920×1080 MP4 with stereo AAC audio;
- source project: `media-src/fiber-film/`; binary media assets are machine-local/ignored rather than committed;
- narration: generated voiceover, locally normalized;
- music/SFX: sparse rhythmic bed, room tone, receipt paper, verification stamp, restrained applause and transition whooshes;
- visual evidence: independent buyer/host capture videos from room `BAED1C38`, plus buyer receipt and projector-count artifacts;
- payment evidence shown: `0xe38ed056153efed31704cebb3307bf3f9352568198717640679fdf914f8eff0d`, payer status `Success`, fee `0x0`;
- honesty boundary shown: hosted interface, local Electron/FNN payment loop, no embedded buyer wallet yet, no payout splitting, no mainnet claim.

Measured rendered audio: approximately −16.9 LUFS integrated, true peak approximately −1.6 dBTP, no clipping detected by the HyperFrames audio audit.

## Manual payer command reference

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

## Before submission

- [x] Team placeholders replaced (sneldao, single-person team).
- [x] Honest no-paid-user-study limitation kept rather than fabricated traction.
- [x] Automated payer disclosed as a second FNN node; embedded wallet UX marked as roadmap.
- [x] Unlisted YouTube demo video live: https://youtu.be/Pn4e9qA_zUc (verified 2026-12-17).
- [x] Paste the CKBoost answers from `docs/FIBER-CKBOOST-ANSWERS.md` and upload — done 2026-12-15, pending admin review.
