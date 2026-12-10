# Tiiny playtest mirror

Official voter URL: https://sneldao.github.io/plotwist/
Feedback group: https://plotwist-playtest.tiiny.site/
Host a feedback round: https://plotwist-playtest.tiiny.site/?host=1

This mirror is a static snapshot of the GitHub Pages release `5b0badb`
(artifact 16446548628, compared byte-for-byte to Pages before upload). It is
a separate static frontend pointed at the same Supabase project — rooms
created here are new rooms on this origin, and anonymous sessions do not
transfer between the two sites.

Feedback lives in the Tiiny Dashboard > plotwist-playtest > Analytics /
feedback panel; the on-page comments affordance is part of the mirror only.
The snapshot is not auto-deployed — GitHub Pages remains canonical.

## Verification (2026-12-10)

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
