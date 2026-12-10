# plotwist

Tell a story. The audience changes the channel.

plotwist is a local-first skeleton for an interactive story game. Right now it
is only a fresh scaffold — no gameplay, styles, or schemas yet.

Builder Day format: the room votes decide the top three, who pitch to the
judges for the city winner.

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

No login, cloud account, or API keys are required to run.
