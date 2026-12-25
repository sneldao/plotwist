# plotwist

**Sell me this lamp.** One seller has 30 seconds. Everyone else taps **I'd buy it**
when they're convinced. Watch the first sale land while the seller is still talking.

**Livewire mode** is the Presage SmartSpectra Round Two direction: the
consenting seller's live talking and expression signals keep the lamp lit,
drain it during dead air, and unlock secret selling points. The first real
camera proof now exists; the design, privacy contract, remaining validation
gates and implementation plan are in [docs/LIVEWIRE.md](docs/LIVEWIRE.md).
Pulse/HRV displays and AI sales coaching are explicitly deferred behind the
scope conditions documented there. Classic plotwist remains playable without
a camera. The Round Two submission post is published at
[DEV](https://dev.to/papajams/plotwist-livewire-a-30-second-sales-game-where-the-lamp-listens-52m).

The [mystery-item and buyer-reveal plan](docs/PLOT-TWIST.md) covers the next
version of the sales game. Try the single-device rehearsal at
`?mode=sell&rehearse=1`. It is separate from OpenUI showrunner twist voting and
currently has no backend or multiplayer state. The [single-player
mode](docs/SINGLE-PLAYER.md) at `?mode=solo` is the solo game built from
these surfaces — a simulated buyer with an explainable conviction model,
tactic cards plus optional voice energy (or hold-to-project), practice
receipts and 3-lot arcade runs, with opt-in live-generated lots (validated
ShowScripts adapted to solo lots, curated deck as labelled fallback), a
deterministic daily lot (`?mode=solo&daily=1`) and an optional Livewire-shaped
telemetry bridge (scripted replay or `plotwist:telemetry` events; warmth
bonus, never camera evidence unless a host supplies it). Local gameplay: no
camera or accounts; generated lots use the same Supabase Edge Function as
showrunner rooms.

**Burn the Chat direction** is the in-progress OpenUI buildathon concept:
plotwist becomes an AI showrunner whose single generated program drives the
projector, seller cue, audience twist vote, buyer action and verdict. The
synchronized room build is available at `?mode=showrunner`: the host generates
a ShowScript, opens the projector/seller surfaces, and audience phones join by
QR. Generated programs persist per pitch; twist votes, the deadline and the
purchase ledger synchronize through Supabase. The older single-device renderer
spike remains at `?mode=showrunner&spike=1`. OpenUI showrunner rooms do not
consume Livewire camera telemetry yet. The classic sales board has a separate
Stagehand first pass, while generated rooms still use offline or scripted
reducer state. The prize strategy, architecture, implementation
evidence, milestones and validation gates are in
[docs/BURN-THE-CHAT.md](docs/BURN-THE-CHAT.md). The camera remains optional:
neither layer depends on the other.

[**Official London Builder Day entry**](https://supabase.com/builderday/city/london/p/sell-me-this-lamp-by-plotwist)

[Try the solo sample](https://sneldao.github.io/plotwist/) ·
[Host on a big screen](https://sneldao.github.io/plotwist/?mode=sell&host=1) ·
[Join as a buyer](https://sneldao.github.io/plotwist/?mode=sell&join=1) ·
[AI showrunner room](https://sneldao.github.io/plotwist/?mode=showrunner)

1. **Host:** Open the projector link. Invite a volunteer to pitch the pictured lamp.
2. **Buyers:** Scan the projector QR, or enter its room code. One free conviction tap per seller; paid applause is optional and testnet-only.
3. **Seller:** Start talking when the host starts the clock. No phone or physical prop needed.
4. **Next seller:** At zero, the host advances the pitch. Buyers stay on the same link.

**What makes the counter live:** Supabase Anonymous Auth gives each buyer a
browser identity. Postgres checks the deadline and records one receipt per
buyer per pitch; Realtime delivers the change to the projector. A second tap
doesn't make a second sale.

### Fiber paid applause (testnet)

Sales rooms can now optionally expose a paid applause action backed by the
Nervos Fiber Network. The free **I'd buy it** signal remains separate: a paid
invoice never creates a sale and an unpaid tap never counts as applause. When
the host runs the Electron shell with a local Fiber node, audience members can
request a 0.01 testnet CKB invoice, pay it in a compatible wallet, and see the
projector applause meter update only after the host node observes the invoice
as paid. Fiber RPC stays on localhost in the Electron main process; Supabase
coordinates room state and receipts but is not the payment verifier. See
[docs/FIBER-PAID-ACTIONS.md](docs/FIBER-PAID-ACTIONS.md) and the payment
evidence in [docs/FIBER-SPIKE.md](docs/FIBER-SPIKE.md).

### AI showrunner rooms

1. **Host:** Open the [showrunner entry](https://sneldao.github.io/plotwist/?mode=showrunner), choose **Host a showrunner room**, then keep the host console private.
2. **Projector:** Use the host console's **Open projector view** link on the big screen. Audience members never need that link; the projector displays a ready-phase join QR and hides offline camera telemetry.
3. **Buyers/voters:** Scan the projector (or host console) QR. Phones first choose a twist, then show the generated buy action after the twist reveal.
4. **Each seller:** Generate a show while the pitch is ready, then start the clock. During the pitch, the next show can pre-generate in the background (auto after the twist reveal) and arms automatically for the next seller; a curated demo show can also be armed offline-safe and is labelled as a demo fixture, never as live generation.

### Original channel game

The bare `/` URL is now the sales front door. The News/Wildlife game lives
behind its own routes:

- `/?mode=channels` — [solo channel demo](https://sneldao.github.io/plotwist/?mode=channels)
- `/?mode=channels&join=1` — enter a channel room code by hand
- `/?mode=channels&host=1` — [host a News/Wildlife room](https://sneldao.github.io/plotwist/?mode=channels&host=1)
- `/?room=CODE` (and `?host=CODE`) — old links still join and restore their
  original channel rooms. Sales rooms always share buyer links containing `mode=sell`.

See the [build handoff](docs/BUILDER-DAY.md), [live verification log](docs/PROGRESS.md)
and [Supabase setup](docs/supabase.md). At Builder Day the room votes decide the
top three, who pitch to the judges for the city winner.

The Mindcase contest assessment is in [docs/BREAK-THE-FEED.md](docs/BREAK-THE-FEED.md).

## Prerequisites

- Node.js 22.12+ (Vite 8 requirement)
- [Gitleaks](https://github.com/gitleaks/gitleaks) (`brew install gitleaks`)

## Setup

```sh
npm ci
npm run hooks:install   # point git at .githooks/ (gitleaks + lint pre-commit)
```

## Commands

```sh
npm run dev       # vite dev server
npm run dev:host  # vite plus the Electron Livewire/Fiber host
npm run start:host # production build plus the Electron Livewire/Fiber host
npm test          # node:test suites, including the Livewire reducer
npm run lint      # biome lint over src/
npm run build     # vite production build
npm run generate:showrunner  # regenerate the OpenUI library spec/prompt
npm run validate:showrunner  # parse and contract-check the fixture with the real OpenUI parser
npm run validate:livewire    # check the deterministic Livewire validation matrix
npm run evidence:livewire    # regenerate docs/evidence/livewire-validation-matrix.*
npm run evaluate:showrunner -- --count 20  # requires local NEBIUS_API_KEY or THESYS_API_KEY
```

The homepage sample runs locally; its counter never includes real buyers.
It needs no keys. Live rooms need a Supabase URL and publishable
key at build time; players join anonymously. Livewire also needs a
SmartSpectra API key entered in host setup before seller consent. The Electron
host stores it in the operating system's encrypted local storage and the
Livewire setup sheet includes a **Forget key** action. The key is never committed
and must not be placed in a `VITE_*` variable or public build. For evidence
capture, `npm run dev:host -- --livewire-lab --livewire-scenario=<label>` adds an
explicit **Copy evidence JSON** action; the export is metrics-only and is never
written to disk automatically. When running the Electron host from local files,
set `VITE_PLOTWIST_PUBLIC_URL` at build time so buyer QR codes point at the
public web deployment rather than `file://`.
