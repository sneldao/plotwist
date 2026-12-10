-- Sales rooms have their own namespace and ledger; no channel-game row is modified.
create table public.pt_sales_rooms (
  code text primary key,
  host_id uuid not null
);
create table public.pt_sales_members (
  code text not null references public.pt_sales_rooms,
  uid uuid not null,
  primary key (code, uid)
);
create table public.pt_sales_pitches (
  id uuid primary key default gen_random_uuid(),
  code text not null references public.pt_sales_rooms,
  number integer not null check (number > 0),
  ends_at timestamptz,
  sold_count integer not null default 0 check (sold_count >= 0),
  unique (code, number)
);
create table public.pt_sales_receipts (
  pitch_id uuid not null references public.pt_sales_pitches,
  buyer_id uuid not null,
  primary key (pitch_id, buyer_id)
);

alter table public.pt_sales_rooms enable row level security;
alter table public.pt_sales_members enable row level security;
alter table public.pt_sales_pitches enable row level security;
alter table public.pt_sales_receipts enable row level security;
revoke all on public.pt_sales_rooms, public.pt_sales_members, public.pt_sales_pitches,
  public.pt_sales_receipts from public, anon, authenticated;
grant select on public.pt_sales_rooms, public.pt_sales_members, public.pt_sales_pitches,
  public.pt_sales_receipts to authenticated;
create policy sales_own_membership on public.pt_sales_members for select to authenticated
  using (uid = (select auth.uid()));
create policy sales_member_rooms on public.pt_sales_rooms for select to authenticated
  using (exists (select 1 from public.pt_sales_members m
    where m.code = pt_sales_rooms.code and m.uid = (select auth.uid())));
create policy sales_member_pitches on public.pt_sales_pitches for select to authenticated
  using (exists (select 1 from public.pt_sales_members m
    where m.code = pt_sales_pitches.code and m.uid = (select auth.uid())));
create policy sales_own_receipts on public.pt_sales_receipts for select to authenticated
  using (buyer_id = (select auth.uid()));
alter publication supabase_realtime add table public.pt_sales_pitches;

create function public.pt_sales_enter(p_code text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  c text := upper(trim(p_code));
begin
  if u is null then raise exception 'Not signed in'; end if;
  if p_code is null then
    loop
      c := upper(left(gen_random_uuid()::text, 8));
      insert into public.pt_sales_rooms values (c, u) on conflict do nothing;
      exit when found;
    end loop;
    insert into public.pt_sales_pitches (code, number) values (c, 1);
  elsif not exists (select 1 from public.pt_sales_rooms where code = c) then
    raise exception 'No such room';
  end if;
  insert into public.pt_sales_members values (c, u) on conflict do nothing;
  return c;
end;
$$;

-- Use caller privileges (including RLS), and return the buyer's own receipt
-- in the same database snapshot as the aggregate and the server's clock.
create function public.pt_sales_state(p_code text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'roomCode', r.code, 'pitchId', p.id, 'pitchNumber', p.number,
    'endsAt', p.ends_at, 'serverNow', statement_timestamp(),
    'phase', case when p.ends_at is null then 'ready'
                  when p.ends_at > statement_timestamp() then 'live' else 'closed' end,
    'soldCount', p.sold_count, 'isHost', r.host_id = auth.uid(),
    'boughtByMe', exists (select 1 from public.pt_sales_receipts x
      where x.pitch_id = p.id and x.buyer_id = auth.uid()))
  from public.pt_sales_rooms r join public.pt_sales_pitches p on p.code = r.code
  where r.code = p_code order by p.number desc limit 1;
$$;

create function public.pt_sales_act(p_code text, p_pitch uuid, p_op text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  h uuid;
  p public.pt_sales_pitches%rowtype;
begin
  if u is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.pt_sales_members where code = p_code and uid = u) then
    raise exception 'Not a sales room member';
  end if;
  -- Serialize starts, advances and buys before inspecting the pitch or time.
  select host_id into strict h from public.pt_sales_rooms where code = p_code for update;
  select * into strict p from public.pt_sales_pitches where code = p_code order by number desc limit 1;
  if p.id is distinct from p_pitch then raise exception 'Pitch has changed'; end if;

  if p_op = 'buy' then
    if h = u then raise exception 'Host cannot buy'; end if;
    -- A lost success response is retryable even just after time runs out.
    if exists (select 1 from public.pt_sales_receipts where pitch_id = p.id and buyer_id = u) then
      return;
    end if;
    if p.ends_at is null or clock_timestamp() >= p.ends_at then raise exception 'Pitch is not live'; end if;
    insert into public.pt_sales_receipts values (p.id, u);
    update public.pt_sales_pitches set sold_count = sold_count + 1 where id = p.id;
  elsif p_op in ('start', 'next') then
    if h <> u then raise exception 'Host only'; end if;
    if p_op = 'start' then
      if p.ends_at is not null then raise exception 'Pitch already started'; end if;
      update public.pt_sales_pitches set ends_at = clock_timestamp() + interval '30 seconds' where id = p.id;
    else
      if p.ends_at is null or clock_timestamp() < p.ends_at then raise exception 'Pitch has not ended'; end if;
      insert into public.pt_sales_pitches (code, number) values (p_code, p.number + 1);
    end if;
  else
    raise exception 'Unknown sales action';
  end if;
end;
$$;

revoke all on function public.pt_sales_enter(text), public.pt_sales_state(text),
  public.pt_sales_act(text, uuid, text) from public, anon, authenticated;
grant execute on function public.pt_sales_enter(text), public.pt_sales_state(text),
  public.pt_sales_act(text, uuid, text) to authenticated;
