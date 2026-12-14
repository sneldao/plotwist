# Burn the Chat bonus demo — viral video plan

> **Status (updated 13 Dec, post-competitive review):** The screens-only spike
> cuts below (`v3`, `v4`) were produced for the 13 Dec short bonus-demo sprint
> and are **superseded for the main Wildcard submission** by the physical-room
> 60-second film plan in [docs/BURN-SUBMISSION.md](BURN-SUBMISSION.md). Review
> of `v4` against Wildcard competitors (Splitwire, kui, Wat, Clamshell, E-ink
> Riddle) showed four clear gaps: no real human reaction, no physical-room
> proof, the canonical lamp making generation look hard-coded, and the avatar
> booth distracting from the human performer. Keep `v4` only as an honest short
> social teaser if posting for the 13 Dec bonus window; build `v5` in real room
> mode (`?mode=showrunner`) after the UX compression pass.

**Bonus deadline: Sunday 13 Dec, 11:59 PM PT** (= 07:59 GMT Mon). Post a
short video on X, tag **@openuidev**, include the project link. Favourite
demo(s) win a month of Claude Max / ChatGPT Pro. The historical sprint plan
below used `?mode=showrunner&spike=1&demo=1`.

## The primitive (why this can stand out)

Every other demo shows **one screen answering one person**. Ours shows
causality across a whole room in a single frame:

> **One prompt → one generated program → projector, seller, and every phone
> change at once → and a human has to survive it live.**

Name it in the video: **“The room is the interface.”** The wedge is not the
generation (everyone has generation) — it's the *synchronized consequence*:
the crowd's tap flips the seller's cue card mid-sentence, the projector
slams a takeover, and the SOLD counter moves while the seller is still
talking. No other entry needs a second human's face to complete the loop.
The seller's live reaction is the emotional payload; the four-surface frame
is the proof.

## The video (35–40s, vertical-first)

Export **9:16 for X** (feed takeover, plays muted-friendly) and reframe the
same edit as **16:9 for the entry page**. Captions burned in, large, bottom
third. Chronology is deliberately broken: open on the climax, rewind, earn
it, loop back.

| Time | Picture | Sound / action | Burned-in caption |
| --- | --- | --- | --- |
| **0–3s HOOK** | Projector panel full-bleed: PLOT TWIST takeover already slammed; seller PiP frozen mid-breath | Seller audio: “…wait, what?” | “The AI didn't reply. It changed the room. 🔥” |
| 3–8s REWIND | Demo frame widens: host types brief, chaos 9, Generate — OpenUI Lang streams in host strip, all four surfaces assemble simultaneously | Stream visible ≥2s (provenance); room tone | “12 seconds earlier. One prompt → one ShowScript.” |
| 8–15s | Seller PiP large, performing the pitch out loud; audience panel glanced at | Real seller voice, no VO | “The crowd picks the twist…” (audience tap visible) |
| 15–23s REVEAL | Takeover slams projector-side; seller-cue panel flips to “SELL NOW” + recovery line; seller actually improvises it | Reaction + recovery line is the comedic beat — keep the best take | “…now survive it.” |
| 23–30s PAYOFF | Audience panel flips to buyer action; click; **SOLD pops 0→1 on projector** while seller still talking | Sale sting in the build's own SFX; seller keeps talking over it | “Generated button. Real sale, mid-sentence.” |
| 30–36s LOOP | Quick verdict flash → hard cut back to the takeover frame (matches frame 1) → end card 1.5s | — | “plotwist — the room is the interface. Vote: link in post 👇” |

Rules that make it replayable: first frame = climax; last frame *is* the
first frame (loop point); every caption readable muted; seller voice is
real room audio, never synthetic VO; generation is shown streaming (judges
distrust edited-in generation claims).

## Capture rig (build once, ~10 min)

- Open `?mode=showrunner&spike=1&demo=1` — clean frame: no hero, no fixture
  controls, projector tall-left, audience/seller right, host strip bottom.
- **Play demo loop** button runs hands-free: start → vote “ex” at 2.5s →
  reveal at 10s → buy at 12.5s. You perform to the seller cue throughout;
  your webcam is PiP bottom-right in the edit.
- Record screen + webcam separately. Before the real take: live-generate
  the show once (regenerate until parser-valid — expect most takes to pass;
  one known failure mode is `seller.persona` length). The generation beat
  in the edit must be a real streaming take; the loop itself may run on an
  already-armed program.
- File the room-mode cutaway only if time remains (projector + audience
  URLs, same room code) — nice-to-have proof, not required for the bonus.

## Today’s timeline (Sunday, hard deadline 23:59 PT)

| When (UK) | Do |
| --- | --- |
| Now → +1h | Save the Burn the Chat entry (copy in `docs/BURN-SUBMISSION.md`) to mint the **project link** — the X post cannot count without it. Add the video to the entry after filming. |
| +1–2h | Rehearse: 3 full demo-loop runs with webcam PiP framing. Pick the funniest recovery-line reaction; note its timestamp. |
| +2–3h | Film: (a) cold-open takeover take, (b) generation beat take, (c) full loop take. Keep room audio hot on the seller. |
| +3–4h | Edit vertical + 16:9 exports from the same timeline. Burn captions. Check muted playback and small-phone legibility. |
| By 20:00 PT | **Post on X** (copy below), attach video + project link, tag @openuidev. Upload same video to the entry. |
| 20:00–23:59 PT | Reply to own post with the 15s cut + live link; pin; share into OpenUI Discord + builder chats; reply to every comment fast (replies are distribution). |

## Post copy (paste-ready)

**Main post** (native video attached):

> The AI didn't reply. It changed the room. 🔥
>
> plotwist turns one @openuidev prompt into a live game show across the projector, the seller's secret cue card, and every phone — then the crowd votes a twist mid-pitch and the seller has to survive it. Live.
>
> Built for Burn the Chat: [PROJECT LINK]
> Play it: https://sneldao.github.io/plotwist/?mode=showrunner
> #buildinpublic

**Follow-up reply** (15s cut attached, within the first hour):

> The 15-second version: prompt → four interfaces → crowd twist → seller improvise → SOLD counter moves mid-sentence. No chat box anywhere. 👇

## Distribution notes

- Post natively (X punishes YouTube links in-feed); the entry page gets the
  16:9 file/link separately.
- First comment carries the live-play link so the main post stays clean and
  the algorithm sees engagement, not just outbound links.
- Tag @openuidev + (credits partner) @nebiusai on the main post; the bonus
  rules require @openuidev and the project link — do not bury either in a reply.
- Cross-post the same vertical to LinkedIn and your builder communities the
  same evening; ask for reposts of the *video*, not favours-for-votes hype —
  the challenge is judged on the demo being worth replaying.
- Entry submission itself still closes 20 Dec — posting today also banks
  the early-entry position from `docs/BURN-SUBMISSION.md`.

## Failure fallbacks (in order)

1. Generation invalid/slow on camera → stop, regenerate, re-shoot that beat.
   Never splice the labelled demo-fixture arm into the generation beat.
2. Seller reaction not funny → steal the recovery line from the generated
   cue and lean on the takeover + SOLD pop; the causality still carries it.
3. Time crunch → ship the 20s cut (hook → reveal → sold → loop). A tight
   loop beats a complete-but-flat 60s.
4. Deadline approaches → post what exists by 20:00 PT and reply with the
   improved cut later; an on-time good demo beats a perfect late one (late
   simply does not count).

## v3 production (executed 13 Dec, after the judge-feedback pass)

Direction changed after judge feedback (“over the top, built for social” —
mirroring burnthechat.com's own red/flame/sticker iconography, generically:
no copied mascot or logo). The v3 cuts are rendered and in `media/`:

- **`media/burn-demo-v3-16x9.mp4`** (1280×720, 26.8s, 1.3MB) and
  **`media/burn-demo-v3-vertical.mp4`** (1080×1920, same audio) — post-ready.
- **HyperFrames layer** (`media-src/index.html`, GSAP timeline): a literal
  chat-wall card that ignites (flames rise, glow builds) as
  **BURN THE CHAT** slams in with a white-flash cut; end card
  “IT CHANGED THE ROOM” in chunky offset-shadow type. Rendered to
  `hf-segment.mp4` and sliced into intro/outro segments.
- **Live footage:** fresh frame-sequence takes against current UI —
  generation take (real Nebius-fallback stream, `WILDCARD / GENERATED`)
  and the hands-free demo loop scrolled to the panels, capturing the
  countdown ring, LIVE bug, Flip-ready takeover, tally BarChart, and
  confetti at the sale. (agent-browser's recorder encoder fell behind in
  this environment; ego-browser timestamped frames + ffmpeg concat are
  the capture path.)
- **Sound design:** fully synthesized track (whoosh, boom, generation
  ticks, vote blip, reveal klaxon, sale airhorn + applause burst, end
  sting) timed to the edit beats; no copyrighted audio.
- **Seller cam caveat:** takes were captured headless, so the booth shows
  its designed placeholder card. To use a real performance: record
  yourself with `?demo=1` + Start seller cam on your machine, then swap
  the booth region (or re-run the loop capture) — the edit timeline and
  audio beats in this file's production notes map 1:1.

Rebuild: regenerate HyperFrames segment (`media-src`, `npm run render`),
re-capture frames, re-run the ffmpeg assembly from the timeline above
(intro 2.2s → hook takeover crop 3s → generation 6s → loop 13.3s → end
card 2.2s; captions burned with drawtext).

## v4 re-cut (13 Dec, later — Boiler Room skin + avatar booth)

After the judge-feedback redesigns (Boiler Room control-panel skin,
tally BarChart, Flip reveal, promoted Masky/Tavus/local avatar booth),
the video was re-recorded against current UI and re-edited on the same
timeline/audio beats:

- **`media/burn-demo-v4-16x9.mp4`** (1280×720, 27.1s) and
  **`media/burn-demo-v4-vertical.mp4`** (1080×1920 branded frame) —
  supersede v3 in the repo; v3 remains only in local Downloads copies.
- Generation segment now shows chips/slider brief control, live streaming
  to GENERATED, and the Masky avatar live in the booth (“Avatar opening
  video is live in the booth”) while generation streams.
- Loop segment shows the boiler skin throughout: valve countdown ring,
  LIVE bug, clipped twist levers, Flip-ready takeover, tally chart,
  confetti sale — no cream dashboard surfaces remain.
- Capture note: ego-browser frame-sequence timestamps drift vs the pitch
  clock under screenshot load, so the loop segment is assembled by frame
  index (vote ≈idx20, reveal ≈idx28, buy ≈idx32) with synth stings
  retimed to match (klaxon 21.8s, airhorn 23.4s).
- Known imperfections: sold caption partially overlays the dials strip;
  UI motion is ~3fps frame-sampled (HyperFrames segments are 30fps).
