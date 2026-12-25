# Agent notes

## Verification

- `npm test` — node:test suites
- `npm run lint` — Biome over `src/`
- `npm run build` — Vite production build
- `npm run validate:showrunner` — validates the fixture with the real OpenUI parser plus game-contract checks
- `npm run validate:livewire` — checks the deterministic Livewire reducer/stream matrix
- `npm run evidence:livewire` — regenerates `docs/evidence/livewire-validation-matrix.*`
- `deno check supabase/functions/showrunner/index.ts` — Edge Function typecheck

## Sales rehearsal

- `?mode=sell&rehearse=1` is the single-device mystery-lot/buyer-reveal rehearsal. It uses a local curated deck, no backend, no QR, no camera and one practice buy after the reveal.
- Do not confuse this plot-twist rehearsal with OpenUI showrunner twist voting; they are separate product experiments.

## Showrunner / OpenUI

- Multiplayer showrunner entry: `?mode=showrunner`; local single-device spike: `?mode=showrunner&spike=1`.
- After changing `src/showrunner/library.jsx`, run `npm run generate:showrunner` to regenerate `supabase/functions/showrunner/openui.spec.json` and `system-prompt.ts`.
- `npm run evaluate:showrunner -- --count 20` is the real generation validity/latency gate; it requires a local `NEBIUS_API_KEY` or `THESYS_API_KEY` and must not print or commit either key. Nebius is preferred when both are present.
- `NEBIUS_API_KEY` and `THESYS_API_KEY` are server-only. Never prefix them with `VITE_` or put them in the browser bundle.
- `MONID_API_KEY` is also server-only (showrunner Edge Function). When set, each ShowScript generation is preceded by a cached (10 min; 60 s on failure) Monid Google Trends fetch (`litescrape /google/trends`, ~$0.00015/call) injected into the prompt as "Live trending topics"; failures degrade to no trends. `MONID_TRENDS_GEO` overrides the default `US` region. Response header `x-monid-trends` reports how many topics were injected.
- Real deployed generation and Supabase room synchronization are proven through Nebius Token Factory plus the sales-room RPCs. Next-show pregeneration is built (host-local stream during the pitch, auto-arm on the next ready pitch; see `src/showrunner/pregen.js`) and the curated fixture can be armed as an explicitly labelled demo show — never present it as live generation. Keep docs precise about remaining limitations: no Livewire camera telemetry in OpenUI showrunner rooms, no five-person physical playtest yet, and seller cues are visually role-hidden rather than cheat-proof because the full ShowScript is delivered to room members.
- Single-player mode: `?mode=solo` (`src/solo/`, design in `docs/SINGLE-PLAYER.md`) — simulated-buyer game with a pure reducer (`machine.js`), curated deck (`deck.js`), optional local mic amplitude and hold-to-project fallback at parity; no transcription, recording or upload. Optional generated lots (`generated-lot.js`) reuse the showrunner generation pipeline: buyer-theme brief (≤280 chars) → validated ShowScript → adapted lot via `queueLot`, badged GENERATED with the curated deck as labelled fallback. Daily lot (`daily.js`, `?mode=solo&daily=1`) is deterministic per UTC date from the curated deck. The telemetry bridge (`telemetry.js`) accepts Livewire-shaped replay/external samples for voice + warmth bonus; replay is scripted evidence, not camera evidence. The spike (`&spike=1`) and sales rehearsal (`?mode=sell&rehearse=1`) are separate surfaces, not the solo game.

## Livewire / SmartSpectra

- Livewire is optional performance instrumentation, not a medical/vitals dashboard.
- Talking and expression are the core signals. Pulse is only delayed experimental garnish; breathing/HRV do not fit the 30-second pitch.
- Never infer or display stress, nervousness, honesty, attraction or health.
- The classic sales board now has a Stagehand first pass: host setup → seller consent → framing/ready → live pitch → receipt. Live camera capture requires the Electron host; scripted replay remains available but is not live evidence.
- The SmartSpectra reducer input uses host arrival time for game ordering; measurement timestamps are diagnostic latency metadata only.
- `npm run dev:host` starts Vite plus the Electron host; `npm run start:host` builds and starts the production Electron host.

## GitHub push

The active keychain account may be `udirobert`, which cannot push to `sneldao/plotwist`. Use the existing `sneldao` GitHub CLI credential per command without changing git config:

```sh
git -c credential.helper= -c credential.helper='!f() { echo username=sneldao; echo "password=$(gh auth token --user sneldao)"; }; f' push origin main
```

## Fiber submission freeze

`fiber-paid-applause` is a live Fiber hackathon judge-review branch. Do not push, force-push, delete or rewrite it until results/admin review are complete and the user explicitly approves. As of 2026-12-19 the submitted GitHub head is `72fe216666405a521ae78de333fe367230b481fb`; the local rewritten housekeeping branch `96deab331e3ebe1ccec8d067ec8e6fa9385d5be3` must not replace it.

The rewritten local history is not pushed. Because GitHub still references the pre-purge history through the submission branch and old `main`, avoid ordinary `git fetch`/`git pull` unless intentionally inspecting or restoring that archive; fetching can re-download the old video objects. Revisit remote cleanup only after the Fiber results/review are complete.
