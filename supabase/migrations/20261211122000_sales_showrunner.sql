-- Generated show programs belong to the current sales pitch. The sales
-- ledger remains authoritative for buying; this migration adds only the
-- showrunner program and pre-reveal twist preference ledger.

alter table public.pt_sales_pitches
  add column showscript text,
  add column twist_ids text[] not null default '{}';

alter table public.pt_sales_pitches
  add constraint sales_showscript_size
  check (showscript is null or length(showscript) between 100 and 20000);

create table public.pt_sales_twist_votes (
  pitch_id uuid not null references public.pt_sales_pitches on delete cascade,
  voter_id uuid not null,
  twist_id text not null check (twist_id ~ '^[a-z0-9-]{2,24}$'),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (pitch_id, voter_id)
);

alter table public.pt_sales_twist_votes enable row level security;
revoke all on public.pt_sales_twist_votes from public, anon, authenticated;
grant select on public.pt_sales_twist_votes to authenticated;
create policy sales_own_twist_votes on public.pt_sales_twist_votes for select to authenticated
  using (voter_id = (select auth.uid()));

-- Replace the state reader with an explicit-membership security-definer
-- version. It must aggregate other voters' twist preferences to calculate
-- the winner, while still returning only the caller's own vote/receipt state.
create or replace function public.pt_sales_state(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  r public.pt_sales_rooms%rowtype;
  p public.pt_sales_pitches%rowtype;
  reveal boolean;
  leader text;
  my_vote text;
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

  select v.twist_id into my_vote
  from public.pt_sales_twist_votes v
  where v.pitch_id = p.id and v.voter_id = u;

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
    'myTwistVote', my_vote
  );
end;
$$;

create function public.pt_sales_set_showscript(p_code text, p_pitch uuid, p_showscript text, p_twist_ids text[])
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
  select host_id into strict h from public.pt_sales_rooms where code = p_code for update;
  select * into strict p from public.pt_sales_pitches where code = p_code order by number desc limit 1;
  if p.id is distinct from p_pitch then raise exception 'Pitch has changed'; end if;
  if h <> u then raise exception 'Host only'; end if;
  if p.ends_at is not null then raise exception 'Pitch already started'; end if;
  if p_showscript is null or length(p_showscript) < 100 or length(p_showscript) > 20000 then
    raise exception 'Bad ShowScript size';
  end if;
  if p_twist_ids is null or cardinality(p_twist_ids) <> 2
    or p_twist_ids[1] = p_twist_ids[2]
    or p_twist_ids[1] !~ '^[a-z0-9-]{2,24}$'
    or p_twist_ids[2] !~ '^[a-z0-9-]{2,24}$' then
    raise exception 'Bad twist ids';
  end if;

  update public.pt_sales_pitches
    set showscript = p_showscript, twist_ids = p_twist_ids
    where id = p.id;
  -- Regenerating before the pitch starts replaces the choices, so stale
  -- preferences for removed twist ids must not survive into the winner count.
  delete from public.pt_sales_twist_votes where pitch_id = p.id;
end;
$$;

create function public.pt_sales_vote_twist(p_code text, p_pitch uuid, p_twist_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  p public.pt_sales_pitches%rowtype;
begin
  if u is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.pt_sales_members where code = p_code and uid = u) then
    raise exception 'Not a sales room member';
  end if;
  select * into strict p from public.pt_sales_pitches
    where code = p_code order by number desc limit 1 for update;
  if p.id is distinct from p_pitch then raise exception 'Pitch has changed'; end if;
  if not (p_twist_id = any(p.twist_ids)) then raise exception 'Unknown twist'; end if;
  if p.ends_at is not null and clock_timestamp() >= p.ends_at - interval '20 seconds' then
    raise exception 'Twist is fixed';
  end if;

  insert into public.pt_sales_twist_votes (pitch_id, voter_id, twist_id)
    values (p.id, u, p_twist_id)
    on conflict (pitch_id, voter_id) do update
    set twist_id = excluded.twist_id, updated_at = clock_timestamp();
end;
$$;

revoke all on function public.pt_sales_set_showscript(text, uuid, text, text[]),
  public.pt_sales_vote_twist(text, uuid, text) from public, anon, authenticated;
grant execute on function public.pt_sales_set_showscript(text, uuid, text, text[]),
  public.pt_sales_vote_twist(text, uuid, text) to authenticated;
