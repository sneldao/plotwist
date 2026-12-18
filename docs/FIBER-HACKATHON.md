# Fiber Network Product Hackathon — paid live-action enhancement memo

**Date:** 2026-12-14  
**Status:** payment spike, end-to-end testnet enhancement, public Fiber-branch deployment, eligibility confirmation, team details (sneldao, solo) and final demo video complete; CKBoost submission made 2026-12-15, pending admin review
**Hackathon:** [Show Me the Use Case: Fiber Network Product Hackathon](https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371)  
**Deadline:** 2026-12-18 23:59 UTC

## Decision

We are **not** creating a separate independent product. The chosen path is to enhance Plotwist with a Fiber-native paid live-action mode.

This is the least-bad eligibility path available:

- Plotwist's first git commit was **2026-12-10**, inside the hackathon window.
- The existing product explicitly has **no money changing hands**.
- Adding real paid micro-actions is therefore a material behavioural change, not a payment-rail swap.

However, eligibility is still uncertain because Plotwist was already being developed for other buildathon directions. We need organiser confirmation before treating a prize submission as safe.


## Build status — 2026-12-14

Completed since this memo was written:

- Fiber invoice/payment spike passed on Pudge testnet, including direct invoices, micro-amounts, expiry, hold settlement and hold cancellation (`docs/FIBER-SPIKE.md`).
- Paid applause was selected as the first narrow product action (`docs/FIBER-PAID-ACTIONS.md`).
- The Supabase payment-request schema, host-only RPCs, local SQL tests, Electron Fiber bridge, host orchestration, buyer invoice UI and projector applause meter are implemented locally.
- A reverse-direction 0.01 CKB smoke payment succeeded: the host/payee node created the invoice and the separate buyer/payer node paid it.

Submission-grade technical blockers cleared:

1. The migration is applied to hosted Supabase and the extended hosted smoke test passes.
2. The full Electron/hosted-database room flow completed with a real 0.01 CKB payment and a projector applause update.
3. The visibility-dependent polling bug found during that test is fixed.
4. A repeatable opt-in end-to-end runner now proves the full flow and prints payment evidence (`npm run verify:fiber-e2e -- --project-ref tuuovvoleibwwmlpownk`).
5. Submission copy and a demo-video script are drafted in `docs/FIBER-SUBMISSION.md`.
6. A public static Fiber-branch interface is deployed at <https://plotwist-fiber.tiiny.site/> without disturbing the Burn the Chat GitHub Pages build. The deployment was rebuilt from `fiber-paid-applause` and verified to include the paid-applause/payment-orchestration chunks; the deployed copy does not claim that no money changes hands, and QR/join URLs use the Tiiny deployment origin.

Completed after the first deployment update:

7. A polished 83-second narrated demo film was produced from the real room `BAED1C38` capture, with payment hash `0xe38ed056153efed31704cebb3307bf3f9352568198717640679fdf914f8eff0d`, proof artifacts, architecture boundary, limitations, roadmap and end card. It is published unlisted at https://youtu.be/Pn4e9qA_zUc. Its editable source is `media-src/fiber-film/`; large binary assets and the final render are machine-local/ignored rather than committed.

Still blocking a complete submission:

1. ~~Fill team and user-evidence placeholders in `docs/FIBER-SUBMISSION.md` without overstating validation.~~ Done — team is sneldao (solo); validation claims remain honest.
2. ~~Upload the final video and submit through CKBoost before the deadline (2026-12-18 23:59 UTC).~~ Done 2026-12-15 — registration approved, both quests submitted, pending admin review. Submitted text is recorded in `docs/FIBER-CKBOOST-ANSWERS.md`.

## Enhancement wedge

Working shape: **live audience micro-actions over Fiber**.

1. A host creates or opens a live Plotwist room.
2. Audience members join by QR or short link, as they already can.
3. The host enables one or more paid actions:
   - paid applause,
   - paid vote/support,
   - paid question boost,
   - milestone contribution,
   - unlock-the-next-segment contribution.
4. An audience tap creates a Fiber invoice or payment request.
5. Payment status is verified before the action counts.
6. The projector/host view updates live with the verified paid action and running total.
7. The host/performer receives a receipt and end-of-session payment summary.

The payment must affect the room. This should not become a static tip jar.

## Why Fiber is intrinsic

- Card rails make $0.01–$0.25 interactions uneconomic.
- Payment-channel settlement fits frequent, low-value, real-time audience actions.
- Cross-border audiences can participate without platform payout geography becoming the first product problem.
- Verified payment state can become part of the live room rather than a delayed back-office settlement process.

## Differentiation

Existing hackathon competition is crowded around payment links, merchant POS, remittances, pay-per-content, and metered AI/API payments. Static tipping also already exists in the Fiber ecosystem.

The differentiation has to be **live participation**, not tipping:

- paid applause waves rather than one-off donations;
- audience-controlled milestones;
- paid question priority with transparent rules;
- host-defined live effects triggered by verified payments;
- real-time room state that would be irrational to operate through card microtransactions.

Market analogues to research and cite honestly: Twitch Bits, TikTok Live gifts, YouTube Super Chat, Patreon/Ko-fi, and event QR tipping. The submission should explain what Fiber changes economically rather than claiming these products do not exist.

## Eligibility boundary

The hackathon rules say that only new projects are eligible and that pre-existing or repurposed projects are not eligible. Our position is deliberately conservative:

- Plotwist began during the hackathon window, but not as a Fiber project.
- The existing game/showrunner/camera systems are not the Fiber innovation.
- The prize-relevant product journey must be the newly built paid micro-action mode.
- The submission must clearly disclose what existed before and what was built for Fiber.
- We must ask the organisers whether this qualifies before investing the full remaining build time.

If organisers say no, do not submit this as a prize candidate.

## Four-day scope ceiling

Must have:

- existing host/projector room flow remains usable;
- host can enable one clearly defined paid action;
- audience joins through QR or short link;
- real Fiber invoice creation/payment/status verification;
- verified payment triggers a visible live room update;
- host/performer receipt and final session summary;
- hosted demo plus video showing host and audience sides.

Should not have:

- camera/Livewire telemetry;
- AI showrunner generation;
- poker-like wagering, prizes, or chance-based payouts;
- broad creator-marketplace functionality;
- subscriptions, accounts, or complex payout onboarding;
- multiple payment rails.

If the paid action is a vote, frame it as participation/applause/access — never as gambling or a financial return.

## Technical spike before product work

Time-box to 4–6 hours:

1. Run the required Fiber node/service locally or on a server.
2. Create a Fiber invoice from the host/service side.
3. Pay it through a real testnet path.
4. Poll or otherwise verify payment status.
5. Test expiry/failure behaviour.
6. Connect the verified status to one visible prototype room-state transition.
7. Record the exact commands, versions, and limitations.

If this cannot be demonstrated, do not continue with the hackathon entry.

## Organiser questions

These questions were sent to the organisers. The project owner has since confirmed that the entry is eligible; continue to disclose the enhancement boundary clearly in the submission. The original questions are retained here for context:

1. Plotwist began during the hackathon window but was not originally Fiber-specific. Can it become eligible if the Fiber-native payment functionality and submitted user journey are built during the hackathon?
2. What level of pre-existing code reuse is acceptable?
3. Is a hosted Fiber service abstraction acceptable when real Fiber payments occur behind the product interface?
4. Are live paid audience actions acceptable if they are not wagering and carry no prize or financial return?

## Immediate implementation sequence

1. Prove the Fiber payment loop in isolation.
2. Design the smallest room-payment state machine:
   - `payment_required` → `invoice_created` → `payment_pending` → `paid` / `expired` / `failed`.
3. Add a host-side paid-action configuration.
4. Add an audience-side payment request and pending state.
5. Gate the room action on verified payment, never on mere click intent.
6. Render the payment receipt in host and audience views.
7. Record the two-device demo.

## Go / no-go

Go only if all are true:

- the Fiber payment loop works end-to-end in the spike;
- the organisers do not reject the eligibility boundary;
- the submission can honestly frame the paid-action mode as new hackathon work;
- one complete journey can be polished rather than several half-working modes.

Otherwise stop rather than submitting a weak or likely-ineligible adaptation.
