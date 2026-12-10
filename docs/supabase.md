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
