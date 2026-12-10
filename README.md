# plotwist

**Sell me this lamp.** One seller has 30 seconds. Everyone else taps **I'd buy it**
when they're convinced. Watch the first sale land while the seller is still talking.

[**Official London Builder Day entry**](https://supabase.com/builderday/city/london/p/sell-me-this-lamp-by-plotwist)

[Try the solo sample](https://sneldao.github.io/plotwist/) ·
[Host on a big screen](https://sneldao.github.io/plotwist/?mode=sell&host=1) ·
[Join as a buyer](https://sneldao.github.io/plotwist/?mode=sell&join=1)

1. **Host:** Open the projector link. Invite a volunteer to pitch the pictured lamp.
2. **Buyers:** Scan the projector QR, or enter its room code. One tap per seller; no money changes hands.
3. **Seller:** Start talking when the host starts the clock. No phone or physical prop needed.
4. **Next seller:** At zero, the host advances the pitch. Buyers stay on the same link.

**What makes the counter live:** Supabase Anonymous Auth gives each buyer a
browser identity. Postgres checks the deadline and records one receipt per
buyer per pitch; Realtime delivers the change to the projector. A second tap
doesn't make a second sale.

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
npm run dev    # vite dev server
npm run lint   # biome lint over src/
npm run build  # vite production build
```

The homepage sample runs locally; its counter never includes real buyers.
It needs no keys. Live rooms need a Supabase URL and publishable
key at build time; players join anonymously.
