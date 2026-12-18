-- Fiber-paid audience actions for sales rooms.
--
-- Supabase is the coordination layer only. Payment requests become visible
-- here before an invoice exists, but applause is counted only after the
-- host's Fiber node observes a Paid invoice and the host client writes that
-- final state back through the host-only RPC below.

alter table public.pt_sales_rooms
  add column payment_amount_shannons text not null default '1000000',
  add column payment_currency text not null default 'Fibt';

alter table public.pt_sales_rooms
  add constraint sales_payment_amount_shape
  check (payment_amount_shannons ~ '^[1-9][0-9]{0,38}$'),
  add constraint sales_payment_currency_shape
  check (payment_currency ~ '^[A-Za-z]{3,12}$');

create table public.pt_sales_payment_requests (
  id uuid primary key default gen_random_uuid(),
  pitch_id uuid not null references public.pt_sales_pitches on delete cascade,
  buyer_id uuid not null,
  action text not null default 'applause' check (action = 'applause'),
  amount_shannons text not null check (amount_shannons ~ '^[1-9][0-9]{0,38}$'),
  currency text not null check (currency ~ '^[A-Za-z]{3,12}$'),
  status text not null default 'requested'
    check (status in ('requested', 'invoice_created', 'paid', 'expired', 'failed', 'cancelled')),
  invoice_address text check (invoice_address is null or length(invoice_address) between 16 and 2048),
  payment_hash text check (payment_hash is null or payment_hash ~ '^0x[0-9a-f]{64}$'),
  expires_at timestamptz,
  paid_at timestamptz,
  error text check (error is null or length(error) <= 500),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);

create index sales_payment_requests_pitch_idx
  on public.pt_sales_payment_requests (pitch_id, buyer_id, created_at desc);
create index sales_payment_requests_active_idx
  on public.pt_sales_payment_requests (pitch_id, status)
  where status in ('requested', 'invoice_created');

alter table public.pt_sales_payment_requests enable row level security;
revoke all on public.pt_sales_payment_requests from public, anon, authenticated;
grant select on public.pt_sales_payment_requests to authenticated;

-- Buyers can inspect their own receipts. The host can inspect active/final
-- rows for their own room so the projector can reconcile the event. No direct
-- insert/update/delete is granted; all writes go through the RPCs below.
create policy sales_read_payment_requests on public.pt_sales_payment_requests
  for select to authenticated
  using (
    buyer_id = (select auth.uid())
    or exists (
      select 1
      from public.pt_sales_pitches p
      join public.pt_sales_rooms r on r.code = p.code
      where p.id = pt_sales_payment_requests.pitch_id
        and r.host_id = (select auth.uid())
    )
  );

alter publication supabase_realtime add table public.pt_sales_payment_requests;

-- Buyer request: one active applause payment per buyer per pitch. Once the
-- previous request is final, a later tap creates a new row so repeated paid
-- applause remains possible without weakening duplicate protection.
create function public.pt_sales_payment_request(p_code text, p_pitch uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  r public.pt_sales_rooms%rowtype;
  p public.pt_sales_pitches%rowtype;
  existing uuid;
  created uuid;
begin
  if u is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.pt_sales_members where code = p_code and uid = u) then
    raise exception 'Not a sales room member';
  end if;

  select * into strict r from public.pt_sales_rooms where code = p_code for update;
  if r.host_id = u then raise exception 'Host cannot applaud'; end if;
  select * into strict p from public.pt_sales_pitches
    where code = p_code order by number desc limit 1 for update;
  if p.id is distinct from p_pitch then raise exception 'Pitch has changed'; end if;
  if p.ends_at is null or clock_timestamp() >= p.ends_at then
    raise exception 'Pitch is not live';
  end if;

  select pr.id into existing
  from public.pt_sales_payment_requests pr
  where pr.pitch_id = p.id
    and pr.buyer_id = u
    and pr.action = 'applause'
    and pr.status in ('requested', 'invoice_created')
  order by pr.created_at desc
  limit 1;
  if existing is not null then return existing; end if;

  insert into public.pt_sales_payment_requests
    (pitch_id, buyer_id, action, amount_shannons, currency)
  values
    (p.id, u, 'applause', r.payment_amount_shannons, r.payment_currency)
  returning id into created;
  return created;
end;
$$;

-- Host-only bridge hook: the Electron host has created a Fiber invoice on the
-- host/payee node and now attests the invoice metadata to the room. The RPC
-- deliberately does not mark anything paid.
create function public.pt_sales_payment_attach_invoice(
  p_code text,
  p_request uuid,
  p_invoice_address text,
  p_payment_hash text,
  p_expiry_seconds integer
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  p public.pt_sales_pitches%rowtype;
  pr public.pt_sales_payment_requests%rowtype;
begin
  if u is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.pt_sales_rooms where code = p_code and host_id = u) then
    raise exception 'Host only';
  end if;
  if p_invoice_address is null or length(p_invoice_address) < 16 or length(p_invoice_address) > 2048 then
    raise exception 'Bad invoice address';
  end if;
  if p_payment_hash is null or p_payment_hash !~ '^0x[0-9a-f]{64}$' then
    raise exception 'Bad payment hash';
  end if;
  if p_expiry_seconds is null or p_expiry_seconds < 30 or p_expiry_seconds > 3600 then
    raise exception 'Bad invoice expiry';
  end if;

  select * into strict p from public.pt_sales_pitches
    where code = p_code order by number desc limit 1 for update;
  select * into strict pr from public.pt_sales_payment_requests
    where id = p_request and pitch_id = p.id for update;
  if not found then raise exception 'Payment request not found'; end if;

  -- Retrying the same attach is harmless; changing an already-created invoice
  -- is not, because the buyer may already have scanned or pasted it.
  if pr.status = 'invoice_created'
    and pr.invoice_address = p_invoice_address
    and pr.payment_hash = p_payment_hash then
    return;
  end if;
  if pr.status <> 'requested' then raise exception 'Payment request is not awaiting an invoice'; end if;

  update public.pt_sales_payment_requests
    set status = 'invoice_created',
        invoice_address = p_invoice_address,
        payment_hash = p_payment_hash,
        expires_at = clock_timestamp() + make_interval(secs => p_expiry_seconds),
        error = null,
        updated_at = clock_timestamp()
    where id = pr.id;
end;
$$;

-- Host-only finalization after the host's local Fiber node reports the invoice
-- state. Paid is the only state that contributes to applause totals. Final
-- states are idempotent but cannot be rewritten to a different final state.
create function public.pt_sales_payment_update_status(
  p_code text,
  p_request uuid,
  p_status text,
  p_error text default null
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  p public.pt_sales_pitches%rowtype;
  pr public.pt_sales_payment_requests%rowtype;
begin
  if u is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.pt_sales_rooms where code = p_code and host_id = u) then
    raise exception 'Host only';
  end if;
  if p_status not in ('paid', 'expired', 'failed', 'cancelled') then
    raise exception 'Bad payment status';
  end if;

  select * into strict p from public.pt_sales_pitches
    where code = p_code order by number desc limit 1 for update;
  select * into strict pr from public.pt_sales_payment_requests
    where id = p_request and pitch_id = p.id for update;
  if not found then raise exception 'Payment request not found'; end if;

  if pr.status in ('paid', 'expired', 'failed', 'cancelled') then
    if pr.status = p_status then return; end if;
    raise exception 'Payment request is already final';
  end if;
  if p_status = 'paid' and pr.status <> 'invoice_created' then
    raise exception 'Payment cannot be paid before invoice creation';
  end if;
  if p_status in ('expired', 'cancelled') and pr.status <> 'invoice_created' then
    raise exception 'Payment has no invoice to close';
  end if;

  update public.pt_sales_payment_requests
    set status = p_status,
        paid_at = case when p_status = 'paid' then clock_timestamp() else null end,
        error = nullif(left(coalesce(p_error, ''), 500), ''),
        updated_at = clock_timestamp()
    where id = pr.id;
end;
$$;

-- Host-only price configuration. This is intentionally room-wide and small in
-- scope; per-action market pricing is a post-hackathon product decision.
create function public.pt_sales_payment_configure(
  p_code text,
  p_amount_shannons text,
  p_currency text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
begin
  if u is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.pt_sales_rooms where code = p_code and host_id = u) then
    raise exception 'Host only';
  end if;
  if p_amount_shannons is null or p_amount_shannons !~ '^[1-9][0-9]{0,38}$' then
    raise exception 'Bad payment amount';
  end if;
  if p_currency is null or p_currency !~ '^[A-Za-z]{3,12}$' then
    raise exception 'Bad payment currency';
  end if;

  update public.pt_sales_rooms
    set payment_amount_shannons = p_amount_shannons,
        payment_currency = p_currency
    where code = p_code;
end;
$$;

-- Extend the authoritative room snapshot with payment price, paid applause
-- aggregates, the caller's latest payment request, and the host-only active
-- payment queue. Buyer ids in the host queue are anonymous room identifiers;
-- no payment secret or preimage is stored here.
create or replace function public.pt_sales_state(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  r public.pt_sales_rooms%rowtype;
  p public.pt_sales_pitches%rowtype;
  reveal boolean;
  leader text;
  my_vote text;
  counts jsonb := '{}'::jsonb;
  applause_count integer := 0;
  applause_total numeric := 0;
  room_applause_count integer := 0;
  room_applause_total numeric := 0;
  my_payment jsonb := null;
  host_queue jsonb := '[]'::jsonb;
begin
  if u is null then return null; end if;
  if not exists (select 1 from public.pt_sales_members where code = p_code and uid = u) then
    return null;
  end if;

  select * into r from public.pt_sales_rooms where code = p_code;
  if not found then return null; end if;
  select * into p from public.pt_sales_pitches where code = p_code order by number desc limit 1;
  if not found then return null; end if;

  -- The pitch is fixed at thirty seconds and the twist is revealed ten
  -- seconds after the start, equivalent to twenty seconds before expiry.
  reveal := p.ends_at is not null and statement_timestamp() >= p.ends_at - interval '20 seconds';

  -- The first generated twist wins ties and is also the no-vote fallback.
  select choice.twist_id into leader
  from unnest(p.twist_ids) with ordinality as choice(twist_id, choice_order)
  left join public.pt_sales_twist_votes v
    on v.pitch_id = p.id and v.twist_id = choice.twist_id
  group by choice.twist_id, choice.choice_order
  order by count(v.voter_id) desc, choice.choice_order
  limit 1;

  if reveal then
    select coalesce(jsonb_object_agg(choice.twist_id, cnt), '{}'::jsonb)
      into counts
    from (
      select c.twist_id, count(v.voter_id)::int as cnt
      from unnest(p.twist_ids) as c(twist_id)
      left join public.pt_sales_twist_votes v
        on v.pitch_id = p.id and v.twist_id = c.twist_id
      group by c.twist_id
    ) as choice;
  end if;

  select v.twist_id into my_vote
  from public.pt_sales_twist_votes v
  where v.pitch_id = p.id and v.voter_id = u;

  select count(*)::int, coalesce(sum(pr.amount_shannons::numeric), 0)
    into applause_count, applause_total
  from public.pt_sales_payment_requests pr
  where pr.pitch_id = p.id
    and pr.action = 'applause'
    and pr.status = 'paid';

  select count(*)::int, coalesce(sum(pr.amount_shannons::numeric), 0)
    into room_applause_count, room_applause_total
  from public.pt_sales_payment_requests pr
  join public.pt_sales_pitches room_pitch on room_pitch.id = pr.pitch_id
  where room_pitch.code = p_code
    and pr.action = 'applause'
    and pr.status = 'paid';

  select row_to_json(x)::jsonb into my_payment
  from (
    select
      pr.id,
      pr.action,
      pr.amount_shannons as "amountShannons",
      pr.currency,
      pr.status,
      pr.invoice_address as "invoiceAddress",
      pr.payment_hash as "paymentHash",
      pr.expires_at as "expiresAt",
      pr.paid_at as "paidAt",
      pr.error,
      pr.created_at as "createdAt"
    from public.pt_sales_payment_requests pr
    where pr.pitch_id = p.id and pr.buyer_id = u
    order by
      case when pr.status in ('requested', 'invoice_created') then 0 else 1 end,
      pr.created_at desc
    limit 1
  ) x;

  if r.host_id = u then
    select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x."createdAt"), '[]'::jsonb)
      into host_queue
    from (
      select
        pr.id,
        pr.buyer_id as "buyerId",
        pr.action,
        pr.amount_shannons as "amountShannons",
        pr.currency,
        pr.status,
        pr.invoice_address as "invoiceAddress",
        pr.payment_hash as "paymentHash",
        pr.expires_at as "expiresAt",
        pr.error,
        pr.created_at as "createdAt"
      from public.pt_sales_payment_requests pr
      where pr.pitch_id = p.id
        and pr.status in ('requested', 'invoice_created')
      order by pr.created_at
    ) x;
  end if;

  return jsonb_build_object(
    'roomCode', r.code, 'pitchId', p.id, 'pitchNumber', p.number,
    'endsAt', p.ends_at, 'serverNow', statement_timestamp(),
    'phase', case when p.ends_at is null then 'ready'
                  when p.ends_at > statement_timestamp() then 'live' else 'closed' end,
    'soldCount', p.sold_count, 'isHost', r.host_id = u,
    'boughtByMe', exists (select 1 from public.pt_sales_receipts x
      where x.pitch_id = p.id and x.buyer_id = u),
    'showscript', p.showscript,
    'twistIds', to_jsonb(p.twist_ids),
    'twistLeader', leader,
    'twistWinner', case when reveal then leader else null end,
    'twistRevealed', reveal,
    'twistCounts', counts,
    'myTwistVote', my_vote,
    'paymentAmountShannons', r.payment_amount_shannons,
    'paymentCurrency', r.payment_currency,
    'paidApplauseCount', applause_count,
    'paidApplauseShannons', applause_total::text,
    'roomPaidApplauseCount', room_applause_count,
    'roomPaidApplauseShannons', room_applause_total::text,
    'myPayment', my_payment,
    'paymentRequests', host_queue
  );
end;
$$;

revoke all on function public.pt_sales_payment_request(text, uuid),
  public.pt_sales_payment_attach_invoice(text, uuid, text, text, integer),
  public.pt_sales_payment_update_status(text, uuid, text, text),
  public.pt_sales_payment_configure(text, text, text)
from public, anon, authenticated;

grant execute on function public.pt_sales_payment_request(text, uuid),
  public.pt_sales_payment_attach_invoice(text, uuid, text, text, integer),
  public.pt_sales_payment_update_status(text, uuid, text, text),
  public.pt_sales_payment_configure(text, text, text)
to authenticated;
