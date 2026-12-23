# Burn the Chat — submission package

**Updated 18 Dec 2026 — pivoted to the single-player submission.** Entries
close 20 Dec 2026, 11:59 PM PT; voting closes 21 Dec, 11:59 PM PT; winners
announced 22 Dec. Target submission: **18–19 Dec**.

> **Pivot note (18 Dec):** the physical-room multiplayer film plan was
> abandoned — it needed a crowd that could not be assembled in time. The
> submission is now **plotwist solo** (`?mode=solo`): a complete single-player
> game that already exists, is genuinely useful as a pitch/improv trainer, is
> filmable by one person, and is powered by the same live OpenUI generation
> pipeline (including Monid trends) as the multiplayer room mode, which stays
> linked as the bigger vision. Historical room-mode plans live in git history
> and [docs/BURN-DEMO.md](BURN-DEMO.md).

> **19 Dec film update:** Solo leads. The final reveal shows the same Apology Toaster brief in multiplayer, with an audience vote driving the projector and seller cue. This is a local multi-view capture, not footage of a physical crowd.

This file is the paste-ready kit: competitive positioning, form copy, the solo
film script, launch posts, and checklist. Design and evidence contract live in
[docs/BURN-THE-CHAT.md](BURN-THE-CHAT.md); solo design rationale in
[docs/SINGLE-PLAYER.md](SINGLE-PLAYER.md).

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
| **plotwist** | **a live-generated 30-second game show written around one human performer — the generated UI is not the app, it is the script you must survive** | **The inversion entry — generative UI that sabotages its user instead of serving them, scored deterministically while they improvise aloud** |

**Differentiation rule:** every other entry uses generative UI to *help* its
user — build an OS, a board, a synth, a co-op game. plotwist is the inversion:
the generated UI is adversarial. It hands you a flawed product, a secret brief,
a claim you must never make, and a buyer who reveals themselves mid-pitch — then
scores whether you improvised your way out. The defensible claim:

> **Most generative UI serves its user. plotwist's turns on them.**  
> **AI wrote the product, the brief and the buyer. You have 30 seconds. Sell.**

Lead with the solo game anyone can try in one tab. Then show what changes when
friends can interrupt the pitch.

## Submission form copy (paste-ready, solo-first)

**Title**

> plotwist — AI-generated pitch gauntlet. Generative UI that turns on its user.

**Short description** (~2 sentences, leaderboard card)

> One prompt. A game show. Play alone or turn the room into the interface. In solo, OpenUI deals you an absurd product, a secret brief and a simulated buyer who appears ten seconds into your pitch. In multiplayer, your friends choose the twist. You have 30 seconds. Sell. Play: https://sneldao.github.io/plotwist/?mode=solo

**Long description**

> Every generative UI demo answers one person on one screen, and every one of them is trying to help. plotwist is the inversion: a live OpenUI Lang `ShowScript` streams in and becomes a game show built around *you* — a product you didn't choose, a hidden flaw you must spin, a claim you must never make, and a simulated buyer whose identity is the twist, revealed ten seconds into your pitch. You perform aloud (mic energy or hold-to-project at full parity), play opening/pivot/closer tactic cards, and try to beat the buyer's conviction threshold before the buzzer.
>
> The scoring is the point: a deterministic, fully itemized verdict receipt — opening +18, voice energy +17, dead air −4 — so every loss is explainable and every run is a rep. It is genuinely useful as a solo pitch/improv trainer: cold-reading, thinking on your feet, measurable feedback, no coach or room required. Three-lot arcade runs with ranks, a practice mode with a coaching receipt, and a deterministic daily lot (same lot worldwide, Wordle-style) give it a reason to come back tomorrow.
>
> Generation is real and visible: click **Generate my show** and watch OpenUI Lang stream live in the page — product, seller brief, twist options, buyer — before it deals as a playable lot badged GENERATED. The pipeline is Nebius Token Factory through the OpenUI Gateway behind a Supabase Edge Function, with a strict parser + game-contract validator; anything invalid falls back to a curated deck that is always labelled CURATED — never presented as generated.
>
> Before each generation, the Edge Function pulls live trending topics through Monid and injects them into the prompt — so generated products, twists and verdicts can riff on what is actually happening today. This applies to solo lots too: they are generated through the same pipeline.
>
> In multiplayer, one OpenUI ShowScript gives the host a console, the seller a private brief and the audience a vote on their phones. The winning option takes over the projector and gives the seller a cue to improvise. The same phones then become buy buttons. No chat box anywhere.
>
> Built with OpenUI Lang + `@openuidev/react-lang` + `@openuidev/react-ui`, Supabase (Anonymous Auth, Postgres, Realtime, Edge Function generation), Monid live-trends integration, and a pure reducer game core (clock-injected, fully tested — no randomness decides the sale). No account, no install, no camera required; mic amplitude is optional, processed locally, never recorded or uploaded.

**Links**

- Play it now (solo): https://sneldao.github.io/plotwist/?mode=solo
- Daily lot: https://sneldao.github.io/plotwist/?mode=solo&daily=1
- Multiplayer room mode: https://sneldao.github.io/plotwist/?mode=showrunner
- Repo: https://github.com/sneldao/plotwist

**Track:** Wildcard.

**Monid use (Best Use of Monid, $1,500):** the showrunner Edge Function calls Monid's `litescrape /google/trends` endpoint on every generation (10-minute cache, graceful fallback) and injects up to 8 live trending queries into the ShowScript prompt. Verified live on production 18 Dec via the `x-monid-trends: 8` response header on a real generation. Implementation: `supabase/functions/showrunner/index.ts`; notes in `docs/supabase.md`.

## Film — solo first, multiplayer reveal (62 seconds)

| Time | Picture and sound |
| --- | --- |
| 0–7.3s | Wedding caterers interrupt the pitch. Cut back to the radial stage. |
| 7.3–18s | The buyer brief and 3.5 seconds of real OpenUI Lang give way to Apology Toaster. “One prompt in. A game show out. No chat box anywhere.” |
| 18–52.5s | Pitch, buyer reveal, pivot and itemised SOLD verdict. |
| 52.5–57.1s | “One program. Every interface in the room.” The audience picks THE PLATE IS LATE. The projector announces it; the seller gets “Blame the clock, then hand over the apology slice.” |
| 57.1–62s | Play solo / host a room. |

**18-second room companion:** Show the product, seller brief, vote, projector takeover and cue, then follow the audience's buy action to the first sale.

**Capture notes:** The solo take uses the deployed game with hold-to-project and a scripted, dubbed pitch. For multiplayer, the generated ShowScript was transcribed from that take and replayed through the real room views against an isolated local PostgreSQL database. The vote and in-game buy are automated interactions by one test audience member, not evidence of a physical playtest.

**15-second vertical cut (9:16 for X):** 0–3s buyer reveal slam + reaction →
3–8s generation streaming flash → 8–12s pitch energy + conviction climbing →
12–15s verdict + end card with link.

### Failure-proofing the take

- Play one warm-up generated run before rolling; know your opening pitch beats.
- Record 2–3 full takes of the pitch beat — pick the funniest improvisation.
- If generation fails validation mid-take, the UI falls back to curated and
  labels it — stop and retake; never present a CURATED lot as generated.
- Check legibility at 360px width muted: product name, buyer reveal, verdict
  numbers must read without squinting.
- Verify `x-monid-trends` is non-zero on a generation shortly before filming
  (`curl` recipe in `docs/supabase.md`) so the trends line in any VO/caption is
  true for the take.

## Launch copy

### X — main post (62-second film)

> Most generative UI serves you. Mine turns on you.
>
> OpenUI wrote the product, the brief and the buyer. You have 30 seconds. Sell. Or bring friends and let them pick the twist.
>
> @openuidev #BurnTheChat
> Play: https://sneldao.github.io/plotwist/?mode=solo
> Vote: [burnthechat project link]

### X — room reply (18-second demo)

> One OpenUI script. Your friends vote on their phones. The winning twist hits the big screen and you get a secret cue. Keep selling.
>
> Host: https://sneldao.github.io/plotwist/?mode=showrunner

### X — follow-up thread (reply carries the 15s vertical cut)

> Under the hood in 4 beats:
> 1. Click generate → OpenUI Lang streams a ShowScript live in the page
> 2. A strict parser + game-contract validator turns it into a playable lot — invalid output falls back to a curated deck, always labelled
> 3. Scoring is a pure deterministic reducer: opening card, voice energy, pivot, closer timing, dead-air penalty — no LLM judging your words
> 4. Live trending topics (via Monid) feed every generation, so shows riff on today
>
> Same pipeline drives a multiplayer room mode. No chat box anywhere.

### LinkedIn (same day)

> I entered OpenUI's Burn the Chat buildathon with plotwist — a game show that generative UI writes around you, instead of for you. Each run streams a live OpenUI Lang script into a 30-second pitch challenge: an absurd product, a secret seller brief, and a simulated buyer who reveals themselves mid-pitch. You perform aloud; a deterministic scoring receipt explains exactly why you won or lost. It's a genuinely useful solo improv/pitch trainer — and the same pipeline drives a multiplayer party mode. Voting closes 21 Dec — link in comments.

### Short DM ask (friends, builder communities)

> Quick favour — I entered OpenUI's Burn the Chat with plotwist (AI writes a 30-second game show around you and scores your improvised sales pitch — it's ridiculous and genuinely good practice). Voting closes 21 Dec — would love a look/vote if it makes you laugh: [link].

## Submission record — 19 Dec 2026

- Burn the Chat project: https://www.burnthechat.com/leaderboard/?project=e7e2f92f-7243-49a2-ab4b-9cc9cd03a9fe
- Public project API status at submission check: `accepted`, track `wildcard`, leaderboard rank 307, 0 upvotes; post verification remained in progress (`verified: false`, submissions page state `VERIFYING`) after submission.
- YouTube demo (unlisted): https://youtu.be/W6I3OUHCw98 — 62 seconds, playback verified.
- Required X post: https://x.com/thisyearnofear/status/2134280338096414774 — 62-second film attached; `@openuidev` and the project vote link verified in the rendered post.
- X room-demo reply: https://x.com/thisyearnofear/status/2134282096285716764 — 18-second multiplayer companion attached.
- Maker name shown publicly as `Papa Jams`.

## Schedule (18 → 22 Dec)

| Day | Do |
| --- | --- |
| **18 Dec (today)** | **Done:** solo hero CTA shipped + verified end-to-end in dev; production generation verified (`x-monid-trends: 8`). Film 2–3 takes of the 60s script this evening. |
| **19 Dec** | Edit 60s 16:9 + 15s 9:16 vertical. Check 360px muted legibility. **Submit on burnthechat.com (Wildcard), publish X post tagging @openuidev, verify accepted.** Cross-post LinkedIn. |
| **20 Dec** | Entries close 11:59 PM PT. Buffer/reshoot day. Final reminder post. |
| **21 Dec** | Voting closes 11:59 PM PT. Morning + evening reminders with direct vote link. Reply to comments fast. |
| **22 Dec** | Winners announced. Thank players and voters publicly. |

## Pre-submit checklist

- [x] Solo mode complete: generated lots, tactics, verdict receipt, practice mode, daily lot
- [x] Generate-my-show hero CTA shipped; streaming preview auto-opens during generation
- [x] Production verified: `x-monid-trends: 8` on live generation (18 Dec)
- [x] `npm test` (73/73), `npm run lint` green
- [x] GitHub Pages deploy of hero CTA confirmed live on `?mode=solo` (19 Dec: page 200; live panel bundle contains “Generate my show”)
- [x] 62s solo-first film and 18s room companion rendered; review before publishing
- [ ] 15s vertical cut edited; legibility checked at 360px width muted
- [x] Build saved on `burnthechat.com` under **Wildcard** with solo-first title/description — public API reports `status: accepted`
- [x] Public X post tagging **@openuidev** with the project link (required for the entry to count): https://x.com/thisyearnofear/status/2134280338096414774
- [x] Entry accepted on leaderboard (public project API, 19 Dec); post verification remained in progress after submission (`VERIFYING`), and the credit pool was already shown as fully claimed

## Honest limitations (keep accurate in every public copy)

- The buyer is simulated and deterministic by design — no LLM judges the
  performance; the receipt is the product. Never imply otherwise.
- Mic input is amplitude-only, processed locally, nothing recorded or uploaded;
  hold-to-project has full scoring parity.
- Generated lots fall back to the curated deck on any generation/validation
  failure, always labelled CURATED — never presented as generated.
- The Livewire replay telemetry option is a scripted fixture for evidence, not
  camera input; do not describe it as live sensing.
- Multiplayer room mode works but has no five-person physical playtest yet;
  seller cues there are visually role-hidden rather than cheat-proof.
