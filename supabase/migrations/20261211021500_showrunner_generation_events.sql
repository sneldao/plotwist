-- Rate-limit OpenUI showrunner generation without storing party briefs.
create table public.pt_showrunner_generation_events (
  id uuid primary key default gen_random_uuid(),
  uid uuid not null,
  created_at timestamptz not null default now()
);

create index pt_showrunner_generation_events_uid_created
  on public.pt_showrunner_generation_events (uid, created_at desc);
create index pt_showrunner_generation_events_created
  on public.pt_showrunner_generation_events (created_at desc);

alter table public.pt_showrunner_generation_events enable row level security;
revoke all on public.pt_showrunner_generation_events from public, anon, authenticated;

-- Records one generation attempt after enforcing per-user and global cost ceilings.
create or replace function public.pt_showrunner_generation_start(p_brief text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_user_count integer;
  v_global_count integer;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if p_brief is null or char_length(btrim(p_brief)) < 3 or char_length(p_brief) > 280 then
    raise exception 'Brief must be 3 to 280 characters';
  end if;

  select count(*) into v_user_count
  from public.pt_showrunner_generation_events
  where uid = auth.uid() and created_at > now() - interval '1 hour';
  if v_user_count >= 12 then
    raise exception 'Generation rate limit reached';
  end if;

  select count(*) into v_global_count
  from public.pt_showrunner_generation_events
  where created_at > now() - interval '1 hour';
  if v_global_count >= 120 then
    raise exception 'Showrunner is busy; try again shortly';
  end if;

  insert into public.pt_showrunner_generation_events (uid)
  values (auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.pt_showrunner_generation_start(text) from public, anon, authenticated;
grant execute on function public.pt_showrunner_generation_start(text) to authenticated;
