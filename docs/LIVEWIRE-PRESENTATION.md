# Livewire presentation research

**Status: Stagehand first pass implemented locally; live camera validation
is still missing.** This note preserves the research and design reasoning that
corrected the first spike: the public board exposed a cramped instrument
panel, raw engineering errors, camera controls, replay controls, a progress
meter, and frequent state text. That made Livewire feel bolted on and made
camera setup feel disconnected from starting the pitch.

## Implementation status — 2026-12-11

Implemented in the local working tree:

- a Stagehand overlay sequence: host setup → seller consent → camera framing →
  ready/start → live pitch → pitch receipt;
- operator key entry separated from the seller consent moment;
- a framing scene with mirrored preview, head-and-shoulders outline, actionable
  signal copy, camera-off escape and scripted-replay labelling;
- the pitch-start action inside the same flow, calling the real sales-stage
  start action rather than a separate unrelated button ritual;
- overlay disappearance during the live pitch, a one-shot centre-screen
  **ON AIR** slam and a smaller persistent mast tally;
- a compact public Livewire scoreboard under the buyer QR: warmth, charge or
  dead-air state, voice/smile lights and secret-progress pips;
- secret cards rendered near the lamp only when unlocked, with no permanent
  locked-card inventory;
- dead-air cooling/dimming rather than the original fast strobing treatment;
- public error containment: people see “Livewire unavailable — classic mode
  continues,” while raw diagnostics sit behind a host details disclosure;
- a pitch receipt with peak warmth, dead-air count, longest dead-air stretch
  and secrets unlocked;
- SmartSpectra host-arrival-time ordering, measurement timestamps retained as
  diagnostic metadata, receipt statistics in the reducer, and Presage endpoint
  prewarming through the Electron host bridge.

Still missing or unproven:

- no real-camera validation-matrix entries are recorded yet;
- the network prewarm and host-arrival-time fixes are code/test evidence, not
  yet evidence of a successful live SmartSpectra capture;
- frame rate in normal lighting still needs measurement before trusting the
  talking/expression matrix;
- the receipt does not yet include time to first secret, signal-loss
  interruptions, buyer verdict or explainable coaching notes;
- the structured reducer event timeline described in the main Livewire
  contract is still not implemented;
- this first pass has test/build evidence only in the recorded working tree;
  no fresh browser/device visual review is documented here.

## What the first spike got wrong

1. **Program output and backstage controls are mixed.** The projector is the
   show, but it also displays host controls, diagnostics, replay mode, and
   consent setup. In broadcast terms, program output and the control room are
   occupying the same frame.
2. **Operator setup and seller consent are mixed.** The API key is host/operator
   configuration. It should not be part of the seller's consent moment.
3. **There are two disconnected start rituals.** The host must find “Arm
   Livewire camera” in the right column, then “Start 30-second pitch” at the
   bottom left. The UI does not teach the required order.
4. **Continuous signals are presented as noisy text.** Talking / pause /
   waiting / starting / degraded can change faster than a person can read.
   Text should mark milestones or required actions, not mirror every input.
5. **Raw errors are public.** `Livewire time cannot move backwards` is an
   engineering diagnostic, not show copy. Publicly it should be a static,
   honest fallback such as “Livewire unavailable — classic mode continues.”
6. **The warmth meter duplicates the lamp.** If the lamp is the game object,
   the lamp should be the primary instrument. Numeric warmth belongs in debug,
   replay evidence, or a post-pitch receipt.
7. **The locked card is permanent clutter.** Secrets should have consequence
   when they appear. A permanently visible locked placeholder reads like UI
   inventory rather than theatre.
8. **Dead-air flicker is too literal.** A 700 ms stepped flash is visually
   noisy and potentially uncomfortable. Dead air can be dimming, cooling, or
   a single power sag without strobing.
9. **The video preview has the wrong lifetime.** A mirror is useful while
   framing the seller. During the pitch it becomes distracting, privacy-
   sensitive, and spatially cramped.

## Useful outside patterns

- **SmartSpectra's own validation contract:** validation hints are meant to be
  shown directly when input is not good enough; `OK` means “say nothing.” This
  supports a silence-by-default design rather than a persistent status feed.
- **Calm Summit:** uses a consent screen, then a head-and-shoulders framing
  guide, then the game. Its clearest lesson is that camera setup is a separate
  scene with a beginning and end, not a permanent sidebar.
- **Quiet Current:** holds the artwork until validation, stability, freshness,
  and a real calibration window are trustworthy. It does not animate a fake or
  unknown state just to appear responsive.
- **Broadcast tally/confidence-monitor practice:** performers need a small,
  rehearsed cue — on air, next, or problem. A confidence monitor should answer
  “where am I, what is next, how much time is left,” not duplicate the public
  program feed or expose production diagnostics.
- **Game-show UX examples:** strong formats separate the public set/state from
  role-specific widgets. The audience sees consequence; the contestant sees a
  cue; the operator sees control. Confusion rises when those roles share one
  undifferentiated panel.
- **Motion/UI craft:** continuous values should move continuously and quietly;
  discrete controls need immediate press feedback; transitions should be
  interruptible and exact. Constant motion or rapidly changing labels train
  people to ignore the state they are supposed to trust.

## Presentation options considered

| Option | What it means | Strengths | Weaknesses | Verdict |
| --- | --- | --- | --- | --- |
| **Stagehand flow** | A guided pre-pitch overlay sequences setup, seller consent, framing, and start. During the pitch the overlay disappears and the lamp/cards carry the signal. | Fixes ordering, consent, framing, clutter, and public/private separation without needing another device. | Requires a real state machine and layout work. | **Recommended** |
| **Broadcast tally strip** | A thin always-visible strip shows camera state, ON AIR, and perhaps warmth. | Simple, legible, easy to implement. | Still feels like instrumentation; can become another noisy status bar. | Useful as a small subset; the live phase also needs a legible scoreboard |
| **Split confidence monitor** | Projector stays clean; seller/host see a separate cue surface on another window/device. | Best role separation; fits the future OpenUI role architecture. | More setup complexity; harder judge path; easy to desynchronise. | Strong later direction, not first fix |
| **Pure ambient theatre** | No panel at all; only lamp, room color, cards, and sound communicate Livewire. | Most viral and least cluttered. | Poor accessibility/debugging; hard to correct framing; too opaque when signal degrades. | Use during pitch, but not during setup |
| **Current control panel refined** | Keep the right-column panel but polish copy, spacing, and controls. | Lowest effort. | Does not solve role mixing, disjointed flow, preview lifetime, or public diagnostics. | Reject as the main direction |

## Recommended direction: Stagehand

Treat Livewire as a small show-calling sequence, not a permanent dashboard.

### 1. Classic board by default

When Livewire is off, the board looks almost exactly like classic plotwist.
No locked-card placeholder, no warmth number, no replay button, and no camera
copy competing with the buyer QR. A single host control may say **Livewire
setup** before the show, but it is visually subordinate.

### 2. Host setup is separate from seller consent

Operator configuration happens once, before inviting the seller:

- SmartSpectra API key entry or existing local configuration;
- network/camera readiness check;
- telemetry/privacy confirmation;
- replay mode tucked behind an explicit host/testing section.

This is not part of the seller consent copy. The seller should never be asked
to understand or look at an API key field.

### 3. Seller check is a large, deliberate scene

After a seller agrees to try Livewire, show a full-width or full-screen
**Seller check** overlay:

- mirrored camera preview inside a head-and-shoulders outline;
- “Face this screen” / “stand here” positioning copy;
- SmartSpectra validation hint only when actionable;
- plain-language consent and a clear accept/decline action;
- a visible camera-off/privacy escape.

The camera does not start before consent. When consent is accepted and framing
is valid for a short sustained window, the same primary-action location becomes
**Start 30-second pitch**. This creates one continuous ritual instead of two
unrelated buttons.

### 4. During the pitch, the lamp is the interface

Once the clock starts:

- hide the preview, controls, API key, and verbose validation text;
- let lamp brightness/color/glow carry ambient warmth, but do not make it the
  only feedback channel — it is too subtle while performing;
- keep the buyer QR visible and use the empty space beneath it for a compact
  Livewire scoreboard: large warmth, charge/dead-air state, voice and smile
  lights, and secret progress. These are game-state statistics, not raw
  physiological telemetry;
- use dead-air dimming/cooling rather than strobing;
- reveal secret cards only when unlocked, near the lamp or as a centered show
  card rather than inside a cramped sidebar;
- make the phase transition positive and impossible to miss: a one-shot
  center-screen **ON AIR** slam when the clock starts, settling into a small
  persistent tally light in the mast for the rest of the pitch;
- keep additional camera cues tiny and reserved for persistent camera-loss
  states;
- show no message for ordinary OK input.

If signal degrades persistently, the lamp freezes honestly and a small static
cue says what the seller can do: “Face the screen.” If Livewire fails, one
static fallback line is enough: “Livewire off — classic mode continues.” Raw
diagnostics belong in a host console or log, not the projector.

### 5. After the pitch, show a receipt

The post-pitch receipt is where detail belongs:

- peak warmth;
- dead-air count and longest stretch;
- time to first secret;
- Bright Idea reached or not;
- signal interruptions;
- buyer verdict.

This creates the sales-practice hook without turning the live performance into
a telemetry dashboard.

## State and copy rules

- One primary action at a time, in a stable screen location.
- `OK` is silent; only actionable validation produces copy.
- Do not render raw exception messages in the public interface.
- Debounce transient talking/pause labels; better yet, do not show them during
  the pitch at all.
- Continuous signal → continuous lamp motion. Discrete milestone → discrete
  card/text. Never use rapidly changing text for a continuous signal.
- A state change must be announced by a positive cue. Do not rely on a panel
  disappearing to mean “you are live”; disappearance is absence, not direction.
- No strobing. Dead air should cool, dim, or sag. Any flicker must be rare,
  slow, and reduced-motion aware.
- Replay is a host/test mode and must be visibly but quietly labelled
  `REPLAY`; it is never a peer of the seller consent path.
- **Stop camera** remains easy to find whenever the camera is armed.

## Implementation prerequisites discovered during research

These correctness issues were behind the visible mess:

1. **Reducer time base — fixed in code, not yet live-validated.** SmartSpectra
   metric timestamps are acquisition timestamps and can predate a reducer
   reset by processing latency. The adapter now uses host arrival time
   (`callbacks.now()`) for game-time ordering and keeps the measurement
   timestamp only as diagnostic latency metadata.
2. **Cold network start — mitigation implemented, not yet live-validated.**
   The valid-key live attempt reached the camera but failed usage verification
   with `NETWORK_ERROR` / status 0, a known cold-TLS failure pattern. The
   Electron host now exposes a Presage endpoint prewarm bridge and the adapter
   calls it before `sdk.start()`. A real capture still needs to prove whether
   this resolves the failure.
3. **Frame timing — still open.** The earlier Electron log showed camera
   timestamp gaps before the network terminal error. After a successful live
   start, validate whether frames sustain the expected rate in normal lighting
   before trusting any talking/expression matrix entries.

## Remaining implementation order

1. Run a real Electron/SmartSpectra capture and record whether prewarm,
   entitlement validation, frame rate and host-arrival-time ordering hold up.
2. Fill the talking/expression validation matrix at the actual pitch distance
   before presenting Livewire as validated live evidence.
3. Extend the deterministic reducer toward the structured event timeline in
   the main Livewire contract instead of relying only on summary statistics.
4. Enrich the post-pitch receipt with time to first secret, signal-loss
   interruptions, buyer verdict and explainable coaching notes.
5. Do a browser/device visual review of the Stagehand overlay, ON AIR slam,
   scoreboard, cards, reduced-motion behavior and small-screen fallbacks.
6. Only then decide whether Livewire should appear in the Burn the Chat
   submission demo or remain a separate Presage-focused mode.

