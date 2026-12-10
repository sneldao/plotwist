-- plotwist: rooms, members, ballots, reveal archive, prop storage.
-- One live round row per room; previous reveals archived on replay.
-- All reads are room-scoped selects; all writes go through RPCs.

create table public.pt_rooms (
  code text primary key,
  host_id uuid not null,
  round_id uuid not null default gen_random_uuid(),
  phase text not null default 'join' check (phase in ('join', 'vote', 'reveal')),
  winner text check (winner in ('news', 'wildlife')),
  prop_path text
);

create table public.pt_members (
  code text not null references public.pt_rooms (code),
  uid uuid not null,
  primary key (code, uid)
);

create table public.pt_ballots (
  round_id uuid not null,
  uid uuid not null,
  choice text not null check (choice in ('news', 'wildlife')),
  primary key (round_id, uid)
);

create table public.pt_archive (
  round_id uuid primary key,
  code text not null references public.pt_rooms (code),
  winner text not null,
  prop_path text
);

alter table public.pt_rooms enable row level security;
alter table public.pt_members enable row level security;
alter table public.pt_ballots enable row level security;
alter table public.pt_archive enable row level security;

revoke all on public.pt_rooms from public, anon, authenticated;
revoke all on public.pt_members from public, anon, authenticated;
revoke all on public.pt_ballots from public, anon, authenticated;
revoke all on public.pt_archive from public, anon, authenticated;

grant select on public.pt_members to authenticated;
grant select on public.pt_rooms to authenticated;
grant select on public.pt_ballots to authenticated;

-- Each member can read only their own membership row.
create policy pt_members_select on public.pt_members
  for select to authenticated
  using (uid = (select auth.uid()));

-- A voter can read only their own ballot.
create policy pt_ballots_select on public.pt_ballots
  for select to authenticated
  using (uid = (select auth.uid()));

-- Room rows are visible to their members.
create policy pt_rooms_select on public.pt_rooms
  for select to authenticated
  using (exists (
    select 1 from public.pt_members m
    where m.code = pt_rooms.code and m.uid = (select auth.uid())
  ));

alter publication supabase_realtime add table public.pt_rooms;

-- Private bucket for the optional host prop photo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pt-props', 'pt-props', false, 3145728, array['image/jpeg', 'image/png', 'image/webp']);

-- Members may read prop objects in their room's folder.
create policy pt_props_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'pt-props'
    and exists (
      select 1 from public.pt_members m
      where m.code = (storage.foldername(name))[1]
        and m.uid = (select auth.uid())
    )
  );

-- Only the host may upload, only during join, into <code>/<round_id>/...
create policy pt_props_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pt-props'
    and exists (
      select 1 from public.pt_rooms r
      where r.code = (storage.foldername(name))[1]
        and r.host_id = (select auth.uid())
        and r.phase = 'join'
        and r.round_id::text = (storage.foldername(name))[2]
    )
  );

-- Enter a room: null code creates one as host; a code joins as a member.
create or replace function public.pt_enter(p_code text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  if p_code is null then
    v_code := upper(left(replace(gen_random_uuid()::text, '-', ''), 8));
    insert into public.pt_rooms (code, host_id) values (v_code, auth.uid());
  else
    v_code := upper(trim(p_code));
    if not exists (select 1 from public.pt_rooms r where r.code = v_code) then
      raise exception 'No such room';
    end if;
  end if;

  insert into public.pt_members (code, uid) values (v_code, auth.uid())
  on conflict do nothing;

  return v_code;
end;
$$;

revoke all on function public.pt_enter(text) from public, anon, authenticated;
grant execute on function public.pt_enter(text) to authenticated;

-- All state changes: vote (any member) and host ops open/reveal/replay/prop.
create or replace function public.pt_act(
  p_code text,
  p_round uuid,
  p_op text,
  p_arg text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.pt_rooms%rowtype;
  result text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select * into r from public.pt_rooms where code = p_code for update;
  if not found or r.round_id <> p_round or p_round is null then
    raise exception 'Room or round has changed';
  end if;

  if not exists (
    select 1 from public.pt_members m
    where m.code = r.code and m.uid = auth.uid()
  ) then
    raise exception 'Not a member of this room';
  end if;

  if p_op = 'vote' then
    if r.phase <> 'vote' then
      raise exception 'Voting is not open';
    end if;
    if p_arg is null or p_arg not in ('news', 'wildlife') then
      raise exception 'Bad choice';
    end if;
    -- One ballot per voter per round; changeable while voting is open.
    insert into public.pt_ballots (round_id, uid, choice)
    values (r.round_id, auth.uid(), p_arg)
    on conflict (round_id, uid) do update set choice = excluded.choice;
    return;
  end if;

  if r.host_id is distinct from auth.uid() then
    raise exception 'Host only';
  end if;

  if p_op = 'open' then
    if r.phase <> 'join' then
      raise exception 'Cannot open voting now';
    end if;
    update public.pt_rooms set phase = 'vote' where code = r.code;
    return;
  end if;

  if p_op = 'reveal' then
    if r.phase = 'reveal' then
      return;
    end if;
    if r.phase <> 'vote' then
      raise exception 'Nothing to reveal';
    end if;
    select choice into result
    from public.pt_ballots
    where round_id = r.round_id
    group by choice
    order by count(*) desc, choice asc
    limit 1;
    update public.pt_rooms
    set phase = 'reveal', winner = coalesce(result, 'news')
    where code = r.code;
    return;
  end if;

  if p_op = 'replay' then
    if r.phase <> 'reveal' then
      raise exception 'Cannot replay yet';
    end if;
    insert into public.pt_archive (round_id, code, winner, prop_path)
    values (r.round_id, r.code, r.winner, r.prop_path);
    update public.pt_rooms
    set round_id = gen_random_uuid(), phase = 'join', winner = null
    where code = r.code;
    return;
  end if;

  if p_op = 'prop' then
    if r.phase <> 'join' then
      raise exception 'Cannot set prop now';
    end if;
    if p_arg is null
      or (storage.foldername(p_arg))[1] is distinct from r.code
      or (storage.foldername(p_arg))[2] is distinct from r.round_id::text
      or not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'pt-props' and o.name = p_arg
      )
    then
      raise exception 'Bad prop path';
    end if;
    update public.pt_rooms set prop_path = p_arg where code = r.code;
    return;
  end if;

  raise exception 'Unknown op';
end;
$$;

revoke all on function public.pt_act(text, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.pt_act(text, uuid, text, text) to authenticated;
