# plotwist — progress log

Append-only. Each lane owns its files; B owns shared files and integration.

## 2026-12-10 — Agent C: audience remote done

`src/remote/` is complete and verified:

- `index.js` — `mountRemote(root, show)` implementing the handoff contract:
  `show.subscribe(render)` + `show.vote(channel)`. Join / vote / reveal phases,
  one-tap vote acknowledged only after the promise resolves, haptic tap,
  `aria-pressed` + `aria-live` status, no names, no percentages, no builder
  instructions. Refresh restore via `myVote` (live) with a localStorage
  fallback keyed by `roundId`. Re-tap switches the pick while voting is open
  (matches the ballot-upsert rule in `docs/supabase.md`). Winning cues:
  NEWS → “PRESS: shout a question.” / WILDLIFE → “FIELD CREW: make jungle
  noises.”, plus a personal “you called it / play along” line and a
  no-rescan note.
- `qr.js` — `renderJoinQr(el, joinUrlOrSnapshot)` for Agent A to place on
  stage (room code + scannable SVG + join link; quiet placeholder when the
  room isn't ready). Zero npm deps: the generator is vendored.
- `vendor-qrcode.js` — vendored qrcode-generator (MIT, Kazuhiko Arase),
  file-level `biome-ignore-all` so `npm run lint` stays green.
- `remote.css` — mobile-first, dark-room-friendly, 6.5rem touch targets,
  `prefers-reduced-motion` respected.
- `demo.js` — `createDemoShow()` in-memory stand-in (join → vote → reveal,
  `openVote`/`reveal`/`replay`) for pre-Supabase playtests.

Verified: `npm run lint` clean, `npm run build` passes (149ms).

Still open (needs B/live): wire `mountRemote` into the app shell
(B's lane: `src/main.js`), two-device check (two phones vote, host-only
close, same result everywhere), cold playtest on mobile data.

## 2026-12-10 — Daytona: CLI connected, hands off the running box

- `daytona` CLI v2.9.0 is configured and working (OIDC, `api.daytona.com`).
  Dashboard also reachable via ego-browser (login session good).
- One sandbox in this project context: `mise-remote2`
  (`sbx_W5cs3v6QH82XojiQaxFjou-us-east-ash-1`, node22 image, Node v22.23.5,
  running). It is **in active use by another agent (mise work)** — probed
  read-only (`node --version`, home listing), nothing installed, stopped or
  changed there.
- Dashboard shows more sandboxes under Personal with $0.00 spend (trial);
  five are Started including an 8vCPU/32GB GPU box — stop/pause whatever is
  idle before real billing starts.
- Decision stands: edit + `vite dev` stay on the Mac (tiny app, nothing to
  gain remotely); Daytona is for heavy jobs via CLI/API (`sandbox exec`,
  snapshots per stack, volumes for caches, secrets in Daytona Secrets).
  No plotwist checkout exists in `mise-remote2`; if we need remote muscle,
  spin a fresh `node-22` sandbox rather than borrowing the occupied one.
