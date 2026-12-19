-- =====================================================================
-- Arena — functions, triggers, derived standings and leaderboards
-- =====================================================================

-- ---------- generic helpers ------------------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger matches_touch before update on public.matches
  for each row execute function public.touch_updated_at();
create trigger participants_touch before update on public.match_participants
  for each row execute function public.touch_updated_at();

-- profile row for every new auth user
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- keep the profile email in step with the verified auth email
create or replace function public.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email = lower(new.email) where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- users who signed up before this migration
insert into public.profiles (id, email, display_name)
select id, lower(email), coalesce(raw_user_meta_data->>'name', split_part(email, '@', 1)) from auth.users
on conflict do nothing;

-- ---------- role helpers (used by RLS) -------------------------------
create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = 'super_admin');
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid());
$$;

create or replace function public.is_coordinator() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = 'sport_coordinator');
$$;

create or replace function public.can_manage_sport(p_sport uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_super_admin() or exists (
    select 1 from user_roles
    where user_id = auth.uid() and role = 'sport_coordinator' and sport_id = p_sport
  );
$$;

create or replace function public.can_manage_category(p_category uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_manage_sport((select sport_id from categories where id = p_category));
$$;

create or replace function public.can_score_match(p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_manage_category((select category_id from matches where id = p_match))
      or exists (select 1 from match_scorers where match_id = p_match and user_id = auth.uid());
$$;

create or replace function public.can_manage_team(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_manage_category((select category_id from teams where id = p_team));
$$;

-- ---------- column guards --------------------------------------------
-- RLS decides which rows can be updated; these decide which columns.
-- They run as the caller, so they apply to direct API writes only. Updates made
-- by security-definer triggers (bracket progression) and foreign keys pass through.
create or replace function public.guard_match_update() returns trigger
language plpgsql set search_path = public as $$
declare
  -- what a scorer may change on an assigned match
  scoring_cols text[] := array['status', 'status_note', 'started_at', 'ended_at', 'home_score', 'away_score',
    'winner_team_id', 'is_draw', 'result_summary', 'score', 'clock', 'updated_at'];
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if not public.can_manage_category(old.category_id) then
    if (to_jsonb(new) - scoring_cols) is distinct from (to_jsonb(old) - scoring_cols) then
      raise exception 'Scorers can only change the score, clock and status of a match' using errcode = '42501';
    end if;
  elsif new.category_id is distinct from old.category_id and not public.can_manage_category(new.category_id) then
    raise exception 'You cannot move a match to a sport you do not manage' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger matches_guard before update on public.matches
  for each row execute function public.guard_match_update();

create or replace function public.guard_sport_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated')
     and new.championship_weight is distinct from old.championship_weight
     and not public.is_super_admin() then
    raise exception 'Only a super admin can change championship weights' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger sports_guard before update on public.sports
  for each row execute function public.guard_sport_update();

-- ---------- effective template config ---------------------------------
create or replace function public.category_config(p_category uuid) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(s.config, '{}'::jsonb) || coalesce(c.config, '{}'::jsonb)
  from categories c join sports s on s.id = c.sport_id
  where c.id = p_category;
$$;

-- ---------- standings ---------------------------------------------------
create or replace function public.recompute_standings(p_category uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb := public.category_config(p_category);
  w numeric := coalesce((cfg->'points'->>'win')::numeric, 2);
  d numeric := coalesce((cfg->'points'->>'draw')::numeric, 1);
  l numeric := coalesce((cfg->'points'->>'loss')::numeric, 0);
begin
  delete from standings where category_id = p_category;

  insert into standings (category_id, group_name, team_id, played, won, drawn, lost,
                         score_for, score_against, points, form)
  with lm as (
    select * from matches
    where category_id = p_category
      and stage in ('league', 'group', 'swiss')
      and home_team_id is not null and away_team_id is not null
      and status <> 'cancelled'
      -- mid-cascade, a match can still point at a team that is being deleted
      and exists (select 1 from teams where id = home_team_id)
      and exists (select 1 from teams where id = away_team_id)
  ),
  entrants as (
    select home_team_id as team_id, coalesce(group_name, '') as g from lm
    union
    select away_team_id, coalesce(group_name, '') from lm
  ),
  results as (
    select home_team_id as team_id, coalesce(group_name, '') as g,
           coalesce(home_score, 0) as sf, coalesce(away_score, 0) as sa,
           case when is_draw then 'D' when winner_team_id = home_team_id then 'W'
                when winner_team_id is not null then 'L' else 'D' end as r,
           scheduled_at
    from lm where status in ('completed', 'walkover')
    union all
    select away_team_id, coalesce(group_name, ''),
           coalesce(away_score, 0), coalesce(home_score, 0),
           case when is_draw then 'D' when winner_team_id = away_team_id then 'W'
                when winner_team_id is not null then 'L' else 'D' end,
           scheduled_at
    from lm where status in ('completed', 'walkover')
  )
  select p_category, e.g, e.team_id,
         count(r.r)::int,
         count(*) filter (where r.r = 'W')::int,
         count(*) filter (where r.r = 'D')::int,
         count(*) filter (where r.r = 'L')::int,
         coalesce(sum(r.sf), 0), coalesce(sum(r.sa), 0),
         coalesce(sum(case r.r when 'W' then w when 'D' then d when 'L' then l else 0 end), 0),
         coalesce((array_agg(r.r order by r.scheduled_at desc) filter (where r.r is not null))[1:5], '{}')
  from entrants e
  left join results r on r.team_id = e.team_id and r.g = e.g
  group by e.g, e.team_id;

  update standings s set rank = x.rnk
  from (
    select team_id, group_name,
           rank() over (partition by group_name
                        order by points desc, (score_for - score_against) desc, score_for desc, won desc) as rnk
    from standings where category_id = p_category
  ) x
  where s.category_id = p_category and s.team_id = x.team_id and s.group_name = x.group_name;
end $$;

-- ---------- podium / placements --------------------------------------
create or replace function public.compute_placements(p_category uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  fmt competition_format;
  f record;
  tp record;
  pending int;
begin
  select competition_format into fmt from categories where id = p_category;
  delete from category_placements where category_id = p_category;

  if fmt in ('knockout', 'league_knockout') then
    select * into f from matches
     where category_id = p_category and stage = 'final' and status in ('completed', 'walkover')
       and winner_team_id is not null
     order by scheduled_at desc limit 1;
    if found then
      insert into category_placements (category_id, position, team_id, college_id)
      select p_category, 1, t.id, t.college_id from teams t where t.id = f.winner_team_id;
      insert into category_placements (category_id, position, team_id, college_id)
      select p_category, 2, t.id, t.college_id from teams t
       where t.id = case when f.winner_team_id = f.home_team_id then f.away_team_id else f.home_team_id end;

      select * into tp from matches
       where category_id = p_category and stage = 'third_place' limit 1;
      if found then
        if tp.status in ('completed', 'walkover') and tp.winner_team_id is not null then
          insert into category_placements (category_id, position, team_id, college_id)
          select p_category, 3, t.id, t.college_id from teams t where t.id = tp.winner_team_id;
        end if;
      else
        -- no bronze match: both losing semi-finalists share third
        insert into category_placements (category_id, position, team_id, college_id)
        select p_category, 3, t.id, t.college_id
          from matches m
          join teams t on t.id = case when m.winner_team_id = m.home_team_id then m.away_team_id else m.home_team_id end
         where m.category_id = p_category and m.stage = 'semi_final'
           and m.status in ('completed', 'walkover') and m.winner_team_id is not null
        on conflict do nothing;
      end if;
    end if;

  elsif fmt = 'heats' then
    select * into f from matches
     where category_id = p_category and stage = 'event_final' and status = 'completed'
     order by scheduled_at desc limit 1;
    if found then
      insert into category_placements (category_id, position, team_id, college_id)
      select p_category, mp.position, t.id, t.college_id
        from match_participants mp join teams t on t.id = mp.team_id
       where mp.match_id = f.id and mp.position between 1 and 3
      on conflict do nothing;
    end if;

  else -- league / swiss: podium once every league match is settled
    select count(*) into pending from matches
     where category_id = p_category and status in ('scheduled', 'live', 'delayed');
    if pending = 0 and exists (select 1 from matches where category_id = p_category) then
      insert into category_placements (category_id, position, team_id, college_id)
      select p_category, s.rank, t.id, t.college_id
        from standings s join teams t on t.id = s.team_id
       where s.category_id = p_category and s.rank between 1 and 3
      on conflict do nothing;
    end if;
  end if;
end $$;

-- ---------- match change trigger: standings, brackets, podium --------
create or replace function public.on_match_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  loser uuid;
begin
  if tg_op = 'DELETE' then
    perform public.recompute_standings(old.category_id);
    perform public.compute_placements(old.category_id);
    return old;
  end if;

  if tg_op = 'UPDATE'
     and new.status is not distinct from old.status
     and new.winner_team_id is not distinct from old.winner_team_id
     and new.home_score is not distinct from old.home_score
     and new.away_score is not distinct from old.away_score
     and new.is_draw is not distinct from old.is_draw
     and new.home_team_id is not distinct from old.home_team_id
     and new.away_team_id is not distinct from old.away_team_id
     and new.stage is not distinct from old.stage then
    return new;   -- clock ticks, notes etc. do not touch derived data
  end if;

  if new.stage in ('league', 'group', 'swiss') then
    perform public.recompute_standings(new.category_id);
  end if;

  -- knockout progression, only when the result itself changed (not when a deleted team is cleared)
  if new.status in ('completed', 'walkover') and new.winner_team_id is not null
     and (tg_op = 'INSERT' or new.status is distinct from old.status
          or new.winner_team_id is distinct from old.winner_team_id) then
    if new.next_match_id is not null then
      if new.next_match_slot = 'away' then
        update matches set away_team_id = new.winner_team_id where id = new.next_match_id;
      else
        update matches set home_team_id = new.winner_team_id where id = new.next_match_id;
      end if;
    end if;
    if new.loser_next_match_id is not null then
      loser := case when new.winner_team_id = new.home_team_id then new.away_team_id else new.home_team_id end;
      if new.loser_next_match_slot = 'away' then
        update matches set away_team_id = loser where id = new.loser_next_match_id;
      else
        update matches set home_team_id = loser where id = new.loser_next_match_id;
      end if;
    end if;
  end if;

  if new.status in ('completed', 'walkover', 'cancelled')
     or (tg_op = 'UPDATE' and old.status in ('completed', 'walkover')) then
    perform public.compute_placements(new.category_id);
  end if;

  return new;
end $$;

create trigger matches_derived
  after insert or update or delete on public.matches
  for each row execute function public.on_match_change();

-- participants feed heat/final podiums
create or replace function public.on_participant_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cat uuid;
begin
  select category_id into cat from matches where id = coalesce(new.match_id, old.match_id);
  if cat is not null then
    perform public.compute_placements(cat);
  end if;
  return null;
end $$;

create trigger participants_derived
  after insert or update or delete on public.match_participants
  for each row execute function public.on_participant_change();

-- ---------- championship leaderboard -------------------------------
create or replace view public.championship_leaderboard
with (security_invoker = on) as
select c.id as college_id, c.name, c.short_name, c.color, c.logo_url,
       count(p.*) filter (where p.position = 1)::int as gold,
       count(p.*) filter (where p.position = 2)::int as silver,
       count(p.*) filter (where p.position = 3)::int as bronze,
       coalesce(sum(cp.points * s.championship_weight), 0)::numeric as points,
       rank() over (order by coalesce(sum(cp.points * s.championship_weight), 0) desc,
                    count(p.*) filter (where p.position = 1) desc,
                    count(p.*) filter (where p.position = 2) desc,
                    count(p.*) filter (where p.position = 3) desc)::int as rank
from public.colleges c
left join public.category_placements p on p.college_id = c.id
left join public.categories cat on cat.id = p.category_id
left join public.sports s on s.id = cat.sport_id
left join public.championship_points cp on cp.position = p.position
group by c.id;

-- ---------- polls ------------------------------------------------------
create or replace function public.cast_vote(p_option uuid, p_voter text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_poll polls;
  v_key text := coalesce(auth.uid()::text, p_voter);
begin
  if v_key is null or length(v_key) < 8 then
    raise exception 'voter key required';
  end if;
  select p.* into v_poll from polls p join poll_options o on o.poll_id = p.id where o.id = p_option;
  if not found or not v_poll.is_open or v_poll.is_hidden
     or (v_poll.closes_at is not null and v_poll.closes_at < now()) then
    return false;
  end if;
  insert into poll_votes (poll_id, option_id, voter_key)
  values (v_poll.id, p_option, encode(sha256(convert_to(v_key, 'UTF8')), 'hex'))
  on conflict do nothing;
  if not found then
    return false;
  end if;
  update poll_options set votes = votes + 1 where id = p_option;
  return true;
end $$;

-- ---------- search -----------------------------------------------------
create or replace function public.search_all(q text)
returns table (kind text, id uuid, title text, subtitle text, href text)
language sql stable set search_path = public as $$
  with term as (select '%' || replace(replace(trim(q), '%', ''), '_', '') || '%' as t)
  (select 'college', c.id, c.name, c.short_name || coalesce(' · ' || c.city, ''), '/colleges/' || c.id
     from colleges c, term where c.name ilike term.t or c.short_name ilike term.t limit 8)
  union all
  (select 'team', t.id, t.name, s.name || ' · ' || cat.name, '/teams/' || t.id
     from teams t join categories cat on cat.id = t.category_id join sports s on s.id = cat.sport_id, term
    where t.name ilike term.t limit 12)
  union all
  (select 'player', p.id, p.full_name, c.short_name, '/players/' || p.id
     from players p join colleges c on c.id = p.college_id, term
    where p.full_name ilike term.t limit 12)
  union all
  (select 'match', m.id,
          coalesce(h.name, 'TBD') || ' vs ' || coalesce(a.name, 'TBD'),
          s.name || ' · ' || cat.name || ' · ' || to_char(m.scheduled_at at time zone 'Asia/Kolkata', 'Dy DD Mon HH24:MI'),
          '/matches/' || m.id
     from matches m
     join categories cat on cat.id = m.category_id
     join sports s on s.id = cat.sport_id
     left join teams h on h.id = m.home_team_id
     left join teams a on a.id = m.away_team_id, term
    where h.name ilike term.t or a.name ilike term.t or m.title ilike term.t
    order by m.scheduled_at limit 12)
  union all
  (select 'sport', s.id, s.name, 'Sport', '/sports/' || s.slug
     from sports s, term where s.name ilike term.t limit 5);
$$;

-- ---------- audit log ------------------------------------------------
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rid text;
begin
  if tg_table_name = 'matches' and tg_op = 'UPDATE'
     and (to_jsonb(new) - 'clock' - 'updated_at') = (to_jsonb(old) - 'clock' - 'updated_at') then
    return null;  -- ignore pure clock updates
  end if;
  rid := coalesce(to_jsonb(new)->>'id', to_jsonb(old)->>'id', to_jsonb(new)->>'match_id', to_jsonb(old)->>'match_id');
  insert into audit_log (table_name, row_id, action, old_data, new_data)
  values (tg_table_name, rid, lower(tg_op),
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return null;
end $$;

create trigger audit_matches after insert or update or delete on public.matches
  for each row execute function public.audit_row();
create trigger audit_match_events after insert or update or delete on public.match_events
  for each row execute function public.audit_row();
create trigger audit_participants after insert or update or delete on public.match_participants
  for each row execute function public.audit_row();
create trigger audit_user_roles after insert or update or delete on public.user_roles
  for each row execute function public.audit_row();
create trigger audit_championship after insert or update or delete on public.championship_points
  for each row execute function public.audit_row();
