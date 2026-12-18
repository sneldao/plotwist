# CKBoost answers — Plotwist Live

**Status:** submitted to CKBoost on 2026-12-15 05:02 UTC; pending campaign-admin review. Editing is locked, so this file now records what was actually submitted — note the submitted pitch and "what comes next" differ slightly from the earlier draft (the reward-pool idea below was included in the real submission).

These answers were drafted from the actual implementation and evidence. Team details use the confirmed choice: **sneldao, solo**.

## Quest: Share your project details

### 1. Team update

N/A — this is a single-person team. The same builder is responsible for product design, the live-room interaction model, Fiber integration, Electron/Supabase implementation, evidence capture, documentation and the demo video. AI tooling was used as an implementation and documentation aid, with the payment path machine-tested rather than assumed.

If the project continues after the hackathon, the first useful additions would be a host/community operator for physical-event pilots and a wallet/product engineer for the payer-side experience.

### 2. Team name

sneldao

### 3. Project overview

Plotwist Live is a payment-backed interaction layer for independent live rooms. A host projects a room, audience members join from a QR code or short link, and during a live pitch or performance they can optionally send a very small paid applause action.

The submitted prototype proves one narrow journey end-to-end: a 0.01 testnet CKB applause payment. The audience member taps once, receives a real Fiber invoice, pays it with a Fiber-compatible payer, and the projected room increments only after the host's Fiber node verifies the invoice as paid. Free participation remains separate: a free “I would buy it” signal is not a payment, and paid applause is not a purchase.

### 4. Problem or pain point

Independent physical rooms and custom-hosted live events do not have a native monetised interaction layer. A host may have a projector, a phone-carrying audience and an active moment in the room, but no practical way for the audience to spend a few cents visibly without leaving the moment for a separate tip checkout.

Existing platform gifting proves the behaviour, but it belongs to large platforms. Card rails are a poor fit for very small frequent actions because fixed fees and minimums dominate the payment. Static tipping or payment links move the user away to a checkout page and usually do not become part of the live room state. The result is either no monetised participation, or a friction-heavy donation flow that arrives too late to affect the moment.

### 5. Value proposition

For hosts, Plotwist Live turns applause into a visible, payment-backed room event without making the application a custodian of audience funds. For audience members, it offers a lightweight way to amplify a live moment for cents and see the result immediately on the shared screen.

The core improvement is not merely “pay someone”. It is that verified payment state becomes part of the live experience while the moment is still happening.

### 6. Target audience

The first audience is small live-event hosts who already use a shared screen or projector and want lightweight participation without building a platform business first: open-mic, comedy, music and performance hosts; meetup and community-event organisers; live sales, pitch-event and product-demo hosts; and small streamers or event operators running custom or off-platform rooms.

The initial customer is the host. Audience members are participants brought in by that host, creating a host-led acquisition loop.

This is not yet for large platform-native streamers already well served by Twitch/YouTube/TikTok gifting, production mainnet payments, or venues requiring regulated settlement, tax and payout operations.

### 7. Market research and size

Research so far is secondary-market research plus technical validation, not a paid user study. Twitch states that streamers typically receive about one cent per Bit used to cheer. YouTube states that creators receive 70% of confirmed Supers revenue after applicable taxes and iOS app-store fees. TikTok describes LIVE gifts as real-time appreciation and says it shares 50% of net virtual-item revenue with creators in its creator materials. Those products demonstrate strong demand for visible paid participation, but they are platform-bound and do not serve an independent projector-and-phones room directly.

The market sizing is therefore assumption-led rather than validated:

- broad TAM: global live-event, creator and community monetisation, which is large but mostly not directly addressable by this wedge;
- illustrative SAM: if 1,000,000 independent hosts globally run small interactive events and could pay $50/year for host tooling, that is a $50m annual software/services market;
- illustrative three-year SOM: 2,000 activated hosts at $50/year is $100k ARR, before any transaction-linked revenue.

These numbers are hypotheses to test through pilots, not claimed traction. The immediate hackathon validation question is narrower: whether a host can get an audience member from QR join to first verified paid applause quickly enough that the interaction feels part of the event.

### 8. Competition and differentiation

Alternatives include Twitch Bits, YouTube Supers, TikTok LIVE gifts, Ko-fi/PayPal/Stripe tipping links, event POS/card tipping, and static crypto payment or tipping links. Platform gifts are embedded and visible but lock hosts and audiences into platform accounts, virtual goods, eligibility rules and revenue shares. Tip links are portable but usually static checkouts outside the room. Card micro-payments are uneconomic at very small amounts.

Plotwist Live's differentiation is the combination of independent-room ownership, live verified state and payment-channel economics. Payment does not merely send money; it changes what the room sees. Fiber also allows direct payer-to-host payment rather than platform custody.

There is no deep moat yet. The credible defensibility would come from host workflows, payment-verification UX, event templates, receipt/history data and repeat host relationships. The main copying risk is that a platform or wallet could add a similar live-room surface once the behaviour is proven.

### 9. Product-market fit

The strongest evidence is indirect but real: large platforms have built meaningful monetisation around paid cheers, gifts and highlighted messages. That suggests audiences will pay small amounts for visible participation when the interaction is immediate and socially legible.

Plotwist's existing room primitive has been browser-tested, and the Fiber payment path is machine-verified end-to-end. However, no paid physical-room user study has been completed, so product-market fit is not yet proven.

The adoption signals to measure in a pilot are: time from room creation to first verified paid applause; payer completion rate after invoice display; repeat paid actions per room; host repeat usage; audience-to-host conversion; and whether hosts use paid actions without a testnet incentive. Regular use would mean hosts create reusable rooms for recurring events and audiences choose to pay again across multiple moments, not merely try the novelty once.

### 10. Validation and traction

Completed validation during the hackathon:

- the interactive room flow has been browser-tested;
- a real 0.01 testnet CKB invoice was created by the host/payee Fiber node and paid by a separate payer node;
- the host verified final invoice state before the projector counted applause;
- the repeatable proof runner passed against the hosted Supabase project;
- a separate real capture used in the final video recorded room `BAED1C38`, payment hash `0xe38ed056153efed31704cebb3307bf3f9352568198717640679fdf914f8eff0d`, payer status `Success`, fee `0x0`, projector applause count `1`, and the buyer receipt;
- the public interface is deployed at https://plotwist-fiber.tiiny.site/.

There are no users, revenue, retention metrics or paid physical-room pilots to claim yet. That remains the most important validation gap.

### 11. User experience, onboarding and go-to-market

The intended host journey is: open the hosted interface or Electron host, create a room, project the QR code, and start a live pitch or performance. The audience journey is: scan the QR or open the short link, join anonymously, watch the shared screen, and tap either free intent or optional paid applause. There is no Plotwist audience app install.

The current payment prototype still requires a Fiber-compatible external payer; in the automated proof a second local FNN node plays that role. Embedded wallet UX is therefore a roadmap item rather than a completed user feature.

Initial distribution should start where testnet experimentation is acceptable and feedback cycles are short: CKB/Fiber community events, developer meetups, hackathon/demo audiences, local open-mic or comedy rooms willing to pilot testnet participation, and small event organisers already comfortable with QR interaction. The acquisition loop is host-led: each event exposes the room format to new audience members, some of whom may become hosts.

### 12. Revenue model and sustainability

The prototype does not take a platform fee and does not implement payout splitting. A plausible post-hackathon model is host tooling: a subscription or event-organiser plan for reusable rooms, configurable actions, receipt exports, analytics and moderation. Additional revenue could come from hosted event infrastructure or support for larger organisers.

A transaction-linked service fee may be possible later, but only after careful legal, custody, accounting and user-experience design. The project should not rely on token incentives. The main unknown costs are wallet/payment onboarding support, hosted coordination infrastructure, event reliability and customer acquisition. The first sustainability test is whether enough hosts repeatedly use the product that a low-priced host plan covers infrastructure and support.

### 13. Fiber use and system design

Fiber is intrinsic because the action is small, fast and live. A one-cent or few-cent applause interaction is not sensible through card checkout, and a delayed settlement record would not change the room while the moment is alive.

User flow:

1. the host runs the Plotwist Electron host and a local Fiber Network Node;
2. Supabase coordinates anonymous room membership and payment-request state through security-definer RPCs;
3. when an audience member requests paid applause, the host Electron process creates a real invoice through localhost-only Fiber RPC;
4. invoice metadata is written back to the room without exposing Fiber RPC publicly;
5. the payer pays the invoice externally;
6. the host node polls `get_invoice`; only a final `Paid` invoice is written back as paid;
7. database aggregates derive applause totals only from rows whose final status is `paid`.

Supabase is coordination/state storage, not the payment verifier. Fiber RPC remains localhost-only in Electron. No wallet key, node key, payment preimage or Supabase service-role key is stored in Supabase or exposed to buyer browsers.

### 14. Technical implementation and roadmap

Current stack: Vite/JavaScript web client, Electron host bridge, Supabase Postgres/RPC/realtime/anon auth, static Tiiny-hosted public interface, Fiber Network Node `fnn` v0.10.1 on CKB Pudge testnet, and node:test/sql/smoke-test tooling. The repository branch is https://github.com/sneldao/plotwist/tree/fiber-paid-applause.

Working now: hosted room creation/joining, live sales-room state, Electron-to-localhost Fiber RPC bridge, buyer payment request and invoice display, real invoice creation, real testnet payment from a second payer node, host-side final invoice verification, paid-only applause aggregation, buyer receipt state, repeatable end-to-end proof and the recorded demo video.

Incomplete or intentionally not claimed: no embedded buyer wallet; the static hosted interface does not itself run the payee node; CKB testnet only; no payout splitting, merchant settlement dashboard, fiat accounting, tax handling or platform-fee implementation; no physical-room paid user study.

Next: real browser/mobile wallet interoperability, documented wallet/LSP onboarding, a moderated physical-event pilot, host-configurable action amounts, end-of-event receipt export, paid question boosts and host-approved actions using hold invoices where appropriate.

### 15. Security, regulation and key risks

Security safeguards in the prototype: Fiber RPC is localhost-only; the application does not custody audience funds; payment verification is performed by the host node rather than client intent; security-definer RPCs constrain room/payment writes; no service-role key is shipped in the browser; and no secret key, preimage or node password is stored in Supabase.

Operational risks include payer wallet/channel onboarding friction, host-node availability, key compromise on the host machine, invoice expiry, incorrect testnet/mainnet user expectations, privacy around room links, and abuse or spam in live rooms.

Regulatory risk is limited in the testnet prototype because no mainnet funds, custody, payout splitting, prizes or financial return are offered. Paid applause must remain participation/support rather than wagering. Before mainnet, revenue splitting, fiat accounting, taxation, consumer-payment rules, money-transmission analysis, minor/participant safeguards and jurisdiction-specific requirements would need expert review.

## Quest: Project submission

### 1. Project pitch

*(As submitted)*

Plotwist Live is a payment-backed interaction layer for independent live events. Hosts project a room, audiences join via QR code, and participants can send small Fiber payments that appear as live applause.

It targets open mics, meetups, pitch events and independent live rooms. Hosts get verified, visible payments without the application holding audience funds, while audiences can support live moments instantly.

### 2. Demo video

https://youtu.be/Pn4e9qA_zUc

The 83-second video walks through the complete prototype journey using real capture: buyer tap, real invoice creation, external payer success, projector applause count, buyer receipt and verification evidence. It explicitly calls out the boundary that the automated payer is a second local FNN node, the static hosted page does not run the payee node, there is no embedded buyer wallet yet, and the demo is testnet-only.

### 3. Hosted demo (or interface) and testing instructions

Hosted interface: https://plotwist-fiber.tiiny.site/

Judges can use the hosted interface to create or join a Plotwist room and inspect the room interaction. The full Fiber payment loop intentionally is not embedded in the static page: the payee side uses the Electron host plus a localhost Fiber Network Node so Fiber RPC and keys are not exposed publicly. The video shows the complete payment loop with real capture.

Repository branch for judge review: https://github.com/sneldao/plotwist/tree/fiber-paid-applause

Relevant evidence and implementation docs:

- `docs/FIBER-SUBMISSION.md` — submission narrative, evidence, limitations and video details;
- `docs/FIBER-PAID-ACTIONS.md` — payment architecture and trust boundaries;
- `docs/FIBER-SPIKE.md` — Fiber v0.10.1 testnet spike results;
- `scripts/fiber-video-capture.mjs` plus `media-src/fiber-film/assets/capture/metadata.json` — captured room `BAED1C38` proof artifacts;
- repeatable proof command for a prepared local two-node environment: `npm run verify:fiber-e2e -- --project-ref tuuovvoleibwwmlpownk`.

### 4. What works now and what comes next

Users can create and join live rooms, use free intent, request optional paid applause, receive a real Fiber invoice through the Electron host bridge, pay it externally, see the projector count only verified paid rows, and receive a buyer receipt. The real testnet payment path is machine-verified and recorded in the demo video.

Mocked/incomplete steps are explicit: no embedded buyer wallet yet; the automated payer is a second local FNN node; the static hosted interface does not run the payee node; the demo uses CKB Pudge testnet only; and there is no payout splitting, fiat accounting, merchant settlement dashboard, tax handling or platform-fee implementation. No physical-room paid user study has been completed.

Next I would integrate or interoperate with a real browser/mobile Fiber wallet, document wallet/LSP onboarding, run a moderated physical-event pilot, measure payer completion and repeat usage, add configurable action amounts/receipt export, and then consider paid question boosts or host-approved actions using hold invoices. There were no new user-testing findings since the project-details quest beyond completing the machine-verified payment capture and recognising payer wallet onboarding as the largest product risk.

*(As submitted, section 4 also included this additional next-step paragraph:)*

Introduce an event reward pool: Allocate a portion of the organiser's event fee to a shared speaker reward pool. At the end of the event, distribute the pool proportionally according to each speaker's verified paid applause volume. This would reward audience engagement, give speakers an incentive to participate and create additional value for event organisers.

The reward-pool model would require further development, including payout infrastructure, accounting and regulatory review.

## Registration quest reference

If registration needs to be corrected rather than duplicated:

- team name: sneldao
- team composition: single-person team / N/A for additional members
- Telegram/email: use the owner’s real contact details; do not copy placeholders from this document.
