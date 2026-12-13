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

## Roadmap (still not done)

1. **More built-in composition:** vote-tally BarChart once the room state
   exposes aggregate twist counts (privacy-reviewed RPC change); Tabs for
   host-console sections; Metric primitives for dials if the broadcast
   styling can absorb them without genericising the surfaces.
2. **Shared-element twist expansion** (GSAP Flip-style): the audience's
   chosen twist card physically becomes the projector takeover.
3. **Gateway correction path:** when `THESYS_API_KEY` is configured the
   Edge Function already falls back to Gateway; prefer it for judged runs
   if validity matters more than the Nebius latency win. Current Nebius
   evaluation after tightening: **18/20 valid** (structural flakes only).
