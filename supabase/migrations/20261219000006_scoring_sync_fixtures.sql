-- =====================================================================
-- Arena — one-trip scoring, offline-safe taps, fixture generator, clashes
-- =====================================================================

-- A tap gets its id on the phone, so sending it twice can never count it twice.
alter table public.match_events add column client_id uuid;
create unique index match_events_client_idx on public.match_events(match_id, client_id);

alter table public.matches
  add column duration_minutes int check (duration_minutes between 5 and 720),  -- null: default for the sport
  add column home_source text,   -- "A1" = winner of group A, filled in once the group is finished
  add column away_source text;

alter table public.venues
  add column capacity int not null default 1 check (capacity between 1 and 50);  -- matches at the same time

-- ---------- scoring --------------------------------------------------
/* Everything the scorer's phone needs, with a revision that changes whenever the event list does. */
create or replace function public.scoring_state(p_match uuid) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'rev', (select coalesce(max(id), 0) || '.' || count(*) filter (where undone) from match_events where match_id = p_match),
    'match', (select jsonb_build_object(
        'status', status, 'status_note', status_note, 'started_at', started_at, 'ended_at', ended_at,
        'home_score', home_score, 'away_score', away_score, 'winner_team_id', winner_team_id, 'is_draw', is_draw,
        'result_summary', result_summary, 'score', score, 'clock', clock, 'updated_at', updated_at)
      from matches where id = p_match),
    'events', (select coalesce(jsonb_agg(to_jsonb(e) - 'created_by' order by e.id), '[]'::jsonb)
      from match_events e where e.match_id = p_match));
$$;

/*
 * Save a batch of taps and the resulting score in one round trip.
 * The row lock makes two scorers take turns. If the events changed since p_rev, nothing is
 * written and the caller gets the current state back so it can replay its taps on top.
 * Runs as the caller: row-level security still decides who may score.
 */
create or replace function public.apply_score_ops(
  p_match uuid, p_rev text, p_ops jsonb, p_score jsonb, p_home numeric, p_away numeric
) returns jsonb
language plpgsql set search_path = public as $$
declare
  m matches;
  op jsonb;
  cur text;
  new_id bigint;
  ids jsonb := '{}'::jsonb;
begin
  if jsonb_typeof(p_ops) is distinct from 'array' or jsonb_array_length(p_ops) not between 1 and 100 then
    raise exception 'Send between 1 and 100 taps' using errcode = '22023';
  end if;
  select * into m from matches where id = p_match for update;
  if not found then
    raise exception 'You are not assigned to score this match' using errcode = '42501';
  end if;
  select coalesce(max(id), 0) || '.' || count(*) filter (where undone) into cur from match_events where match_id = p_match;
  if cur is distinct from p_rev then
    return public.scoring_state(p_match) || '{"result":"conflict"}'::jsonb;
  end if;
  if m.status not in ('live', 'delayed') then
    return public.scoring_state(p_match) || '{"result":"closed"}'::jsonb;
  end if;

  for op in select * from jsonb_array_elements(p_ops) loop
    if op->>'kind' = 'undo' then
      update match_events set undone = true
       where match_id = p_match and not undone
         and (id = (op->>'target_id')::bigint or client_id = (op->>'target_client_id')::uuid);
    else
      insert into match_events (match_id, client_id, type, side, player_id, payload, period, clock_seconds, description, is_key, created_at)
      values (p_match, (op->>'id')::uuid, op->>'type', op->>'side', (op->>'player_id')::uuid, coalesce(op->'payload', '{}'::jsonb),
              (op->>'period')::int, (op->>'clock_seconds')::int, op->>'description', coalesce((op->>'is_key')::boolean, false),
              least(now(), greatest((op->>'at')::timestamptz, now() - interval '12 hours')))
      returning id into new_id;
      ids := ids || jsonb_build_object(op->>'id', new_id);
    end if;
  end loop;

  update matches set score = coalesce(p_score, score), home_score = coalesce(p_home, home_score), away_score = coalesce(p_away, away_score)
   where id = p_match returning * into m;
  select coalesce(max(id), 0) || '.' || count(*) filter (where undone) into cur from match_events where match_id = p_match;
  return jsonb_build_object('result', 'ok', 'rev', cur, 'ids', ids, 'updated_at', m.updated_at);
end $$;

-- ---------- fixture generator ----------------------------------------
/* Create a category's whole draw, or nothing. Never touches a category where play has begun. */
create or replace function public.create_fixtures(
  p_category uuid, p_format public.competition_format, p_groups jsonb, p_matches jsonb, p_replace boolean
) returns int
language plpgsql set search_path = public as $$
declare
  n int;
begin
  if not public.can_manage_category(p_category) then
    raise exception 'You do not manage this sport' using errcode = '42501';
  end if;
  perform 1 from categories where id = p_category for update;
  if exists (select 1 from matches where category_id = p_category and status <> 'scheduled') then
    raise exception 'Some matches in this category have already started or finished' using errcode = '22023';
  end if;
  if exists (select 1 from matches where category_id = p_category) then
    if not p_replace then
      raise exception 'This category already has fixtures' using errcode = '22023';
    end if;
    delete from matches where category_id = p_category;
  end if;

  update categories set competition_format = p_format where id = p_category;
  update teams t set group_name = g.value from jsonb_each_text(p_groups) g
   where t.id = g.key::uuid and t.category_id = p_category;

  insert into matches (id, category_id, stage, group_name, round_no, bracket_position, title, home_team_id, away_team_id,
                       home_source, away_source, venue_id, scheduled_at, duration_minutes,
                       next_match_id, next_match_slot, loser_next_match_id, loser_next_match_slot)
  select x.id, p_category, x.stage, x.group_name, x.round_no, x.bracket_position, x.title, x.home_team_id, x.away_team_id,
         x.home_source, x.away_source, x.venue_id, x.scheduled_at, x.duration_minutes,
         x.next_match_id, x.next_match_slot, x.loser_next_match_id, x.loser_next_match_slot
    from jsonb_populate_recordset(null::matches, p_matches) x;
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.scoring_state(uuid), public.apply_score_ops(uuid, text, jsonb, jsonb, numeric, numeric),
  public.create_fixtures(uuid, public.competition_format, jsonb, jsonb, boolean) from public, anon;
grant execute on function public.scoring_state(uuid), public.apply_score_ops(uuid, text, jsonb, jsonb, numeric, numeric),
  public.create_fixtures(uuid, public.competition_format, jsonb, jsonb, boolean) to authenticated;
