# Agent notes

## Verification

- `npm test` — node:test suites
- `npm run lint` — Biome over `src/`
- `npm run build` — Vite production build
- `npm run validate:showrunner` — validates the fixture with the real OpenUI parser plus game-contract checks
- `deno check supabase/functions/showrunner/index.ts` — Edge Function typecheck

## Showrunner / OpenUI

- Local spike route: `?mode=showrunner`.
- After changing `src/showrunner/library.jsx`, run `npm run generate:showrunner` to regenerate `supabase/functions/showrunner/openui.spec.json` and `system-prompt.ts`.
- `npm run evaluate:showrunner -- --count 20` is the real generation validity/latency gate; it requires a local `NEBIUS_API_KEY` or `THESYS_API_KEY` and must not print or commit either key. Nebius is preferred when both are present.
- `NEBIUS_API_KEY` and `THESYS_API_KEY` are server-only. Never prefix them with `VITE_` or put them in the browser bundle.
- Real deployed generation is proven through Nebius Token Factory, but Supabase room synchronization is not; keep docs precise about single-device generated proof versus multiplayer evidence.

## Livewire / SmartSpectra

- Livewire is optional performance instrumentation, not a medical/vitals dashboard.
- Talking and expression are the core signals. Pulse is only delayed experimental garnish; breathing/HRV do not fit the 30-second pitch.
- Never infer or display stress, nervousness, honesty, attraction or health.
- `npm run dev:host` starts Vite plus the Electron host; `npm run start:host` builds and starts the production Electron host.

## GitHub push

The active keychain account may be `udirobert`, which cannot push to `sneldao/plotwist`. Use the existing `sneldao` GitHub CLI credential per command without changing git config:

```sh
git -c credential.helper= -c credential.helper='!f() { echo username=sneldao; echo "password=$(gh auth token --user sneldao)"; }; f' push origin main
```
