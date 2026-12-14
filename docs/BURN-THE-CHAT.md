# Burn the Chat — AI showrunner direction

**Status: deployed generated multiplayer room proof achieved; next-show
pregeneration, twist takeover/seller cue and the offline-safe demo arm are
built (13 Dec); the submission kit is in
[docs/BURN-SUBMISSION.md](BURN-SUBMISSION.md) and a real-room playtest
remains.** This document is the
design, architecture, prize strategy and evidence contract for adapting
plotwist for the [Burn the Chat](https://www.burnthechat.com/) OpenUI
buildathon. Real OpenUI Lang generation, per-pitch persistence and synchronized
projector/phone state are now proven through the deployed backend. Do not
overclaim the remaining evidence: there has not yet been a five-person
physical playtest, OpenUI showrunner rooms do not consume Livewire camera
telemetry yet, and seller cues are visually role-hidden rather than cheat-proof.

Entries close **20 December 2026 at 11:59 PM PT**. The primary target is the
**Wildcard** track, with **Hottest Build** as a separate distribution effort.
One build can win only one track prize; trying to enter variations in every
track would dilute the work. A realistic sweep is Wildcard + Hottest Build +
early valid-entry OpenUI credits.

## Premise

> **AI generated the product. Your friends chose the plot twist. Now sell it.**

plotwist is **AI-generated infomercial sabotage**: a 30-second live party game
where one prompt becomes a synchronized game show across a physical room.

The technical claim underneath the social hook is that one generated OpenUI
program becomes several role-specific interfaces at once:

- the projector becomes the public stage (not a dashboard);
- the seller receives a 3-line confidential cue card;
- audience phones become stark single-action remotes (twist vote, then buy);
- the host receives a private showrunner console with live OpenUI Lang
  provenance;
- the verdict and handoff are generated as part of the same show;
- if Livewire camera validation passes independently, the consenting seller's
  talking and expression can optionally animate the generated telemetry without
  ever becoming a requirement.

The public positioning is **social sabotage first, generative UI second**:

> **One prompt turns a room full of people into the interface.**

Most generative interfaces answer one person on one screen. Even multi-screen
entries like Splitwire coordinate two consoles. plotwist's wedge is that the
generated interface coordinates a **physical crowd** and forces a **live human
performer** to improvise mid-sentence.

The demo must make the human payoff and causal chain visible immediately:

```text
human twist reaction (cold open)
  -> wide room proof (projector + seller + phones)
  -> party brief -> OpenUI Lang streams
  -> generated interfaces appear across real devices
  -> crowd picks twist -> projector slams -> seller improvises
  -> phone taps move SOLD live mid-sentence
```

If the result looks like an ordinary web dashboard or a screens-only spike with
AI-generated copy, it is not strong enough to win Wildcard.

## The round: Sell the Twist

Keep the legibility of **Sell me this lamp**, then restore the audience
interference that made the original plotwist concept distinctive.

1. **Host briefs the showrunner.** Example: “Office Christmas party. Cursed
   smart-home objects. Chaos level seven.”
2. **OpenUI generates a ShowScript.** The script defines the product, stage
   presentation, seller brief, two possible twists, buyer action language and
   verdict copy.
3. **The seller starts pitching.** The seller knows their persona but not
   which twist the room will choose.
4. **The audience chooses the twist.** Phones show two large generated
   options. Example: **The lamp is evidence in a crime** or **The lamp
   belonged to your ex**.
5. **The winning twist interrupts the pitch.** The projector takes over with
   a dramatic broadcast card. The seller must continue selling under the new
   reality.
6. **Phones become buyer remotes.** The generated buyer action might say
   **I'd risk it**, **Take my money**, or **I need this cursed lamp**. The
   projector's live **SOLD** counter still gives immediate feedback.
7. **The showrunner closes the round.** A generated verdict names the result
   and hands off to the next seller.

The audience has one action per phase: first choose a twist, then buy. Do not
make players vote and buy at the same time.

## Optional Livewire instrumentation (conditional amplifier, not the pivot)

SmartSpectra is an optional enhancement, not a requirement — and **Electron +
heart rate is explicitly not the Burn the Chat pivot**. The core showrunner
must work in a normal browser with no camera, no Electron host and no
SmartSpectra key.

Livewire may appear in the Burn the Chat film (4–6 seconds max) **only if** all
of these hold:

1. real-camera validation passes the talking/expression matrix in
   [docs/LIVEWIRE.md](LIVEWIRE.md);
2. the signal is visibly stable while a seller talks naturally at room
   distance;
3. the generated `PerformanceTelemetry` component consumes live snapshots
   cleanly;
4. one clean cause/effect beat (smiling/talking charges warmth; silence drains
   dead air) can be filmed in a single take without displacing physical-room
   proof.

If validation is shaky, omit Livewire from the Burn the Chat cut entirely. A
clean physical-room social demo beats a fragile camera demo.

When Livewire is off (standard browser room mode), the projector should **not**
render an offline telemetry placeholder box — remove dead chrome from the stage.

SmartSpectra's pulse, breathing and HRV outputs remain excluded from the
30-second pitch: pulse is a delayed 12-second average under constrained
conditions, breathing uses a 30-second window and fails while talking, and HRV
requires an even longer window. Do not infer or display stress, nervousness,
honesty, attraction or health.

## Why this is the strongest form

The Wildcard field (17 accepted entries across 141 total as of 13 Dec ~21:20
UTC) rewards surprising mappings into physical or unusual surfaces:

- **Splitwire** maps one live OpenUI Lang document onto two asymmetric co-op
  heist screens with reactive state and an AST verifier — which means plotwist
  cannot win merely by claiming “one document drives multiple screens.”
- **kui** (Rust x86-64 OS), **Burn the Cartridge** (1989 Game Boy link cable),
  **TraceBurn** (manufacturable PCB), **E-ink Riddle** (Kobo tablet), **Flock**
  (desktop windows), **Clamshell** (MacBook lid angle), and **OpenUI Phosphor**
  (CRT oscilloscope/synth) set a high bar for hardware/OS weirdness and
  immediately visible physical inputs.

plotwist cannot out-weird a Game Boy link cable or custom OS on infrastructure.
Its defensible Wildcard axis is **social, embodied, room-scale sabotage**:

> **One prompt turns a room full of people into the interface — and forces a
> real human performer to survive what the crowd picks.**

This gives plotwist a credible answer to all three Wildcard criteria:

| Criterion | Intended evidence |
| --- | --- |
| Originality | the generated interface coordinates a physical crowd and makes a live human improvise, not a chat box or a solo/two-console app |
| Real demo | a deployed multiplayer round backed by Supabase (`?mode=showrunner`), filmed in a real room with multiple phones and visible streaming OpenUI Lang |
| Reaction (“why would you even do that?”) | a one-minute physical-room video opening on a real seller blindsided by a crowd-picked twist while real phones move SOLD mid-sentence |

The key differentiator is not multiplayer or styling alone. It is visible human
consequence driven by generated actions (`@VoteTwist`, `@BuyIn`, `@StartPitch`,
`@NextSeller`).

## Component vocabulary

Constrain generation to a small theatrical vocabulary. The model should vary
content and composition inside a safe shape, not invent arbitrary application
structure. Conceptually:

```text
root = ShowScript(stage, seller, audience, telemetry, control, verdict)

stage = StageScene(
  productName,
  productPromise,
  visualMotif,
  palette,
  countdownLabel
)

seller = SellerBrief(
  persona,
  hiddenFlaw,
  forbiddenClaim,
  recoveryLine
)

audience = AudienceScene(
  twistA,
  twistB,
  buyerActionLabel,
  buyerConfirmation
)

telemetry = PerformanceTelemetry(
  voiceLabel,
  warmthLabel,
  deadAirLabel,
  brightIdea
)

control = ControlRoom(
  startLabel,
  @StartPitch,
  nextLabel,
  @NextSeller
)

verdict = VerdictCard(
  soldOutLine,
  flopLine,
  nextSellerCue
)
```

Useful custom actions:

```text
@VoteTwist(...)
@BuyIn(...)
@StartPitch(...)
@NextSeller(...)
```

Generated text must be short enough to perform. Seller instructions are
fragments or cue-card lines, never paragraphs. Avoid external image URLs in
the first version; use generated motifs, palettes, emoji-like icon choices or
local vector treatments so a bad URL cannot break the room.

## Architecture

Keep plotwist's existing vanilla JS shell, realtime room adapter, anonymous
auth, server-owned deadlines and purchase ledger. Add OpenUI as a control
plane rather than rewriting the whole application in React.

```text
host brief
  -> Supabase Edge Function
  -> OpenUI Lang inference stream
  -> persisted ShowScript for the round
  -> role-aware OpenUI renderer islands
  -> existing plotwist state/actions/Realtime
       -> projector, host console and buyer phones
```

### Role-aware rendering

The strongest implementation renders the same stored OpenUI program on every
surface, with custom components aware of their role:

- projector render: `StageScene` visible;
- seller/host render: `SellerBrief` visible;
- audience render: `AudienceScene` visible;
- host console: all sections inspectable.

Because custom OpenUI components are React components, they can read a role
context supplied by plotwist. This preserves the central claim: one generated
program becomes several interfaces.

`PerformanceTelemetry` follows the same rule. It is rendered as part of the
generated program but subscribes to local Livewire state supplied by the host.
When Livewire is unavailable, declined or lost, the component degrades
honestly and the classic game continues. This makes SmartSpectra part of the
generated interface rather than a separate hard-coded panel beside it.

If that proves too risky, the fallback is a generated host-facing showrunner
console whose actions configure the existing vanilla surfaces. That is still
valid, but less distinctive.

### Server-side generation

Inference credentials must stay server-side. A Supabase Edge Function should:

1. authenticate the anonymous host session;
2. call the configured OpenAI-compatible Responses provider;
3. stream the OpenUI Lang generation back to the host console;
4. persist the final OpenUI source with the round;
5. ensure late joiners render the same stored program rather than triggering
   fresh inference.

Provider order (updated 13 Dec, deployed): OpenUI Gateway is preferred
whenever `THESYS_API_KEY` exists (streaming validation/correction), with
Nebius Token Factory as fallthrough when Gateway is unconfigured or errors
before the first output delta — including the in-stream
`insufficient_balance` error this account currently gets for every Gateway
model (no credits/BYOK yet; verified live, fallback keeps generation
working and the response names the provider used in
`x-showrunner-provider`). OpenUI Cloud BYOK does not support custom
OpenAI-compatible base URLs, which is why Nebius runs as direct inference
rather than behind Gateway. Do not expose either inference key in the
static frontend.

### Latency strategy

Do not make a live room wait for inference at a tense moment.

- Generate episode one when the room opens.
- Generate episode two in the background while episode one is performed.
- Allow host regeneration before a pitch starts, not midway through.
- Store several curated fallback scripts for offline use or model failure.
- Never present fallback scripts as live generation in the demo.

### Safety and reliability

- Constrain output with the component schema, the real OpenUI parser and strict game-contract validation; Gateway correction applies whenever the Gateway attempt streams (Nebius fallthrough otherwise, per above).
- Keep generated content PG-13 and suitable for a workplace party.
- Avoid real people, real brands, medical claims and dangerous instructions.
- Let the host regenerate or reject a script before it reaches the room.
- Escape/render text through the component system; never inject raw HTML.
- Keep the existing database deadline and duplicate-purchase protections as
  authoritative even if generated UI fails.

## Visual direction & experience compression

Avoid generic AI product aesthetics (no purple-gradient chatbot look), and
avoid over-designed dashboard density. The bottleneck is **compression and
theatrical hierarchy**, not extra ornamentation — every filming-critical beat
must stay legible on a 300–500px-wide social video feed and across a physical
room:

- **Projector = stage, not a dashboard:** communicate one dominant thing per
  beat — product name, countdown, twist takeover, massive `SOLD` counter, or
  verdict. Show a clean join QR during `ready` so a physical room can scan the
  big screen. Hide `PerformanceTelemetry` on the projector whenever Livewire is
  offline. Drop stacked room/panel mastheads on non-host surfaces.
- **Audience phone = toy/remote, not an app screen:** one phase, one action —
  two huge twist buttons during voting, one huge generated buy button after the
  reveal, and a minimal waiting/final state. Strip boilerplate chrome.
- **Seller cue = 3-line cue card:** maximum three visible lines (persona, flaw,
  and recovery line after the twist), large enough to read while standing in
  front of a room. Pin the `PLOT TWIST — SELL NOW` takeover cue to the top at
  reveal so the seller never scrolls mid-sentence.
- **Host console = private control + visible provenance:** keep the live
  streaming OpenUI Lang visible on screen while generating so judges can read
  the stream for ≥3 seconds without opening a collapsed `<details>`.
- **Avatar booth = excluded from the hero path:** do not mount `AvatarBooth` on
  the room seller surface or feature it in the primary submission film. The
  human performer is the emotional payload; an avatar competes with them and
  adds cognitive load.

## Demo video plan

The video is the artifact judges and voters actually consume. Target **60
seconds**, filmed in a **real physical room** (1 seller + 3–5 audience members
on real phones in `?mode=showrunner` room mode, with real room audio). Use a
**live-generated, non-lamp product** for the main round so the entry never
looks hard-coded:

1. **0–3 s — human cold open:** seller mid-pitch as the winning twist slams
   onto the projector; real human reaction and laughter.
2. **3–7 s — wide physical proof:** static wide shot showing projector, seller,
   and several audience phones in one physical room.
3. **7–12 s — live generation:** host enters a brief; OpenUI Lang visibly
   streams in the host console (≥3 s readable) while the show assembles.
4. **12–18 s — synchronization:** quick cut/composite showing the same
   generated non-lamp product across projector, seller cue, and audience
   phones.
5. **18–30 s — sabotage:** audience phones tap between two generated twists;
   winning twist interrupts the projector.
6. **30–42 s — performance:** seller sees the pinned recovery cue and
   improvises under the new reality (the emotional core).
7. **42–50 s — purchase feedback:** phones flip to the generated buyer remote;
   taps move the projector's `SOLD` count live while the seller is still
   talking.
8. **50–55 s — generality:** brief flash of a second generated round with a
   different product, twist, and buyer action.
9. **55–60 s — end card:** **plotwist — AI-generated infomercial sabotage. One
   prompt. Every screen. One doomed seller.**

Use the single-device spike (`?mode=showrunner&spike=1`) only as an optional
brief explanatory inset, never as the primary evidence. Screen recordings alone
will not beat hardware/OS Wildcard entries.

## Hottest Build & submission posture

By 13 Dec (~21:20 UTC, full paginated API), the leaderboard already had **141
accepted projects** (92 unique makers; 50 Renderer, 74 Application, 17
Wildcard), with overall vote leaders far ahead (Wat 283, RackSmith 271,
openui-solid 231) and Wildcard vote leaders at Splitwire 78, kui 68, Clamshell
25, OpenUI Phosphor 22.

- **Primary target:** the judged **Wildcard** prize (originality / real demo /
  “why would you even do that?” reaction). Judge-fit drives every edit
  decision, not vote farming.
- **Hottest Build:** treat as upside if the room clip goes viral, not as a
  realistic baseline strategy.
- **First-150 credits:** with 141 accepted projects already visible, submit as
  soon as the compressed UI + physical-room film are ready (target **16–17
  December**, well before the 20 December close).
- Paste-ready submission copy, physical-room shotlist, and checklist live in
  [docs/BURN-SUBMISSION.md](BURN-SUBMISSION.md).

Candidate post copy:

> AI generated the product. Your friends chose the plot twist. Now sell it.
>
> plotwist turns one @openuidev prompt into a live game show across the
> projector, the seller's cue card, and every phone in the room.

## Implementation evidence — 2026-12-11

Implemented and verified:

- `?mode=showrunner` is now the multiplayer room entry. `?mode=showrunner&spike=1`
  preserves the older single-device four-panel renderer spike.
- The official `@openuidev/react-lang` renderer is mounted as React islands
  inside the existing vanilla Vite app. One stored `ShowScript` renders
  role-aware projector, audience-phone, seller-cue and host-console surfaces.
  Audience and projector surfaces do not render seller cues or director
  controls; the host console can inspect all sections, with audience-preview
  buttons disabled to avoid accidental host votes/buys.
- The host generation flow streams OpenUI Lang locally while inference is in
  progress, strict-validates the completed program, then persists it onto the
  current sales pitch through `pt_sales_set_showscript`. Late joiners render
  the same stored program rather than triggering fresh inference.
- Migration `20261211122000_sales_showrunner.sql` is pushed to the hosted
  project. It stores the ShowScript and ordered twist ids on the current pitch
  and adds one changeable twist-preference row per member per pitch. Votes are
  locked ten seconds after the thirty-second pitch starts; the server computes
  the majority winner, with the first generated twist winning ties and serving
  as the no-vote fallback.
- Generated `@VoteTwist`, `@StartPitch`, `@BuyIn` and `@NextSeller` actions
  call the real sales-room RPCs. The existing server-owned deadline,
  host-authority, one-receipt-per-buyer and atomic sold-count guarantees remain
  authoritative.
- `src/showrunner/validate.js` applies the real OpenUI parser plus the game
  contract: required action wiring, matching twist ids, distinct twist ids,
  palette choices and interface length limits. `npm run validate:showrunner`
  uses the same inspection path as the browser and evaluation harness.
- `npm run generate:showrunner` serializes the custom library into
  `supabase/functions/showrunner/openui.spec.json` and writes two prompts:
  the compact OpenUI Cloud configuration and a full direct-model OpenUI Lang
  prompt. The direct prompt is needed because generic OpenAI-compatible
  models do not know OpenUI Lang merely from the Cloud config marker.
- `supabase/functions/showrunner` is deployed. It verifies the caller's
  Supabase session, validates brief/chaos, applies the rate-limit RPC and
  keeps inference keys server-side. If `NEBIUS_API_KEY` exists it calls
  Nebius Token Factory directly; otherwise it can fall back to OpenUI Gateway
  with `THESYS_API_KEY`.
- OpenUI Cloud BYOK was evaluated and rejected for this key path: it accepts
  native OpenAI/Anthropic/Google Vertex credentials only and has no custom
  base URL. Nebius is therefore direct inference, not Gateway BYOK.

Real generation evidence:

- Batch command: `npm run evaluate:showrunner -- --count 20 --out /tmp/plotwist-nebius-eval-final`.
- Result: **20/20 strict-valid generated ShowScripts** through Nebius
  `deepseek-ai/DeepSeek-V4.1-Flash-1017-fast` with reasoning disabled.
- Latency: first delta median 255 ms / mean 397 ms / max 2345 ms; total
  median 1148 ms / mean 1300 ms / max 3162 ms.
- The deployed Edge Function returns 401 for an unauthenticated POST and 200
  for OPTIONS with the expected CORS headers.

Multiplayer room evidence:

- Local production-backend verification used isolated host, buyer and
  projector browser sessions. A generated second-round program persisted,
  the buyer rendered it after joining, the buyer's selected twist won the
  timed reveal, the generated buyer action locked in, the host reached
  `SOLD 1`, and the projector exposed no seller cue, audience control or
  director control.
- Public GitHub Pages verification used isolated host, buyer and projector
  sessions in room `BBCEE24E`. The host generated **The Mug That Judges You**;
  the late-joining buyer rendered the same generated twists; the buyer chose
  **Now pitch it to open-plan office**; the host started the pitch; the timed
  reveal showed the selected twist; the generated buyer action locked in; the
  host/projector reached `SOLD 1`; and the projector surface showed the final
  verdict with no private/control surfaces. Browser probes found no page
  errors.
- `tests/localdb/run.sh` passes all migration checks, including ShowScript
  size/id guards, host-only arming, per-member vote switching, majority
  winner selection, late-vote refusal, fresh-pitch reset and the original
  sales guarantees.
- `tests/sales-live.mjs` passed against the hosted project after the
  migration: independent buyers, private receipts, duplicate-tap protection,
  server deadlines, next-seller reset and the legacy channel game.
- Verification after the synchronization work: `npm test` 44/44 passed;
  `npm run lint` passed; `npm run validate:showrunner` passed; `npm run
  build` passed.

Remaining limitations and non-claims:

- Next-show pregeneration is built (13 Dec): the host console streams the
  next seller's program host-locally during the live pitch (automatically
  after the twist reveal, or via “Pre-generate next show”) and arms it
  automatically when the next pitch becomes ready. Manual generation while
  a pitch is ready remains the fallback. A curated demo ShowScript can also
  be armed offline-safe; it is labelled `demo-fixture` in the room UI and
  must never be presented as live generation.
- If no generated program is armed, the fixture keeps the broad flow visible
  but twist voting is degraded because the database has no generated twist
  ids to validate.
- Seller cues are visually hidden by role surface, not cheat-proof: the full
  ShowScript is room state so every member can render the same program, and a
  technically inclined audience member could inspect it.
- OpenUI showrunner rooms still do not consume live Livewire telemetry.
  Scripted reducer replay is evidence for the generated component bridge only;
  the separate classic-sales-board Stagehand first pass is not integrated here
  and is not live SmartSpectra camera evidence.
- There has been no five-person physical playtest, mobile-network test or
  audience-reaction recording yet.

## Validation gates

Use these gates to judge submission readiness:

| Gate | Pass target |
| --- | --- |
| Generation validity | at least 9 of 10 generations produce a usable script under the real parser plus strict game-contract validation |
| Streaming feel | first useful interface appears quickly enough for the demo; full latency hidden by pre-generation |
| Action wiring | a generated audience button reliably changes real room state |
| Role rendering | projector and phone render different interfaces from the same stored program |
| Real-room clarity | five-person playtest works without repeated explanation |
| Showmanship | at least one generated twist causes a visible performance reaction usable on camera |
| Failure behavior | invalid generation, lost connectivity or renderer failure falls back without breaking the existing game |
| Camera optionality | the full showrunner remains playable with no camera, no Electron host and no SmartSpectra key |
| Livewire honesty | talking/expression telemetry passes the Livewire validation matrix before appearing in the submission demo |

The first four technical gates now have browser/database evidence. The
remaining go/no-go evidence is real-room clarity, showmanship, mobile-network
behaviour and Livewire honesty. Livewire instrumentation may enhance the room,
but must not become a blocking dependency for the core entry.

## Milestones

1. **Renderer spike — local proof done:** the official OpenUI renderer is
   mounted inside plotwist, a fixture `ShowScript` renders role-aware
   projector/phone/seller/host output, and generated actions drive the local
   spike store.
2. **Generation loop — deployed proof done:** the Supabase migration and
   Edge Function proxy are deployed, Nebius direct inference is configured,
   20/20 evaluated generations are strict-valid, and one real public browser
   generation completed the local spike loop.
3. **Room integration — deployed proof done:** generated scripts persist per
   pitch, late joiners render the same program, generated actions write the
   real sales-room state, and deadline/purchase guarantees are preserved.
4. **Complete loop — browser proof done, polish remains:** ready → twist
   vote → pitch → twist reveal → buy → verdict works publicly. Done since:
   next-show pregeneration, the twist takeover/seller-cue moment and the
   labelled demo-fixture arm (13 Dec). Next: stronger fallback presentation
   and room-flow polish.
5. **Polish:** broadcast visual treatment, sound/haptics, reduced-motion
   alternatives and phone performance. (Twist takeover built 13 Dec.)
6. **Playtest:** minimum five people; record friction and usable reaction
   footage.
7. **Submission:** film, edit, publish the public post, submit early, then
   mobilize votes.

## Relationship to Livewire

Burn the Chat and Livewire are complementary layers of the same underlying
lamp-pitch game:

- **Burn the Chat core:** OpenUI generates and wires multi-surface game-show
  interfaces. It must work in a normal browser with no camera.
- **Livewire enhancement:** a consenting seller's talking and expression
  locally animate lamp warmth, dead air and unlocks on the Electron host.
- **Presage submission:** invert the emphasis. SmartSpectra is the core;
  OpenUI is optional or absent.

The combined demo is desirable only after each layer is independently reliable.
SmartSpectra gives Burn the Chat a stronger Wildcard premise — **the seller is
the input device** — but it also adds consent, setup and validation risk. The
submission should never require judges or voters to install Electron, use a
camera or possess a SmartSpectra key.

When both layers are present, generated OpenUI components should display
Livewire telemetry rather than placing a separate hard-coded widget beside
the game. If Livewire is off, lost or declined, those components should say
so plainly or disappear without breaking the round.

## Non-goals for the first submission

- no real payments or checkout;
- no accounts;
- no speech recognition or transcription;
- no AI judging of the seller;
- no complex bidding, balances or points economy;
- no required seller phone;
- no simultaneous twist vote and purchase action;
- no breathing or HRV mechanic in the 30-second pitch;
- no pulse display unless it is explicitly consented, confidence-gated and
  honestly labelled as a delayed estimate;
- no inference of stress, nervousness, honesty or health;
- no full React rewrite of plotwist;
- no additional buildathon entry until this one is credibly submitted.
