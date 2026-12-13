# Burn the Chat — submission package

**Prepared 13 Dec 2026. Entries close 20 Dec 2026; voting closes 21 Dec;
winners announced 22 Dec.** Submit **15–16 Dec** (see schedule below).

> **Bonus demo challenge (13 Dec):** post a short video on X tagging
> @openuidev with the project link **before Sun 11:59 PM PT** for a chance
> at Claude Max / ChatGPT Pro. The shot-by-shot viral plan, capture mode
> (`?mode=showrunner&spike=1&demo=1`) and paste-ready post copy live in
> [docs/BURN-DEMO.md](BURN-DEMO.md) — executing it today also brings the
> submission itself forward.
This file is the paste-ready kit: form copy, film shotlist, launch posts,
and the vote plan. Design/evidence contract lives in
[docs/BURN-THE-CHAT.md](BURN-THE-CHAT.md).

## What the field actually looks like (leaderboard, 13 Dec)

From `burnthechat.com/api/leaderboard`, fetched today:

| Race | Leader | Angle |
| --- | --- | --- |
| Hottest Build (most upvoted overall) | 225 votes (Wat), then 211, 201 | A 50-vote target is obsolete. The PS5 bundle needs a distribution blitz, not a hope. |
| Wildcard (judged: originality, real demo, audience reaction) | Splitwire 64, kui 62, OpenUI Phosphor 19, Clamshell 19 | **This is the winnable prize.** Judged on quality, and the vote leaders overlap heavily with single-maker renderer/app entries, not room-scale multiplayer. |
| First-150 accepted builds | $100 OpenUI credits each | Submit early (15–16 Dec), don't gamble on spots lasting to the 20th. |

Wildcard definition from the site: “Put OpenUI somewhere surprising… Runs
live, no mockups… Weird is good.” **A Wildcard entry must include a video of
it running on the real thing.** plotwist's axis versus the current Wildcard
field:

| Entry | OpenUI becomes… |
| --- | --- |
| Splitwire | one document driving two game consoles |
| kui | a Rust desktop OS |
| Phosphor | a CRT oscilloscope / synth |
| Clamshell | lid-angle densities of one answer |
| **plotwist** | **a whole room: projector + seller cue + every audience phone, driven by a live human performance** |

No other entry needs a second human in physical space to complete the loop.
That is the originality claim; the film must prove it in the first 15 seconds.

## Submission form copy (paste-ready)

**Title**

> plotwist — the AI showrunner. One prompt changes the room.

**Short description** (~2 sentences, leaderboard card)

> A host types a party brief and OpenUI generates a ShowScript that becomes a live game show everywhere at once: the projector board, the seller's secret cue card, and every audience phone. The audience picks the twist mid-pitch, the seller improvises, and phones turn into buyer remotes while the SOLD counter climbs on the big screen.

**Long description**

> Most generative UI answers one person on one screen. plotwist's answer is a room. One OpenUI Lang `ShowScript` — generated live from a host's brief (“Office Christmas party. Cursed smart-home objects.”) — renders as role-specific interfaces through the official OpenUI renderer: a public projector stage, a private seller brief, audience phones that vote on the plot twist and then become buyer remotes, a host console, and a generated verdict. Generated buttons (`@VoteTwist`, `@BuyIn`, `@StartPitch`, `@NextSeller`) fire real actions against a Supabase-backed room: server-owned 30-second deadlines, one receipt per buyer, twist votes locked at the reveal, late joiners rendering the same persisted program.
>
> The seller is the input device. Mid-pitch the winning twist interrupts the projector as a broadcast takeover, flips the seller's cue to a recovery line, and the seller has to keep selling under the new reality — while the first sale pops the SOLD counter on the big screen, mid-sentence. The next show pre-generates in the background during the pitch and arms the instant the next seller is ready, so the room never waits on inference.
>
> Built with OpenUI Lang + the React renderer, Supabase (Anonymous Auth, Postgres, Realtime, Edge Function generation via Nebius Token Factory), and a strict parser + game-contract validator (20/20 evaluated generations valid). Works in a normal browser with no camera, no accounts, and no install. Honest limits: seller cues are role-rendered, not cheat-proof (the full program is room state); an offline-safe curated demo ShowScript exists and is labelled as such wherever it is used — it is never presented as live generation.

**Links**

- Live multiplayer room: https://sneldao.github.io/plotwist/?mode=showrunner
- Four-surface spike (single-window proof of simultaneity): https://sneldao.github.io/plotwist/?mode=showrunner&spike=1
- Repo: https://github.com/sneldao/plotwist

**Track:** Wildcard.

## Film plan — screens only, 60 seconds

Wildcard requires video of it running on the real thing. Screen capture is
honest provided the edit never implies the spike's four panels are four
physical devices. Recommended hybrid: **room-mode projector for the cold
open and the buy; spike four-panel view for the generation cause-and-effect;
a 10-second room-mode cutaway (projector window + audience-phone window
from the same room code) as device-sync proof.** Add a webcam picture-in-picture
of the seller performing aloud — a real human reacting is the closest honest
substitute for the audience-reaction criterion, and it is the seller, not a
fake crowd, who must react.

### Setup (do once, before recording)

1. Deploy latest `main` to GitHub Pages and hard-refresh the live URLs.
2. In the **room mode**, create a room, open projector + audience + seller
   surfaces in separate windows sized for tiling. Generate seller 1's show
   live; if validation rejects it, regenerate (edit out the retry) — never
   cut a fixture arm into the “live generation” beat.
3. In the **spike**, leave the curated fixture loaded for the cold open.
4. Record at 1080p+. Captions below are burned-in text overlays, added in edit.

### Shotlist

| Time | Picture | Action | Burned-in caption |
| --- | --- | --- | --- |
| 0–4s | Room-mode **projector**, already live, twist just revealed | **PLOT TWIST takeover slams in**; seller (webcam PiP) reacts out loud | “The AI didn't reply. It changed the room.” |
| 4–8s | Seller PiP improvises the recovery line | Keep talking through the interruption — this is the reaction shot | “Sell through it.” |
| 8–16s | Spike full screen (four panels) | Type brief, chaos 9, **Generate show**; OpenUI Lang streams in the host panel while all four surfaces assemble | “One prompt → OpenUI Lang → one ShowScript” |
| 16–24s | Spike, all panels | Start pitch; click a twist on the audience panel; seller brief visible in its panel only | “One program. Every interface in the room.” |
| 24–34s | Spike; compress the 10s wait | Twist reveal: projector takeover slams, seller-cue panel flips to “PLOT TWIST — SELL NOW” + recovery line; seller reacts on webcam | “The audience writes the twist. The seller eats it.” |
| 34–44s | Spike audience panel → projector panel | Click the generated buyer action; audience flips to “LOCKED IN”, **SOLD pops 0→1 on the projector** while seller is mid-sentence | “Generated button. Real room state.” |
| 44–50s | Host panel | Click **Next seller**; the pre-generated show arms instantly (no spinner) | “Next show pre-generated during the pitch. Zero dead air.” |
| 50–56s | Room-mode cutaway: projector window + audience window, same room code | Audience phone taps buy; projector counter moves — separate windows, separate URLs | “Separate devices. One synchronized room.” (10s of the film is room mode; the rest is honestly the spike.) |
| 56–60s | End card over the projector | Generated verdict line visible | “plotwist — the AI showrunner. Try it: link below.” |

**15-second vertical cut:** 0–4s takeover (crop projector panel), seller
reaction line, buy click → SOLD pop, end card. This is the X reply/repost asset.

### Failure-proofing the take

- Rehearse the full loop **three times** on the exact machine/network.
- Auto-pregeneration is on by default; one local attempt failed contract
  validation (`seller.persona` length) and the room correctly kept the
  current show — expect roughly that reliability, and keep the manual
  **Pre-generate next show** button in reach.
- If live generation stalls during the generation beat, stop, regenerate,
  and re-shoot that beat; do not substitute the demo arm there. The demo arm
  (“Arm curated demo show”) is for round-2 speed only and is labelled
  demo-fixture on screen, which is fine if shown.
- Keep the host console's streamed OpenUI Lang visible for ≥3s — judges need
  provenance that the room is generated, not hard-coded.

## Launch copy

### X — main post (publish with the 60s video, submit same hour)

> The AI didn't reply. It changed the room. 🔥
>
> I built plotwist for @openuidev's Burn the Chat: one OpenUI prompt generates a ShowScript that becomes a live game show across the projector, the seller's secret cue card, and every audience phone. The crowd votes the twist mid-pitch — then the seller has to improvise or flop.
>
> Vote here: [burnthechat project link]
> Play it live: https://sneldao.github.io/plotwist/?mode=showrunner
> #buildinpublic

### X — follow-up thread (post within the hour, replies carry the 15s cut)

> How it works, in 30 seconds:
> 1. Host types a brief → OpenUI Lang streams a ShowScript
> 2. Same program renders projector / seller / phones / host console
> 3. Audience picks the twist → seller improvises → phones become buyer remotes
> 4. Next show pre-generates during the pitch. Zero dead air.
>
> Every generated button fires real Supabase room state. No chat box anywhere.

### LinkedIn (same day)

> I entered Burn the Chat (OpenUI's buildathon) with plotwist — an AI showrunner that turns one prompt into a synchronized, room-scale game show. Instead of answering in chat, OpenUI Lang composes the projector, the performer's cue card, and the audience's phones. Built with Supabase realtime rooms and Nebius inference. Voting closes 21 Dec — link in comments.

### Short DM ask (friends, builder communities, Supabase Builder Day list)

> Quick favour — I entered OpenUI's Burn the Chat with plotwist (an AI-generated live game show across projector + phones). Voting closes 21 Dec and every vote genuinely moves it: [link]. 20-second video inside. Thank you!

## Schedule (13 → 22 Dec)

| Day | Do |
| --- | --- |
| **14 Dec** | Rehearse 3× (room mode + spike). Fix blockers only. Shoot generation beat + cold open. |
| **15 Dec** | Edit 60s + 15s vertical. **Submit on burnthechat.com (Wildcard), publish X post tagging @openuidev with the project link, verify “on fire” status.** Post LinkedIn. Send DM asks to first 20 people. |
| **16 Dec** | Pin the X post. Post 15s vertical as a standalone. Share in OpenUI Discord + builder communities. Ask Supabase Builder Day contacts (cross-over audience). |
| **17–19 Dec** | One new clip or angle per day (takeover reaction, SOLD pop, “60-second demo” repost). Reply to every comment within the hour — replies are distribution. |
| **20 Dec** | Entries close. Final push post: “Voting closes tomorrow.” |
| **21 Dec** | Voting closes. Morning + evening reminders with the direct vote link. |
| **22 Dec** | Winners announced. Thank voters publicly regardless of outcome. |

## Pre-submit checklist

- [ ] Latest code deployed (GitHub Pages + Supabase Edge Function unchanged)
- [ ] `npm test` (60/60 at time of writing), `npm run lint`, `npm run validate:showrunner`, `npm run build` all green
- [ ] Fresh room generated live end-to-end on the filming network
- [ ] 60s video + 15s vertical edited, captions burned in
- [ ] Build saved on burnthechat.com under **Wildcard** with title/description above
- [ ] Public X post tagging **@openuidev** with the project link (required for the entry to count)
- [ ] Entry status shows verified/on-fire; first-150 credits eligibility noted

## Honest limitations (keep accurate in every public copy)

- Pregeneration is host-local streaming with auto-arm on the next ready
  pitch (built 13 Dec); manual generation remains the fallback.
- The curated demo ShowScript is labelled “demo-fixture” in the room UI and
  must never be described as live generation.
- Seller cues are visually role-hidden, not cheat-proof.
- This entry's required path needs no camera; Livewire/SmartSpectra is a
  separate optional layer for a different submission and is not claimed here.
- Screens-only filming: the spike's four panels are one window rendering one
  program four ways; device-sync proof is the room-mode cutaway.
