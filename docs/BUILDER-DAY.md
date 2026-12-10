# plotwist | Builder Day handoff

## Active brief: Sell me this X

**One screen shows a product. One person has 30 seconds to sell it. Everyone
else taps "I'd buy it" the moment they're convinced.** The first sale lights
up the projector *while the seller is still speaking*. That is the demo.

**Lead the public demo with this game.** [Host on the big screen](https://sneldao.github.io/plotwist/?mode=sell&host=1)
and let buyers scan its single QR. Visitors on the homepage can try a local
sample or enter a room code. News/Wildlife remains available for existing
rooms; it is not another decision a first-time player needs to make.
The [London voting entry](https://supabase.com/builderday/city/london/p/sell-me-this-lamp-by-plotwist)
was resubmitted at 20:23 UTC as **Sell Me This Lamp by plotwist**. Share
this link rather than the original channel-game entry.

### Run the show

1. **Host:** project a picture of **a lamp for people who hate mornings**.
   Show one public QR labelled **Scan to be a buyer**, plus a join link/code.
   Use the same lamp for three sellers so the room can compare their pitches.
   Nobody needs a physical prop.
2. **Seller:** step up and pitch the lamp. No phone, login, recording or
   controls. The human host manages the queue and can privately show the next
   seller a line on their own phone: *"Your lamp is afraid of the dark. Work
   that into the sale."* No second QR on the projector.
3. **Buyers:** scan once. The host presses **Start 30-second pitch**. A buyer
   taps **I'd buy it** once per seller; doing nothing means pass. No payment,
   balance or checkout. After the server confirms: **Bought! Look up.**
4. **Projector:** show `SOLD 0`, then the actual running count. At time, hold
   the final count, including zero. **Next seller** resets the clock and count
   in the *same room*. Buyers don't rescan and can buy once in the new pitch.

### Ownership and acceptance checks

| Owner | Build | Done when |
| --- | --- | --- |
| **A — Sales broadcast** | Own `src/stage/sales.js`, its scoped CSS and product artwork. Export `mountSalesStage(root, show)`. One big product card, clock, **SOLD** counter, buyer QR (reuse C's renderer), and one host action per phase. Give the first real sale a visible, silent on-air flash; respect reduced motion. | From the back row someone can identify the product, seconds left and number sold. A sale changes the board during the pitch, not just at reveal. Seller two starts at zero with the same QR. |
| **B — Room, clock and sales ledger** | Own `src/show/`, `src/main.js`, a **new additive** Supabase migration and backend tests. Wire A/C to the sales routes; reuse anonymous Auth and Realtime. Store a distinct purchase intent per `(pitch_id, buyer_id)` and advance the public aggregate atomically. Enforce membership, host authority and the deadline in the database; expose the total and the viewer's own receipt, not a list of buyers. | Two distinct buyers yield 2; repeat taps/retries by one buyer still yield 1. Early, late and stale-pitch buys cannot change the total. Zero buyers yields 0. Refresh restores the clock, count and own receipt; legacy rooms still work. B owns integration and deployment. |
| **C — Buyer remote** | Own `src/remote/buyer.js` and its scoped CSS. Export `mountBuyerRemote(root, show)`. QR goes straight to the remote. Ready: **You're a buyer. Look up until the pitch starts.** Live: one large **I'd buy it** button. Pending: **Sending…** Success: **Bought! Look up.** Closed: final count and **Stay here for the next seller.** | A stranger joins without choosing a role, buys with an ordinary tap or keyboard, sees no fake success on network failure, and can retry safely. Refresh doesn't sell twice. Next pitch re-arms the button without rescanning. |

**Human host:** line up three volunteers, give optional private briefs, start
the clock and call up the next seller. No software queue or seller account.

### Shared interface (A and C can start with this fixture)

```js
{
  roomCode: "12AB34CD", joinUrl: "https://sneldao.github.io/plotwist/?mode=sell&room=12AB34CD",
  pitchId: "example-pitch-1", pitchNumber: 1, phase: "ready", // ready | live | closed
  product: { title: "A lamp for people who hate mornings", imageUrl: "..." },
  endsAt: null, // UTC ISO timestamp when started; server sets it to now + 30 seconds
  soldCount: 0, boughtByMe: false, isHost: false
}
```

- `show.subscribe(render)` immediately supplies the current snapshot.
  `show.startPitch()` and `show.nextSeller()` are host-only;
  `show.buy()` resolves after the server accepts or recognizes the buyer's
  receipt for **that pitch**. A and C render snapshots, not local guesses.
- Clock ticks are local display updates from `endsAt`, not a database write
  every second. At expiry disable buying and show the result even if the
  host's tab was asleep. Refresh/reconnect reads the authoritative count.
- B wires `?mode=sell&host=1` for the projector and
  `?mode=sell&room=CODE` for buyers, preserving the Pages `/plotwist/` path.
  For manual entry, `?mode=sell&join=1` must preserve sales mode when the
  buyer submits the code. A uses `snapshot.joinUrl` for the QR; never share
  a host restore link.
  Don't repurpose channel ballots: the old game deliberately picks **News**
  on an empty vote; this game must record **zero sales**.

### Order of work and cut line

1. **First checkpoint:** A and C use the fixture; B wires one real room.
   Prove **one tap on a phone makes `SOLD 0` become `SOLD 1` on the projector**
   before spending time on graphics, more products or pitch history.
2. **Release gate:** one host, two independent buyers, one on mobile data.
   Start at zero; buy twice from one phone (still 1); buy from the other (2);
   wait for expiry; refresh; advance to seller two without rescanning.
   Let that pitch expire with no buyers (0). Check a legacy channel room, too.
3. **Use the remaining room time:** run three sellers with no explanation
   beyond the one-sentence premise. Watch whether the seller notices the
   first sale and whether the next volunteer knows what to do. If the new
   backend isn't ready, playtest with raised hands; **don't simulate real
   buyers or replace the working public game**.

**Not for today:** earphones, seller QR/queue management, recording, accounts,
wallets, real or scarce play money, auctions, a second channel vote, or a
product catalogue. News/Wildlife can inspire a private seller brief later.

---

<details>
<summary>Previous handoff: the shipped News/Wildlife game (reference only, not current assignments)</summary>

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

</details>
