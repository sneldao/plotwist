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

## 2026-12-10 — Agent B: live backend + browser round verified

Hosted project: org `snel`, project `plotwist`, region eu-west-2 —
<https://supabase.com/dashboard/project/tuuovvoleibwwmlpownk>. Billing
dashboard shows Free Plan (no upgrade made).

Verified against the live project (SDK + real browsers):

- Two independent anonymous auth identities (host + audience).
- Private Storage upload works; an outside-room read is denied and a room
  member downloads identical bytes.
- Vote change News → Wildlife recorded as one ballot (upsert rule).
- Audience calling the `reveal` Edge Function gets 403; the host reveal
  succeeds — `pt_act` does the real authorization.
- Authenticated audience received the exact winning row over Postgres
  Realtime without polling.
- Replay keeps the same room code and starts a fresh round.
- Realtime nuance found: an SDK-only check can miss a websocket event that
  lands between `SUBSCRIBED` and the database stream being ready — the show
  client now also refreshes on the Realtime `system` "postgres … ok"
  message, with the existing poll as fallback.

Browser round (two isolated Chrome profiles on the Vite dev server,
`localhost` host vs `127.0.0.1` audience — no physical phone):

- `/?host=1` created a room and rewrote the URL to `/?host=CODE`; one
  stage-provided photo picker visible in the lobby.
- `/?room=CODE` joined; channel buttons disabled until the host opened
  voting, then enabled on both screens.
- Audience WILDLIFE tap acknowledged ("Your pick — tap the other to
  switch"); host "CLOSE VOTE & REVEAL" flipped both screens: stage showed
  "Fig. 01: the common desk mug", phone showed "FIELD CREW: make jungle
  noises." + "You called it." Reloading the phone kept the cue and pick.
- "PLAY AGAIN" kept the same room code; the phone returned to the lobby
  without rescanning.

Still open: no public frontend URL; no physical-phone or off-WiFi run;
cold playtest on mobile data.

## 2026-12-10 — Agent C: live round re-verified (NEWS path) + remote polish

Second independent browser round against the same live project (Vite dev,
projector + phone tabs, room `C6E500BC` — left in the DB as a test artifact):

- `/?host=1` → room created, URL rewritten to `/?host=CODE`; stage shows
  STANDBY + room code + `renderJoinQr` output (scannable SVG, code, link).
- Phone `/?room=CODE` joins; buttons disabled until the host opens voting.
- OPEN VOTING enables both screens; NEWS tap → “Vote landed — look back
  up. 👀”, NEWS marked `aria-pressed`, switch hint on the pick.
- CLOSE VOTE & REVEAL: projector → CH 01 NEWS “LOCAL MUG REFUSES TO
  COMMENT” + “Be the anchor. Interview the mug.”; phone → “PRESS: shout a
  question.” + “You called it. 🎉” + no-rescan note.
- Phone refresh during reveal restores the cue via live `myVote`; PLAY AGAIN
  keeps the room code, phone returns to lobby without rescanning.
- `npm run lint` clean, `npm run build` passes, show tests 5/5.

Polish (lane-local, `src/remote/remote.css` only): subtle rise-in on the
reveal cue and a soft press-pop on the picked channel, both disabled under
`prefers-reduced-motion`. No copy or flow changes — the round already reads
well: join teaches the gesture, vote is one tap, reveal tells the phone
user their job in one line.

Still open: public frontend URL (needs a host pick + authorization — not
deployed); physical-phone and off-WiFi cold playtest; submit.

## 2026-12-10 — Delight package: agreed plan (in-person hackathon bar)

A room with a projector and forty phones wins on spectacle: the room itself
becomes the interface. No accounts, no camera, no new infra, no third
channel. Package, in priority order:

1. **Channel-slam cut (A, stage):** on reveal, ~0.5s of TV static then slam
   into the winner — scanline/cathode grade for NEWS, film-grain/vignette
   for WILDLIFE. Reads from the back row with the sound off; makes the
   result an event, not a screen update.
2. **Phones as room lighting (C, remote — taking it on):** on the winning
   cue, every phone screen glows the channel color with a haptic thump
   (WakeLock + bright overlay, two lines each). The audience IS the light
   show in a dark room.
3. **TV-left-on homepage (A, preview):** solo preview auto-cycles
   NEWS → static → WILDLIFE → static. The whole concept lands in ten
   seconds with zero interaction — this is what judges and walk-ups see.

Stretch, if the clock allows: WebAudio stingers with zero assets (news
jingle blips vs jungle-drum noise sweep — no files to ship); press-and-hold
to vote with rising tone + fill meter (C, taking it on — tactile, fewer
accidental taps, photographs well at forty phones); branded test-card idle
state for the projector (A); role-specific haptic signatures — shutter
double-buzz for PRESS, long growl for FIELD CREW (C, taking it on).

Explicitly out: shake-to-vote (iOS motion permission = door friction), vote
percentages (kills the reveal), new channels, anything needing accounts or
camera.

## 2026-12-10 — Agent C: remote delight half shipped + verified live

Implemented entirely in `src/remote/` (no shared files touched):

- **Hold-to-vote:** press-and-hold ~550ms with a fill meter, rising charge
  tone and a ready tick; release to lock in. Quick taps no longer vote
  (verified: tap → `aria-pressed=false`, 800ms hold → vote locked in).
  Keyboard (Space/Enter hold) works the same; native click-through is
  swallowed; long-press context menu suppressed; screen-reader hold hint
  included.
- **Phones-as-lighting:** reveal paints a channel-tinted screen glow overlay
  (verified in DOM: `pw-glow-wildlife`), plus WakeLock so screens stay up
  for the show (requested on first gesture, re-acquired on foreground).
- **Role signatures:** shutter double-buzz + three-blip jingle for NEWS;
  long growl buzz + descending sweep for WILDLIFE. Lock-in gets a soft
  two-tone confirm. All WebAudio, zero assets, everything guarded.
- Copy retuned for the gesture (“VOTE NOW — HOLD A CHANNEL”, “Press, hold,
  release…”); reveal cue gets a gentle rise-in, disabled under
  `prefers-reduced-motion`.

Verified live (room `8FB9BFD7`, WILDLIFE path — both reveal branches now
proven across rounds): `lint` clean, `build` passes, show tests 5/5, dev
server stopped afterward.

A's half remains: channel-slam cut, auto-cycling TV-left-on preview,
test-card idle state. Suggested: A pairs the slam timing to the remote's
reveal beat (~0.5s static, then cut) so projector + room glow land together.

## 2026-12-10 — Public HTTPS: GitHub Pages live round verified

Site: <https://sneldao.github.io/plotwist/> (GitHub Pages, repo
`sneldao/plotwist`, static Vite build with `--base=./`).

Verified on the public origin with two isolated Chrome profiles — desktop
host + mobile-emulated (iPhone 14) audience, one new live room:

- Homepage loads anonymously; preview renders and the manual
  Wildlife → News cut works.
- "HOST A ROOM" created a room; URL stayed `/plotwist/?host=CODE`; the
  join anchor read `https://sneldao.github.io/plotwist/?room=CODE` and a
  QR SVG was present on stage.
- Audience joined via that link; buttons stayed disabled until the host
  opened voting, then enabled on both screens (Realtime).
- WILDLIFE vote saved and acknowledged ("Your pick — tap the other to
  switch").
- Host "CLOSE VOTE & REVEAL" flipped both screens: stage showed
  "Fig. 01: the common desk mug", the phone showed "FIELD CREW: make
  jungle noises." Reloading the phone kept the cue and pick.
- "PLAY AGAIN" kept the same room code; the audience returned to the
  lobby without rescanning.
- `favicon.svg` serves on the public path; all assets load under
  `/plotwist/`.

Limits: browser emulation only — no physical phone, no mobile-data run.

## 2026-12-10 — Launch Week 16 recon: what Supabase is hyping, and what it means for us

Researched via Tavily (public sources) on submission day.

**Launch Week 16 is live this week (Dec 7–11); the theme is AI agents.**

- Day 1 (Dec 7): Storage Versioning, public alpha — an undo button for files.
- Day 2 (Dec 8): Scoped access for Supabase MCP — scope an agent to chosen
  projects, keep it within the connector's role, confirm destructive SQL.
  Supabase is explicitly warning about prompt injection.
- Day 4 (Dec 10): Supabase CLI v3 with agentic debugging; Connected Logs
  (trace one request or user across logs with a coding agent).
- Backdrop (AWS re:Invent, Dec 3): ~60% of new Supabase databases are now
  provisioned by AI agents; LinkedIn post claims growth from 1,500/week to
  1M+ databases per week.

**Builder Day rules checked against plotwist** (supabase.com/builderday/rules):

- Requires at least one of Database, Auth, Storage, Edge Functions,
  Realtime. plotwist uses all five — a pitch line, not just compliance.
- Public repo, readable: ours is public.
- Submit before minute 90 on the city page; submitting does not stop you
  building.
- Judging heuristics: something people want to show a friend, actually
  works, understandable in a few seconds. Voters decide from a short
  preview — "a project that explains itself does better than a bigger one
  that does not."
- Pitch round: top 3 get 3 minutes on the big screen, use the live
  project, no slides needed. Judges pick the city winner.

**Actions taken from the recon:**

- Pitch should name all five Supabase features in the first 30 seconds and
  lean on the live Realtime demo (the room voting is the show).
- README first screen and the solo preview (`/`) are the voter storefront:
  one glance must say "audience votes, story changes."
- Verify the London city page submission (repo link + live URL) well
  before minute 90.

## 2026-12-10 — Social recon (Monid free social API): trends and what they mean for plotwist

Ran Monid CLI (provider `sft`, free tier: 50 calls/hour, 200/day shared
across instagram/youtube/tiktok/x/reddit/linkedin; 300/day across all sft
endpoints) over TikTok, Reddit and YouTube. Note: Reddit search requires
every keyword to match a post, so keep queries to one or two words.

**What the data says (past week):**

- TikTok "supabase": small, builder-centric audience. Supabase's own
  Launch Week Day 1 video: 3,080 views, 208 likes; everything else under
  ~250 views.
- TikTok "vibe coding": biggest hit 8.1K views — an Indonesian video on
  20,656 vibe-coded apps leaking data. Security anxiety is the one
  vibe-coding theme that travels; most posts sit under 1K views.
- Reddit "supabase" this week: dominated by security anxiety ("Is
  supabase database hackable?", "Security review of pre-launch app", RLS
  leak warnings) plus recurring Supabase-vs-alternatives comparison
  threads. Near-zero Builder Day chatter on Reddit.
- YouTube: evergreen tutorials dominate ("Getting Started with Supabase
  Realtime" 6.8K views; "Broadcast from Database" 11K). Realtime has a
  long tail, no viral spike.

**Insights to build and pitch by:**

1. Security is the resonant Supabase theme, and plotwist is clean:
   anonymous auth, RLS-scoped ballots, 403 on unauthorized reveals. Pitch
   line: "a room game where 200 strangers' phones hit your database, and
   the security holds."
2. The audience is in the room, not on the feed. Builder Day votes come
   from people physically present; don't spend submission-hour on social
   posting. The social play is after the event: a 30-second clip of a
   room reacting to the projector beats tutorial-format content in this
   niche.
3. Hooks that work here: a stunt ("I put 200 phones in one room and let
   them change the story") or a promise, not feature framing.
4. Realtime is under-marketed: Supabase's own Realtime videos are old
   with modest views. "Postgres Realtime as a party trick" is an angle
   nobody owns — useful for the global round.

Tool notes: Monid CLI already installed and authenticated
(`monid run -p sft -e /free/tiktok/search -i '{...}'`). Tavily key shared
in chat earlier should be rotated; keep keys out of the repo.

## 2026-12-10 — Audience props, solo demo and room-code entry

The cast reveal (`a8af614`) is on the public [GitHub Pages site](https://sneldao.github.io/plotwist/). NEWS turns the phone into a PRESS microphone flag; WILDLIFE issues a FIELD CREW recorder. Both follow the stored room winner, not the player's pick. On the projector the mug stays in place while the lower-third or specimen label changes. **Pass the mug** starts a fresh round without rescanning.

The homepage is now a hands-on solo demo: **Cut to Wildlife** (and back to News) shows one line for the storyteller and one for the audience without creating a room. A visitor who cannot scan can enter the eight-character room code instead; `?join=1` opens the form, lowercase is accepted, and a bad room link offers another try. The audience gesture is a tap, not the hold described in earlier entries (`4623862`).

Evidence so far: the cast reveal was exercised with browser fixtures, including a voter whose pick lost, late vote completion, replay, and restored reveal. The mug's position and size held across cuts. Both phone roles and directions fit at 320 x 568 and 375 x 667 portrait and 667 x 320 landscape. These checks are not a physical-room playtest.

**Next in the room:** hand a stranger the mug, have two people join from the back row on mobile data, and give no reveal instructions. Note whether they raise the phone and act, keep reading, or ask for help. Try the other channel after passing the mug and refreshing one phone.

## 2026-12-10 — Agent C: reconcile, verify merged remote, fix celebration reseed

The remote lane converged: tap-to-vote (with press-down haptic + error shake), issued prop cards, solo demo, `?join=1` room-code entry, mobile hardening — hold-to-vote from earlier entries is officially superseded, which is the right call for a mixed room. My differentiation pieces survived intact and verified live: phone-glow reveal, role haptics + WebAudio stingers, WakeLock, sound toggle, static-burst phase cuts, shareable invite link (hidden on localhost, live on Pages), winner-themed backdrop.

Two fixes this pass, both in `src/remote/index.js` (only file touched):

- Mid-gesture repaint guard sits before any DOM clearing, so a Realtime broadcast landing mid-vote can never wipe the live buttons (previously it could blank the vote screen). Keyboard focus is also restored to the same channel after rebuilds.
- Celebration glyphs re-seed if a Realtime repaint wipes them inside the ~2.4s window, then stop. Verified: 24 glyphs at +1.2s, zero leftovers at +6.7s.

Verified on the merged tree: tap vote lands, issued card + channel glow render, `lint` clean, `build` passes, show tests 5/5. `makeJoinUrl` already emits absolute URLs, so QR + invite are correct on the Pages site. Uncommitted: this entry + `src/remote/index.js`; stage changes in the tree belong to A; `.perch/` is another agent's scratch.

## 2026-12-10 — Agent C: production verified, playtest runbook, precise gaps for A

Ran the whole show against the live Pages site (room `94BAA4D1`): homepage solo preview loads, host creates a room, QR carries the absolute public URL, phone joins with invite button + sound toggle, tap vote saves, synchronized reveal (stage `Fig. 01`, phone `FIELD CREW` issued card + wildlife glow). The online path a stranger takes works end to end — no fixes needed from this lane.

New: `docs/PLAYTEST.md` — a 15-minute stranger-proof room script (borrowed mug, back-row mobile-data joins, no instructions, forced refresh, volunteer host) with a ten-line report-back format. This is the highest-value item left and it needs a human body, not an agent.

Precise gaps for A (verified absent in `src/stage/`): channel-slam cut (static burst into the winner), auto-cycling TV-left-on preview, branded test-card idle state. Suggested beat: slam ~0.5s so projector and room glow land together.

Lane hygiene: three agents committing across lanes; my in-flight remote edits were swept into others' commits twice today — harmless both times, but worth a 30-second ownership check before the next push. Uncommitted now: `src/remote/index.js` (guard + reseed fixes), this entry, `docs/PLAYTEST.md`, A's stage work, `.perch/` scratch.

## 2026-12-10 — Agent C: buyer remote built for "Sell me this X" (new brief)

Handoff 95661f0 makes "Sell me this X" the active brief; the News/Wildlife game stays intact. C lane: new additive files only — `src/remote/buyer.js` (exports `mountBuyerRemote(root, show)`) + `src/remote/buyer.css`. Nothing else touched; B's and A's in-flight files (`src/show/sales*.js`, `src/stage/sales.*`, `src/main.js` sales routing) left alone.

What the buyer does (handoff fixture, no local guesses): ready → "You're a buyer. Look up until the pitch starts." Live → one native large "I'd buy it" button (tap or keyboard free). Sending → "Sending…" with the button disabled. Receipt via server snapshot → "Bought! Look up." + soft glow. Failure → "Couldn't send. Tap to retry — you won't buy twice." — never a fake success; retries are safe because `buy()` is idempotent per pitch server-side. Closed → "SOLD n" + "Stay here for the next seller." New `pitchId` re-arms the button without rescanning; `boughtByMe` comes only from the authoritative snapshot, so refresh restores the receipt and never re-sends. Host opening the buyer URL gets a "run the pitch from the projector" hint, no host controls (A's stage owns those).

Deliberate: buyer phones stay silent (haptics only — press buzz, success pattern, error shake); the seller is speaking. WakeLock keeps the screen on; safe-area insets, 16px+ inputs, focus-visible rings, `prefers-reduced-motion` disables flash/shake. Demo mode (`show` nullish) renders the live-phase fixture so A/C can play before the backend lands.

Verified: `lint` clean for both new files (remaining warnings are A's stage files), `vite build` passes, and a 14-assertion fixture run in a real browser page passed: ready copy, live label, native BUTTON, double-tap = 1 `buy()` call, bought screen, next-seller re-arm, fail → retry copy → recovery, closed `SOLD 2`, refresh-restore showing Bought with 0 calls. Compatibility read (no edits): B's `createSalesShow` emits exactly the fixture fields and `bootSales` loads `../remote/buyer.js` → `mountBuyerRemote`, so C is plug-compatible with the live wiring; B also owns the first-checkpoint proof (one tap → `SOLD 0` becomes `SOLD 1` on the projector). Uncommitted: `buyer.js`, `buyer.css`, this entry (plus earlier `index.js` + `PLAYTEST.md`).

## 2026-12-10 — Agent C: visitor-clarity pass (live site is stale + buyer names the prize)

Looked at what a cold visitor actually sees on the public Pages site: the homepage is the old News/Wildlife demo with two unexplained buttons ("Host on a big screen", "Enter a room code"), nothing below the fold, and — worst — `?mode=sell&join=1` renders the OLD channel-game join form while `?mode=sell&room=…` hard-errors "Room not found". Anyone shared a sales link today lands in the wrong game or a dead end: the deploy predates the brief.

C-lane fix, verified: the buyer ready screen now names the prize — "For sale: A lamp for people who hate mornings" in the buy-gold style — so a scanned-in stranger knows what they're buying before the clock starts (lint clean, browser-asserted). Uncommitted: that one-line addition + this entry.

Clarity recommendations, in leverage order: (1) B/human — deploy the current tree; every sales link is broken until then, nothing else matters. (2) A/human — give the homepage one job for cold visitors (what it is in one line, demo auto-plays, room actions labeled "In the room? …"), and decide which game is the front door — two unexplained games is the core confusion. (3) B — after deploy, single dead-end sweep: every shared/entry URL either works or says exactly what to do next. (4) Human — re-run the stranger test on the deployed site, not localhost.

## 2026-12-10 — Sales release shipped

Sales release: projector `b631126`, buyer remote `098fd29`, sales homepage + manual-entry repair `800dea3`. The projector renders ledger counts; a retry by one buyer cannot increase the total. Browser/hosted verification is recorded in docs/supabase.md. Physical-phone/mobile-data check remains in docs/PLAYTEST.md. Existing channel rooms stay available.

Public Pages check, two isolated browser sessions: the homepage sample reached
`SOLD 1` without creating a room. From **Host on a big screen**, the live room
started a separate tally. A second browser opened the projector's buyer link
and tapped **I'd buy it**; the projector showed `SOLD 1` during the pitch and
the dedicated remote showed **Bought! Look up.** Reloading that remote
restored its receipt. This exercised the QR destination, not a physical scan.

## 2026-12-10 — Livewire SmartSpectra direction chosen

Round Two eligibility review selected `plotwist` as the adaptation target:
the repo was first committed inside the entry window, unlike the camera-rich
but pre-window Carol Roulette codebase. The proposed Presage entry is a
signal-driven **Livewire mode** for the lamp pitch: talking keeps the filament
alive, dead air drains warmth, sustained warm expression unlocks secret
selling points, and poor signal honestly falls back to classic play.

`docs/LIVEWIRE.md` now defines the consent/privacy contract, architecture,
validation matrix, and implementation gates. Nothing in that document should
be treated as evidence yet; the next proof is a deterministic reducer plus a
real camera validation spike.

## 2026-12-10 — Burn the Chat showrunner vision chosen

Research on the OpenUI Burn the Chat buildathon selected **Wildcard** as the
primary track and **Hottest Build** as the separate distribution target. The
winning form is not AI-generated product copy: it is an AI showrunner whose
single OpenUI program becomes synchronized role-specific interfaces across
the projector, seller cue, audience phones, host console and verdict.

`docs/BURN-THE-CHAT.md` now defines the Sell the Twist round, constrained
component vocabulary, server-side generation architecture, latency strategy,
visual direction, demo narrative, Hottest Build plan, validation gates and
milestones. The first implementation proof is a role-aware OpenUI renderer
spike plus twenty real Gateway generations. No showrunner code exists yet;
nothing in the document is evidence of a working system.

## 2026-12-11 — Livewire becomes optional showrunner instrumentation

The Burn the Chat and SmartSpectra directions were deliberately aligned
without merging their dependencies. The combined premise is **one prompt
composes the interface; the seller's body animates it**. OpenUI remains the
core Burn the Chat layer and must work without a camera. Livewire remains an
optional Electron-hosted enhancement using talking/expression signals as
performance instrumentation.

The documentation now rejects a broad “live vitals” framing for the pitch:
pulse is delayed and experimental, breathing/HRV do not fit a 30-second
talking performance, and the game must not infer stress, honesty or health.
When both layers are present, generated OpenUI `PerformanceTelemetry`
components should consume coarse Livewire snapshots; when the camera is off,
lost or declined, the show continues without them.

## 2026-12-11 — Livewire reducer, host shell, and replay proof

The first Livewire implementation now exists under `src/livewire/` with a pure
reducer, SmartSpectra Electron adapter, controller, replay source, and sales
board panel. `npm test` covers 22 tests, including charge/drain behavior,
dead-air grace, stale-signal freeze, fatal-error shutdown, replay timing, and
the rule that scoring pauses outside a live pitch.

Electron runtime spike results on this host:

- `window.__smartspectraBridge` is present in the Electron sales host.
- The SDK acquired a camera stream through the documented preload/main IPC path.
- A deliberate invalid API key produced the expected Presage 401/authentication
  error; the adapter treated it as fatal, shut down the camera session, cleared
  the preview, and returned the panel to an honest offline state.
- No valid SmartSpectra key has been used yet, so there are still no real
  talking/expression validation entries.

Replay-mode end-to-end results in the Electron host:

- while the room is ready, the replay is visibly armed but warmth remains at 0;
- when the pitch starts, the scripted replay resets to the beginning of its
  neutral/warm/silence/recovery sequence;
- warm talking charges the lamp and unlocks secret selling points;
- the scripted silence enters dead air after the grace window and drains warmth;
- recovery reaches full charge, reveals all three secrets, and triggers the
  large central **BRIGHT IDEA** state;
- advancing to the next seller resets the board and now disarms the source so
  a new seller does not inherit a running camera.

Two implementation bugs were found and fixed during that proof: replay time is
now based on the wall clock rather than timer count (so browser throttling does
not move time backwards), and replay scripts restart when a pitch resets. These
are replay/host proofs only; they are not live-camera evidence.

## 2026-12-11 — production Electron host and per-seller disarm proof

`npm run build` now succeeds and `electron .` can load the production `dist`
build directly. Vite is configured with relative asset URLs for that file-based
host path. When `VITE_PLOTWIST_PUBLIC_URL` is set at build time, the production
Electron host renders a buyer QR/link such as
`https://sneldao.github.io/plotwist/?mode=sell&room=...` instead of an unusable
`file://` join URL.

Production replay verification in Electron:

- replay armed while ready without charging;
- after the pitch started, warmth charged to 34 and unlocked the first secret;
- the scripted silence entered dead air and drained warmth;
- the pitch reached warmth 100, all three secrets, and Bright Idea;
- advancing to seller 02 reset warmth/cards and disarmed the replay source,
  returning the panel to **Camera optional** rather than inheriting the prior
  seller's input.

This proof exposed and fixed a reset-classification bug: starting a pitch
creates a new pitch id, so pitch-id changes cannot be treated as seller
advances. Seller advances are now keyed by pitch number; only those disarm the
camera/replay source. Replay evidence remains scripted evidence, not live
SmartSpectra evidence.

## 2026-12-11 — OpenUI showrunner renderer spike and generation plumbing

The first Burn the Chat implementation now exists under `src/showrunner/` at
`?mode=showrunner`. It is a React/OpenUI island inside the existing vanilla
Vite shell rather than a full rewrite. One fixture `ShowScript` is rendered by
the official `@openuidev/react-lang` renderer as role-aware projector,
audience-phone, seller-cue and host-console surfaces. Audience output hides
private seller cues; the host console exposes the full program and controls.

The spike is interactive locally: generated `@VoteTwist`, `@StartPitch`,
`@BuyIn` and `@NextSeller` actions mutate a shared store. Browser verification
covered twist selection, pitch start, timed twist reveal, buyer tap, `SOLD 1`,
final count and next-seller reset with an empty console-error list. Twist ids
are schema-driven rather than hard-coded, so generated programs can use ids
other than the fixture's `crime`/`ex`.

`PerformanceTelemetry` now consumes coarse output from the deterministic
Livewire reducer through the existing scripted replay source. In the browser,
the replay fixture drove voice state, lamp charge and dead-air display. This
is important architecture evidence — the generated component is not a separate
hard-coded widget — but it remains scripted replay evidence, not camera or
SmartSpectra evidence.

Generation plumbing also exists:

- `npm run generate:showrunner` serializes the custom component library and
  writes `supabase/functions/showrunner/openui.spec.json` plus a Cloud-style
  OpenUI system prompt, without adding the OpenUI CLI package.
- The schema constrains string lengths, palette choices and lowercase
  hyphenated twist ids. `npm run validate:showrunner` validates the fixture
  with the real OpenUI parser: 9 statements, root `ShowScript`, no errors.
- `supabase/functions/showrunner` is a server-side streaming proxy to OpenUI
  Gateway. It verifies the caller's Supabase session, validates brief/chaos,
  calls a rate-limit RPC, keeps `THESYS_API_KEY` server-side and relays the
  Responses API event stream.
- `supabase/migrations/20261211021500_showrunner_generation_events.sql`
  records rate-limit events with per-user/global ceilings and deliberately
  does not store party briefs.
- The browser client parses Responses SSE events, accumulates output text,
  requires terminal completion and extracts generated twist ids.
- `npm run evaluate:showrunner -- --count 20` is ready for the real go/no-go
  generation batch once `THESYS_API_KEY` is configured. Without the key it
  exits before network use with a clear configuration error.

Verification: `npm test` 32/32 passed; `npm run lint` passed; `npm run build`
passed; `npm run validate:showrunner` passed; `deno check
supabase/functions/showrunner/index.ts` passed; the local edge function
binary answered an unauthenticated request with 401 and OPTIONS with the
expected CORS headers.

Not yet proven or integrated: no real Gateway generation has run because no
`THESYS_API_KEY` is configured; the migration/function are not deployed;
scripts are not persisted to rounds; projector and phones are not yet
synchronized through Supabase; generated actions do not yet touch the real
sales ledger; Livewire telemetry in the spike is scripted replay only.

## 2026-12-11 — public deployment proof and generation-key blocker

The GitHub Pages deployment at `https://sneldao.github.io/plotwist/` now serves
the pushed showrunner spike. Browser verification on the public URL covered the
fixture role surfaces, twist selection, pitch start, timed twist reveal, one
buy, `SOLD 1`, the final count, next-seller reset and scripted Livewire replay
telemetry (`Voice live`, rising lamp charge). Browser console/error capture was
empty. This remains fixture plus scripted-replay evidence, not generated or
camera evidence.

The classic sales game was also verified on the public deployment with two
isolated browser sessions: a host-created room, a buyer joined through the
public room URL, the host started the pitch, the buyer tapped once, and the
host updated to `SOLD 1` with no browser errors.

The showrunner Supabase backend is now deployed: migration
`20261211021500_showrunner_generation_events` is present in the hosted project
and the `showrunner` Edge Function is active. Deployment probes return 401 for
an unauthenticated POST and 200 for OPTIONS with the expected CORS headers.
At that point `THESYS_API_KEY` was not yet set as a function secret, so an
authenticated browser generation failed cleanly with `Function configuration
missing` before rate-limiting or calling OpenUI. The key was subsequently
minted through the OpenUI CLI and set in Supabase, but the next deployed
attempt failed because `openai/gpt-5` required Gateway credits or a supported
native BYOK provider. No successful Gateway generation had run.

## 2026-12-11 — Nebius direct generation proof and strict ShowScript contract

OpenUI Cloud BYOK was inspected in the console: it accepts native OpenAI,
Anthropic and Google Vertex keys only, with no custom OpenAI-compatible base
URL. A funded Nebius Token Factory key therefore cannot be attached as Gateway
BYOK. The showrunner backend now treats Nebius as a direct inference provider
while keeping OpenUI as the generative-UI layer: the model writes OpenUI Lang
against the custom component library, the official renderer renders it, and
local validation enforces the game contract. OpenUI Gateway remains a fallback
when only `THESYS_API_KEY` is configured.

A replacement Nebius key was stored only in gitignored `.env.nebius.local` and
in hosted Supabase secrets. The deployed Edge Function prefers
`NEBIUS_API_KEY` when present, uses
`deepseek-ai/DeepSeek-V4.1-Flash-1017-fast`, disables reasoning for latency,
and otherwise falls back to the existing Thesys key. No inference key was
committed or placed in a `VITE_` variable.

The first direct generation answered with a JSON object rather than OpenUI
Lang because the Cloud-style system prompt is a compact configuration marker
for OpenUI's managed models. `generateSystemPrompt({ cloud: false })` is now
used for direct providers, and the game instructions are passed through
`promptOptions.additionalRules` because direct prompts otherwise ignore the
`instructions` field. Generation actions are now required in the component
schema rather than optional decoration. `src/showrunner/validate.js` applies
the real parser plus game-contract checks: required `@VoteTwist`, `@BuyIn`,
`@StartPitch` and `@NextSeller` steps, matching/distinct twist ids, palette
choices and interface length limits. It accepts valid direct action steps and
`Action([...])` wrappers. `npm run validate:showrunner` and the evaluation
harness use that same inspection path.

Batch evaluation:

```sh
npm run evaluate:showrunner -- --count 20 --out /tmp/plotwist-nebius-eval-final
```

Result: **20/20 strict-valid generated ShowScripts**. First-delta latency:
median 255 ms, mean 397 ms, max 2345 ms. Total latency: median 1148 ms, mean
1300 ms, max 3162 ms. Generated programs were roughly 1.1-1.3k characters and
usually nine statements. Raw outputs remained local under `/tmp`.

The hosted function was redeployed after `NEBIUS_API_KEY`, `NEBIUS_MODEL` and
`NEBIUS_REASONING_EFFORT` were set as Supabase secrets. Deployment probes still
return 401 for an unauthenticated POST and 200 for OPTIONS with the expected
CORS headers. A real browser generation on the public GitHub Pages deployment
then produced **The Hugging Toaster**. In that same public browser session,
the generated twist vote, host start action, timed twist reveal, generated
buyer action, `SOLD 1`, final count and next-seller reset all worked. Text
probes found no parse/runtime error panel and no generation failure message.
This is real generated-program evidence on one device; it is still not
synchronized multiplayer evidence.

Verification after the provider/contract work: `npm test` 39/39 passed,
`npm run lint` passed, `npm run validate:showrunner` passed, `deno check
supabase/functions/showrunner/index.ts` passed and `npm run build` passed.

## 2026-12-11 — generated ShowScripts synchronized through sales rooms

Room integration is now implemented and deployed. Migration
`20261211122000_sales_showrunner.sql` extends `pt_sales_pitches` with the
current pitch's `showscript` plus ordered `twist_ids`, and adds
`pt_sales_twist_votes` as one changeable preference row per member per pitch.
`pt_sales_set_showscript` is host-only, current-pitch-only, size/id-checked
and blocked after the pitch starts. `pt_sales_vote_twist` validates the
generated twist id and closes ten seconds into the thirty-second pitch.
`pt_sales_state` remains member-only, now by explicit membership check in a
security-definer function because it must aggregate twist preferences; it
returns only the caller's own vote/receipt state. The first generated twist
wins ties and is the no-vote fallback. Purchases still use the original
receipt/atomic sold-count ledger.

The frontend route changed shape: `?mode=showrunner` is now a multiplayer
entry and `?mode=showrunner&spike=1` preserves the old single-device spike.
The host console creates/restores a sales room, streams generation locally,
strict-validates the completed program and only then persists it through RPC.
Late joiners render the stored program rather than triggering inference.
Projector, audience, seller and host surfaces render the same program through
different role contexts. Host audience-preview buttons are disabled so the
control room cannot accidentally vote or buy. The browser Supabase client is
now shared between room state and generation auth, removing the multiple
GoTrueClient warning seen during development.

Local production-backend browser proof used isolated host, buyer and
projector sessions. A generated program persisted; a late-joining buyer
rendered it; the buyer's selected twist won the timed reveal; the generated
buyer action locked in; the host reached `SOLD 1`; and the projector showed
no seller cue, audience control or director control. After deployment, the
same class of proof ran on the public GitHub Pages site in room `BBCEE24E`:
the host generated **The Mug That Judges You**, the buyer chose **Now pitch
it to open-plan office**, the timed reveal showed the selected twist, the
generated buyer action locked in, host/projector state reached `SOLD 1`, and
the projector final-verdict surface exposed no private or control UI.
Browser probes found no page errors. The only console warning observed was an
old localhost GoTrueClient warning recorded before the shared-client fix, not
a public-deployment error.

Database verification: `tests/localdb/run.sh` passes all checks, including
ShowScript size/id guards, host-only arming, outsider/unknown/late vote
refusals, per-member vote switching, majority winner selection, fresh-pitch
reset and all pre-existing sales ledger guarantees. The hosted
`tests/sales-live.mjs` smoke test also passed after the migration: independent
buyers, private receipts, duplicate-tap protection, server deadlines,
next-seller reset and the legacy channel game.

Verification after the synchronization work: `npm test` 44/44 passed,
`npm run lint` passed, `npm run validate:showrunner` passed, `npm run build`
passed and the GitHub Pages deployment for commit `639ba87` succeeded.

Important remaining limitations: the host must generate each seller's program
while that pitch is ready (automatic next-round pregeneration is not built);
if no generated program is armed, the fixture keeps the broad flow visible
but twist voting is degraded because the database has no generated twist ids;
seller cues are visually role-hidden rather than cheat-proof because the full
ShowScript is delivered to every room member; Livewire telemetry in
multiplayer rooms is still offline/optional display state rather than live
SmartSpectra camera evidence; and there has been no five-person physical
playtest, mobile-network test or audience-reaction recording yet.

## 2026-12-11 — mystery-lot rehearsal and Stagehand first pass in the working tree

The current working tree adds a single-device mystery-lot rehearsal at
`?mode=sell&rehearse=1`, also linked as **Try the plot twist** on the sales
homepage. It uses a local curated eight-lot deck, keeps the 30-second clock
unchanged, reveals the buyer 10 seconds into the pitch (20 seconds remaining),
enables one clearly labelled practice buy only after the reveal, and reshuffles
without an immediate repeat. It has no backend, room code, QR, remote buyers,
camera or real purchase state. `tests/sales-rehearsal.test.js` covers reveal
timing, sale gating, duplicate taps, deck exhaustion, reshuffle behavior,
next-seller reset and timer disposal. This rehearsal is a separate experiment
from OpenUI showrunner twist voting.

The same working tree also implements the first Livewire **Stagehand** pass on
the classic sales board: host setup is separated from seller consent, the
seller sees a framing/consent overlay, the pitch can be started from that
flow, the overlay disappears while live, an ON AIR slam/tally marks the phase,
a compact warmth/voice/smile/secrets scoreboard appears under the buyer QR,
secret cards render near the lamp only when unlocked, and a post-pitch receipt
reports peak warmth, dead-air count, longest dead-air stretch and secrets.
Raw SmartSpectra errors are hidden behind host diagnostics and public copy
falls back to “Livewire unavailable — classic mode continues.” Scripted replay
is visibly labelled and remains evidence only for the reducer/UI path, not for
live camera quality.

SmartSpectra correctness work in the working tree: game-time ordering now uses
host arrival time rather than acquisition timestamps that can predate a
reducer reset; measurement time is retained only as diagnostic metadata; the
reducer tracks receipt statistics; and the Electron host exposes a Presage
endpoint prewarm bridge through a custom preload before `sdk.start()`. Context
isolation remains enabled and Node integration remains disabled in the
renderer. These are code/test mitigations, not yet proof of a successful live
SmartSpectra capture.

Verification in this working tree: `npm test` **45/45 passed**, `npm run lint`
passed, and `npm run build` passed. No fresh browser/device visual review,
real-camera validation-matrix entries, mobile-network test, or room playtest
is recorded yet. These changes were still uncommitted and undeployed when this
entry was written; the public GitHub Pages deployment remains the earlier
showrunner/docs build and does not include the mystery-lot rehearsal or
Stagehand first pass.

## 2026-12-13 — Burn the Chat final-week build: pregeneration, twist moment, submission kit

Research against the live site (13 Dec): Wildcard is judged on originality /
real demo / audience reaction and must include video of it running on the
real thing; entries close 20 Dec, voting closes 21 Dec, winners 22 Dec.
Leaderboard snapshot: overall leader 225 votes (the old 50-vote Hottest
target is obsolete); Wildcard vote leaders Splitwire 64, kui 62, then 19 —
the judged Wildcard prize is the winnable target, Hottest Build needs a
distribution blitz. Full kit (form copy, screens-only film shotlist, launch
posts, day-by-day schedule, checklist): `docs/BURN-SUBMISSION.md`. Submit
15–16 Dec.

Built, showrunner-only (no schema/spec/migration changes):

- **Next-show pregeneration** (`src/showrunner/pregen.js`, `generator.jsx`):
  host-local streaming during the live pitch — automatically once per round
  after the twist reveal (toggleable), or via “Pre-generate next show” —
  validated, then auto-armed when the next pitch becomes ready. Pure
  decision helpers covered by `tests/showrunner-pregen.test.js`.
- **Offline-safe demo arm**: “Arm curated demo show” persists the curated
  fixture with its twist ids so voting works without inference. Provenance
  is explicit: synced store exposes `programSource`
  (`generated` / `demo-fixture` / `fixture-fallback` / `generating`), the
  room masthead and generator copy label it, and the fixture must never be
  presented as live generation.
- **Twist moment**: the winning `TwistOption` now renders a PLOT TWIST
  takeover on the projector (directly under the stage, telemetry pushed
  below) and a “SELL NOW” cue with its recovery line on the seller surface,
  routed via `AudienceScene` after the reveal. SOLD counter pops on change.
  All presentation-only; reduced-motion users get no animation.
- Generator now reports arming provenance and generation time.

Browser verification (spike, local dev): started a pitch, voted “ex”, at the
10s reveal the projector takeover and seller cue both rendered with the
correct twist; buying flipped the audience panel to LOCKED IN and SOLD to
1. One auto-pregeneration attempt failed contract validation
(`seller.persona` length) and correctly left the current show unaffected —
manual pre-generation stays available. Browser session closed and verified
gone per the agent-browser lifecycle rules.

Verification: `npm test` **49/49 passed** (4 new pregen tests, synced-store
provenance assertions), `npm run lint` clean, `npm run validate:showrunner`
passed, `npm run build` passed. Not yet deployed: push `main` so GitHub
Pages picks these up before filming (15 Dec). Still outstanding: the film
itself, submission, and any physical playtest (filming is screens-only by
choice; the room-mode cutaway in the shotlist is the device-sync proof).

## 2026-12-13 (later) — docs audit; single-player direction designed

Docs audit against the code: the only stale current-status claims were
`AGENTS.md` (“no automatic next-round pregeneration”) and the BURN-THE-CHAT
milestone list — both fixed, along with honest pre-generation/demo-fixture
wording. Dated PROGRESS entries above are left as history; the entries after
this one supersede them. `npm run generate:showrunner` re-run after the
library.jsx presentation changes produced no spec/prompt diff (props and
descriptions unchanged). No behaviour changes in this pass.

Single-player is now designed in `docs/SINGLE-PLAYER.md` (design only, not
built): a simulated buyer with a deterministic, explainable conviction model
replaces the crowd's convince/interfere/react jobs; the rehearsal buyer
reveal and the showrunner twist merge into one reveal; strategy comes from
tactic cards (keyboard 1/2/3) and performance from optional local mic
amplitude with a hold-to-project fallback at parity (no transcription, no
upload); practice receipts reuse the Livewire stats idea; a 3-lot arcade
run with ranks/local best is the retention loop and the funnel into hosting
multiplayer rooms. Phased build: curated solo v1 (pure reducer + expanded
deck) → mic energy → arcade run → generated lots → optional daily/Livewire.
Open decisions default to: cards-only v1, threshold shown at reveal,
curated deck before generated lots, arcade run as the landing default.

## 2026-12-13 (later still) — single-player mode built (Phases 0–2)

Implemented `?mode=solo` per `docs/SINGLE-PLAYER.md` (practice:
`?mode=solo&practice=1`): `src/solo/deck.js` (8 curated lots expanded from
the rehearsal tuples — persona brief, hidden flaw, forbidden claim, buyer
archetype/need/objection/threshold, need/generic/forbidden pivots),
`src/solo/machine.js` (pure reducer: conviction = 20 + opening + energy −
dead-air penalty + pivot + closer; sale at threshold; explainable receipt;
3-lot run score/rank Busker/Host/Closer/Legend; no consecutive lot repeats),
`src/solo/panel.js` + `solo.css` (one-screen UI, cards on keys 1/2/3,
optional local mic amplitude with no recording/transcription/upload,
hold-to-project/SPACE fallback at parity, `localStorage` best, copyable
score). Homepage gains a “Play solo — 3 lots” CTA. Generated lots (Phase 3)
and daily lots remain unbuilt.

Verification: `tests/solo.test.js` (7 tests, incl. a fairness floor proving
every lot winnable with best play) — suite now **56/56**; lint clean;
validate + build pass. Browser-verified end-to-end: start → opening card →
hold-to-project energy → 10s buyer reveal → pivot → verdict receipt
(`SOLD`, 88 conviction vs 79, breakdown printed); the scripted closer click
landed outside the final window in that pass and correctly scored +0. A
contrast bug found by screenshot (cream text on near-white panels) was
fixed with the shell’s dark background. Browser session closed and verified
gone. Not deployed yet — same pending push as the pregeneration build;
filming/submission unchanged.

## 2026-12-13 (later still) — single-player Phase 3: generated lots

`src/solo/generated-lot.js` adapts validated generated ShowScripts into solo
lots with **no schema change**: the panel’s buyer-theme brief (product seed,
flaw seed, archetype/need/objection from the curated deck, ≤280 chars)
streams through the existing Nebius/OpenUI pipeline, passes the real parser
+ game-contract inspection, then maps StageScene/SellerBrief fields onto
the lot, TwistOption A/B onto the need/generic pivot cards and the
forbidden claim onto the forbidden card. Buyer thresholds stay with the
curated theme, so generation variance changes copy only, never fairness.
`machine.js` gained `queueLot` (shape-checked) consumed by `nextLot`/
`newRun`; snapshots expose `lot.source` (`curated`/`generated`) and
`nextLotQueued`, and the panel badges GENERATED vs CURATED honestly. Panel:
“Generated lots” toggle, streaming preview, cancel, auto-generation of the
next lot during the pivot, curated fallback on any failure.

Live browser verification initially caught a real bug: the first brief
exceeded the Edge Function’s 280-char limit (`Brief must be 3 to 280
characters`) — the fallback correctly kept the curated lot. Brief shortened
and a per-theme length test added; retry then generated and dealt a coherent
lot (“Single-Burst Fan” for Birthday party hosts, flaw “Only one burst per
fan, ever”, generated pivot cards matched the buyer need at reveal).
Verification: `tests/solo-generated.test.js` + queueLot tests — suite now
**60/60**; lint clean; validate + build pass. Browser session closed and
verified gone; all local dev servers stopped afterwards. Daily lots remain
unbuilt (Phase 4, evidence-gated).

## 2026-12-13 (later still) — commit/push, then Phase 4: daily lot + telemetry bridge

Committed the accumulated tree as `0fc4704`, integrated remote PR #1
(mystery-lot playtest, `7974c09`) via merge `8d578d1` (overlaps resolved to
the evolved HEAD versions; identical rehearsal core files), verified
60/60 + lint/build, and pushed to `origin/main` with the `sneldao`
credential. GitHub Pages redeploys from `main`.

Phase 4 built: **daily lot** (`src/solo/daily.js` — FNV hash of the UTC
date key into the curated deck; `?mode=solo&daily=1`, single-lot, date in
the run line and copyable score) and **Livewire telemetry bridge**
(`src/solo/telemetry.js` — validates/labels Livewire-shaped samples from
the scripted replay fixture or `plotwist:telemetry` CustomEvents, expires
stale reads after 1.5s; talking feeds voice energy, sustained happy while
voiced charges a capped warmth bonus +5/+10 receipted in the breakdown).
Tests: daily determinism/rotation, warmth charge rules, bridge
validation/staleness — suite now **63/63**; lint clean; validate + build
pass. Browser-verified: daily dealt Backward Suitcase for 2026-12-13, and
the replay bridge earned warmth +5 during a pitch while labelled
“scripted fixture, not camera evidence”. Browser closed/verified gone and
dev server stopped. No retention data exists yet for daily/bridge — the
Phase-4 gate in the design doc was waived by explicit direction; revisit
based on play, not more features.

## 2026-12-13 (later still) — solo UX polish: intuitive, cohesive, delightful

Solo panel pass: cross-mode nav (Solo/Daily/Rehearsal/Host a room/AI
showrunner) so the modes read as one product; Deal→Open→Reveal→Pivot→
Close→Verdict stepper driven by snapshot phase; ready-only “How it works”
strip; labelled conviction threshold; buyer mood emoji by conviction tier;
reveal slam / card stamp / verdict stamp animations (reduced-motion gated);
toggleable WebAudio stings (card tick, reveal thud, tier-up, sold/unsold)
created only after a user gesture, plus `navigator.vibrate` moments where
available. Sound toggle lives in the masthead. No mechanic, scoring or
deck changes. Verified in-browser: ready screen shows nav/stepper/how-to;
mid-pitch stepper sits on Pivot with Reveal done, mood/threshold label
correct, sound toggles without error. 63/63 tests, lint clean, build pass;
browser closed and dev server stopped.

## 2026-12-13 (later still) — performance, metadata and security pass

**Performance.** Bundle audit (`npm run build`): initial route is small
(index 10kB / 4.3kB gzip, hashed lazy chunks per mode). The one real defect
was solo Phase 3 statically importing the generator + adapter, dragging the
Supabase client and OpenUI parser chunks (~450kB raw combined) into every
solo visit. Fixed with dynamic `import()` inside `generateNextLot` — the
solo chunk now statically imports only replay + shared index; generation
chunks sit in the dynamic-import map and load on demand. Solo render loop
gained text-write guards. Verified by inspecting the built solo chunk's
static imports. Known remaining weight, accepted: showrunner surfaces load
React + OpenUI renderer + parser (~70kB gzip each) because synced-store
validates the fixture at module load; the route is lazy-loaded so this
never touches classic/solo first paint.

**Metadata.** `index.html` gained canonical/OG/Twitter large-card tags,
`og:image` (`public/og-solo.jpg`, a real 1200×630 solo screenshot, 95kB),
referrer + robots metas, apple-touch-icon, and `public/manifest.webmanifest`
(standalone display, theme colours). Descriptions now mention solo play.
Verified `og-solo.jpg` + manifest land in `dist/` and are referenced twice
(og + twitter) in the built HTML.

**Security.** `npm audit --omit=dev`: **0 vulnerabilities**.
`gitleaks detect` on tracked history: **no leaks** (working-directory scan
flags only the gitignored `.env.*.local` files, which are never committed;
`.env.example` placeholders only). Client bundle contains only the public
publishable Supabase key path (`VITE_SUPABASE_PUBLISHABLE_KEY`) and the
documented local-dev-only `VITE_SMARTSPECTRA_API_KEY` fallback — no
service-role or provider inference keys (those stay in the Edge Function).
innerHTML audit: static templates/clears and vendored QR SVG only; all
generated/user strings go through `textContent` or React. Electron:
context isolation on, nodeIntegration off, window-open denied, navigation
and camera permission restricted to local URLs; `sandbox: false` is
documented in `electron/main.cjs` and `docs/LIVEWIRE.md` as required by the
SmartSpectra preload's package require, with the compensating controls
listed. No CSP meta added: GitHub Pages cannot set response headers, and a
meta CSP tight enough to matter risks breaking Supabase/OpenUI streams —
revisit only behind a header-capable host.

Verification: 63/63 tests, lint clean, validate + build pass; OG screenshot
captured and eyeballed; browser closed, dev server stopped.

## 2026-12-13 (later still) — bonus demo challenge plan + capture mode

Burn the Chat announced a bonus demo challenge: short X video tagging
@openuidev with the project link before Sun 23:59 PT today, favourite
demos win Claude Max / ChatGPT Pro. Plan in `docs/BURN-DEMO.md`: primitive
“the room is the interface” (one prompt → synchronized projector/seller/
phones + a live human reaction), 35–40s vertical cold-open-on-the-takeover
edit that loops back to its first frame, generation beat shown streaming,
seller performed to webcam, paste-ready post copy, and a today timeline
that also pulls the entry submission forward to mint the project link.

Built the capture primitive: spike `?demo=1` mode (`mount.jsx` DemoControls
+ `sr-shell--demo` CSS) — clean frame (no hero/fixture/source chrome) and a
hands-free loop (start → vote “ex” 2.5s → reveal 10s → buy 12.5s) so the
seller can perform instead of clicking. Browser-verified: loop produced
the takeover (“The lamp belonged to your ex”) and SOLD 1 hands-free.
63/63 tests, lint clean, build pass; browser closed, dev server stopped.

## 2026-12-13 (later still) — Tiiny mirror refreshed to current build

`plotwist-playtest.tiiny.site` was a stale 10 Dec snapshot (`5b0badb`,
channel-game homepage). Updated via the logged-in dashboard (ego-browser,
space closed afterwards): fresh `dist/` at `000c8ac` zipped with
`index.html` at the root, Update → Update files → Publish. Dashboard
reported success and Modified 13 Dec 26. Live verification: served index
references the identical hashed bundle as local `dist/`
(`index-CnsVU0qb.js`); `og-solo.jpg` and `manifest.webmanifest` return 200.
Mirror remains a manual snapshot (not auto-deployed) on the same Supabase
project with origin-local sessions; GitHub Pages stays canonical — see
`docs/TIINY-PLAYTEST.md`.

## 2026-12-13 (later still) — judge-feedback UX pass: research + redesign

Early judge shots came back: too verbose, too generic, weak progressive
disclosure and visual primitives vs the standard chat box. Researched via
Tavily (OpenUI infra: typed library → generated prompt → streaming render;
built-in `@openuidev/react-ui` primitives + ThemeProvider; generative-UI
patterns: intent-driven selection, progressive streaming with partial
states, predictable envelopes, steering, fallbacks, telemetry) and
Codrops hub page 3 via ego-browser (Interlude cover transitions, GSAP Flip
shared-element transitions, smear/blur motion, material tactility in paper/
glass demos; repos cloned and skimmed). Full synthesis in
`docs/UX-RESEARCH.md`.

Implemented: tighter copy contracts across `library.jsx` + `validate.js`
(promise ≤56, persona ≤40, sellerCue ≤84, lifecycle labels ≤16, verdict
≤60/64, countdown relaxed to 20 and confirmation to 52 after eval showed
length failures) with brevity rules in the generation instructions; spec
regenerated; **fresh Nebius evaluation 18/20 valid** (remaining failures
are structural flakes, not length). Progressive disclosure: tiered
SellerBrief (persona → flaw at live → tripwires in a “Cornered?” cue),
verdict only at closed, shorter audience hint. Visual primitives:
countdown ring, SOLD tally marks, ● LIVE mast bug, staggered blur-in
product lines, taped cue card. Host brief became preset chips + chaos
slider (Mild→Lawless) instead of a chat-style textarea-first form.
Deferred honestly in UX-RESEARCH.md: react-ui composition/ThemeProvider,
per-component partial-stream states, cover transitions, component
telemetry. Browser-verified ready/live/reveal states. Video production
paused at judge redirection; rendered cuts exist locally under `media/`
(uncommitted) and can be re-cut against the new surfaces.

## 2026-12-13 (later still) — bold deepening: react-ui composition, transitions, telemetry

Installed `@openuidev/react-ui@0.20.3` and composed it into the showrunner
surfaces: broadcast-token `ThemeProvider` wraps every Renderer; built-in
**BarChart** renders live warmth history inside `PerformanceTelemetry`;
built-in **Button** (primary/secondary) drives `ControlRoom`. Both are
`React.lazy` dynamic imports — a static import ballooned the validator
chunk to 2,038KB (it imports `library.jsx` for its schema); lazy keeps it
at ~226KB and loads charts only when telemetry is active. Partial-stream
skeleton overlays replace transient parse-error flashes (errors now show
only after streaming completes). Synchronized cover-wipe sweeps all
surfaces on pitch-start and twist-reveal beats (reduced-motion gated).
Both stores count fired generated actions (vote/buy/start/next) surfaced
in a host telemetry strip; unit-tested in both suites (65/65 total).
Browser-verified: warmth BarChart animating from replay samples, wipe
mid-sweep across panels, action strip counting starts. `docs/UX-RESEARCH.md`
roadmap updated (vote-tally chart pending a privacy-reviewed counts RPC;
shared-element reveal and Gateway preference deferred). Dev server and
browsers stopped.

## 2026-12-13 (later still) — v3 demo video produced (HyperFrames + live takes)

Per explicit direction, produced the bonus-demo video at broadcast quality
rather than a plain screen recording. Researched burnthechat.com's own
iconography (saturated red, flame-gradient display type, cream chat card,
sticker badges, prize marquee) via screenshot. Built a HyperFrames
composition (`media-src/index.html`, GSAP timeline, check clean, rendered
4.4s): generic chat wall ignites with rising flames/glow as BURN THE CHAT
slams in over a white flash; end card “IT CHANGED THE ROOM”. Re-captured
fresh takes against current UI via ego-browser timestamped frames
(agent-browser's recorder encoder fell behind headless): generation take
(live stream to GENERATED via the Nebius fallthrough) and demo-loop take
scrolled to panels capturing ring/LIVE/tally chart/Flip/confetti; seller
booth shows its placeholder card (headless capture — real seller-cam take
can be swapped in, noted in BURN-DEMO.md). Fully synthesized sound track
(whoosh/boom/klaxon/airhorn/applause/sting) timed to edit beats after
fixing a synth normalization bug (noise envelope time-base). Assembled
with ffmpeg: HyperFrames intro → takeover hook crop → generation → loop
with burned captions → HyperFrames end card. Deliverables in `media/`:
`burn-demo-v3-16x9.mp4` (1280×720, 26.8s) and
`burn-demo-v3-vertical.mp4` (1080×1920 branded frame). Key frames
eyeballed (burn intro, title slam, tally/sale, end card). Browsers closed,
dev servers stopped.

## 2026-12-13 (later still) — deferred trio done: counts RPC, Flip reveal, Gateway preference

**Vote-tally BarChart.** Migration `20261213160000_sales_twist_counts.sql`
pushed to production: `pt_sales_state` now returns aggregate `twistCounts`
(members-only, no voter ids) **only after reveal** — empty before, so live
tallies can't bandwagon the open vote. Client sanitizes and passes through;
synced store gates identically; local spike store tracks switch-adjusted
counts with the same reveal gate. Projector renders the built-in BarChart
(“THE ROOM VOTED”) from reveal. Tests for both gates.

**Shared-element twist expansion.** Spike/demo only (separate devices
can't share geometry): the chosen audience twist card's rect is tracked
while voting; on reveal a clone flies/expands via WAAPI into the projector
takeover (650ms, reduced-motion gated). Browser-verified mid-flight
(651×227 clone, correct label). Room surfaces keep the takeover slam.

**Gateway-over-Nebius.** Edge Function now prefers Gateway when
`THESYS_API_KEY` exists, with a pre-output peek (read until first delta or
error event, 15s cap) falling through to Nebius. Live probing found this
account has **no Gateway credits for any model** (`insufficient_balance`
in-stream for gpt-5, c1 aliases, Gemini and Claude variants alike), which
the first deploy exposed as a generation failure; the peek-fallback fixed
it — redeployed and re-verified live (generation armed ~2.6s via fallback,
`x-showrunner-provider` header added). Adding credits/BYOK at
console.thesys.dev enables Gateway correction with no code change.
Migration + function both deployed to production (Supabase CLI, `--yes`
under the user's explicit direction). Suite **67/67**, lint/validate/build
green, deno check pass; browsers closed, dev servers stopped.

## 2026-12-13 (later still) — Boiler Room redesign (judge round 2)

Judges repeated: not compact/concise/differentiated enough, not enough
Codrops inspiration. Perused Codrops hub page 4 in ego-browser (titles +
repos extracted; EaseReverse Clip Menu and Interlude/Barba transition
techniques noted) and visited The Boiler Room live demo (Gaussian-splat
furnace world: copper glow, steel, valve wheels, drawer grids), cloning
its repo to confirm stack/atmosphere. Translated that language into a
“Boiler Room control panel” skin for all showrunner surfaces: dark steel
+ furnace-glow panels with corner rivets, hazard-amber dials strip,
huge uppercase stencil product type, small amber tagline, valve-spoke
countdown ring, clipped parallelogram twist levers with slide motion,
compact surface bodies (min-height 280→200), and compressed surface
copy (“YOUR CALL”, “TWIST LIVE”, “Unlocks live.”). Cream dashboard cards
retired except the taped seller cue card. Screenshot-verified live via
ego-browser (loop run: ring/tally/LIVE/confetti all firing in new skin).
agent-browser's daemon wedged mid-session; verification used ego-browser
instead and its space was finished cleanly. 67/67 tests, lint/validate/
build green; dev servers stopped. Details in `docs/UX-RESEARCH.md`.

## 2026-12-13 (later still) — Masky avatar pilot (measured, spike-only)

User directed a pilot of avatar integration (Synthesia evaluated and
rejected: async minutes-long renders, paid API tier, generic corporate
presenters). Masky connected via device OAuth in ego-browser with explicit
user approval (code shown, Allow clicked by user after handOff; token
stored at `~/.config/plotwist/masky-token` mode 600, never printed/committed,
then set as Supabase secrets `MASKY_API_KEY`/`MASKY_AVATAR_ID`/
`MASKY_AVATAR_OWNER`). Direct API probe with the account's “Emissary —
nuncio” avatar: conversation 1.68s, turn accept 1.12s, audio ready ~3.9s,
video ~23.5s, 0.187 credits for a short video turn.

Built: Edge Function `supabase/functions/masky` (session/turn/status,
Supabase-session gated, deployed), client `masky-client.js` + pure parsers
`masky-lines.js` (persona/promise opening + winning-twist cue), demo-booth
live embed replacing placeholder/video when active, reveal-turn injection
with status polling. Browser-verified end-to-end in ego-browser: avatar
live in booth, opening queued, reveal audio live inside the pitch window
(note updated), alarm/takeover firing. Also fixed the demo loop button to
advance closed pitches (nextSeller before startPitch) found during
verification. Verdict: viable demo-surface enhancement, not room-critical
— per-turn latency/cost needs a ceiling before any multiplayer surface.
69/69 tests (incl. parser tests), lint/validate/build/deno green; browsers
closed, dev servers stopped. No secrets in repo.

## 2026-12-13 (later still) — avatar promoted with provider redundancy

Promoted the Masky booth to multiplayer room seller/host surfaces
(`AvatarBooth` shared by spike demo and `?mode=showrunner` seller/host)
behind a three-deep chain so credits can never kill the experience:
Masky live embed → Tavus adapter (new unified `avatar` Edge Function,
deployed; env-gated on `TAVUS_API_KEY`/`TAVUS_PERSONA_ID`, researched
pricing free-20-min/mo to $22+/mo) → local SVG puppet + speechSynthesis
(zero credits, offline, auto-engages on any provider failure with the
reason classified and shown in the booth note, plus an explicit
“No credits” button). Turn cap 6/session; embed URLs memory-only.
HeyGen LiveAvatar researched (~$99/mo Essential, WebRTC SDK) and
deferred as heavier than Tavus for this embed pattern. Browser-verified
both paths: Masky opening video live in booth via the new function, and
local puppet engaging instantly with correct plate/note. Also removed
now-duplicate demo-scoped booth CSS (specificity lint). 70/70 tests
(+fallback classifier), lint/validate/build/deno green; browsers closed,
dev servers stopped (one stale Vite from an earlier session identified
by PID and cleared).

## 2026-12-13 (later still) — cleanup: legacy masky pilot removed

Deleted the standalone pilot `masky` Edge Function remotely (Supabase CLI
`functions delete masky --yes`, confirmed) and locally (`git rm` of
`supabase/functions/masky/index.ts` and the now-dead
`src/showrunner/masky-client.js`; grep verified no remaining references —
the unified `avatar` function/client are the only path). Gates re-run
green after deletion. The Masky provider secrets remain configured on the
project and are used by the `avatar` function.

## 2026-12-13 (later still) — demo video v4 re-recorded against current UI

Re-recorded generation + loop takes against the Boiler Room skin with the
promoted avatar booth (ego-browser frame sequences; generation streamed
live to GENERATED via the Nebius fallthrough, avatar opening video live
in booth during the generation segment; loop captured scrolled to panels
with autopregen verified off). Assembled v4 on the v3 timeline/HyperFrames
intro+end segments and retimed synth stings to the frame-index beats
(reveal ≈idx28, buy ≈idx32; klaxon 21.8s, airhorn 23.4s) after finding
capture wall-clock stamps drift from the pitch clock under screenshot
load. Deliverables: `media/burn-demo-v4-16x9.mp4` and
`burn-demo-v4-vertical.mp4` (27.1s), also copied to ~/Downloads for
review. Key frames eyeballed (generation+avatar, sale moment). Browsers
closed, dev servers stopped.

## 2026-12-13 (strategy pivot + Phase 1 UX compression pass)

Reviewed `v4` against Burn the Chat leaders (Splitwire, kui, Wat, Clamshell,
E-ink Riddle) and full paginated leaderboard data (141 accepted projects, 17
Wildcard). Aligned `docs/BURN-THE-CHAT.md`, `docs/BURN-SUBMISSION.md`,
`docs/BURN-DEMO.md`, and `docs/UX-RESEARCH.md` on the sharper positioning
(**AI-generated infomercial sabotage** — physical-room social proof over
Electron/heart-rate or extra aesthetic chrome) and executed Phase 1 UX
compression across `?mode=showrunner`:

- **Non-host chrome removed:** `SurfacePanel` (`react-shared.jsx`) gained
  `hideHeader`; `room.jsx` keeps `sr-room__mast` on `host` only, uses a
  single-line `sr-room__compactbar` on `audience`/`seller`, omits the mast on
  `projector`, and gates `AvatarBooth` behind `?avatar=1` (excluded from the
  default room path; spike untouched).
- **Projector stage compression:** `PerformanceTelemetry` returns `null` on
  `projector` when `signal === "offline"`; `sr-takeover` moves to `order: -1`
  with emergency-broadcast styling and `:has(.sr-takeover)` compact sizing so
  takeover + product + dials (`SECONDS LEFT`, enlarged glowing `SOLD`, `TWIST`)
  fit inside 1280×720 with zero clipping; inline `sr-projector-qr` displays
  during `phase === "ready"` with zero overlap.
- **Audience remote + seller cue + host provenance:** stripped voting/buy
  boilerplate in `AudienceScene`, centered mobile phone controls with
  high-contrast amber-bordered twist levers and a 96px buy button, improved
  tripwires disclosure contrast on the cream seller card, fixed `RoomShare`
  caption overlap on host console, and added an auto-visible
  `sr-generator__stream` OpenUI Lang feed inside `ProgramGenerator` while
  generating or after a live generated arm.

Verified: `npm test` 70/70, `npm run lint` clean (0 warnings),
`npm run validate:showrunner` valid, `npm run build` clean,
`deno check supabase/functions/showrunner/index.ts` clean,
`npm run generate:showrunner` zero diff (schemas unchanged). Visually verified
in a real live Supabase room across desktop (1280×720 projector/host) and
mobile (390×844 audience/seller) screenshots in `/tmp/plotwist-phase1-shots/`.
Dev server stopped and browser closed.

## 2026-12-17 — Monid live trends in showrunner generation (Burn the Chat)

The showrunner Edge Function now injects live trending topics into every
ShowScript prompt for the Burn the Chat "Best Use of Monid" angle:

- `MONID_API_KEY` (server-only secret, set on production) calls Monid's
  `litescrape /google/trends` endpoint (~$0.00015/call) via
  `POST api.monid.ai/v1/run`, polling `/v1/runs/:id` when the run returns
  non-terminal. Top 8 trend queries are sanitised and appended as
  "Live trending topics right now" with an ignore-if-irrelevant instruction.
- Cached 10 minutes per warm isolate (60 s after a failed fetch) with
  in-flight dedupe; 20 s deadline and graceful `[]` fallback mean Monid can
  never block or break generation. `x-monid-trends` response header reports
  the injected count; `MONID_TRENDS_GEO` overrides the default `US`.
- Verified live on production: anonymous session → POST → 200 stream with
  `x-monid-trends: 8`. Endpoint pitfalls recorded: `/v1/run` may hold the
  POST until completion (~5-12 s, so the run call gets an 18 s timeout),
  litescrape returns `output.trends[].query` (not `output.results`), and
  `everyinfra /twitter/trending` was hung >2 min on 2026-12-17 so litescrape
  is the chosen provider.

Docs: `docs/supabase.md` secret notes and `AGENTS.md` server-only list
updated. `deno check` clean; npm lint/tests unaffected (function-only change).

## 2026-12-23 — Livewire first real-camera proof captured

The SmartSpectra binary gate passed on the Electron host. A real Presage key
was transferred without printing it in chat/shell output and is stored only in
OS-encrypted Electron user-data storage; the plaintext transfer file was
deleted and the temporary transfer IPC surface was removed after use. Livewire
setup now reloads the key from encrypted storage and exposes **Forget key** for
deletion.

Live validation evidence:

- SmartSpectra SDK 3.5.0 validated the key/subscription, opened the camera at
  1280×720, reached steady/ok validation, and delivered face metrics during a
  real pitch.
- A partial-packet reducer defect was fixed: SmartSpectra often sends talking
  and expression in separate packets, so absent channels are now omitted rather
  than overwriting the last measured state with `null`. Regression coverage is
  in `tests/livewire-normalize.test.js`.
- First saved proof capture:
  `media/livewire-validation/livewire-validation-20261223-151156.mp4`; short
  edit: `media/livewire-validation/livewire-proof-edit.mp4`. The source run
  shows consent, live camera PiP, warmth change, dead air and a receipt with
  peak warmth 27, one 3.6s dead-air stretch and 0/3 secrets.
- A later native-screen-recorded run reached peak warmth 67, zero dead-air
  stretches and 2/3 secrets. The values were observed in-app; the native video
  file still needs to be located/exported before it counts as an archival
  artifact.
- The replay placeholder hidden-attribute bug is fixed. The live PiP is
  smaller, defaults to the top-right corner, is draggable/snapping, and swallows
  click/pointer propagation so moving it does not activate the underlying board.
- CDP/screencast recording at Retina scale depressed camera throughput below
  SmartSpectra's validation threshold. Device-scale-factor 1 plus native OS
  recording is the practical capture path; do not present scripted replay as
  live evidence.

Docs updated: `README.md`, `docs/LIVEWIRE.md`, and the paste-ready draft kit in
`docs/PRESAGE-SUBMISSION.md`. Checks after the fixes: `npm test` 74/74,
`npm run lint` clean, `npm run build` passes. Still open before submission:
commit/push, host the proof video, reconcile the exact live DEV template/tag,
publish once, then record the post URL. Quantitative latency/dropout validation
and a physical-room test remain incomplete.


## 2026-12-23 — Livewire Presage post published

The Round Two entry is now public:
<https://dev.to/papajams/plotwist-livewire-a-30-second-sales-game-where-the-lamp-listens-52m>.
It uses the exact DEV template, required `presagechallenge` tag, `electron` and
`gamedev` tags, a 1000×420 cover image, the concise campfire framing, and an
unlisted YouTube proof embed (<https://youtu.be/IJEPNabFWSE>). YouTube checks
completed with no issues. AI disclosure is set to Fully Autonomous. Public curl
verification returned HTTP 200 and the page HTML contains the video embed id,
`presagechallenge`, and the campfire framing. Publication time shown by DEV:
23 Dec 2026 16:59:48. Do not publish a second entry.

## 2026-12-25 — Livewire validation/evidence strengthening

The deterministic reducer/stream matrix now exists and passes 10/10 scenarios
(`npm run validate:livewire`; generated artifact in
`docs/evidence/livewire-validation-matrix.md`). It covers warm/neutral continuous
speech, natural pauses, deliberate silence, smiling without speech, missing
expression packets, stale input, degraded framing, pre-pitch arming and
pitch-end freeze. The work exposed and fixed a causal timing bug: the interval
leading up to a new sample is now scored under the previous state, then the new
sample applies forward; lost/degraded input also clears the active-charge edge.

The Electron host gained an explicit operator-controlled evidence mode:
`npm run dev:host -- --livewire-lab --livewire-scenario=<label>` adds a **Copy
evidence JSON** action. Export is clipboard-only and metrics-only (coarse
talking/expression timestamps, validation events, gaps, latency metadata and
game outcomes), never automatic disk/network persistence.
`scripts/analyze-livewire-evidence.mjs` summarizes pasted captures. Remote
Daytona verification: `npm test` 78/78, Biome lint clean, Vite build pass,
validation matrix 10/10, and the generated markdown artifact is byte-identical
when regenerated remotely. Real-camera quantitative capture still requires a
physical camera run; do not present the synthetic matrix as camera evidence.
