-- Behavioral checks for the sales migration. Run in the same psql session
-- after checks.sql: pg_temp.become/pg_temp.try and the \set uuids persist.
-- Prints CHECK lines; expected failures go through pg_temp.try so run.sh
-- can distinguish a refused action from a silently succeeding one.

\set m3   '55555555-5555-5555-5555-555555555555'

set role authenticated;

-- host creates a sales room; first pitch starts ready with zero sales ----
select pg_temp.become(:'host');
select public.pt_sales_enter(null) as scode \gset
select id::text as pitch1 from public.pt_sales_pitches where code = :'scode' \gset
select 'CHECK sales initial: ' || (s->>'phase') || ' sold ' || (s->>'soldCount')
  from (select public.pt_sales_state(:'scode') s) t;

-- two member identities join --------------------------------------------
select pg_temp.become(:'m1');
select public.pt_sales_enter(:'scode');
select pg_temp.become(:'m2');
select public.pt_sales_enter(:'scode');
select 'CHECK sales m2 sees own membership: ' || count(*)::text
  from public.pt_sales_members where code = :'scode';

-- outsider: no state, no action, no direct writes ------------------------
select pg_temp.become(:'out');
select 'CHECK sales outsider state: ' ||
  coalesce(public.pt_sales_state(:'scode')::text, 'null');
select 'CHECK sales outsider act refused: ' || pg_temp.try(
  'select public.pt_sales_act(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid, ''buy'')');
select 'CHECK sales outsider write refused: ' || pg_temp.try(
  'insert into public.pt_sales_pitches (code, number) values (' ||
  quote_literal(:'scode') || ', 99)');

-- guards before the pitch opens -----------------------------------------
select pg_temp.become(:'m1');
select 'CHECK sales member start refused: ' || pg_temp.try(
  'select public.pt_sales_act(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid, ''start'')');
select pg_temp.become(:'host');
select 'CHECK sales host buy refused: ' || pg_temp.try(
  'select public.pt_sales_act(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid, ''buy'')');
select pg_temp.become(:'m1');
select 'CHECK sales early buy refused: ' || pg_temp.try(
  'select public.pt_sales_act(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid, ''buy'')');

-- host starts the pitch: live for ~30s ------------------------------------
select pg_temp.become(:'host');
select public.pt_sales_act(:'scode', :'pitch1'::uuid, 'start');
select 'CHECK sales started phase: ' || (s->>'phase')
  from (select public.pt_sales_state(:'scode') s) t;
select 'CHECK sales window ~30s: ' ||
  (ends_at - clock_timestamp() between interval '29 seconds'
    and interval '31 seconds')::text
  from public.pt_sales_pitches where id = :'pitch1'::uuid;

-- buys: one receipt per buyer, private to the buyer -----------------------
select pg_temp.become(:'m1');
select public.pt_sales_act(:'scode', :'pitch1'::uuid, 'buy');
select 'CHECK sales after m1 buy: ' || (s->>'soldCount')
  from (select public.pt_sales_state(:'scode') s) t;
select public.pt_sales_act(:'scode', :'pitch1'::uuid, 'buy');
select 'CHECK sales dup same buyer: ' || (s->>'soldCount')
  from (select public.pt_sales_state(:'scode') s) t;
select 'CHECK sales m1 receipts: ' || count(*)::text
  from public.pt_sales_receipts where pitch_id = :'pitch1'::uuid;
select pg_temp.become(:'m2');
select 'CHECK sales m2 sees m1 receipt: ' || count(*)::text
  from public.pt_sales_receipts where pitch_id = :'pitch1'::uuid;
select public.pt_sales_act(:'scode', :'pitch1'::uuid, 'buy');
select 'CHECK sales after m2 buy: ' || (s->>'soldCount')
  from (select public.pt_sales_state(:'scode') s) t;

-- host cannot advance while time remains ----------------------------------
select pg_temp.become(:'host');
select 'CHECK sales early next refused: ' || pg_temp.try(
  'select public.pt_sales_act(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid, ''next'')');

-- simulate the deadline passing (local throwaway cluster only) -------------
reset role;
update public.pt_sales_pitches set ends_at = clock_timestamp() - interval '1 second'
  where id = :'pitch1'::uuid;
set role authenticated;

-- a member with no receipt cannot buy after close --------------------------
select pg_temp.become(:'m3');
select public.pt_sales_enter(:'scode');
select 'CHECK sales late buy refused: ' || pg_temp.try(
  'select public.pt_sales_act(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid, ''buy'')');

-- an existing receipt stays safe even after close --------------------------
select pg_temp.become(:'m1');
select public.pt_sales_act(:'scode', :'pitch1'::uuid, 'buy');
select 'CHECK sales count still: ' || (s->>'soldCount')
  from (select public.pt_sales_state(:'scode') s) t;

-- host advances: fresh pitch, same room, count resets -----------------------
select pg_temp.become(:'host');
select public.pt_sales_act(:'scode', :'pitch1'::uuid, 'next');
select id::text as pitch2 from public.pt_sales_pitches
  where code = :'scode' order by number desc limit 1 \gset
select 'CHECK sales next number: ' || (s->>'pitchNumber') ||
  ' sold ' || (s->>'soldCount') || ' phase ' || (s->>'phase')
  from (select public.pt_sales_state(:'scode') s) t;
select 'CHECK sales fresh pitch: ' || (:'pitch2' <> :'pitch1')::text;

-- the old pitch id is stale everywhere -------------------------------------
select pg_temp.become(:'m1');
select 'CHECK sales stale pitch refused: ' || pg_temp.try(
  'select public.pt_sales_act(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid, ''buy'')');

-- a pitch nobody bought ends with zero --------------------------------------
reset role;
update public.pt_sales_pitches set ends_at = clock_timestamp() - interval '1 second'
  where id = :'pitch2'::uuid;
set role authenticated;
select pg_temp.become(:'host');
select public.pt_sales_act(:'scode', :'pitch2'::uuid, 'next');
select 'CHECK sales third pitch: ' || (s->>'pitchNumber') ||
  ' sold ' || (s->>'soldCount')
  from (select public.pt_sales_state(:'scode') s) t;

reset role;
select 'CHECK sales members stored: ' || count(*)::text
  from public.pt_sales_members where code = :'scode';
select 'CHECK sales pitch2 stored sold: ' || sold_count::text
  from public.pt_sales_pitches where id = :'pitch2'::uuid;
select 'CHECK sales pitch1 receipts stored: ' || count(*)::text
  from public.pt_sales_receipts where pitch_id = :'pitch1'::uuid;
select 'SALES CHECKS DONE';
