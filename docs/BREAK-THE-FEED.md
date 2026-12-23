# Break the Feed — Mindcase contest assessment

> Status: **opportunity assessment, not yet a committed entry** (23 Dec 2026).
> This is a scoped growth experiment over the existing solo game, not a reason to reopen Livewire, Fiber, payments, multiplayer or the showrunner lanes.

Contest: <https://mindcase.co/break-the-feed>. The tool must use Mindcase APIs, submissions run **26 Dec 2026 → 17 Jan 2027 11:59 PM PT**, winners are announced **25 Jan**, and the public tool must stay live until then. The top ten tools are ranked by verified real users. Bots, fake accounts and paid or rewarded sign-ups are disqualified. One entry per person or team.

## Verdict

plotwist is the **highest viral-upside candidate** in the current portfolio. The core promise — **sell me this lamp** — is understandable in seconds, funny without explanation, and naturally produces clips, screenshots and score posts.

It is not the safest candidate. OnPoint has stronger analytics and a more complete consumer product shell. plotwist's advantage is friction: the existing daily solo mode works in a browser with no account, no camera and no payment. That matters more for this contest than technical breadth.

## Recommended entry concept: Sell Me This Viral Product

> **A daily 30-second sales game powered by real weird products and real customer evidence.**

The player receives one strange real product, starts pitching before knowing the buyer, gets a mid-pitch plot twist, and receives an explainable verdict. The product is not random invention: Mindcase supplies the cultural and commercial raw material.

### Mindcase-powered round shape

1. **Select one shared daily product.** Use `amazon/products`, `google/shopping` or TikTok Shop product endpoints to candidate-generate unusual but safe products. Cache the selected product server-side or at build time so every player receives the same daily lot.
2. **Mine reviews for game material.** Use `amazon/reviews` or `tiktok-shop/reviews` to derive the hidden flaw, forbidden claim, objection and buyer skepticism. Do not invent a review and attribute it to customers.
3. **Use live culture for the twist.** Use `twitter/trends` or `google/news` sparingly to inspire buyer archetypes or timing. The trend should shape the twist, not become an unmoderated content feed.
4. **Keep the existing deterministic buyer.** The solo simulated buyer is already explainable and inexpensive. AI judging free-form speech is not required for the contest slice.
5. **Make the receipt travel.** The existing copyable score line becomes a compact visual/share card: product, buyer twist, SOLD/UNSOLD, rank and daily date.
6. **Measure completion.** A counted user is someone who reaches the verdict, not someone who merely opens the page.

## First acceptable slice

The minimum contest entry is deliberately narrow:

- submission URL opens directly at `?mode=solo&daily=1` or an equivalent dedicated contest route;
- one shared daily lot, backed by a cached Mindcase job;
- curated fallback lots remain available and are labelled fallback, not live data;
- first interaction requires no account, camera, microphone permission or backend room;
- verdict completion emits a privacy-respecting analytics event;
- score/share text links back to the same daily lot;
- product data is validated before use: title, image, product URL, at least one usable flaw/review signal, no empty fields;
- adult, medical, weapons, hate, counterfeit and otherwise unsuitable products are filtered out before editorial selection.

## Explicit non-goals for the contest slice

- finishing multiplayer mystery-lot rollout;
- OpenUI showrunner expansion;
- Livewire camera validation or Electron host work;
- Fiber/CKB/payment/paid-applause work;
- per-player generated lots that make the daily target unfair;
- transcription, recording or uploading the seller's voice;
- a backend leaderboard before the basic completion/share loop is proven.

## Measurement contract

Define the count conservatively before submitting:

| Event | Meaning |
|---|---|
| `daily_view` | The daily game page rendered |
| `pitch_start` | The player starts the timed pitch |
| `verdict_complete` | The player reaches SOLD/UNSOLD and the receipt |
| `score_shared` | The player copies/shares the result |
| `shared_arrival` | A different person opens the shared daily link |
| `shared_activation` | That recipient reaches a verdict |

The number to discuss with Mindcase is **unique people reaching `verdict_complete`**, not views, generated lots or shares. Anonymous local identity plus server analytics can be enough for a first count, but the methodology must be stable and honest.

## Validation gates

Do not commit the entry until these pass:

1. **Data proof:** three real Mindcase product/review pulls can be converted into playable lots without hand-editing every field.
2. **Fairness proof:** every visitor on a UTC date receives the same daily lot and the cache survives reloads.
3. **Loop proof:** a cold visitor can understand and finish one round in under two minutes.
4. **Stranger proof:** at least 5 of 10 testers complete the loop unaided; if fewer do, simplify rather than adding features.
5. **Share proof:** shared text/card opens the correct daily game and does not spoil the twist before play.
6. **Failure proof:** API failure falls back to the curated deck with visible labelling.
7. **Cost proof:** daily data collection is cached; traffic growth does not multiply Mindcase spend per visitor.

## Main risks

- **Mode confusion.** The project has several experimental surfaces. The submitted link must bypass the confusing homepage and land directly in one game.
- **Measurement gap.** The local game currently has copyable scores but no mature user/leaderboard system. Add minimal analytics before acquisition, not after.
- **Content quality.** Weird products are funny only when they are playable, safe and visually legible. Do not automate away editorial selection.
- **Weak share artifact.** Plain text may not travel. A compact image or OG card is likely necessary even if the game itself stays simple.
- **Scope creep.** The fastest way to lose this opportunity is to use it as a reason to finish every adjacent experiment.

## Decision rule

Choose plotwist if optimizing for maximum viral upside and if the first 48 hours can produce a clean daily loop with measurement. Choose OnPoint instead if the team cannot resist expanding plotwist's scope, or if stranger tests show that people do not understand what to do without a host. Do not carry both as separate entries: the contest allows one.
