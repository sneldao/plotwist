# Plot Twist: Mystery Lot, Mystery Buyer

**Status: single-device rehearsal implemented locally; multiplayer rollout is
not implemented.** The existing sales rooms, buyer QR flow and OpenUI
showrunner are unchanged.

A random item makes the round fresh. Finding out who's buying changes the pitch.

## Round Flow

1. **Deal the mystery lot.** Reveal one familiar object with one absurd feature before the seller goes on air. Shuffle a small curated deck, deal a different lot to each seller, and avoid an immediate repeat when reshuffling.
2. **Go on air.** The seller has 30 seconds total. Give them the first 10 seconds to make their opening case without knowing the buyer.
3. **Reveal the buyer.** At 20 seconds left, announce **PLOT TWIST** on the projector with one buyer archetype and one concrete need. Don't pause the clock. For example: an umbrella that only opens indoors is now for haunted-house operators who need a surprise that resets between tours.
4. **Open buying.** Buyers decide whether the seller made the pivot. Keep the QR visible throughout the multiplayer pitch and open **I'd buy it** only after the reveal. One tap per buyer per pitch, no payment.

Keep the first version to one twist per pitch. Pick combinations with a playable connection but no single right answer. Static cards are enough; no generated dialogue, audience votes, roleplay personas, or additional objections. Livewire can reward delivery, but it never decides who buys, when to reveal, or whether the round works.

The single-player direction that grows out of this rehearsal — simulated
buyer with an explainable conviction model, tactic cards plus optional voice
energy, practice receipts and 3-lot arcade runs — is designed in
[docs/SINGLE-PLAYER.md](SINGLE-PLAYER.md) — built at `?mode=solo`
(Phases 0–3, incl. generated lots). It does not change this rehearsal's scope.

## Current rehearsal implementation

- Route: `?mode=sell&rehearse=1`, also linked as **Try the plot twist** on the sales homepage.
- Single device only: no backend, room code, QR, remote buyers, camera, or real payment state.
- The local deck currently contains eight curated lots.
- The buyer reveal happens 10 seconds into the 30-second clock without extending or resetting the deadline.
- The practice buy button is disabled until the reveal, becomes a one-tap `Bought!` state, and does not represent a remote buyer.
- `tests/sales-rehearsal.test.js` covers reveal timing, sale gating, duplicate taps, deck exhaustion, no immediate reshuffle repeat, next-seller reset and timer disposal.

## Rollout

- **Now: rehearsal.** Start the dev server with `npm run dev` and open `?mode=sell&rehearse=1`, or choose **Try the plot twist** on the homepage. Use the existing broadcast board with a local deck, a timed reveal, and a clearly labelled on-screen practice buy. Existing rooms are unchanged.
- **After a room playtest: multiplayer.** Move the deal and reveal into the default sales-room flow, with one authoritative deal and reveal deadline per pitch, the same reveal on the projector and buyer phones, and the sale window enforced by the server. Preserve the room link between sellers and handle refresh, late joins, and duplicate taps. Keep Showrunner separate until the core loop earns its place.

## What To Watch

Run three rounds with different sellers and at least two spectators. Start with just: "Sell the item on screen when you're on air." Do not explain the buyer in advance. Watch for a laugh or visible reaction at the reveal, and write down the seller's first sentence afterward: did they change the pitch to address the new need? Ask a spectator to retell what changed. Note combinations that stall the seller, and, in multiplayer, whether people find and use the buy action without prompting.
