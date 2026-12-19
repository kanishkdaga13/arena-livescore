-- =====================================================================
-- Arena — Row Level Security
--   Public (anon)         : read published data, vote via cast_vote()
--   scorer                : write events/scores for assigned matches only
--   sport_coordinator     : manage fixtures, teams, results for their sport
--   super_admin           : everything
-- Push subscriptions/follows and votes are only reachable through the
-- server (service role) or security-definer functions.
-- =====================================================================

do $$
declare t text;
begin
  foreach t in array array[
    'fest_settings','colleges','sports','categories','venues','teams','players','team_players',
    'matches','match_participants','match_events','match_scorers','standings','category_placements',
    'championship_points','polls','poll_options','poll_votes','posts','media','sponsors','contacts',
    'faqs','profiles','user_roles','push_subscriptions','follows','audit_log']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------- public read ----------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'fest_settings','colleges','sports','categories','venues','teams','players','team_players',
    'matches','match_participants','match_events','standings','category_placements',
    'championship_points','sponsors','contacts','faqs']
  loop
    execute format('create policy "public read" on public.%I for select using (true)', t);
  end loop;
end $$;

create policy "public read published" on public.posts
  for select using (published or public.is_staff());
create policy "public read visible polls" on public.polls
  for select using (not is_hidden or public.is_super_admin());
create policy "public read poll options" on public.poll_options
  for select using (exists (select 1 from polls p where p.id = poll_id and (not p.is_hidden or public.is_super_admin())));
create policy "public read media" on public.media for select using (true);

-- ---------- super admin: full control of global content --------------
do $$
declare t text;
begin
  foreach t in array array[
    'fest_settings','colleges','sports','venues','players','championship_points','polls','poll_options',
    'posts','sponsors','contacts','faqs','user_roles','match_scorers']
  loop
    execute format('create policy "super admin write" on public.%I for all using (public.is_super_admin()) with check (public.is_super_admin())', t);
  end loop;
end $$;

-- ---------- sport-scoped tables --------------------------------------
create policy "coordinator update own sport" on public.sports
  for update using (public.can_manage_sport(id)) with check (public.can_manage_sport(id));

create policy "coordinator manage categories" on public.categories
  for all using (public.can_manage_sport(sport_id)) with check (public.can_manage_sport(sport_id));

create policy "coordinator manage teams" on public.teams
  for all using (public.can_manage_category(category_id)) with check (public.can_manage_category(category_id));

create policy "coordinator manage squads" on public.team_players
  for all using (public.can_manage_team(team_id)) with check (public.can_manage_team(team_id));

-- coordinators can add players (players belong to colleges, not sports)
create policy "staff add players" on public.players
  for insert with check (public.is_super_admin() or exists (
    select 1 from user_roles where user_id = auth.uid() and role = 'sport_coordinator'));
create policy "staff edit players" on public.players
  for update using (public.is_super_admin() or exists (
    select 1 from user_roles where user_id = auth.uid() and role = 'sport_coordinator'));

-- matches: coordinators create/delete in their sport; scorers update assigned matches
create policy "coordinator insert matches" on public.matches
  for insert with check (public.can_manage_category(category_id));
create policy "coordinator delete matches" on public.matches
  for delete using (public.can_manage_category(category_id));
create policy "scorer update matches" on public.matches
  for update using (public.can_score_match(id)) with check (public.can_score_match(id));

create policy "scorer write participants" on public.match_participants
  for all using (public.can_score_match(match_id)) with check (public.can_score_match(match_id));

create policy "scorer insert events" on public.match_events
  for insert with check (public.can_score_match(match_id));
create policy "scorer update events" on public.match_events
  for update using (public.can_score_match(match_id)) with check (public.can_score_match(match_id));
create policy "coordinator delete events" on public.match_events
  for delete using (public.can_manage_category((select category_id from matches where id = match_id)));

create policy "staff read scorer assignments" on public.match_scorers
  for select using (user_id = auth.uid() or public.can_score_match(match_id));
create policy "coordinator assign scorers" on public.match_scorers
  for insert with check (public.can_manage_category((select category_id from matches where id = match_id)));
create policy "coordinator unassign scorers" on public.match_scorers
  for delete using (public.can_manage_category((select category_id from matches where id = match_id)));

-- media: staff can upload, super admin moderates
create policy "staff upload media" on public.media
  for insert with check (public.is_staff());
create policy "super admin manage media" on public.media
  for all using (public.is_super_admin()) with check (public.is_super_admin());
create policy "coordinator post sport news" on public.posts
  for insert with check (sport_id is not null and public.can_manage_sport(sport_id));

-- ---------- users -----------------------------------------------------
create policy "own profile" on public.profiles
  for select using (id = auth.uid() or public.is_super_admin());
create policy "own profile update" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "own roles" on public.user_roles
  for select using (user_id = auth.uid() or public.is_super_admin());

-- coordinators look people up by email to assign scorers, and may grant only the scorer role
create policy "coordinator read profiles" on public.profiles
  for select using (public.is_coordinator());
create policy "coordinator read scorer roles" on public.user_roles
  for select using (role = 'scorer' and public.is_coordinator());
create policy "coordinator grant scorer role" on public.user_roles
  for insert with check (role = 'scorer' and public.is_coordinator());

create policy "admin read audit" on public.audit_log
  for select using (public.is_super_admin());
create policy "coordinator read own sport audit" on public.audit_log
  for select using (
    table_name in ('matches', 'match_events', 'match_participants')
    and exists (select 1 from user_roles where user_id = auth.uid() and role = 'sport_coordinator'));

-- poll_votes, push_subscriptions, follows: no policies → no client access.

-- ---------- grants -----------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
revoke all on public.poll_votes, public.push_subscriptions, public.follows from anon, authenticated;
-- email is copied from auth.users and used to grant roles, so users cannot edit it
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;
-- the server key (push subscriptions, follows)
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
-- internal: called by triggers only
revoke execute on function public.recompute_standings(uuid), public.compute_placements(uuid) from public, anon, authenticated;
grant execute on function public.cast_vote(uuid, text) to anon, authenticated;
grant execute on function public.search_all(text) to anon, authenticated;
