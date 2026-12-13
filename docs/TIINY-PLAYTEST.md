# Tiiny playtest mirror

Official voter URL: https://sneldao.github.io/plotwist/
Feedback group: https://plotwist-playtest.tiiny.site/
Host a feedback round: https://plotwist-playtest.tiiny.site/?host=1

This mirror is a static snapshot. Originally release `5b0badb`
(10 Dec, artifact 16446548628, compared byte-for-byte to Pages before
upload); **updated 13 Dec to `000c8ac`** (solo mode, showrunner
pregeneration, metadata/OG/`og-solo.jpg`, manifest — built locally with
`npm run build`, zipped from `dist/` with `index.html` at the root, and
published via Dashboard → plotwist-playtest → Update → Update files →
Publish). Post-publish check: the live index references the identical
hashed bundle as local `dist/` (`index-CnsVU0qb.js`), and `og-solo.jpg` +
`manifest.webmanifest` return 200. It is
a separate static frontend pointed at the same Supabase project — rooms
created here are new rooms on this origin, and anonymous sessions do not
transfer between the two sites.

Feedback lives in the Tiiny Dashboard > plotwist-playtest > Analytics /
feedback panel; the on-page comments affordance is part of the mirror only.
The snapshot is not auto-deployed — GitHub Pages remains canonical.

## Update verification (2026-12-13)

Dashboard showed “Success! Your project is now live” and the row’s Modified
date moved to 13 Dec 26. Live HTML matches local `dist/` asset hashes;
`og-solo.jpg` and `manifest.webmanifest` serve 200. No in-browser round was
re-run on the mirror for this update — the identical build is covered by
the local/Pages verification in `docs/PROGRESS.md`.

## Verification (2026-12-10, original snapshot)

Checked with two isolated Chrome profiles on this origin — desktop host and
an iPhone-14-emulated audience — one fresh room (`F0C7970E`):

- Homepage loads anonymously and renders the animated preview (not framed;
  app region is a normal sibling of the Tiiny comments panel).
- Comments panel is reachable (open/close, "Set your identity", "Write a
  new comment") — nothing was submitted and no settings were changed.
- Manual preview cut works; "HOST A ROOM" created a room and rewrote the
  URL to `/?host=CODE`.
- Join anchor read `https://plotwist-playtest.tiiny.site/?room=CODE` —
  same-origin on the mirror; QR SVG present on stage.
- Audience joined via that link; channel buttons enabled only after the
  host opened voting.
- NEWS vote locked in via the press-and-hold gesture and acknowledged
  ("Your pick — hold the other to switch").
- Host "CLOSE VOTE & REVEAL" flipped both screens: stage showed
  "LOCAL MUG REFUSES TO COMMENT", the phone showed
  "PRESS: shout a question."
- "PLAY AGAIN" kept the same room code and returned the audience to the
  lobby.

Limits: browser emulation only — no physical phone was used.
