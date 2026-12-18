# Supabase setup

## Progress | 10 December (VERIFIED)

- Org `snel`, project `plotwist`, region eu-west-2:
  <https://supabase.com/dashboard/project/tuuovvoleibwwmlpownk>
- Anonymous auth enabled.
- Migration `20261210190000` applied; `reveal` Edge Function deployed.
- Frontend envs live in gitignored `.env.local` for local runs
  (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`).
- Backend + browser verification results:
  `docs/PROGRESS.md` (2026-12-10, Agent B entry).

plotwist uses one Supabase project for anonymous auth, Postgres rooms/ballots,
Realtime reveal delivery, Storage prop photos and one Edge Function.

## Project setup

1. Create a project at supabase.com (any region).
2. In **Authentication → Sign In / Providers**, turn **anonymous sign-ins ON**.
3. Apply the migration:

   ```sh
   supabase db push --remote=<project-ref>
   ```

   or paste the files under `supabase/migrations/` into the SQL editor in
   filename order on a fresh project. The first migration creates `pt_rooms`,
   `pt_members`, `pt_ballots`, `pt_archive`, the `pt-props` storage bucket
   (3 MB, jpeg/png/webp), RLS policies and the `pt_enter`/`pt_act` RPCs.
   Apply migrations once; do not reset a live database during the show.

4. Deploy the Edge Function:

   ```sh
   supabase functions deploy reveal --use-api --remote=<project-ref>
   ```

   `verify_jwt = false` is intentional: the function forwards the caller's
   `Authorization` header into `pt_act`, which verifies the actual user and
   host in the database. There is no service-role key anywhere.

5. Copy `.env.example` to `.env` and fill in:

   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<publishable/anon key>
   ```

   Vite envs also work in hosted CI. No other secrets are needed; never ship a
   service-role key.

## Data model

- One live round per room: `pt_rooms.round_id`/`phase`/`winner`/`prop_path`.
- `pt_ballots` holds one row per voter per round — a voter may switch their
  choice while `phase='vote'`; ballots are locked once revealed.
- `pt_archive` keeps the previous reveal when `replay` starts a fresh round in
  the same room (same code, nobody rescans).
- Clients only `select` (room-scoped, own-ballot-only). Every write is an RPC.

## Show contract (`src/show/index.js`)

`createDemoShow()` — synchronous, in-memory, no network. Same phase machine as
live; the host may also vote to try both outcomes; `joinUrl` is `''`.
`createLiveShow({ code = null, host = false })` — async; `code`/`host` joins or
restores that room, `host: true` creates a new one.

Both return a `show` object:

- `show.subscribe(fn)` — calls `fn(snapshot)` synchronously, then on every
  change; returns an unsubscribe function.
- `show.openVote()`, `show.reveal()`, `show.replay()` — host actions.
- `show.vote('news' | 'wildlife')` — audience action; resolves after the vote
  is stored.
- `show.uploadProp(file)` — host, join phase; validates type/size, uploads to
  the room/round folder, sets `prop_path`.
- `show.dispose()` — unsubscribe realtime/polling.
- `show.configured` — `false` in demo.

Snapshot fields: `roomCode`, `joinUrl` (`<current path>?room=CODE`), `roundId`,
`phase` (`join` | `vote` | `reveal`), `winner` (`null` | `news` | `wildlife`),
`propUrl` (signed URL, refreshed before expiry), `myVote`, `isHost`, `mode`
(`demo` | `live`), `error`.

## Sales rooms (`?mode=sell`)

Sales is the public entry experience. Put `?mode=sell&host=1` on the
projector and use its QR to join as a buyer. `?mode=sell&join=1` is the
manual code entry. Only share the **buyer** link. Unqualified room and
restore links with existing channel-game codes retain their original meaning.

Migration `20261210200300_sales.sql` is additive. On a fresh project apply
all sales/showrunner migrations in filename order. Sales uses three core RPCs:

- `pt_sales_enter(p_code)` creates a room if the code is null; otherwise it
  adds the signed-in browser as a member. Existing host ownership is unchanged.
- `pt_sales_state(p_code)` reads the latest pitch, server time, official
  expiry, room total, host flag and **only the caller's** receipt status.
- `pt_sales_act(p_code, p_pitch, p_op)` accepts `start`/`next` from the
  host and `buy` from a member who is not the host. Each action locks the
  room, checks the pitch ID, and evaluates the database clock. One receipt
  and its increment commit together. A retry of the same purchase does not
  increment again. An empty pitch ends at zero, without a host close call.

Only `pt_sales_pitches` is added to Realtime, not the receipts table. Clients
subscribe for pitch changes and re-read their room-scoped state. `next` adds
a pitch; it never resets an old tally or changes the QR. The 30-second timer
requires no cron job or per-second database writes. A "buyer" is one anonymous
browser identity, not proof of a unique human; these are play sales, not money.

`tests/localdb/run.sh` uses a throwaway Postgres instance. For an explicit
hosted smoke test after migrations have propagated to the API:

```sh
node --env-file=.env.local tests/sales-live.mjs --project-ref <project-ref>
```

The hosted smoke test also exercises the Fiber payment-request migration:
buyer request creation, host-only invoice attachment, host-only final status,
current-pitch and room-wide paid applause aggregation, and premature-payment rejection. It uses synthetic
invoice metadata only; real Fiber settlement is proven separately by the local
spike and Electron host bridge.

### Fiber payment requests

Migration `20261214093000_sales_fiber_payments.sql` is additive. It adds
`pt_sales_payment_requests`, room payment defaults, payment-only RPCs and the
payment-request table to Realtime. Apply it after the earlier sales migrations.
The buyer-facing request RPC requires the current pitch id like the other sales
writes; host-only attach/finalize RPCs derive the current pitch server-side.
No service-role key or Fiber preimage is stored in Supabase.

The hosted check creates three anonymous identities, a new sales room and a
separate legacy room. It uses only the publishable key, waits through two
real pitch deadlines, and does not alter an existing room.

### Sales verification | 10 December

- London hosted project: a duplicate purchase from the first buyer held at
  one; the host received `SOLD 1` on the Postgres stream without polling. An
  independent buyer raised it to two. Another buyer could not read the first
  buyer's receipt. The second pitch timed out at zero. A separate legacy
  room still revealed News on an empty vote.
- Integrated **local production build**, hosted database, isolated browser
  sessions: lowercase code entry, buy, projector `SOLD 1`, buyer reload with
  receipt intact, expiry, and `SELLER 02 / SOLD 0` without rescanning all
  passed. This wasn't a physical phone or a mobile-data test.

The mystery-lot/buyer-reveal rehearsal at `?mode=sell&rehearse=1` is currently
frontend-only and uses none of these tables or RPCs. Multiplayer mystery lots
would need a future additive migration for the authoritative deal, reveal
deadline and sale-window rule; do not treat the rehearsal as deployed room
behavior.

## Showrunner room synchronization (deployed)

Migration `20261211122000_sales_showrunner.sql` is additive. It extends
`pt_sales_pitches` with the current pitch's `showscript` and ordered
`twist_ids`, and adds `pt_sales_twist_votes` with one changeable preference
row per member per pitch. Purchases remain in the original receipts/sold-count
ledger; the showrunner migration does not weaken the duplicate-purchase or
deadline guarantees.

Additional RPCs:

- `pt_sales_set_showscript(p_code, p_pitch, p_showscript, p_twist_ids)` —
  host-only, current-pitch-only and only while the pitch is ready. It enforces
  a size cap and exactly two distinct well-formed twist ids, then clears stale
  preferences for that pitch. The browser also requires the strict OpenUI
  parser + game-contract validation before calling this RPC.
- `pt_sales_vote_twist(p_code, p_pitch, p_twist_id)` — room members may choose
  or change one of the two generated twists before the ten-second reveal
  deadline. The server rejects unknown ids, stale pitches and late votes.
- `pt_sales_state(p_code)` — now an explicit-membership security-definer read.
  It returns the stored program, twist ids, caller's own vote, server reveal
  flag and majority winner. The first generated twist wins ties and is the
  no-vote fallback. Non-members receive null, as before.
  Migration `20261213160000_sales_twist_counts.sql` (13 Dec, pushed) adds
  `twistCounts` to the same read: aggregate per-twist counts **only after
  reveal** (empty object before), members-only via the existing gate, no
  voter ids exposed. Pre-reveal withholding prevents bandwagon effects and
  mid-round probing of other members' votes.

Only the pitch table is a Realtime publication. Votes are private until the
deadline; clients schedule a state refresh at the reveal, and pitch updates
(program edits, starts, sales and seller advancement) arrive through the
existing pitch subscription. Host audience-preview buttons are disabled so a
host cannot accidentally vote or buy from the control room.

Important privacy boundary: the renderer hides seller cues and controls by
surface, but this is not cheat-proof secrecy. The complete ShowScript is part
of room state so every member can render the same program; a technically
inclined audience member could inspect it. Treat seller cues as party-game
hidden information, not security-sensitive secrets.

## Showrunner generation backend (deployed; Nebius generation verified)

Burn the Chat generation adds migration
`20261211021500_showrunner_generation_events.sql` and Edge Function
`supabase/functions/showrunner`. The migration is additive and creates only
rate-limit events; it does not store party briefs. The function verifies the
caller session itself, calls `pt_showrunner_generation_start`, then proxies a
streaming OpenAI Responses API request to the configured inference provider.

Provider selection is server-side:

1. If `THESYS_API_KEY` is present, the function calls OpenUI Gateway first
   (streaming validation/correction) with `OPENUI_MODEL` (default
   `openai/gpt-5`). **Verified 13 Dec:** this account has no Gateway credits,
   so every model returns an in-stream `insufficient_balance` error. The
   function peeks the stream until the first output delta and falls through
   to Nebius on a pre-output error, so generation keeps working today;
   adding credits or a BYOK key at console.thesys.dev re-enables the
   correction path with no code change.
2. Nebius Token Factory direct inference (default model
   `deepseek-ai/DeepSeek-V4.1-Flash-1017-fast`, reasoning disabled) is the
   fallback whenever Gateway is unconfigured or errors before streaming.
   The response carries `x-showrunner-provider` naming the provider used.

OpenUI Cloud BYOK cannot accept the Nebius key directly: BYOK currently
supports native OpenAI, Anthropic and Google Vertex credentials only, with no
custom base URL. Nebius is therefore a direct inference provider here, not a
Gateway BYOK configuration. The generative-UI layer remains OpenUI: the model
writes OpenUI Lang against the serialized custom component library, the
official OpenUI renderer renders it, and `src/showrunner/validate.js` applies
the local parser plus game-contract checks. The strict contract requires the
generated `@VoteTwist`, `@BuyIn`, `@StartPitch` and `@NextSeller` wiring,
matching twist ids and interface length limits. Direct Nebius inference does
not receive Gateway correction, so those local checks and the batch evaluation
are the reliability evidence.

Deployment order matters:

```sh
supabase db push --remote=<project-ref>
supabase secrets set --env-file .env.nebius.local \
  NEBIUS_MODEL=deepseek-ai/DeepSeek-V4.1-Flash-1017-fast \
  NEBIUS_REASONING_EFFORT=none \
  --remote=<project-ref>
supabase functions deploy showrunner --use-api --remote=<project-ref>
```

`.env.nebius.local` is gitignored and contains only the server-only
`NEBIUS_API_KEY`. Never put inference keys in `.env.local`, never prefix them
with `VITE_`, and never commit them. `NEBIUS_BASE_URL` and
`NEBIUS_MAX_OUTPUT_TOKENS` may optionally be set as function secrets if the
defaults need to change. `THESYS_API_KEY` remains a valid fallback secret, but
Gateway is preferred whenever `THESYS_API_KEY` exists (with Nebius
fallthrough above); both keys are present on the hosted project.

`MONID_API_KEY` (optional) enables live trending topics in ShowScript
generation: the function calls Monid's `litescrape /google/trends`
endpoint (about $0.00015 per call, cached for 10 minutes per warm isolate,
60 seconds after a failed fetch) and injects the top queries into the
generation prompt. `MONID_TRENDS_GEO` (default `US`) selects the trends
region. Without the key, or on any Monid failure, generation proceeds
without trends. The `x-monid-trends` response header reports the number of
topics injected.

As of 2026-12-11 the generation and room migrations are pushed, the
`showrunner` Edge Function is deployed/active, and the Nebius secrets are
present on the hosted plotwist project. Deployment verification: an
unauthenticated POST returns 401 and OPTIONS returns 200 with the expected
CORS headers. Public multiplayer browser verification used isolated host,
buyer and projector sessions. The host generated **The Mug That Judges You**;
a late-joining buyer rendered the same generated twists; the buyer selected
**Now pitch it to open-plan office**; the host started the pitch; the timed
reveal showed the selected twist; the generated buyer action locked in;
the host/projector reached `SOLD 1`; and the projector surface exposed no
seller cue, audience control or director control. Browser probes found no
page errors. `tests/sales-live.mjs` also passed after the migration, covering
independent buyers, private receipts, duplicate-tap protection, server
deadlines, next-seller reset and the legacy channel game.

Batch evaluation on 2026-12-11 used:

```sh
npm run evaluate:showrunner -- --count 20 --out /tmp/plotwist-nebius-eval-final
```

Result: **20/20 valid** under the strict parser + game-contract validation.
First-delta latency: median 255 ms, mean 397 ms, max 2345 ms. Total latency:
median 1148 ms, mean 1300 ms, max 3162 ms. Raw outputs and the summary were
written under `/tmp/plotwist-nebius-eval-final` on the development machine;
they are local evidence artifacts, not committed secrets or fixtures.
