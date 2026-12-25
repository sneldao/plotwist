# Presage SmartSpectra Round Two submission kit

**Status: submitted / published 23 Dec 2026.** Deadline: **27 Dec 2026,
11:59 PM PST**. Category entered: **Best Game or Interactive Experience** plus
overall consideration. Published post: <https://dev.to/papajams/plotwist-livewire-a-30-second-sales-game-where-the-lamp-listens-52m>. Demo video:
<https://youtu.be/IJEPNabFWSE>. Do not publish a second DEV entry; only the first one counts.

## Evidence assets

- Short proof edit prepared locally:
  `media/livewire-validation/livewire-proof-edit.mp4` (49 seconds, ignored by git).
- Source capture retained locally:
  `media/livewire-validation/livewire-validation-20261223-151156.mp4`.
- Contact-sheet review artifact:
  `media/livewire-validation/livewire-proof-edit-contact.jpg` (local only).
- Public repository: <https://github.com/sneldao/plotwist>
- Published DEV post: <https://dev.to/papajams/plotwist-livewire-a-30-second-sales-game-where-the-lamp-listens-52m>
- Unlisted demo video: <https://youtu.be/IJEPNabFWSE>
- Classic public web game: <https://sneldao.github.io/plotwist/>
  (Livewire itself requires the local Electron host and a SmartSpectra key.)

The proof edit shows explicit consent, live camera picture-in-picture, talking
and expression state changing warmth, dead-air handling, and the post-pitch
receipt. It is trimmed to remove lighting/framing troubleshooting. The unedited
capture remains local evidence; do not describe the edit as an uncut take.

## DEV post draft

**Title:** plotwist Livewire — a 30-second sales game where the lamp listens

**Tags:** `presagechallenge`, `gamedev`, `webdev`, `electron`

---

### What I Built

plotwist Livewire is a camera-aware party game built around a simple performance
constraint: **you have 30 seconds to sell the lamp, and the lamp is listening.**

A consenting seller stands in front of the host camera. SmartSpectra detects
whether they are talking and measures warm/happy facial expression. Those live
signals do not decide whether the seller is good, honest, healthy, nervous or
worth buying from. They drive the theatrical object on screen:

- keep talking and the filament stays alive;
- stop too long and dead air dims the lamp;
- talk with a warm expression and the lamp charges;
- warmth thresholds unlock secret selling points the seller can use;
- the post-pitch receipt reports peak warmth, dead-air stretches and unlocked
  secrets.

The result is a game/interactive performance surface rather than a wellness
dashboard: the camera signal changes what happens on screen immediately and in
a way the performer can understand.

The larger plotwist game is a sales pitch party game. Livewire is optional.
Classic plotwist remains fully playable without a camera, Electron or a
SmartSpectra key.

### Demo

**Video:** [HOST THE EDITED PROOF VIDEO AND EMBED IT HERE]

The video is trimmed for length. It shows:

1. the seller consent gate before the camera starts;
2. live camera picture-in-picture during the pitch;
3. talking/expression state changing lamp warmth;
4. dead-air handling;
5. the deterministic post-pitch receipt.

Classic game demo: <https://sneldao.github.io/plotwist/>

Public hosting is optional for this contest and the Livewire judge path is the
local Electron host described below.

### Code Repository

<https://github.com/sneldao/plotwist>

Relevant implementation files:

- `src/livewire/smartspectra.js` — SmartSpectra renderer integration and
  normalization boundary;
- `src/livewire/machine.js` — deterministic warmth/dead-air/unlock reducer;
- `src/livewire/panel.js` — consent, framing, camera PiP and receipt flow;
- `src/stage/sales.js` — visible sales-board effects;
- `electron/main.cjs` / `electron/preload.cjs` — local host, permission
  restrictions and encrypted key storage;
- `tests/livewire-normalize.test.js` and `tests/livewire.test.js` — reducer and
  normalization coverage.

### How I Used SmartSpectra

The Electron host uses `@smartspectra/node-sdk` 3.5.0. The app requests the
SmartSpectra face bundle because talking and expression are part of that bundle.
plotwist consumes only:

- talking detection;
- happy/warm expression confidence;
- validation/framing state.

Pulse, breathing rate and HRV are not requested or used. Landmarks and blinking
data produced by the SDK face bundle are not used by the game, are not stored by
plotwist, and are not synchronized to other players.

The reducer uses host arrival time for game ordering. Measurement timestamps
are retained only as diagnostic latency metadata. Scripted replay exists for
interface rehearsal, is visibly labelled as replay, and is not presented as live
SmartSpectra evidence.

### Judge Setup / How To Test

Requirements:

- Node.js 22.12+;
- a SmartSpectra API key;
- a camera;
- macOS/Linux/Windows machine capable of running Electron.

```sh
git clone https://github.com/sneldao/plotwist.git
cd plotwist
npm ci
npm run dev:host
```

In the Electron window:

1. open the sales host board;
2. choose **Livewire setup**;
3. enter a SmartSpectra key;
4. read the seller consent sheet and continue;
5. frame the seller until SmartSpectra reports the signal is ready;
6. start the 30-second pitch;
7. watch warmth, VOICE/SMILE, secret unlocks and the final receipt.

The key is stored only in the Electron host's operating-system-encrypted local
storage. Use **Forget key** in Livewire setup to delete it. No key is committed
or required for the classic web game.

### Prize Categories

- **Best Game or Interactive Experience** — live human signals directly change
  the state of a 30-second performance game.
- The entry is also submitted for overall consideration. It is not submitted as
  a wellbeing or accessibility product and makes no medical, diagnostic,
  stress, honesty or health claim.

### Consent and Data Handling

- **Explicit consent:** Livewire never starts the camera automatically. The
  host flow shows a seller-consent sheet before capture, and classic mode is
  always available.
- **Local processing:** SmartSpectra performs metric computation on the host
  computer. plotwist does not record camera video, does not upload camera
  video, and does not save images, face landmarks, talking/expression time
  series, pulse, breathing or HRV data.
- **What the game uses:** only coarse game state — talking true/false,
  happy-expression confidence, validation/framing state, warmth, dead air and
  unlocks. Buyers do not need a camera.
- **No hidden monitoring:** the live camera picture-in-picture and camera-off
  control make capture visible while Livewire is active. Each seller goes
  through the consent flow; advancing seller disarms the source.
- **SDK network use:** the SmartSpectra SDK contacts Presage to validate the
  API key/subscription and usage entitlement. plotwist sets
  `enableTelemetry: false` and does not call `requestInsight`. No optional AI
  service, transcription service or LLM coaching feature is used in this
  submission. Presage states that telemetry reports do not include raw frames
  or measured vitals; plotwist disables them regardless. I have not
  independently audited Presage's network traffic.
- **API-key retention/deletion:** the key is stored in OS-encrypted Electron
  user-data storage so the host does not need it re-entered every run. It can
  be deleted with **Forget key**. It is not written to git, the static web
  bundle, Supabase or any remote plotwist service.
- **Evidence export is explicit:** optional operator lab mode can copy a
  metrics-only JSON evidence report (timestamps, coarse talking/expression
  metadata, validation events, latency/gap statistics and game outcomes). It
  contains no video, audio, images, landmarks, vitals, seller identity or
  performance history, and nothing is written to disk automatically.
- **Derived game-state retention:** pitch receipts are transient UI state in
  this submission. plotwist does not save a seller performance history.
- **Scope:** performance instrumentation only. The app does not diagnose,
  treat, infer stress or honesty, make medical decisions, or support covert
  monitoring.

### Known Limits

- The video proof is a trimmed edit, not represented as an uncut capture.
- The deterministic reducer/stream validation matrix now passes 10/10
  scenarios (`npm run validate:livewire`; artifact in `docs/evidence/`). It is
  synthetic game-contract evidence, not camera evidence.
- Exact real-camera talking-sample coverage, measurement latency distribution,
  dropout rate and false activation rate still need labelled physical captures
  with a consenting seller. The Electron host now has the metrics-only export
  and analysis path needed to produce those measurements.
- Livewire has not yet been tested with a full physical audience.
- Screen recording can compete with camera throughput on a small laptop; using
  native OS recording or a lower device scale factor is recommended when making
  a demo.

---

## Publication record

- [x] SmartSpectra validation, secure key storage, PiP, normalization and
      documentation changes are public on `sneldao/plotwist` `main` via
      fast-forward commit `7857f4fb16363683d826ca4ab7de69496e15da89` (remote
      history was not rewritten).
- [x] The public repo shows the current README setup instructions.
- [x] `livewire-proof-edit.mp4` was uploaded as an unlisted YouTube video:
      <https://youtu.be/IJEPNabFWSE>. YouTube checks completed with no issues.
- [x] The exact live DEV template was opened in ego-browser and the post uses
      its required sections.
- [x] The post carries `devchallenge`, `presagechallenge`, `electron` and
      `gamedev`; required `#presagechallenge` is present.
- [x] A 1000×420 cover image was uploaded and the article was rewritten to be
      more concise/visual/relatable ("campfire for a sales pitch").
- [x] AI disclosure is set to **Fully Autonomous** because the article text was
      agent-generated with user direction rather than human-drafted.
- [x] Published once at 23 Dec 2026 16:59:48:
      <https://dev.to/papajams/plotwist-livewire-a-30-second-sales-game-where-the-lamp-listens-52m>
- [x] Public verification: page HTTP 200; HTML contains the YouTube embed id,
      `presagechallenge`, and the campfire framing.
