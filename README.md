# plotwist

**Sell me this lamp.** One seller has 30 seconds. Everyone else taps **I'd buy it**
when they're convinced. Watch the first sale land while the seller is still talking.

[Host on the projector](https://sneldao.github.io/plotwist/?mode=sell&host=1) ·
[Join as a buyer](https://sneldao.github.io/plotwist/?mode=sell&join=1)

1. **Host:** Open the projector link. Invite a volunteer to pitch the pictured lamp.
2. **Buyers:** Scan the projector QR, or enter its room code. One tap per seller; no money changes hands.
3. **Seller:** Start talking when the host starts the clock. No phone or physical prop needed.
4. **Next seller:** At zero, the host advances the pitch. Buyers stay on the same link.

### Original channel game

[Try the channel demo](https://sneldao.github.io/plotwist/) ·
[Host a News/Wildlife room](https://sneldao.github.io/plotwist/?host=1)

- `/` — solo demo: cut the channel yourself, or enter the 8-character
  room code from the host screen to join (`?join=1` opens the code form).
- `/?host=1` — create a live room as host (URL becomes `/?host=CODE`).
- `/?room=CODE` — join a room as audience and vote (lowercase works too).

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

The solo preview needs no keys. Live rooms need a Supabase URL and publishable
key at build time; players join anonymously.
