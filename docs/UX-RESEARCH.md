# UX research — judge feedback response (13 Dec 2026)

Judge feedback on early shots: UI/UX “nowhere near good enough”, too
verbose, too generic in structure, underdeveloped progressive disclosure
and visual primitives that differentiate from the standardised chat box.
This doc records the research behind the redesign response and what was
implemented vs. deliberately deferred.

## What “integrate OpenUI more deeply” actually means (infra)

From OpenUI docs (`/docs/build-agents/ui-generation`, `/docs/openui-lang/syntax`)
and Tavily research:

1. **Typed component library → generated system prompt → streamed
   rendering.** We already do this (custom library → spec → Nebius →
   streaming Renderer). The intended depth we were missing: compose with
   the **built-in `@openuidev/react-ui` library** (Stack/Card/TextContent/
   Button/Tabs/Table/BarChart…) and its **ThemeProvider tokens**, instead
   of hand-rolling every primitive as generic divs. Not yet adopted
   wholesale: built-ins are generic by design, and our contract assumes an
   exact `ShowScript` root. Roadmap item below.
2. **Progressive component streaming:** components render as each line
   arrives and must handle partial data gracefully (loading/partial/error
   states per component). Our host stream preview + validator covers the
   pipeline; per-component partial states are the design gap.
3. **Intent-driven component selection** (Mantlr’s generative-UI patterns):
   the library should contain primitives for data shapes we haven't
   imagined, not just today's screens. For plotwist: vote tallies, timers,
   cue cards — primitives a show needs regardless of the generated copy.
4. **Predictable surface envelopes:** stable frame (masthead, roles,
   actions), dynamic fill. Our four role surfaces are the envelope; the
   generated copy is the fill. Keep envelopes fixed, vary fill.
5. **User steering + deterministic fallbacks + component telemetry** —
   host can regenerate/reject (steering ✓), curated fixture fallback ✓,
   generation latency/validity measured per run ✓. Vote/buy telemetry per
   component is not instrumented.

## Progressive disclosure (the core pattern we were missing)

Research consensus (Tavily: aiuxdesign.guide, indulge.digital,
agentic-design.ai): reveal complexity step-by-step on an obvious trigger;
start with the one thing the user needs now. Applied to plotwist phases:

- **Ready:** seller sees persona only (“Flaw + tripwires unlock when you go
  live”); projector shows product + promise (tagline now ≤56 chars).
- **Live:** hidden flaw appears; forbidden claim + recovery sit inside a
  “Cornered? Open the tripwires” disclosure on the cue card.
- **Reveal:** the winning twist's cue auto-surfaces as the SELL NOW card —
  disclosure timed to the moment of need, not on request.
- **Closed:** verdict exists only at closed (removed the host “queued
  verdict” preview that leaked the ending on every surface).
- **Host brief:** preset chips + chaos slider are the primary control;
  the free-text brief is the secondary path — no longer a chat-style
  textarea-first form.

Trap to avoid (research): hiding things merely to look simple. Every
tier here unlocks on a game beat the player can feel.

## Codrops page 3 — transferable techniques (perused via ego-browser)

Page 3 is mostly WebGL spectacle; the machinery worth stealing:

- **Interlude (codrops/interlude):** full-screen persistent transition
  layer; cover → swap → reveal, transitions loaded on demand, reduced
  motion first-class. → Our phase changes (ready→live ON AIR, reveal
  takeover) should be *cover transitions*, not instant swaps. Partially
  realised: takeover slam + alarm pulse; a wipe layer is roadmap.
- **Infinite Scroll Gallery (GSAP Flip):** shared-element transitions
  between grid and fullscreen. → The twist card could physically expand
  from the audience choice into the projector takeover (shared element),
  roadmap.
- **Smear Frames × Motion Blur:** motion smear on fast entrances. →
  Takeover/stamp entrances use blur+scale ramps (implemented in
  `sr-line-in` / takeover keyframes).
- **Paper Crumple / Liquid Lens / glass materials:** tactility. → Cue-card
  tape, hard offset shadows, tally/segment numerals (implemented CSS).
- **Atelier North / Isle Thorne templates:** restrained type, huge display
  moments, everything else quiet. → Copy tightening (below) is the
  equivalent move: big product name, tiny everything else.

## Implemented 13 Dec (this pass)

- **Tighter copy contracts** in `library.jsx` + mirrored in `validate.js`:
  productName ≤40, promise ≤56, persona ≤40, flaw/forbidden ≤72, recovery
  ≤80, twist label ≤44, sellerCue ≤84, telemetry labels ≤16, buyer action
  ≤24, confirmation ≤52, verdict lines ≤60/64. Generation instructions now
  carry explicit brevity rules (“cue cards, not copywriting”).
  Spec regenerated (`npm run generate:showrunner`); fixture still valid.
  **Fresh evaluation: 18/20 valid** (Nebius, ≤1.4s each); the two failures
  are structural flakes (orphaned statement, missing buy), not length —
  length failures from the first tightened run (16/20) were fixed by
  relaxing countdownLabel→20 and buyerConfirmation→52.
- **Visual primitives:** countdown ring (SVG arc around seconds left),
  SOLD tally marks, ● LIVE bug on the projector mast while live,
  staggered blur-in product lines, taped cue card, take-over slam +
  alarm pulse (demo mode), confetti (demo mode).
- **Progressive disclosure:** tiered `SellerBrief` (above), verdict only
  at closed, shorter audience hint.
- **Host control:** brief preset chips + chaos range slider with word
  labels (Mild/Rowdy/Unhinged/Lawless).

## Implemented 13 Dec (bold pass)

- **Composed with `@openuidev/react-ui` for real:** `ThemeProvider`
  (broadcast accent tokens) wraps every Renderer in `react-shared.jsx`;
  `BarChart` renders live warmth history inside `PerformanceTelemetry`;
  `Button` (primary/secondary) drives `ControlRoom`. Both primitives are
  lazy-loaded (`React.lazy` dynamic chunks) because `validate.js` imports
  the library for its schema — a static import ballooned the validator
  chunk to 2MB; lazy keeps it at ~226KB while the chart code loads only
  when telemetry is active. Installed version `@openuidev/react-ui@0.20.3`;
  its CSS is imported in `react-shared.jsx` (showrunner chunk only).
- **Partial-stream states:** skeleton shimmer overlays while streaming;
  parse errors are suppressed until the stream completes instead of
  flashing transient failures in the host preview.
- **Cover transitions:** synchronized wipe sweep across all surfaces on
  the two broadcast beats (pitch start, twist reveal), Interlude-style,
  reduced-motion gated.
- **Component telemetry:** both stores count fired generated actions
  (vote/buy/start/next — successes locally, attempts in synced rooms),
  surfaced as a host strip (“Generated actions fired — …”). Covered by
  unit tests in both store suites.

## Implemented 13 Dec (later still): counts, Flip, Gateway preference

1. **Vote-tally BarChart:** migration `20261213160000_sales_twist_counts.sql`
   adds aggregate `twistCounts` to `pt_sales_state` — members-only (existing
   gate), aggregate-only, and **empty until reveal** so live tallies can't
   bandwagon the open vote. Client + synced store sanitize and gate
   identically; the projector renders the built-in BarChart (“THE ROOM
   VOTED”) from reveal. Local spike store tracks switch-adjusted counts
   with the same gating. (Not Tabs/Metric: those genericised the dials;
   the bespoke ring/tally primitives tested better visually.)
2. **Shared-element twist expansion (Flip):** in the single-device
   spike/demo frame, the chosen audience twist card is tracked by rect
   and a clone flies/expands into the projector takeover on reveal
   (WAAPI, reduced-motion gated). Separate room devices can't share
   geometry, so there the takeover slam carries the beat — documented
   degradation, not a silent gap.
3. **Gateway-over-Nebius for judged runs:** Edge Function now tries
   Gateway first (when `THESYS_API_KEY` exists) with a pre-output peek:
   it reads until the first output delta or an error event, so Gateway's
   in-stream `insufficient_balance` (verified live — this account has no
   Gateway credits/BYOK for any `c1-*` model) falls through to Nebius
   instead of failing the show, and the response names the provider via
   `x-showrunner-provider`. Adding credits/BYOK at console.thesys.dev
   enables the correction path with no code change. Migration pushed and
   function deployed 13 Dec; live generation re-verified through the
   fallback (armed in ~2.6s). Nebius evaluation after tightening: **18/20
   valid** (structural flakes only).

## Codrops page 4 + Boiler Room redesign (13 Dec, later)

Judges repeated the feedback after the first redesign: still not compact,
concise or differentiated enough, and not drawing enough on Codrops.
Perused hub page 4 in ego-browser (titles/repos extracted; live demos
visited). Most of page 4 is WebGL spectacle; the transferable systems are
**Interlude/Barba-style cover transitions**, **GSAP MotionPath/Flip
shared-element motion**, **clip-path menus** (EaseReverse Clip Menu), and
material/atmosphere craft.

The page's exemplar is **The Boiler Room** (isaac-mason/the-boiler-room):
a Gaussian-splat furnace world — copper/ember glow, dark steel and wood,
valve wheels, drawer-grid walls, sketchy ink outlines. The 3D tech doesn't
transfer to a DOM party game; the *control-room language* does. Implemented
as the “Boiler Room control panel” skin over all showrunner surfaces:

- Dark steel panels with furnace-glow radial light, corner rivets,
  hazard-amber dials strip; cream paper surfaces retired except the
  seller cue card (kept as the one paper artifact, taped).
- Product name as huge uppercase stencil type; promise demoted to a small
  amber tagline; countdown ring gained valve spokes.
- Twist choices became clipped parallelogram levers (clip-path) that
  slide on hover/select — EaseReverse-style intentional motion via
  cubic-bezier transitions.
- Copy further compressed (“YOUR CALL”, “TWIST LIVE”, “Unlocks live.”);
  surface bodies tightened (min-height 280→200px) for density.

Screenshot-verified live (loop run): steel/furnace stage, valve ring,
tally chart, confetti sale — visually unrelated to the previous cream
dashboard. Solo surfaces unchanged (already compact/differentiated).

## Masky avatar pilot (13 Dec, measured)

Evaluated Synthesia vs Masky for avatars (user logged into both in
ego-browser; Synthesia = async 1–15min renders, ~160 credits/min, paid
API plan, corporate-generic — wrong shape for a live 30s loop). Masky is
live-interactive: conversations with injected `speak` turns render
audio+video and expose a private live-embed URL. Pilot built spike-only:

- **Edge Function `masky`** (deployed): Supabase-session-gated actions
  `session` (create conversation with configured avatar), `turn`
  (verbatim speak turn ≤500 chars), `status` (poll readiness). API key
  and avatar/owner ids are Supabase secrets; the tokenized liveUrl is a
  capability secret returned only to the requesting host and kept in
  memory — never persisted or put in room state.
- **Client**: demo booth embeds the live viewer; opening turn
  (persona + promise parsed from the ShowScript) injected at start;
  reveal turn (winning twist's sellerCue) injected at the reveal beat
  with status polling. Human seller still drives/performing alongside —
  the avatar is a puppet/co-host, not a replacement seller.
- **Measured live** (account avatar “Emissary — nuncio”, device-OAuth
  connected with explicit user approval in ego-browser): conversation
  create 1.68s, turn accept 1.12s, **audio ready ~3.9s, video ready
  ~23.5s, cost 0.187 credits** for a short video turn. Reveal audio
  therefore lands inside the remaining pitch window; video lands around
  the verdict. Opening turn should be injected during ready/pregen.
- **Verdict:** viable as a demo-surface enhancement (booth/co-host),
  not yet a room-critical path: per-turn render latency and per-show
  credit spend need a cost ceiling (≤4 turns/show) and the embed token
  handling needs care before any multiplayer surface shows it. Synthesia
  not pursued.

### Promotion with redundancy (13 Dec, later)

Promoted to room seller/host surfaces via a shared `AvatarBooth`
component (spike demo + `?mode=showrunner` seller/host), with a
three-deep provider chain so credits can never kill the booth:

1. **Masky** (primary, measured above) via the new unified `avatar`
   Edge Function (`supabase/functions/avatar`, deployed; the pilot
   `masky` function remains legacy deployed).
2. **Tavus** (env-gated adapter in the same function: `TAVUS_API_KEY` +
   `TAVUS_PERSONA_ID` secrets enable Daily-embed conversations; without
   them it reports `not_configured` and the chain falls through).
   Researched pricing: free dev tier 20 min/mo, paid from ~$22/mo.
   (The pilot's standalone `masky` function/client were deleted after
   promotion — remote function deleted via CLI, local files git-rm'd.)
   HeyGen LiveAvatar was the other candidate researched (~$99/mo
   Essential, WebRTC SDK integration) — heavier; not wired unless Tavus
   proves insufficient.
3. **Local puppet** (client-only): animated SVG boiler bot + optional
   `speechSynthesis` lines. Zero credits, works offline, engages
   automatically on any provider failure (402/insufficient-balance,
   unconfigured, network) and via an explicit “Local puppet (no credits)”
   button. Failure reasons are classified (`classifyAvatarError`) and
   shown in the booth note — fallbacks are never silent.

Guardrails: max 6 turns per session (opening per pitch + reveal +
headroom), liveUrl held in memory only (never room state), session
invalidated on stop with best-effort provider end. Browser-verified:
Masky embed + opening video live in booth; local puppet engages
instantly and correctly. Tavus path is code-complete but unexercised
(no Tavus credentials configured) — treat as configured-on-demand.

## Roadmap (still not done)

1. **Tabs/Metric built-ins** for host console/dials if styling can absorb
   them without genericising.
2. **Cover-transition layer shared across room devices** beyond the
   per-surface wipe (needs a broadcast clock/sync primitive).
3. **Credits/BYOK decision** for Gateway correction on judged runs.

## Strategy pivot (13 Dec, post-competitive review) — experience compression over ornamentation

Side-by-side review of `media/burn-demo-v4-16x9.mp4` against Burn the Chat
leaders (**Wat**, **Splitwire**, **kui**, **Clamshell**, **E-ink Riddle**)
showed that further aesthetic polish is the wrong lever. Those entries click in
under five seconds through **compression** (whitespace, one obvious action,
visible physical input), whereas plotwist's current room surfaces stack
multiple headers, show an always-on offline telemetry box on the projector,
mount `AvatarBooth` above the seller cue, and hide the streaming OpenUI Lang
inside a closed `<details>`.

Decision: do **not** pivot Burn the Chat to Electron + heart rate/pulse, and do
**not** do another aesthetic skin pass. Instead, **implemented & screenshot-verified
(13 Dec)** a targeted **legibility & subtraction pass** on `?mode=showrunner`
room surfaces before filming the physical-room `v5` video:

1. **Projector = stage, not dashboard (done):** dropped stacked room/panel
   mastheads; hid `PerformanceTelemetry` on the projector while
   `signal === "offline"`; moved `.sr-takeover` to `order: -1` with enlarged
   glowing `SOLD` and `:has(.sr-takeover)` sizing so everything fits cleanly
   within 1280×720; added an inline join QR strip during `phase === "ready"`.
2. **Audience phone = single-action remote (done):** stripped redundant headers
   and helper boilerplate, centered mobile phone controls with amber-bordered
   twist levers and a 96px uppercase buy button.
3. **Seller cue = 3-line performance card (done):** gated `AvatarBooth` behind
   `?avatar=1` (out of the default room flow; spike demo unchanged), kept
   `PLOT TWIST — SELL NOW` pinned at top, and fixed `"CORNERED? OPEN THE
   TRIPWIRES"` contrast on the cream cue card.
4. **Host console = visible provenance (done):** added auto-visible
   `sr-generator__stream` OpenUI Lang display while generating or after a live
   generated arm, and fixed `RoomShare` QR caption overlap.
5. **Hero positioning (aligned across docs):** lead with **AI-generated
   infomercial sabotage** (“AI generated the product. Your friends chose the
   plot twist. Now sell it.”) backed by real physical-room footage in
   `?mode=showrunner`.
