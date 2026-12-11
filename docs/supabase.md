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

   or paste `supabase/migrations/20261210190000_plotwist.sql` into the SQL
   editor on a fresh project. It creates `pt_rooms`, `pt_members`,
   `pt_ballots`, `pt_archive`, the `pt-props` storage bucket (3 MB,
   jpeg/png/webp), RLS policies and the `pt_enter`/`pt_act` RPCs. Apply it
   once; do not reset a live database during the show.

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
both migrations in filename order. Sales uses three RPCs:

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

## Showrunner generation backend (deployed; Nebius generation verified)

Burn the Chat generation adds migration
`20261211021500_showrunner_generation_events.sql` and Edge Function
`supabase/functions/showrunner`. The migration is additive and creates only
rate-limit events; it does not store party briefs. The function verifies the
caller session itself, calls `pt_showrunner_generation_start`, then proxies a
streaming OpenAI Responses API request to the configured inference provider.

Provider selection is server-side:

1. If `NEBIUS_API_KEY` is present, the function calls Nebius Token Factory's
   OpenAI-compatible Responses API directly. The deployed default model is
   `deepseek-ai/DeepSeek-V4.1-Flash-1017-fast`, with reasoning disabled for
   low-latency interface generation.
2. Otherwise, if `THESYS_API_KEY` is present, it falls back to OpenUI Gateway
   with `OPENUI_MODEL` (default `openai/gpt-5`).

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
Nebius is preferred whenever both keys exist.

As of 2026-12-11 the migration is pushed, the `showrunner` Edge Function is
deployed/active, and the Nebius secrets are present on the hosted plotwist
project. Deployment verification: an unauthenticated POST returns 401 and
OPTIONS returns 200 with the expected CORS headers. A real browser generation
on the public GitHub Pages showrunner completed and armed a generated
ShowScript; the generated twist vote, pitch start, timed twist reveal, buy
action, `SOLD 1`, final count and next-seller reset all worked with no browser
errors. This is single-device generated-program evidence, not yet synchronized
multiplayer room evidence.

Batch evaluation on 2026-12-11 used:

```sh
npm run evaluate:showrunner -- --count 20 --out /tmp/plotwist-nebius-eval-final
```

Result: **20/20 valid** under the strict parser + game-contract validation.
First-delta latency: median 255 ms, mean 397 ms, max 2345 ms. Total latency:
median 1148 ms, mean 1300 ms, max 3162 ms. Raw outputs and the summary were
written under `/tmp/plotwist-nebius-eval-final` on the development machine;
they are local evidence artifacts, not committed secrets or fixtures.
