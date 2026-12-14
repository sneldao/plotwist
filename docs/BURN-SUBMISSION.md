# Burn the Chat — submission package

**Updated 13 Dec 2026 (post-competitive review). Entries close 20 Dec 2026,
11:59 PM PT; voting closes 21 Dec, 11:59 PM PT; winners announced 22 Dec.**
Target submission: **16–17 Dec** once the UI compression pass and physical-room
film are complete.

> **Bonus demo challenge (13 Dec, Sun 11:59 PM PT):** if posting tonight for
> the short X challenge, save the build on `burnthechat.com` to mint the
> project link and post `media/burn-demo-v4-vertical.mp4` honestly (do not imply
> a physical crowd was present). Treat `v4` strictly as a short bonus/social
> teaser — **not** the primary Wildcard submission film. Historical v3/v4 notes
> live in [docs/BURN-DEMO.md](BURN-DEMO.md).

This file is the paste-ready kit for the main Wildcard submission: competitive
positioning, form copy, physical-room shotlist, launch posts, and checklist.
Design and evidence contract live in [docs/BURN-THE-CHAT.md](BURN-THE-CHAT.md).

## What the field actually looks like (full paginated leaderboard, 13 Dec ~21:20 UTC)

From `burnthechat.com/api/leaderboard` across all 6 pages (**141 accepted
projects**, **92 unique makers**; 50 Renderer, 74 Application, **17 Wildcard**):

| Race | Leaders | Strategic posture |
| --- | --- | --- |
| Hottest Build (most upvoted overall) | Wat 283, RackSmith 271, openui-solid 231, Austere-axi 171, Sensei 132 | **Not a realistic primary objective** unless the room clip goes viral. Treat upvotes as upside, not strategy. |
| Wildcard (judged: originality, real demo, “why would you even do that?”) | Splitwire 78, kui 68, Clamshell 25, OpenUI Phosphor 22; plus emerging entries like Burn the Cartridge, TraceBurn, Flock, E-ink Riddle | **The winnable prize.** Optimize every product and film decision for judge-fit, not vote farming. |
| First-150 accepted makers | $100 OpenUI credits (one per maker; 92 unique makers accepted so far) | Still open, but submit by **16–17 Dec** rather than waiting until the 20th. |

Wildcard definition from the site: “Put OpenUI somewhere surprising… Runs
live, no mockups… Weird is good.” **A Wildcard entry must include a video of
it running on the real thing.** How plotwist sits against the actual field:

| Entry | OpenUI becomes… | Why it clicks |
| --- | --- | --- |
| Splitwire | one live OpenUI Lang doc driving two asymmetric co-op heist screens + AST verifier | Coherent game fantasy; already occupies “one doc → multiple screens” |
| kui | a Rust x86-64 desktop OS you change by asking | Technical audacity and instant visible transformation |
| Burn the Cartridge | live OpenUI streamed over a 1989 Game Boy link cable | Extreme hardware “why would you even do that?” |
| TraceBurn | OpenUI Lang compiled into a manufacturable KiCad/Gerber PCB | Concrete physical artifact |
| E-ink Riddle / Clamshell | Kobo handwriting tablet / MacBook lid angle as zoom | Physical manipulation you can see immediately |
| OpenUI Phosphor / Flock | CRT oscilloscope synth / every component as an OS window | Playful, immediately legible mapping |
| **plotwist** | **AI-generated infomercial sabotage across a physical room: projector + seller cue + every audience phone** | **The social, embodied entry — real people sabotage a live human performer mid-pitch** |

**Differentiation rule:** never claim “plotwist is the only multi-screen OpenUI
game” (Splitwire exists) or “no other entry needs a second human.” The stronger,
defensible claim is:

> **One prompt turns a room full of people into the interface.**  
> **AI generated the product. Your friends chose the plot twist. Now sell it.**

## Submission form copy (paste-ready)

**Title**

> plotwist — AI-generated infomercial sabotage. One prompt turns the room into the interface.

**Short description** (~2 sentences, leaderboard card)

> AI generated the product. Your friends chose the plot twist. Now sell it. One OpenUI prompt becomes a live 30-second game show across a projector, the seller's secret cue card, and every phone in the room — the crowd sabotages the pitch mid-sentence, then phones flip into buyer remotes while SOLD climbs on the big screen.

**Long description**

> Most generative UI answers one person on one screen. plotwist turns a physical room full of people into the interface.
>
> A host types a party brief (“Office Christmas party. Cursed smart-home objects.”) and one live OpenUI Lang `ShowScript` streams into role-specific interfaces through `@openuidev/react-lang`: a public projector stage, a 3-line private cue card for the human seller, audience phones that vote on a mid-pitch plot twist and then flip into single-tap buyer remotes, a host console, and a closing verdict. Generated buttons (`@VoteTwist`, `@BuyIn`, `@StartPitch`, `@NextSeller`) fire real Supabase room RPCs with server-owned 30-second deadlines, one receipt per buyer, twist votes locked at the reveal, and late joiners rendering the same persisted program.
>
> Ten seconds into the pitch, the crowd's winning twist slams onto the projector and pins a recovery cue onto the seller's card — forcing a real human performer to improvise on the spot while audience taps move the `SOLD` counter mid-sentence. The next show pre-generates in the background during the pitch and arms automatically for the next seller so the room never waits on inference.
>
> Built with OpenUI Lang + `@openuidev/react-lang` + `@openuidev/react-ui`, Supabase (Anonymous Auth, Postgres, Realtime, Edge Function generation via OpenUI Gateway with Nebius Token Factory fallthrough), and a strict parser + game-contract validator (18/20 valid under tightened cue-card contracts; 20/20 on initial suite). Works in an ordinary browser with no accounts, no install, and no camera required. Honest limits: seller cues are visually role-hidden rather than cheat-proof (the full program is room state); an offline-safe curated demo ShowScript exists and is labelled `demo-fixture` wherever used — never presented as live generation.

**Links**

- Live multiplayer room: https://sneldao.github.io/plotwist/?mode=showrunner
- Four-surface spike (single-window diagram): https://sneldao.github.io/plotwist/?mode=showrunner&spike=1
- Repo: https://github.com/sneldao/plotwist

**Track:** Wildcard.

## Film plan — physical room, 60 seconds (main Wildcard submission)

Screen recordings alone will not beat hardware/OS Wildcard entries, and the
single-device spike does not prove “the room is the interface.” The primary
submission film must be shot in **room mode (`?mode=showrunner`) in a real
physical space** with **1 human seller and 3–5 audience members on real phones**
(put at least one phone on mobile data if possible) and **real room audio**.

- **Do not use the curated lamp fixture** for the hero round: live-generate a
  fresh, obviously non-lamp product and play that exact show end-to-end.
- **Cut the avatar booth** from the hero film: the human seller reacting is the
  emotional payload.
- **Keep OpenUI Lang visibly streaming** for ≥3 seconds on the host capture so
  judges see real generation provenance.
- **Optional Livewire beat (4–6s max):** include only if talking/expression
  camera validation passes cleanly and does not displace physical-room proof.
  Never include heart rate/pulse.
- **Use the spike** only as an optional 2–3s explanatory inset if needed, never
  as the main evidence.

### Setup (do once, before recording)

1. Hard-refresh the deployed GitHub Pages build after pushing the **UX
   compression pass** (implemented 13 Dec: clean stage/phone/cue surfaces, no
   stacked headers, offline telemetry hidden on projector, `AvatarBooth` gated
   to `?avatar=1`, live streaming OpenUI Lang visible on host console, ready QR
   bar on projector, 720p takeover fit verified).
2. Set up a static wide camera (horizontal 16:9, 1080p+) that frames **the
   projector/TV, the standing seller, and 3–5 seated audience members holding
   phones** in one shot, with clean room audio on the seller and crowd.
3. Record clean screen captures on the host laptop (live OpenUI Lang stream)
   and grab close-ups of 1–2 audience phones voting and tapping buy.
4. Run at least 2–3 live-generated rounds so you have one hilarious reaction
   round plus a quick second-round flash for generality.

### Shotlist

| Time | Picture | Action / Audio | Burned-in caption |
| --- | --- | --- | --- |
| **0–3s COLD OPEN** | Real seller mid-pitch in front of projector; winning **PLOT TWIST takeover slams** on screen | Real seller freeze/laugh + crowd laughter (hot room audio) | “AI generated the product. Friends chose the twist.” |
| **3–7s WIDE PROOF** | Static wide shot: projector + seller + 3–5 real phones in one room | Audience scanning/holding phones, seller standing on stage | “One prompt turns the whole room into the interface.” |
| **7–12s CAUSE** | Host console capture (clean screen) | Host picks/types brief, clicks **Generate show**; **OpenUI Lang visibly streams** (≥3s readable) | “One prompt → live OpenUI Lang → one ShowScript.” |
| **12–18s SYNC** | Fast cuts across real projector, seller cue card, and audience phones | Same freshly generated (non-lamp) product renders differently per role | “One program. Every screen in the room.” |
| **18–30s SABOTAGE** | Phone close-up → wide room shot | Audience taps between two generated twists; winning twist interrupts the projector | “The crowd votes the twist mid-pitch.” |
| **30–42s PERFORMANCE** | Seller closeup / medium shot | Seller reads pinned `PLOT TWIST — SELL NOW` recovery cue and improvises out loud | “Now sell through it.” |
| **42–50s PAYOFF** | Phone close-up → projector `SOLD` counter | Phones flip to generated buy button; taps move **SOLD** live while seller is still talking | “Generated button. Real sale, mid-sentence.” |
| **50–55s GENERALITY** | Quick flash of a second live-generated round | Different generated product, twist, and buyer action (proves not hard-coded) | “Next show pre-generates during the pitch.” |
| **55–60s END CARD** | Wide room laugh + verdict → clean end card with live URL | Generated verdict visible | “plotwist — AI-generated infomercial sabotage. One prompt. Every screen. One doomed seller.” |

**15-second vertical cut (9:16 for X replies/reposts):** 0–3s real twist
reaction → 3–7s phone tap + projector slam → 7–12s seller improvising + SOLD
pop → 12–15s end card with link.

### Failure-proofing the take

- Rehearse one warm-up round before rolling so the host knows the exact pacing
  and phones are already on the room URL.
- If live generation fails contract validation on camera, stop, regenerate, and
  re-shoot that beat — never splice the labelled `demo-fixture` arm into the
  live generation beat.
- Check mobile-feed legibility (300–500px wide): twist headline, buyer button,
  and `SOLD` counter must be readable without squinting, muted or unmuted.
- **Fallback if physical-room filming is impossible before 17 Dec:** do not
  pretend otherwise — shoot a tight room-mode multi-device desk setup (laptop
  display as projector + 2 real physical phones in hand + live human seller on
  camera speaking aloud) rather than relying on the single-window spike.

## Launch copy

### X — main post (publish natively with the 60s video, submit same hour)

> AI generated the product. Your friends chose the plot twist. Now sell it.
>
> I built plotwist for @openuidev's Burn the Chat: one OpenUI prompt turns a projector, a seller's cue card, and every phone in the room into a 30-second infomercial sabotage game. Ten seconds in, the crowd hijacks the pitch — then phones flip into buyer remotes while SOLD climbs mid-sentence.
>
> Vote here: [burnthechat project link]
> Play it live: https://sneldao.github.io/plotwist/?mode=showrunner
> #BurnTheChat

### X — follow-up thread (post within the hour, reply carries the 15s vertical cut)

> Under the hood, in 4 beats:
> 1. Host enters a brief → OpenUI Lang streams one `ShowScript`
> 2. Same program renders role-specific surfaces: projector stage, 3-line seller cue, single-action phones, host console
> 3. Generated buttons (`@VoteTwist`, `@BuyIn`) mutate live Supabase room state with server-owned deadlines
> 4. Next show pre-generates during the pitch so the room never waits
>
> No chat box. The room is the interface.

### LinkedIn (same day)

> I entered OpenUI's Burn the Chat buildathon with plotwist — AI-generated infomercial sabotage for a physical room. One OpenUI Lang prompt generates the projector stage, the performer's secret cue card, and every audience phone. Ten seconds into a 30-second pitch, the crowd's twist interrupts the screen and the seller has to improvise while phones turn into live buyer remotes. Built with `@openuidev/react-lang`, Supabase Realtime, and server-side streaming generation. Voting closes 21 Dec — link in comments.

### Short DM ask (friends, builder communities, Supabase Builder Day list)

> Quick favour — I entered OpenUI's Burn the Chat with plotwist (an AI-generated party game where friends sabotage your 30-second sales pitch from their phones). Voting closes 21 Dec — would love a look/vote if it makes you laugh: [link].

## Schedule (13 → 22 Dec)

| Day | Do |
| --- | --- |
| **13–14 Dec** | **Done (13 Dec):** shipped the **UX compression pass** (stage/phone/cue/host/projector QR, hide offline telemetry, gate `AvatarBooth` behind `?avatar=1`, expose live OpenUI Lang stream, verify 720p + 390px visual fit & gates). Push to deploy GitHub Pages. |
| **15 Dec** | Run the **physical-room playtest & shoot** (1 seller + 3–5 phones, ≥1 on mobile data, 2–3 live-generated non-lamp rounds, wide shot + phone close-ups + host stream capture). |
| **16 Dec** | Edit 60s 16:9 main film + 15s 9:16 vertical cut. Check 360px-wide muted legibility. **Submit on burnthechat.com (Wildcard), publish X post tagging @openuidev + project link, verify accepted/on-fire status.** Cross-post LinkedIn. |
| **17 Dec** | Buffer day if reshoot needed (still well ahead of deadline & credits cutoff). Pin X post; post 15s vertical reply; share in OpenUI Discord + builder communities. |
| **18–19 Dec** | Optional: only if Livewire real-camera validation passes cleanly, post a short talking/expression follow-up clip (never heart rate). Reply fast to comments. |
| **20 Dec** | Entries close (11:59 PM PT). Final reminder post. |
| **21 Dec** | Voting closes (11:59 PM PT). Morning + evening reminders with direct vote link. |
| **22 Dec** | Winners announced. Thank players and voters publicly. |

## Pre-submit checklist

- [x] UX compression pass implemented & visually verified (1280×720 projector + 390×844 phone)
- [x] `npm test` (70/70), `npm run lint`, `npm run validate:showrunner`, `npm run build`, `deno check supabase/functions/showrunner/index.ts` all green
- [ ] Physical-room playtest completed in `?mode=showrunner` with 1 seller + 3–5 audience phones (≥1 on mobile data)
- [ ] Hero round uses a live-generated, non-lamp ShowScript end-to-end (plus a brief second generated round flash)
- [ ] OpenUI Lang stream visibly readable for ≥3s in the film
- [ ] 60s 16:9 main film + 15s 9:16 vertical cut edited, real room audio mixed, captions checked at 360px width
- [ ] Build saved on `burnthechat.com` under **Wildcard** with updated title/description
- [ ] Public X post tagging **@openuidev** with the project link (required for the entry to count)
- [ ] Entry verified/accepted on leaderboard (confirming first-150 credits eligibility)

## Honest limitations (keep accurate in every public copy)

- Pregeneration is host-local streaming with auto-arm on the next ready
  pitch; manual generation remains the fallback.
- The curated demo ShowScript is labelled `demo-fixture` in the room UI and
  must never be described as live generation.
- Seller cues are visually role-hidden, not cheat-proof (the full program is
  delivered as room state).
- The core Burn the Chat path requires no camera, no Electron host, and no
  SmartSpectra key; Livewire talking/expression telemetry is a separate optional
  layer gated on real-camera validation, and pulse/heart rate/HRV are excluded.
- If any cutaway uses the single-device spike (`?mode=showrunner&spike=1`),
  label it honestly as a diagram — never imply four panels in one window are
  four physical devices.
