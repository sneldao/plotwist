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

-- generated showscripts are host-controlled and per-pitch ------------------
select 'CHECK showscript initially absent: ' || (s->>'showscript' is null)::text
  from (select public.pt_sales_state(:'scode') s) t;
select 'CHECK member set showscript refused: ' || pg_temp.try(
  'select public.pt_sales_set_showscript(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid, ''root = ShowScript'', array[''crime'',''ex''])');
select pg_temp.become(:'host');
select 'CHECK bad twist ids refused: ' || pg_temp.try(
  'select public.pt_sales_set_showscript(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid, ' || quote_literal(repeat('x', 120)) ||
  ', array[''crime'',''crime''])');
select public.pt_sales_set_showscript(:'scode', :'pitch1'::uuid,
  'root = ShowScript(stage, seller, audience, telemetry, control, verdict) -- local contract fixture with enough bytes for the server size guard',
  array['crime','ex']);
select 'CHECK showscript stored: ' ||
  (position('ShowScript' in (s->>'showscript')) > 0)::text
  from (select public.pt_sales_state(:'scode') s) t;

-- twist preferences are per-member, changeable before reveal and private ----
select pg_temp.become(:'out');
select 'CHECK outsider twist vote refused: ' || pg_temp.try(
  'select public.pt_sales_vote_twist(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid, ''crime'')');
select pg_temp.become(:'m1');
select 'CHECK unknown twist refused: ' || pg_temp.try(
  'select public.pt_sales_vote_twist(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid, ''alien'')');
select public.pt_sales_vote_twist(:'scode', :'pitch1'::uuid, 'crime');
select 'CHECK m1 twist vote: ' || (s->>'myTwistVote')
  from (select public.pt_sales_state(:'scode') s) t;
select pg_temp.become(:'m2');
select public.pt_sales_vote_twist(:'scode', :'pitch1'::uuid, 'ex');
select 'CHECK m2 twist vote: ' || (s->>'myTwistVote')
  from (select public.pt_sales_state(:'scode') s) t;
select pg_temp.become(:'m1');
select public.pt_sales_vote_twist(:'scode', :'pitch1'::uuid, 'ex');
select 'CHECK m1 switched twist: ' || (s->>'myTwistVote')
  from (select public.pt_sales_state(:'scode') s) t;
select 'CHECK reveal before start hidden: ' || (s->>'twistRevealed')
  from (select public.pt_sales_state(:'scode') s) t;

-- host starts the pitch: live for ~30s ------------------------------------
select pg_temp.become(:'host');
select public.pt_sales_act(:'scode', :'pitch1'::uuid, 'start');
select 'CHECK sales started phase: ' || (s->>'phase')
  from (select public.pt_sales_state(:'scode') s) t;
select 'CHECK sales window ~30s: ' ||
  (ends_at - clock_timestamp() between interval '29 seconds'
    and interval '31 seconds')::text
  from public.pt_sales_pitches where id = :'pitch1'::uuid;

-- move just past the ten-second reveal deadline while keeping the pitch live;
-- ex wins 2-1 after m1's switch.
reset role;
update public.pt_sales_pitches set ends_at = clock_timestamp() + interval '19 seconds'
  where id = :'pitch1'::uuid;
set role authenticated;
select pg_temp.become(:'m1');
select 'CHECK showscript twist revealed: ' || (s->>'twistRevealed') ||
  ' winner ' || (s->>'twistWinner')
  from (select public.pt_sales_state(:'scode') s) t;
select 'CHECK late twist vote refused: ' || pg_temp.try(
  'select public.pt_sales_vote_twist(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid, ''crime'')');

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

-- Fiber payment requests: no applause before invoice creation and no paid
-- applause until the host finalizes the Fiber-observed invoice state ----------
select pg_temp.become(:'out');
select 'CHECK fiber outsider request refused: ' || pg_temp.try(
  'select public.pt_sales_payment_request(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid)');
select pg_temp.become(:'host');
select 'CHECK fiber host request refused: ' || pg_temp.try(
  'select public.pt_sales_payment_request(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid)');

select pg_temp.become(:'m1');
select public.pt_sales_payment_request(:'scode', :'pitch1'::uuid) as payreq1 \gset
select public.pt_sales_payment_request(:'scode', :'pitch1'::uuid) as payreq1_retry \gset
select 'CHECK fiber retry same active request: ' || (:'payreq1' = :'payreq1_retry')::text;
select 'CHECK fiber my payment initial: ' || (s->'myPayment'->>'status') ||
  ' amount ' || (s->'myPayment'->>'amountShannons')
  from (select public.pt_sales_state(:'scode') s) t;
select 'CHECK fiber buyer queue empty: ' || (s->>'paymentRequests')
  from (select public.pt_sales_state(:'scode') s) t;
select pg_temp.become(:'host');
select 'CHECK fiber premature paid refused: ' || pg_temp.try(
  'select public.pt_sales_payment_update_status(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'payreq1') || '::uuid, ''paid'')');
select 'CHECK fiber host queue count: ' || jsonb_array_length(s->'paymentRequests')::text
  from (select public.pt_sales_state(:'scode') s) t;
select 'CHECK fiber bad hash refused: ' || pg_temp.try(
  'select public.pt_sales_payment_attach_invoice(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'payreq1') || '::uuid, ''fibt-demo-invoice'', ''0xabc'', 300)');

select pg_temp.become(:'m1');
select 'CHECK fiber member attach refused: ' || pg_temp.try(
  'select public.pt_sales_payment_attach_invoice(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'payreq1') || '::uuid, ''fibt-demo-invoice'', ' ||
  quote_literal('0x' || repeat('a', 64)) || ', 300)');

select pg_temp.become(:'host');
select public.pt_sales_payment_attach_invoice(:'scode', :'payreq1'::uuid,
  'fibt-demo-invoice-for-local-checks', '0x' || repeat('a', 64), 300);
select pg_temp.become(:'m1');
select 'CHECK fiber my payment invoice: ' || (my_payment->>'status') ||
  ' hash ' || left(my_payment->>'paymentHash', 6)
  from (select public.pt_sales_state(:'scode')->'myPayment' my_payment) t;
select 'CHECK fiber m1 own payment row: ' || count(*)::text
  from public.pt_sales_payment_requests where id = :'payreq1'::uuid;
select pg_temp.become(:'m2');
select 'CHECK fiber m2 sees m1 payment row: ' || count(*)::text
  from public.pt_sales_payment_requests where id = :'payreq1'::uuid;

select pg_temp.become(:'host');
select public.pt_sales_payment_update_status(:'scode', :'payreq1'::uuid, 'paid');
select public.pt_sales_payment_update_status(:'scode', :'payreq1'::uuid, 'paid');
select 'CHECK fiber applause after paid: ' || (s->>'paidApplauseCount') ||
  ' total ' || (s->>'paidApplauseShannons') ||
  ' room ' || (s->>'roomPaidApplauseCount') ||
  ' total ' || (s->>'roomPaidApplauseShannons')
  from (select public.pt_sales_state(:'scode') s) t;
select 'CHECK fiber rewrite final refused: ' || pg_temp.try(
  'select public.pt_sales_payment_update_status(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'payreq1') || '::uuid, ''failed'')');

select pg_temp.become(:'m1');
select public.pt_sales_payment_request(:'scode', :'pitch1'::uuid) as payreq1_second \gset
select 'CHECK fiber repeat after final is new: ' || (:'payreq1_second' <> :'payreq1')::text;

select pg_temp.become(:'m2');
select public.pt_sales_payment_request(:'scode', :'pitch1'::uuid) as payreq2 \gset
select pg_temp.become(:'host');
select public.pt_sales_payment_attach_invoice(:'scode', :'payreq2'::uuid,
  'fibt-demo-expiring-invoice', '0x' || repeat('b', 64), 300);
select public.pt_sales_payment_update_status(:'scode', :'payreq2'::uuid, 'expired');
select 'CHECK fiber expired not counted: ' || (s->>'paidApplauseCount') ||
  ' total ' || (s->>'paidApplauseShannons') ||
  ' room ' || (s->>'roomPaidApplauseCount') ||
  ' total ' || (s->>'roomPaidApplauseShannons')
  from (select public.pt_sales_state(:'scode') s) t;

select pg_temp.become(:'m1');
select 'CHECK fiber member configure refused: ' || pg_temp.try(
  'select public.pt_sales_payment_configure(' || quote_literal(:'scode') ||
  ', ''2000000'', ''Fibt'')');
select pg_temp.become(:'host');
select public.pt_sales_payment_configure(:'scode', '2000000', 'Fibt');
select 'CHECK fiber configured price: ' || (s->>'paymentAmountShannons') ||
  ' ' || (s->>'paymentCurrency')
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

-- a member with no receipt cannot buy or request paid applause after close ---
select pg_temp.become(:'m3');
select public.pt_sales_enter(:'scode');
select 'CHECK sales late buy refused: ' || pg_temp.try(
  'select public.pt_sales_act(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid, ''buy'')');
select 'CHECK fiber late request refused: ' || pg_temp.try(
  'select public.pt_sales_payment_request(' || quote_literal(:'scode') || ', ' ||
  quote_literal(:'pitch1') || '::uuid)');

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
select 'CHECK fiber room applause carried: ' || (s->>'paidApplauseCount') ||
  ' pitch / ' || (s->>'roomPaidApplauseCount') ||
  ' room total ' || (s->>'roomPaidApplauseShannons')
  from (select public.pt_sales_state(:'scode') s) t;
select 'CHECK showscript fresh pitch absent: ' || (s->>'showscript' is null)::text
  from (select public.pt_sales_state(:'scode') s) t;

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
