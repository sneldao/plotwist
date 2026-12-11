# plotwist

**Sell me this lamp.** One seller has 30 seconds. Everyone else taps **I'd buy it**
when they're convinced. Watch the first sale land while the seller is still talking.

**Livewire mode** is the in-progress Presage SmartSpectra Round Two direction:
the consenting seller's live talking and expression signals keep the lamp lit,
drain it during dead air, and unlock secret selling points. The design,
privacy contract, validation gates and implementation plan are in
[docs/LIVEWIRE.md](docs/LIVEWIRE.md). Pulse/HRV displays and AI sales coaching
are explicitly deferred behind the scope conditions documented there. Classic
plotwist remains playable without a camera.

[Try the single-device mystery-item rehearsal](https://sneldao.github.io/plotwist/?mode=sell&rehearse=1).
It is separate from OpenUI Showrunner twist voting and has no backend or
multiplayer state. See [the playtest plan](docs/PLOT-TWIST.md).

**Burn the Chat direction** is the in-progress OpenUI buildathon concept:
plotwist becomes an AI showrunner whose single generated program drives the
projector, seller cue, audience twist vote, buyer action and verdict. The
synchronized room build is available at `?mode=showrunner`: the host generates
a ShowScript, opens the projector/seller surfaces, and audience phones join by
QR. Generated programs persist per pitch; twist votes, the deadline and the
purchase ledger synchronize through Supabase. The older single-device renderer
spike remains at `?mode=showrunner&spike=1`. Livewire camera telemetry is not
yet wired into multiplayer rooms; the spike's telemetry is scripted reducer
replay evidence only. The prize strategy, architecture, implementation
evidence, milestones and validation gates are in
[docs/BURN-THE-CHAT.md](docs/BURN-THE-CHAT.md). The camera remains optional:
neither layer depends on the other.

[**Official London Builder Day entry**](https://supabase.com/builderday/city/london/p/sell-me-this-lamp-by-plotwist)

[Try the solo sample](https://sneldao.github.io/plotwist/) ·
[Host on a big screen](https://sneldao.github.io/plotwist/?mode=sell&host=1) ·
[Join as a buyer](https://sneldao.github.io/plotwist/?mode=sell&join=1) ·
[AI showrunner room](https://sneldao.github.io/plotwist/?mode=showrunner)

1. **Host:** Open the projector link. Invite a volunteer to pitch the pictured lamp.
2. **Buyers:** Scan the projector QR, or enter its room code. One tap per seller; no money changes hands.
3. **Seller:** Start talking when the host starts the clock. No phone or physical prop needed.
4. **Next seller:** At zero, the host advances the pitch. Buyers stay on the same link.

**What makes the counter live:** Supabase Anonymous Auth gives each buyer a
browser identity. Postgres checks the deadline and records one receipt per
buyer per pitch; Realtime delivers the change to the projector. A second tap
doesn't make a second sale.

### AI showrunner rooms

1. **Host:** Open the [showrunner entry](https://sneldao.github.io/plotwist/?mode=showrunner), choose **Host a showrunner room**, then keep the host console private.
2. **Projector:** Use the host console's **Open projector view** link on the big screen. Audience members never need that link.
3. **Buyers/voters:** Scan the host console QR. Phones first choose a twist, then show the generated buy action after the twist reveal.
4. **Each seller:** Generate a show while the pitch is ready, then start the clock. After advancing to the next seller, generate again; automatic pregeneration is not built yet.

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
npm run dev:host  # vite plus the Electron Livewire host
npm run start:host # production build plus the Electron Livewire host
npm test          # node:test suites, including the Livewire reducer
npm run lint      # biome lint over src/
npm run build     # vite production build
npm run generate:showrunner  # regenerate the OpenUI library spec/prompt
npm run validate:showrunner  # parse and contract-check the fixture with the real OpenUI parser
npm run evaluate:showrunner -- --count 20  # requires local NEBIUS_API_KEY or THESYS_API_KEY
```

The homepage sample runs locally; its counter never includes real buyers.
It needs no keys. Live rooms need a Supabase URL and publishable
key at build time; players join anonymously. Livewire also needs a
SmartSpectra API key entered into the host consent card. For local
development only it may be supplied as `VITE_SMARTSPECTRA_API_KEY`; because
Vite embeds `VITE_*` values in the client bundle, never use that variable in a
public or production build. When running the Electron host from local files,
set `VITE_PLOTWIST_PUBLIC_URL` at build time so buyer QR codes point at the
public web deployment rather than `file://`.
