# Livewire mode — SmartSpectra direction

**Status: first live-camera proof captured; deterministic reducer/stream
validation matrix passing 10/10; live-camera quantitative capture instrumentation
added but physical capture matrix still outstanding.** Real SmartSpectra capture
has driven the sales board. This document is the design and evidence contract
for turning plotwist into a Round Two Presage SmartSpectra entry. Public copy
must distinguish deterministic reducer evidence, captured proof, and the
remaining unmeasured real-camera cases.

## Premise

**Sell me this lamp — the lamp is listening.**

One seller has 30 seconds to pitch the lamp. In Livewire mode the host camera
watches that consenting seller's performance and the lamp becomes part of the
game:

- While the seller is talking, the filament stays alive.
- Dead air dims the lamp and drains its warmth.
- A sustained warm expression charges the lamp.
- Warmth and unlocks score only while the 30-second pitch is live; arming early
  is for framing and signal checks, not pre-charging the lamp.
- Warmth thresholds unlock secret selling points the seller can use.
- A fully charged lamp triggers the once-per-pitch **Bright Idea** moment.

Buyers still decide for themselves when to tap **I'd buy it**. SmartSpectra
changes the pitch environment and unlocks material; it does not measure health,
infer worth, or decide the sale.

Livewire is **performance instrumentation**, not a vitals dashboard. The
design should give the performer powers rather than expose them. Talking,
expression, dead air and signal quality are the core vocabulary because they
are immediate and legible in a 30-second pitch. Pulse is at most explicit,
consented, confidence-gated visual garnish after separate validation;
breathing and HRV do not fit this round because their measurement windows and
motion/talking constraints conflict with the pitch format.

## Why this is the integration

The camera signal is not a chart beside the game. It controls visible,
consequential game state:

| Live signal | Immediate game effect | Deeper effect |
| --- | --- | --- |
| Talking | filament stays lit | silence timer resets |
| Silence | lamp dims after a short grace window | warmth drains |
| Happy/warm expression | warmth charges while pitching | secret cards unlock |
| Poor framing/lighting/low frame rate | framing overlay says what is wrong | classic mode remains available |

Pulse, HRV, and breathing rate are intentionally **not** required for the first
spike. They are slow to stabilize in a moving, talking 30-second performance.
Face/talking/expression signals are faster and easier to validate honestly.
Additional vitals may be layered in only after they have their own evidence.

## Scope fence: vitals and sales coaching

Livewire can feel like performance telemetry without becoming a health product
or a broad sales-training platform. Keep that boundary explicit.

### Physiological vitals caveat

A small pulse/breathing strip may be interesting theatre, but it is not evidence
of nerves, confidence, stress, or sales skill. Do not make pulse, HRV, breathing,
or any derived "stress" reading part of the core mechanic. Reconsider a secondary
physiology display only when all of these are true:

1. the talking/expression validation matrix has real passing entries;
2. a separate validation matrix covers that vital at the actual pitch distance,
   while the seller talks, smiles, moves, and faces a room rather than sitting still;
3. latency, dropout rate, frame rate, and false/unstable readings are recorded;
4. the UI labels the value as a live estimate rather than a diagnosis or trait;
5. the value does not unlock cards, affect Bright Idea, rank sellers, or decide
   the outcome until its failure modes are measured;
6. the privacy copy explains exactly what is processed and what remains local.

If those conditions are not met, show performance telemetry instead: talking,
pause/dead-air state, smile/happy-expression confidence, warmth, unlocks, and
signal quality. Those are direct game inputs and are much easier to present
honestly.

### Sales-practice direction

The party format is a legitimate foundation for sales practice: time pressure,
audience feedback, improvisation, and repeated pitches are already there. The
first practice feature is a local, deterministic **post-pitch receipt**, not an
AI persona. The current first pass already reports peak warmth, dead-air count,
longest dead-air stretch and secrets unlocked. The fuller receipt should add:

- time to first secret card;
- whether Bright Idea was reached;
- signal-loss/framing interruptions;
- buyer verdict or sales outcome;
- two or three explainable coaching notes derived from those facts.

The reducer does **not** yet emit the desired structured local event timeline —
for example `pitchStarted`, `deadAirStarted`, `deadAirEnded`,
`warmthThresholdReached`, `cardUnlocked`, `brightIdeaUnlocked`, `signalLost`,
`signalRecovered`, and `pitchClosed`. That timeline is useful without audio,
transcription, or a network service, and it is the right input if a later coach
is ever added.

### AI coaching boundary

AI objection roleplay, speech transcription, generated buyer personas,
persistent coaching history, and LLM feedback are **out of scope for the Round
Two submission**. They add cost, latency, privacy surface, prompt/evaluation
work, and another product loop before the core camera mechanic is proven.

Revisit AI only after the core game is validated, packaged, and demoable, and
then as a clearly separate optional mode. Any such mode must disclose exactly
what audio/text leaves the host, where it is processed, whether it is retained,
and how it is deleted. It must never be required for the judge path, and it
must not receive camera frames, landmarks, or physiological time series.

## Consent and privacy contract

Livewire mode is opt-in for each seller and never required to play classic
plotwist. Advancing to a new seller disarms the camera/replay source; the next
seller must actively opt in again rather than inheriting a running camera.

Before the camera starts, the host must show the seller a plain-language
consent card:

- the camera is used only while Livewire is armed or the pitch is live;
- video is processed locally on the host machine by the SmartSpectra SDK;
- no video, image, face landmarks, or physiological time series are uploaded
  or stored by plotwist;
- only derived game state — for example lamp warmth, dead-air state, or an
  unlocked card — is used by the game;
- SmartSpectra telemetry is disabled in the plotwist integration;
- the SDK still contacts Presage for API-key/subscription validation;
- declining the camera leaves the original game fully playable.

If derived game state is ever synchronized to other devices, it must be coarse
state such as `warmth=0..100` or `bonusUnlocked=true`, never raw measurements.
The public submission must repeat this disclosure and include retention,
deletion, SDK telemetry, and optional AI-service use.

## Architecture

```text
SmartSpectra camera/runtime (Electron host)
  -> normalized face events: talking, expression score, validity, timestamp
  -> deterministic Livewire reducer
  -> host-only game state: warmth, dead air, card unlocks, fallback state
  -> sales board UI

Buyer remote (ordinary browser)
  -> unchanged purchase intent flow
```

The reducer must be pure JavaScript and testable without a camera. The camera
adapter owns SmartSpectra lifecycle; the UI consumes snapshots rather than
reading SDK objects directly. That keeps the winning logic testable with
recorded or scripted fixtures.

### Boundary with the OpenUI showrunner

Livewire must remain independent of the Burn the Chat/OpenUI layer. The
showrunner works without a camera; Livewire works without OpenUI. When both
are present, the OpenUI-generated `PerformanceTelemetry` component consumes
this reducer's coarse snapshots and presents them inside the generated stage
interface. Livewire still owns capture, consent, signal normalization and
warmth/unlock logic. OpenUI owns presentation and generated action wiring.
Neither layer may bypass the other's consent or fallback contract.

### Host shell

The static web game remains the fallback and buyer client. Livewire requires
an Electron host because the Node SmartSpectra SDK runs on the host machine.
The Electron shell should load the same sales host UI, with these constraints:

- SmartSpectra SDK 3.5.0 pinned;
- `enableTelemetry: false`;
- camera permission limited to the bundled/local host page;
- explicit shutdown of the SDK before window teardown;
- no SmartSpectra API key committed;
- replay/fixture mode clearly labelled and visually distinct from live capture;
- the custom Electron preload chains the SmartSpectra preload and exposes only
  the plotwist host bridge needed for Presage network prewarming and encrypted
  local key storage/deletion;
- context isolation remains enabled and Node integration remains disabled in
  the renderer;
- `sandbox: false` is a documented exception (13 Dec audit): the SmartSpectra
  preload does `require("@smartspectra/node-sdk/preload")`, which sandboxed
  preloads cannot load. Compensating controls in `electron/main.cjs`: window
  opens denied, navigation restricted to local URLs, camera permission only
  for local origins.

## Presentation direction

Research and design synthesis live in
[docs/LIVEWIRE-PRESENTATION.md](LIVEWIRE-PRESENTATION.md). The first
**Stagehand** pass is now implemented locally: a guided host-setup →
seller-consent → framing → pitch-start sequence, followed by an in-pitch
presentation where the overlay disappears and the lamp, compact scoreboard and
secret cards carry the signal. A post-pitch receipt exists, but it is still a
summary-statistics receipt rather than the full event-timeline/coaching receipt
described above.

## Validation gate

The concept survives only if the first controlled tests are good enough.
Measure at the actual host distance, in ordinary room light, while the seller
performs naturally. Record inputs and outcomes; do not tune by vibes.

Initial target matrix:

| Case | Pass target |
| --- | --- |
| Continuous talking | talking state present within 1 s for at least 90% of samples |
| Two-second natural pause | does **not** immediately trigger dead air before the grace window |
| Five-second deliberate silence | dead air triggers within 1 s of the configured threshold |
| Neutral speech | little or no warmth charge |
| Sustained genuine smile while talking | visible warmth charge within 2 s |
| Ordinary blinking/reading/head movement | no Bright Idea unlock by itself |
| Face leaves frame | input freezes or enters lost-signal state; warmth is not fabricated |
| Low light / poor framing | validation message names the problem and classic mode remains available |
| Armed before pitch | seller framing/voice state may update, but warmth and unlocks remain frozen |
| Pitch ends or seller advances | scoring pauses; advancing seller disarms the source for renewed consent |

For every metric used, record:

- observed latency;
- false activation rate;
- dropout behavior;
- frame rate reaching the SDK;
- whether confidence/stability fields exist and how they behave;
- the exact SDK payload path used by the adapter.

Add reducer tests using scripted event streams before tuning visuals. Add a
recorded metrics-only replay fixture once the payload shape is proven.

**25 Dec reducer/stream contract update:** the deterministic half of this
matrix now exists and passes 10/10 scenarios. The reducer is causal: the
interval leading up to a newly arrived sample is scored under the previous
talking/expression state, then the new sample applies forward. Signal loss or
degradation clears the active-charge edge instead of leaving a stale lamp
state. The generated artifact is
[docs/evidence/livewire-validation-matrix.md](evidence/livewire-validation-matrix.md)
([JSON](evidence/livewire-validation-matrix.json)); regenerate it with
`npm run evidence:livewire` or check it with `npm run validate:livewire`. It
covers continuous warm talking, neutral speech, a two-second natural pause,
five-second silence, smiling without speech, one-channel packet dropout,
stale input after the face leaves frame, degraded framing/low light,
pre-pitch arming, and pitch-end receipt freeze. These are synthetic reducer
inputs, not camera evidence; they prove the game contract, not SmartSpectra's
real-world recognition quality.

Live evidence capture is now instrumented in the Electron host. Run:

```sh
npm run dev:host -- --livewire-lab --livewire-scenario=five-second-silence
```

The **Copy evidence JSON** action appears in the framing and receipt flows.
It copies a metrics-only object containing timestamps, coarse talking state,
happy-expression confidence, validation events, snapshot outcomes, latency
and gap statistics. It contains no video, audio, images, landmarks, vitals,
seller identity, or persistent performance history, and nothing is written to
disk automatically. Save the pasted JSON, then summarize it with:

```sh
node scripts/analyze-livewire-evidence.mjs capture.json --out=analysis.md
```

## 23 Dec real-camera observations

First successful evidence, all on the Electron host with SmartSpectra SDK 3.5.0
and telemetry disabled:

- The Presage key validated, camera opened at 1280×720, validation reached the
  steady/ok state, and face metrics arrived while the seller performed.
- A reducer defect was found and fixed: SmartSpectra packets often contain only
  one face channel, so absent talking/expression channels must be omitted rather
  than written as `null` over the last measured state. Regression coverage is in
  `tests/livewire-normalize.test.js`.
- The first saved proof recording is
  `media/livewire-validation/livewire-validation-20261223-151156.mp4` (local,
  ignored by git). It shows consent, live camera PiP, warmth change, dead air,
  and a receipt with peak warmth 27, one dead-air stretch of 3.6 seconds, and
  0/3 secrets. `media/livewire-validation/livewire-proof-edit.mp4` is the short
  edit prepared from that capture.
- A later native-screen-recorded run reached the receipt with peak warmth 67,
  zero dead-air stretches, and 2/3 secrets unlocked. The in-app receipt values
  were observed directly; locate or export the user's native recording before
  treating it as an archival artifact.
- The first recording exposed two presentation defects now fixed: the replay
  placeholder could remain visible over live preview because author CSS
  overrode the `hidden` attribute, and the live PiP default position overlapped
  the secret-card/instruction zone. The PiP now defaults to the top corner,
  is smaller, and can be dragged/snapped between corners.
- Screen capture itself can depress camera throughput. CDP/screencast recording
  at Retina scale caused low-frame-rate validation and timestamp-gap failures;
  forcing the Electron host to device scale factor 1 and using native OS screen
  recording were the workarounds. Do not use scripted replay as a substitute
  for live evidence.

Still unmeasured against real camera input: exact talking-sample coverage,
measurement latency distribution, dropout statistics, false activation rate,
small-screen behavior, Bright Idea unlock, and a physical multi-person room
test. The reducer contract is now measured deterministically and the host can
export the missing live metrics; the remaining work is to run the labelled
capture protocol with a consenting seller. The proof is sufficient to continue
the entry; it is not yet the complete live-camera validation matrix.

## Implementation milestones

1. **Reducer spike — implemented:** pure Livewire state machine, thresholds,
   decay, unlocks, lost-signal behavior, receipt statistics and node:test
   coverage.
2. **Host shell — implemented, first live capture proven:** Electron loads the
   sales host board; SmartSpectra starts only after consent; replay mode can
   drive the same reducer; host-arrival-time ordering and Presage prewarm are
   implemented. The API key is stored through operating-system encryption and
   can be deleted from the setup sheet.
3. **Stagehand presentation — first pass implemented:** setup/consent/framing
   overlay, compact live scoreboard, ON AIR transition, unlocked secret cards,
   dead-air dimming and summary receipt. Browser/device visual review is still
   needed.
4. **Signal proof — first pass captured, instrumentation strengthened:** one
   edited proof video and one higher-scoring observed run exist. The
   deterministic validation matrix now passes 10/10 reducer/stream scenarios,
   and the host has an explicit metrics-only evidence export/analysis path.
   Real-camera quantitative captures remain the remaining evidence gap.
5. **Game feel — partial:** lamp warmth, dimming, secret-card reveal and Bright
   Idea state exist; reduced-motion and small-screen behavior need fresh visual
   review.
6. **Judge path:** simple setup, public instructions, replay fallback, demo
   video showing camera status and live cause/effect in one take.

## Non-goals for the first version

- no diagnosis, stress score, confidence score, or health claim;
- no pulse/HRV requirement;
- no seller ranking by physiology;
- no hidden recording;
- no camera requirement for buyers;
- no AI objection roleplay, transcription, generated personas, or persistent
  coaching history in the submission;
- no use of simulated data presented as live evidence.
