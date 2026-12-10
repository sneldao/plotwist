# plotwist | Builder Day handoff

One person tells a story about an ordinary object. The audience uses their
phones to change the channel. The projector gives the storyteller a new role;
the phones give the audience one too. No accounts to create, no camera
required, no explanation from the builder.

**Target: a stranger's phone changes the projector by minute 20; submit around
minute 45; stop adding features at minute 60.** Times run from the event
whistle, not from when an agent starts.

## Progress | 10 December

- Supabase project live: org `snel`, project `plotwist`, region eu-west-2 —
  <https://supabase.com/dashboard/project/tuuovvoleibwwmlpownk>
- Anonymous auth enabled; migration `20261210190000` applied; `reveal`
  Edge Function deployed.
- All three surfaces in the working tree: `src/show/` + `src/main.js`
  (integration), `src/stage/` (projector/preview), `src/remote/` (audience).
- Frontend envs in gitignored `.env.local` for local runs.
- Public frontend live at <https://sneldao.github.io/plotwist/> (GitHub
  Pages); full desktop + mobile-emulation round verified on the public
  URL — details in `docs/PROGRESS.md` (2026-12-10 entries).
- Outstanding: physical-phone, off-WiFi (mobile data) verification — the
  cold playtest under "The room becomes the cast".

## The room becomes the cast

A vote should end with a person doing something, not reading a result. The
mug stays put; the genre, the storyteller and the people holding phones change.

| Official cut | Projector | Phone becomes | What the room does |
| --- | --- | --- | --- |
| NEWS | A red lower-third snaps under the mug: **LOCAL MUG REFUSES TO COMMENT**. | A microphone flag marked **PRESS**. | Point this at the mug. Shout a question. |
| WILDLIFE | A specimen line draws from the mug handle to **Fig. 01: the common desk mug**. | A field recorder marked **FIELD CREW**. | Hold still. Make jungle noises. |

Make the role legible to the performer across the room. No second tap,
recording or permissions. The instructions must work in silence; the people,
not a recording, make the jungle noises. Issue the prop from the stored
winner, never from a personal pick. Play the cut once, then hold the frame;
reduced motion gets the finished frame immediately. **Pass the mug** starts
the next round in the same room, not a new link or a transfer of host access.

**Cold playtest (still needs people):** Project the host screen. Give one
stranger a mug and have two others scan from the back row, on mobile data.
Don't explain the reveal. Note the first thing each person does after the cut:
look up and act, keep reading, or ask for help? Can the storyteller read a
raised phone? Refresh one phone, pass the mug to the next storyteller, and try
the other channel without rescanning. Record the first hesitation in the
progress log; fix that before adding anything else. Two browser tabs can't
answer these questions.

## Assign these three lanes

| Owner | Owns | Acceptance test |
| --- | --- | --- |
| Agent A: Broadcast | `src/stage/`: projector, house prop, two channel looks, performer cue, replay, and a solo preview on the homepage. Export `mountStage(root, show)`. | Without sound, someone across the room can tell which channel won and what the performer should do. A lone visitor sees the cut without waiting for players. |
| Agent B: Supabase + integration (Devin) | `src/show/`, `supabase/`, `src/main.js`, `index.html`, package files and integration. Own the shared interface, routing, deploy handoff and two-device check. | Two phones can join and vote; only the host can close the vote; every screen gets the same result. Refreshing a phone restores its cue. |
| Agent C: Audience remote | `src/remote/`: QR/join affordance, two tactile channel buttons, tap acknowledgement and the winning audience cue. Export `mountRemote(root, show)` and a QR renderer for A to place on stage. | A stranger scans, taps once, knows the vote landed, then looks back up at the performer. No names, instructions from the builder, or visible poll percentages. |

The **human entrant** makes the creative calls, checks that the host accepts the
pre-clock scaffold (otherwise start fresh during the clock), submits, and runs
playtests. No Carol Roulette code or assets. Keep commits small and real;
agents stage only their own files. B owns shared files and dependency changes.

## Agree on the handoff, then work in parallel

- **One prop, two buttons, two roles.** With the same mug: **NEWS** puts "LOCAL
  MUG REFUSES TO COMMENT" on stage; the phone becomes a microphone flag
  marked **PRESS** — "Point this at the mug. Shout a question." **WILDLIFE**
  labels it "Fig. 01: the common desk mug"; the phone becomes a field
  recorder marked **FIELD CREW** — "Hold still. Make jungle noises."
  No third channel.
- **B supplies the show interface.** `show.subscribe(render)` sends the current
  snapshot immediately and sends updates thereafter. Shared fields:
  `roomCode`, `joinUrl`, `roundId`, `phase` (`join`, `vote`, `reveal`),
  `propUrl`, and `winner` (`null`, `news`, `wildlife`). Host actions:
  `openVote()`, `reveal()`, `replay()`; remote action: `vote(channel)`.
  Actions return promises; acknowledge a vote only after success. Replay
  creates a fresh round in the same room so nobody rescans. A and C can work
  against local example snapshots without waiting for cloud setup.
- **B owns the official result.** Anonymous Auth identifies a remote; Postgres
  stores rooms, rounds and one ballot per identity per round. A host-authorized
  Edge Function closes the vote through one atomic database operation;
  repeated closes return the same winner. Realtime delivers the stored result;
  reconnects read it back. Storage holds an optional host prop photo. Don't
  expose a service key or rely on the host URL for authorization.

## The clock

| Minute | Deliverable |
| --- | --- |
| 0-5 | Human confirms eligible repo and deployment target. B gets the shell online and shares the interface. A and C start their own surfaces. |
| 5-20 | **First real cut:** phone joins by QR, taps News, host closes, projector says NEWS. Plain text is fine. Test on a real phone, not just two tabs. |
| 20-40 | A makes both channels unmistakable; C makes the remote tactile and gives the room its cue; B finishes replay, reconnect and prop upload. If upload slips, use the house prop. Never cut the synchronized reveal. |
| 40-50 | Cold playtest on mobile data. Check both roles, refresh, and replay. Set title, description and icon. Submit the public URL, public repo and connected Supabase project once the homepage shows the joke and one real round works: the platform freezes its preview at submission. |
| 50-60 | Fix the biggest hesitation observed in that test. No new channels or infrastructure. |
| 60-90 | Hand the remote to people in the room. Watch where they need help and whether they ask to play again. Let a volunteer host the next round. Fix blockers only. |

## Two different audiences

**Room vote first:** people should understand the preview in seconds and be
able to play immediately. **Judges second:** the top three pitch. Rehearse one
live round, not a slide deck: borrow a mug, let the room make the cut, then
explain how one committed result reached every screen. [Official rules](https://supabase.com/builderday/rules).
