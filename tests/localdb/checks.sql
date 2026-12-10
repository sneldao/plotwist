-- Behavioral checks for the plotwist migration. Run after fixture.sql and the
-- migration, in one psql session with ON_ERROR_STOP. Prints CHECK lines;
-- expected failures go through pg_temp.try which captures the error message.

\set QUIET on
\pset footer off
\pset tuples_only on

create or replace function pg_temp.become(sub text) returns void
language sql as $$ select set_config('request.jwt.claim.sub', sub, false) $$;

create or replace function pg_temp.try(q text) returns text
language plpgsql as $$
begin
  execute q;
  return 'NO ERROR';
exception when others then
  return sqlerrm;
end $$;

\set host '11111111-1111-1111-1111-111111111111'
\set m1   '22222222-2222-2222-2222-222222222222'
\set m2   '33333333-3333-3333-3333-333333333333'
\set out  '44444444-4444-4444-4444-444444444444'

set role authenticated;

-- host creates a room ---------------------------------------------------
select pg_temp.become(:'host');
select public.pt_enter(null) as code \gset
select round_id::text as round1 from public.pt_rooms where code = :'code' \gset
select 'CHECK room created ' || :'code' || ' round ' || :'round1';

-- host prop: storage insert allowed in join, path bound to code/round ---
insert into storage.objects (bucket_id, name)
values ('pt-props', :'code' || '/' || :'round1' || '/prop.png');
select 'CHECK host prop insert ok';
select public.pt_act(:'code', :'round1'::uuid, 'prop', :'code' || '/' || :'round1' || '/prop.png');
select 'CHECK prop set: ' || prop_path from public.pt_rooms where code = :'code';
select 'CHECK bad prop refused: ' || pg_temp.try(
  'select public.pt_act(' || quote_literal(:'code') || ', ' || quote_literal(:'round1') || '::uuid, ''prop'', ''other/path.png'')');

-- members join -----------------------------------------------------------
select pg_temp.become(:'m1');
select public.pt_enter(:'code');
select pg_temp.become(:'m2');
select public.pt_enter(:'code');
select 'CHECK members joined: ' || count(*)::text
  from public.pt_members where code = :'code';

-- bogus room refused
select 'CHECK bad room refused: ' || pg_temp.try(
  'select public.pt_enter(''NOSUCHROOM'')');

-- outsider (never joined): sees nothing, cannot act ----------------------
select pg_temp.become(:'out');
select 'CHECK outsider sees rooms: ' || count(*)::text
  from public.pt_rooms where code = :'code';
select 'CHECK outsider vote refused: ' || pg_temp.try(
  'select public.pt_act(' || quote_literal(:'code') || ', ' || quote_literal(:'round1') || '::uuid, ''vote'', ''news'')');
select 'CHECK outsider sees ballots: ' || count(*)::text
  from public.pt_ballots where round_id = :'round1'::uuid;

-- host opens voting -------------------------------------------------------
select pg_temp.become(:'host');
select public.pt_act(:'code', :'round1'::uuid, 'open', null);
select 'CHECK phase after open: ' || phase from public.pt_rooms where code = :'code';

-- member prop insert refused (not host)
select pg_temp.become(:'m1');
select 'CHECK member prop insert refused: ' || pg_temp.try(
  'insert into storage.objects (bucket_id, name) values (''pt-props'', ' ||
  quote_literal(:'code') || ' || ''/'' || ' || quote_literal(:'round1') || ' || ''/x.png'')');

-- votes: 1 news / 1 wildlife => tie => news -------------------------------
select public.pt_act(:'code', :'round1'::uuid, 'vote', 'news');
select pg_temp.become(:'m2');
select public.pt_act(:'code', :'round1'::uuid, 'vote', 'wildlife');
select 'CHECK m2 sees own ballots only: ' || count(*)::text
  from public.pt_ballots where round_id = :'round1'::uuid;

-- member cannot reveal (host only)
select 'CHECK member reveal refused: ' || pg_temp.try(
  'select public.pt_act(' || quote_literal(:'code') || ', ' || quote_literal(:'round1') || '::uuid, ''reveal'', null)');

-- host reveals; tie resolves to news; repeat reveal is a no-op -------------
select pg_temp.become(:'host');
select public.pt_act(:'code', :'round1'::uuid, 'reveal', null);
select 'CHECK winner (tie): ' || winner from public.pt_rooms where code = :'code';
select public.pt_act(:'code', :'round1'::uuid, 'reveal', null);
select 'CHECK winner still: ' || winner from public.pt_rooms where code = :'code';

-- late vote refused -------------------------------------------------------
select pg_temp.become(:'m1');
select 'CHECK late vote refused: ' || pg_temp.try(
  'select public.pt_act(' || quote_literal(:'code') || ', ' || quote_literal(:'round1') || '::uuid, ''vote'', ''wildlife'')');

-- replay: same code, fresh round, archived tally --------------------------
select pg_temp.become(:'host');
select public.pt_act(:'code', :'round1'::uuid, 'replay', null);
select 'CHECK replay phase: ' || phase from public.pt_rooms where code = :'code';
select round_id::text as round2 from public.pt_rooms where code = :'code' \gset
select 'CHECK fresh round: ' || (:'round2' <> :'round1')::text;

-- old round refused -------------------------------------------------------
select 'CHECK stale round refused: ' || pg_temp.try(
  'select public.pt_act(' || quote_literal(:'code') || ', ' || quote_literal(:'round1') || '::uuid, ''open'', null)');

-- round 2: switchable vote leaves one ballot with the last choice ---------
select public.pt_act(:'code', :'round2'::uuid, 'open', null);
select pg_temp.become(:'m1');
select public.pt_act(:'code', :'round2'::uuid, 'vote', 'news');
select public.pt_act(:'code', :'round2'::uuid, 'vote', 'wildlife');
select 'CHECK switch leaves one ballot: ' || count(*)::text || ' choice ' ||
  max(choice)
  from public.pt_ballots where round_id = :'round2'::uuid and uid = :'m1'::uuid;
select pg_temp.become(:'host');
select public.pt_act(:'code', :'round2'::uuid, 'reveal', null);
select 'CHECK round2 winner: ' || winner from public.pt_rooms where code = :'code';

reset role;
-- superuser view of stored totals (archive is intentionally not readable
-- by clients)
select 'CHECK members stored: ' || count(*)::text
  from public.pt_members where code = :'code';
select 'CHECK archive: ' || a.winner || ' prop ' || a.prop_path
  from public.pt_archive a where a.round_id = :'round1'::uuid;
select 'CHECK round1 total ballots stored: ' || count(*)::text
  from public.pt_ballots where round_id = :'round1'::uuid;
select 'CHECK round2 total ballots stored: ' || count(*)::text
  from public.pt_ballots where round_id = :'round2'::uuid;
select 'CHECKS DONE';
