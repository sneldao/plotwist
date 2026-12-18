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

The multiplayer room mode (same pipeline, crowd votes the twist across physical
phones) remains live and linked as the bigger vision — but the submission stands
on the solo game anyone can play in one browser tab, alone, right now.

## Submission form copy (paste-ready, solo-first)

**Title**

> plotwist — the AI-generated pitch gauntlet. Generative UI that turns on its user.

**Short description** (~2 sentences, leaderboard card)

> Most generative UI serves its user. plotwist's sabotages them: one prompt writes a 30-second game show around you — absurd product, secret seller brief, a buyer who reveals themselves mid-pitch — then scores your improvised performance out loud. AI wrote the product, the brief and the buyer. You have 30 seconds. Sell.

**Long description**

> Every generative UI demo answers one person on one screen, and every one of them is trying to help. plotwist is the inversion: a live OpenUI Lang `ShowScript` streams in and becomes a game show built around *you* — a product you didn't choose, a hidden flaw you must spin, a claim you must never make, and a simulated buyer whose identity is the twist, revealed ten seconds into your pitch. You perform aloud (mic energy or hold-to-project at full parity), play opening/pivot/closer tactic cards, and try to beat the buyer's conviction threshold before the buzzer.
>
> The scoring is the point: a deterministic, fully itemized verdict receipt — opening +18, voice energy +17, dead air −4 — so every loss is explainable and every run is a rep. It is genuinely useful as a solo pitch/improv trainer: cold-reading, thinking on your feet, measurable feedback, no coach or room required. Three-lot arcade runs with ranks, a practice mode with a coaching receipt, and a deterministic daily lot (same lot worldwide, Wordle-style) give it a reason to come back tomorrow.
>
> Generation is real and visible: click **Generate my show** and watch OpenUI Lang stream live in the page — product, seller brief, twist options, buyer — before it deals as a playable lot badged GENERATED. The pipeline is Nebius Token Factory through the OpenUI Gateway behind a Supabase Edge Function, with a strict parser + game-contract validator; anything invalid falls back to a curated deck that is always labelled CURATED — never presented as generated.
>
> Before each generation, the Edge Function pulls live trending topics through Monid and injects them into the prompt — so generated products, twists and verdicts can riff on what is actually happening today. This applies to solo lots too: they are generated through the same pipeline.
>
> The same ShowScript pipeline also drives a multiplayer room mode (host + projector + audience phones voting the twist mid-pitch, linked below) — the physical-room vision the solo game grew out of. The solo game is the artifact anyone can play right now, alone, in one tab.
>
> Built with OpenUI Lang + `@openuidev/react-lang` + `@openuidev/react-ui`, Supabase (Anonymous Auth, Postgres, Realtime, Edge Function generation), Monid live-trends integration, and a pure reducer game core (clock-injected, fully tested — no randomness decides the sale). No account, no install, no camera required; mic amplitude is optional, processed locally, never recorded or uploaded.

**Links**

- Play it now (solo): https://sneldao.github.io/plotwist/?mode=solo
- Daily lot: https://sneldao.github.io/plotwist/?mode=solo&daily=1
- Multiplayer room mode: https://sneldao.github.io/plotwist/?mode=showrunner
- Repo: https://github.com/sneldao/plotwist

**Track:** Wildcard.

**Monid use (Best Use of Monid, $1,500):** the showrunner Edge Function calls Monid's `litescrape /google/trends` endpoint on every generation (10-minute cache, graceful fallback) and injects up to 8 live trending queries into the ShowScript prompt. Verified live on production 18 Dec via the `x-monid-trends: 8` response header on a real generation. Implementation: `supabase/functions/showrunner/index.ts`; notes in `docs/supabase.md`.

## Film script — solo, 60 seconds (main Wildcard submission)

Everything is filmable by one person: screen capture (16:9, 1080p) of the
deployed `?mode=solo` page plus **live voice performance** — the voice is the
product, so the mic must be on and the energy meter visibly moving. Optional
small webcam inset of the performer in a corner during the pitch beat if it
cuttingly helps, but screen + voice is sufficient. **Use generated lots only**,
never the curated deck, and keep the streaming OpenUI Lang readable on screen
for ≥3 seconds.

| Time | Picture | Action / Audio | Burned-in caption |
| --- | --- | --- | --- |
| **0–3s COLD OPEN** | Mid-pitch: the buyer card flips from UNKNOWN BUYER to the revealed buyer mid-sentence | Performer stumbles/laughs live; reaction line on screen | “Ten seconds in, your buyer reveals themselves.” |
| **3–8s PREMISE** | Fast montage: verdict receipt breakdown, GENERATED LOT badge, daily lot | Voiceover: “AI writes a game show around you. You have 30 seconds to survive it.” | “Generative UI that turns on its user.” |
| **8–15s GENERATION** | Click **Generate my show**; streaming preview auto-opens | **OpenUI Lang visibly streaming ≥3s** — real generation provenance | “One click. Live OpenUI Lang writes the lot.” |
| **15–22s THE DEAL** | Generated lot deals: product card + secret seller brief (hidden flaw, never-claim, if-cornered) | Voiceover: “A product you didn't choose. A claim you can't make. A buyer you can't see.” | “Your secret brief. Their hidden threshold.” |
| **22–38s THE PITCH** | Live performance: start pitch, opening tactic card, energy meter moving with voice, buyer reveal slam at 10s, pivot card played | Real improvised pitch audio — this is the emotional payload | “Pitch aloud. Pivot when the twist lands.” |
| **38–48s THE CLOSE** | Final 5s window: closer card, conviction bar vs threshold marker, buzzer | Performance peaks; SOLD/UNSOLD lands | “Beat their threshold before the buzzer.” |
| **48–55s THE RECEIPT** | Verdict receipt, itemized: opening / energy / pivot / closer / dead air | Voiceover: “Every point explained. No AI judging your words — just the math of your performance.” | “Deterministic scoring. Every loss explainable.” |
| **55–60s END CARD** | Run-complete rank screen → end card with URL | “New lots generated every run. Daily lot tomorrow. Free, one tab, no account.” | “plotwist — AI wrote the show. You have 30 seconds. Sell. sneldao.github.io/plotwist/?mode=solo” |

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

### X — main post (publish natively with the 60s video, submit same hour)

> Most generative UI serves its user. Mine sabotages them.
>
> plotwist for @openuidev's Burn the Chat: one OpenUI prompt writes a 30-second game show around you — absurd product, secret brief, a buyer who reveals themselves mid-pitch. You improvise aloud, it scores the math of your performance. AI wrote the show. You have 30 seconds. Sell.
>
> Play it: https://sneldao.github.io/plotwist/?mode=solo
> Vote: [burnthechat project link]
> #BurnTheChat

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
- [ ] GitHub Pages deploy of hero CTA confirmed live on `?mode=solo`
- [ ] 60s film shot with live voice performance, generated lots only, OpenUI Lang stream readable ≥3s
- [ ] 15s vertical cut edited; legibility checked at 360px width muted
- [ ] Build saved on `burnthechat.com` under **Wildcard** with solo-first title/description
- [ ] Public X post tagging **@openuidev** with the project link (required for the entry to count)
- [ ] Entry verified/accepted on leaderboard (confirming first-150 credits eligibility)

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
