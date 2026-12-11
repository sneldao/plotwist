# Burn the Chat — AI showrunner direction

**Status: local renderer spike and generation plumbing implemented; real
Gateway generation and room integration are not yet proven.** This document is
the design, architecture, prize strategy and evidence contract for adapting
plotwist for the [Burn the Chat](https://www.burnthechat.com/) OpenUI
buildathon. Do not describe the deployed showrunner as working until the
validation gates below have real evidence.

Entries close **20 December 2026 at 11:59 PM PT**. The primary target is the
**Wildcard** track, with **Hottest Build** as a separate distribution effort.
One build can win only one track prize; trying to enter variations in every
track would dilute the work. A realistic sweep is Wildcard + Hottest Build +
early valid-entry OpenUI credits.

## Premise

> **plotwist is an AI showrunner that turns one prompt into a synchronized,
> room-scale game show.**

The important claim is not that AI writes a funny product description. The
important claim is that one generated OpenUI program becomes several
role-specific interfaces at once:

- the projector becomes the public game-show board;
- the seller receives a secret performance brief;
- audience phones become twist controls, then buyer remotes;
- the host receives a showrunner console;
- the verdict and handoff are generated as part of the same show;
- when Livewire is armed, the consenting seller's voice and expression animate
  the generated interface live.

The memorable synthesis is:

> **One prompt composes the interface. The seller's body animates it.**

The seller is the input device. Most generative interfaces respond to typing
or clicks; this one can respond to a person performing in physical space.

The demo must make the causal chain visible:

```text
party brief
  -> OpenUI Lang streams
  -> generated interfaces appear
  -> synchronized room state changes
  -> real people react physically
```

If the result looks like an ordinary party game with AI-generated copy, it is
not strong enough to enter.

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

## Optional Livewire instrumentation

SmartSpectra is an optional enhancement, not a requirement for Burn the Chat.
The core showrunner must work in a normal browser with no camera, no Electron
host and no SmartSpectra key. When the consenting seller does arm Livewire,
the pitch gains performance instrumentation:

- talking keeps the lamp filament alive;
- dead air visibly drains it;
- sustained warm expression charges it;
- warmth thresholds unlock generated secret selling points;
- the projector displays coarse broadcast telemetry such as `VOICE`,
  `DEAD AIR`, `LAMP CHARGE` and `SIGNAL`.

This should feel like a game-show input meter, not a medical dashboard. Use
physiology to give the performer powers, not to expose them. Do not infer or
display stress, nervousness, honesty, attraction or health.

SmartSpectra's pulse, breathing and HRV outputs are poor fits for the core
mechanic: pulse is a delayed 12-second average under constrained conditions,
breathing uses a 30-second window and is not expected to work while talking,
and HRV requires an even longer window. Pulse may later become explicit,
consented, confidence-gated visual garnish. Breathing and HRV stay out of the
30-second pitch version.

## Why this is the strongest form

The current Wildcard field rewards unusual interface mappings. Clamshell maps
one answer to several lid-angle densities; OpenUI Phosphor maps OpenUI Lang to
an audiovisual instrument; FormulaBurn maps it into spreadsheet formulas.
plotwist should occupy a different axis:

> **One AI answer becomes multiple synchronized role-specific interfaces
> across physical space.**

This gives plotwist a credible answer to all three Wildcard criteria:

| Criterion | Intended evidence |
| --- | --- |
| Originality | the generated interface is the room, not a chat panel or a single generated card |
| Real demo | a deployed multiplayer round backed by Supabase, with inspectable OpenUI generation |
| Audience reaction | a one-minute video showing real people laughing, voting, buying and reacting to the twist |

The key differentiator is not multiplayer alone. It is that the generated
program controls interaction: generated buttons fire real actions such as
voting, buying and advancing the show.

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
  -> OpenUI Gateway stream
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

The OpenUI Gateway key must stay server-side. A Supabase Edge Function should:

1. authenticate the anonymous host session;
2. call the OpenUI Gateway;
3. stream the generation back to the host console;
4. persist the final OpenUI source with the round;
5. ensure late joiners render the same stored program rather than triggering
   fresh inference.

Do not expose the Gateway key in the static frontend.

### Latency strategy

Do not make a live room wait for inference at a tense moment.

- Generate episode one when the room opens.
- Generate episode two in the background while episode one is performed.
- Allow host regeneration before a pitch starts, not midway through.
- Store several curated fallback scripts for offline use or model failure.
- Never present fallback scripts as live generation in the demo.

### Safety and reliability

- Constrain output with the component schema and Gateway validation.
- Keep generated content PG-13 and suitable for a workplace party.
- Avoid real people, real brands, medical claims and dangerous instructions.
- Let the host regenerate or reject a script before it reaches the room.
- Escape/render text through the component system; never inject raw HTML.
- Keep the existing database deadline and duplicate-purchase protections as
  authoritative even if generated UI fails.

## Visual direction

Avoid generic AI product aesthetics: no purple-gradient chatbot look.

Push the existing retro broadcast/shopping-network language toward:

> **public-access TV control room possessed by an AI showrunner.**

Useful motifs:

- masthead, clock, tally and program feed;
- twist cards as emergency broadcast interruptions;
- seller brief as a confidential cue card;
- buyer phones as stark audience-response devices;
- verdict as a closing network ident;
- host-side OpenUI program feed or inspector for judge-visible provenance.

The audience does not need to see raw OpenUI Lang. The judges do need enough
evidence that the room is genuinely being generated rather than hard-coded.

## Demo video plan

The video is the artifact judges and voters actually consume. Target one
minute:

1. **0–5 s — cold open:** a seller mid-pitch as the projector interrupts with
   a ridiculous twist. Capture real laughter.
2. **5–15 s — cause:** host enters a brief; OpenUI streams in the showrunner
   console while the interface assembles.
3. **15–25 s — synchronization:** show projector, seller cue and audience
   phones changing together. Caption: **One answer. Every interface in the
   room.**
4. **25–45 s — performance:** audience chooses the twist, the seller adapts,
   Livewire telemetry visibly charges or drains the lamp, the first buyer taps
   and the projector's **SOLD** counter changes while the seller is still
   speaking.
5. **45–55 s — generality:** flash a second generated round with different
   product, twist and buyer action so the entry does not look hard-coded.
6. **55–60 s — end card:** **plotwist — the AI showrunner. OpenUI didn't
   answer in chat. It changed the room.**

Use real room audio. Screen recordings alone will not win the audience-reaction
criterion.

## Hottest Build plan

Hottest Build is a distribution contest, not just a quality contest. Target
at least **50 votes** rather than merely beating the current early leaderboard.

- Submit around **15–16 December** if the demo is credible; do not wait until
  the deadline.
- Lead the public post with the funniest real reaction, not the architecture.
- Post natively on X and tag `@openuidev`; use the required public post as
  the submission post.
- Prepare a 15-second vertical cut for replies and reposts.
- End every in-person playtest with the voting link while people are still
  laughing.
- Share in builder and hackathon communities, but lead with the room reaction
  rather than implementation details.

Candidate post copy:

> The AI didn't reply. It changed the room. plotwist turns one OpenUI prompt
> into a live game show across the projector and every phone.

## Implementation evidence — 2026-12-11

Implemented and verified locally:

- `?mode=showrunner` mounts the official `@openuidev/react-lang` renderer as
  React islands inside the existing vanilla Vite app.
- One hard-coded `ShowScript` renders through custom OpenUI components as four
  role-aware surfaces: projector, audience phone, seller cue and host console.
  Audience phones do not render private seller cues; the host console can
  inspect all sections.
- Generated `@VoteTwist`, `@StartPitch`, `@BuyIn` and `@NextSeller` actions
  mutate one shared local store. Browser verification covered twist choice,
  pitch start, timed twist reveal, one generated buy action, `SOLD 1` and the
  final count.
- Twist ids are no longer hard-coded in the store; generated programs can use
  schema-valid ids such as `mirror-oracle` and `tiny-crime`.
- `PerformanceTelemetry` is wired to the deterministic Livewire reducer
  through the scripted replay source. Browser verification showed replay input
  changing voice state, lamp charge and dead-air display. This is reducer and
  replay evidence, not camera evidence.
- The component schema now constraining generation includes string lengths,
  palette choices and lowercase hyphenated twist ids.
- `npm run generate:showrunner` serializes the custom library into
  `supabase/functions/showrunner/openui.spec.json` and a Cloud-style OpenUI
  system prompt without adding the OpenUI CLI dependency.
- `npm run validate:showrunner` parses the fixture with the real OpenUI parser:
  currently valid, 9 statements, root `ShowScript`.
- `supabase/functions/showrunner` implements a server-side OpenUI Gateway
  streaming proxy with manual Supabase-session verification, brief validation,
  abuse-oriented per-user/global rate-limit hooks and no browser exposure of
  `THESYS_API_KEY`. `deno check` passes.
- `supabase/migrations/20261211021500_showrunner_generation_events.sql`
  defines rate-limit events without storing party briefs. The migration is
  pushed to the hosted project and the `showrunner` Edge Function is active.
- The public GitHub Pages deployment renders the fixture showrunner. Browser
  verification covered twist voting, timed reveal, one buy, `SOLD 1`, final
  count, next-seller reset and scripted Livewire replay telemetry with no
  browser errors.
- The browser generation client parses Responses API SSE events, including
  split event chunks, accumulates `response.output_text.delta`, requires a
  terminal event and extracts generated twist ids.
- Verification on 2026-12-11: `npm test` 32/32 passed; `npm run lint` passed;
  `npm run build` passed; `npm run validate:showrunner` passed; edge-function
  typecheck passed.

Not yet proven:

- no real OpenUI Gateway generation has been run because no `THESYS_API_KEY`
  is configured;
- generated scripts are not yet persisted to rounds;
- projector/phones are not yet synchronized through Supabase room state;
- action wiring is proven only against the local spike store, not the real
  sales ledger;
- telemetry is scripted Livewire replay evidence, not live SmartSpectra
  camera evidence.

The immediate go/no-go proof is now `npm run evaluate:showrunner -- --count 20`
with a server-side `THESYS_API_KEY`. It writes raw programs and a latency /
validity summary under `/tmp/plotwist-showrunner-eval` by default.

## Validation gates

Proceed with the full multi-surface implementation only if these tests pass:

| Gate | Pass target |
| --- | --- |
| Generation validity | at least 9 of 10 generations produce a usable script after Gateway validation/correction |
| Streaming feel | first useful interface appears quickly enough for the demo; full latency hidden by pre-generation |
| Action wiring | a generated audience button reliably changes real room state |
| Role rendering | projector and phone render different interfaces from the same stored program |
| Real-room clarity | five-person playtest works without repeated explanation |
| Showmanship | at least one generated twist causes a visible performance reaction usable on camera |
| Failure behavior | invalid generation, lost connectivity or renderer failure falls back without breaking the existing game |
| Camera optionality | the full showrunner remains playable with no camera, no Electron host and no SmartSpectra key |
| Livewire honesty | talking/expression telemetry passes the Livewire validation matrix before appearing in the submission demo |

The technical spike should answer the first four gates before visual polish.
Livewire instrumentation may enhance that spike, but must not become a
blocking dependency for the core entry.

## Milestones

1. **Renderer spike — local proof done:** the official OpenUI renderer is
   mounted inside plotwist, a fixture `ShowScript` renders role-aware
   projector/phone/seller/host output, and generated actions drive the local
   spike store.
2. **Generation loop — deployed plumbing, model proof pending:** the Supabase
   migration and Edge Function proxy are deployed, and the serialized component
   spec, SSE client and evaluation harness exist. Next: configure
   `THESYS_API_KEY`, then evaluate 20 real generations for latency and validity.
3. **Room integration — not started:** persist scripts per round, wire
   generated actions to real state, and preserve deadline/purchase guarantees.
4. **Complete loop:** ready → twist vote → pitch → twist reveal → buy →
   verdict, with regeneration and fallback scripts.
5. **Polish:** broadcast visual treatment, twist takeover, sound/haptics,
   reduced-motion alternatives and phone performance.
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
