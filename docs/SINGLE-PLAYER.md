# Single-player direction — sell to the simulated buyer

**Status: Phases 0–4 built 13 Dec at `?mode=solo` (practice:
`?mode=solo&practice=1`, daily: `?mode=solo&daily=1`).** This
document records the design and what shipped. It uses only pieces that
already existed: the mystery-lot rehearsal (`?mode=sell&rehearse=1`), the
single-device showrunner spike (`?mode=showrunner&spike=1`), the `ShowScript`
vocabulary (`src/showrunner/library.jsx`), and the Livewire receipt idea
(`docs/LIVEWIRE.md`). Neither pre-existing single-device surface is the solo
game — the section below is why, and what replaced them.

Built in `src/solo/`: `deck.js` (8 curated lots expanded from the rehearsal
tuples with persona briefs, objections, thresholds and need/generic/
forbidden pivot cards), `machine.js` (pure clock-injected reducer:
conviction = base 20 + opening + energy − dead-air penalty + pivot + closer,
sale at threshold, explainable receipt, 3-lot run score/rank, `queueLot`
for validated generated lots), `panel.js`
(one-screen UI; tactic cards on keys 1/2/3; optional local mic amplitude;
hold-to-project/SPACE fallback at parity; `localStorage` best score; copyable
score line) and `solo.css`. `tests/solo.test.js` covers windows, dead-air
drain, forbidden pivot, no-consecutive-repeat, run completion, queueLot, and
a fairness floor proving every curated lot winnable with best play.

UX polish (13 Dec, after Phase 4): mode nav (Solo/Daily/Rehearsal/Host a
room/AI showrunner), a Deal→Open→Reveal→Pivot→Close→Verdict stepper, a
ready-screen “How it works” strip that hides once the pitch starts, a
labelled conviction threshold (“buyer buys at N”), buyer mood by conviction
tier, and moment feedback — reveal slam, card stamps, tier-up/sale stings
via a tiny toggleable synth (WebAudio) plus haptics where available. All
animation is `prefers-reduced-motion` gated; sound defaults on but only
ever starts from a user gesture.

Phase 3 (`generated-lot.js`): with “Generated lots” toggled on in the panel,
the next lot is generated live through the existing ShowScript pipeline —
a buyer-theme brief (≤280 chars, the Edge Function limit) → Nebius/OpenUI
Lang → the real parser + game-contract validation → adapter mapping
(StageScene/SellerBrief fields carry over; TwistOption A/B become the
need/generic pivot cards; the forbidden claim becomes the forbidden card;
buyer archetype/need/objection/threshold come from the brief’s theme so
fairness stays deterministic). Generation streams into a preview, can be
cancelled, auto-generates the next lot during the pivot, and **any failure
falls back to the curated deck** — generated lots are badged
`GENERATED LOT · LIVE AI SHOWSCRIPT`, curated lots `CURATED LOT`, never
conflated. `tests/solo-generated.test.js` covers the adapter, rejection,
theme picking and the 280-char brief limit for every theme. Live-verified
13 Dec: a generated Single-Burst Fan lot dealt for “Birthday party hosts”
with coherent generated pivot cards.

## The problem solo has to solve

Multiplayer works because other humans do three jobs:

1. **Convince** — real buyers decide, in real time, mid-sentence.
2. **Interfere** — the crowd picks the twist the seller didn't choose.
3. **React** — laughter and attention are the reward for performing.

Solo, one player wearing all three hats breaks each job: voting for your own
twist spoils it (spike), clicking your own “buy” button is meaningless
(rehearsal), and pitching aloud to no one gives no feedback. A solo mode
therefore needs a **simulated buyer** who replaces jobs 1–2, and feedback
design that replaces job 3. It must be labelled simulated wherever it
appears — never “real buyers,” the same honesty rule as the demo-fixture arm.

## Recommended loop: one run = three lots, 30 seconds each

Merge the rehearsal's buyer reveal and the showrunner's twist into **one**
reveal (the buyer's need *is* the twist), and give the player two agency
channels — strategy cards and vocal energy — neither of which works alone.

| Beat | Time | What happens | Player does |
| --- | --- | --- | --- |
| **Deal** | ready | Mystery lot revealed: product, absurd flaw, seller persona (hidden flaw, forbidden claim, recovery line — all already in `SellerBrief`) | Reads the brief; picks an opening tactic |
| **Opening** | 0–10s | Pitch is live; buyer is a silhouette (“unknown buyer”) | Pitches aloud and/or plays an opening card: *Lead with the flaw* / *Lean into the promise* / *Demo the absurd feature* |
| **Reveal** | 10s | **PLOT TWIST:** buyer archetype, concrete need, objection, and their conviction threshold (e.g. “Skeptic — buys at 85”) slam in; clock does not pause | Reads the need; sees the pivot cards |
| **Pivot** | 10–25s | Conviction meter moves in visible ticks with buyer reaction lines (“leans in”, “checks wallet”, “yawning”) | Picks the pivot card that addresses the need, keeps vocal energy up, avoids dead air |
| **Close** | 25–30s | Final-card window | Plays a closer card inside the window for the timing bonus |
| **Verdict** | buzzer | Buyer decides: `SOLD` / `UNSOLD`, with an explainable score breakdown | Reads the receipt; next lot |

Arcade wrapper: a run is **3 lots**, scored, with a seller rank at the end
(Busker → Host → Closer → Legend), best-score/stamp persistence in
`localStorage`, and a copyable score line (“SOLD 2/3 · 84 pts · *The lamp
belonged to my ex*”). A separate **Practice** mode is one lot with no run
pressure and a coaching receipt (peak conviction, dead-air count/longest
stretch, time-to-pivot, forbidden-claim use) — the deterministic receipt
already designed in `docs/LIVEWIRE.md`, deliberately *not* AI coaching.

## The simulated buyer (fairness is the whole game)

The buyer is a deterministic, explainable scoring model — no LLM judging
your words, no hidden dice. If the player loses, the receipt must show why.

- **Conviction 0–100**, starts at 20, always visible, moves in ticks at
  thresholds (25 skeptical → 50 interested → 75 wallet-out → 90 imminent)
  with a reaction line each — telegraphing is what makes it feel fair.
- **Opening card** matched to the lot: +10–20.
- **Vocal energy**: voiced fraction of the last seconds adds up to +20;
  dead air drains −2/sec after a 2s grace window (the Livewire rule).
- **Pivot card**: addresses the revealed need +30; generic +10; the
  **forbidden claim** −20 plus an objection line (the trap must be tempting).
- **Closer in the final window**: +10 “called the moment.”
- **Sale** iff conviction ≥ the buyer's archetype threshold at the buzzer.
  Threshold is shown at reveal; archetypes escalate across a run
  (enthusiast 70 → skeptic 85 → “just looking” 90 with a harder objection).

Buyer data extends today's rehearsal tuples
(`src/show/sales-rehearsal.js`: lot, flaw, archetype, need) with: need tags
(for pivot matching), an objection line, a threshold, and reaction lines.
Curated first — tuning fairness by hand beats tuning a generator.

## Performance input: speak, but never require speech recognition

Two channels, both optional, neither sufficient alone:

- **Cards (strategy).** Keyboard 1/2/3, tap, or click. This is the decision
  game and must be fully playable silently.
- **Voice energy (performance).** Optional mic via `getUserMedia` audio +
  local `AnalyserNode` RMS → voiced/unvoiced only. **No recording, no
  transcription, no upload, no content analysis** — the same privacy posture
  as Livewire's derived-state-only rule. Explicit opt-in; denial falls back
  to **hold SPACE / hold a button to project** (mime the pitch). The fallback
  can reach the same energy cap so silent players are never second-class.
  Livewire/SmartSpectra (Electron, camera) stays the separate Presage path;
  browser mic amplitude is a different, simpler signal and docs must not
  conflate them.

## What reuses, what doesn't

| Existing piece | Solo use |
| --- | --- |
| Rehearsal deck + reveal timing (`sales-rehearsal.js`) | Lot/buyer data model and 10s reveal; solo store grows from here, not from the spike store |
| `ShowScript` vocabulary (persona, hidden flaw, forbidden claim, twist sellerCues, verdict lines) | Phase-3 generated lots: twist options become pivot cards, sellerCue becomes the recovery line |
| Spike local store (`store.js`) | Reference shape only — its `voteTwist`/`buyIn` self-actions are exactly what solo must not reuse |
| Pregeneration (`pregen.js`) | Between-lot generation in Phase 3; instant next lot |
| Livewire receipt stats (no camera needed) | Practice-mode coaching receipt |
| Curated fixture + honest labelling | Offline-safe generated-lot fallback, labelled demo-fixture |

One screen, not four panels: stage + clock + conviction across the top,
buyer card at reveal, tactic cards along the bottom, meter small. The spike's
four-surface layout exists to prove simultaneity to judges; solo's job is
legibility to one player.

## Build phases (each shippable alone)

0. **Curated solo v1** (`?mode=solo`): ✅ built 13 Dec. Pure reducer in
   `src/solo/machine.js`, 8-lot curated deck in `src/solo/deck.js` (rehearsal
   tuples expanded with thresholds/objections/pivots), cards +
   hold-to-project energy, practice receipt. No generation, no backend.
1. **Mic energy + reactions**: ✅ built 13 Dec. Opt-in amplitude input into
   the same reducer (local `AnalyserNode`, no recording/upload); buyer
   reaction tiers; receipt stats (peak conviction, dead air, time-to-pivot).
2. **Arcade run**: ✅ built 13 Dec. 3-lot runs (practice = 1 lot via
   `?practice=1`), ranks (Busker/Host/Closer/Legend), `localStorage` best,
   copyable score line, homepage CTA (“Play solo — 3 lots”). Escalation is
   by dealt thresholds, not added rounds.
3. **Generated lots**: ✅ built 13 Dec. Live ShowScripts via the existing
   generator/validation path, adapted by `generated-lot.js`, dealt through
   `queueLot`, badged `GENERATED`, curated fallback on any failure. Buyer
   themes stay deterministic (from the curated deck) so generation variance
   cannot move thresholds — only copy varies.
4. **Daily lot + Livewire telemetry bridge**: ✅ built 13 Dec.
   - **Daily** (`src/solo/daily.js`): one curated lot per UTC date
     (FNV hash of `YYYY-MM-DD` into the deck), single-lot run at
     `?mode=solo&daily=1`, labelled with the date in the run line and the
     copyable score. Curated-only on purpose — generated copy differs per
     player, so it cannot be a shared daily target.
   - **Telemetry bridge** (`src/solo/telemetry.js`): accepts Livewire-shaped
     samples `{talking, happy, signal}` from the scripted replay fixture
     (`src/livewire/replay.js`, labelled “scripted fixture, not camera
     evidence”) or from `plotwist:telemetry` CustomEvents. Talking feeds
     voice energy; sustained happy while voiced charges a warmth bonus
     (+5 at 5s, +10 at 10s, receipted in the breakdown). Samples stale after
     1.5s and are ignored. The browser path captures no camera; a future
     Electron SmartSpectra host could publish the same event shape.

## Validation gates

- Three naive players finish a lot with **no explanation** and can state why
  conviction moved (causality legibility).
- Players speak aloud unprompted in ≥2 of 3 (performance legibility), or the
  hold-to-project fallback reads as intended rather than a workaround.
- Score spread across players is wide (skill matters) but no lot is
  unwinnable at its threshold (fairness floor — check by scripted reducer
  replays reaching every threshold).
- ≥1 of 3 asks for another run unprompted (arcade hook).
- Mic-denied players complete a sale (fallback parity).

## Non-goals

- No speech transcription, AI objection roleplay, or LLM buyer chat (cost,
  latency, privacy surface, and unauditable fairness — same fence as
  `docs/LIVEWIRE.md`).
- No accounts, backend leaderboard, or multiplayer in v1; solo must run
  offline-safe from the curated deck.
- No camera requirement, ever, in the browser solo path.
- Solo does not replace or dilute multiplayer: it is the tutorial, practice
  mode, and retention loop that earns hosts for rooms.

## Decisions (resolved in the 13 Dec build)

1. **Mic: cards + hold-to-project shipped together with opt-in mic** —
   hold fallback was in Phase 0 from the start, mic amplitude landed with it.
2. **Threshold visibility: shown at reveal** (buyer card + meter marker).
3. **Deck: curated first, generated Phase 3** — shipped with curated as the
   default and fallback; generated lots are opt-in per session in the panel.
4. **Landing default: 3-lot arcade run**; practice is `?mode=solo&practice=1`.
