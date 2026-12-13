-- Twist vote tallies for the projector chart.
--
-- Privacy review (13 Dec): pt_sales_state is membership-gated and
-- security-definer; it already aggregates other voters' preferences to
-- compute the leader. This adds only the aggregate per-twist counts —
-- no voter ids, no per-voter rows — and only once the twist is revealed
-- (reveal = 20s before expiry), so live tallies cannot bandwagon the
-- still-open vote or let a voter probe how others voted mid-round.
-- Pre-reveal the field is an empty object.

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
    'myTwistVote', my_vote
  );
end;
$$;
