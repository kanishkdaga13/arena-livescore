-- =====================================================================
-- Arena — security hardening
--   * rate limits for the public endpoints (votes, push sign-ups)
--   * votes go through the server, which applies those limits
--   * links typed by admins must be web links (no javascript: or data:)
--   * the media bucket accepts only images, up to 10 MB
-- =====================================================================

-- ---------- rate limits ------------------------------------------------
-- One row per (what, who, minute window). Only the server key can touch it.
create table public.rate_limits (
  bucket text not null,
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, key, window_start)
);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

/* Count one hit and say whether the caller is still under p_max hits in the last p_window_seconds. */
create or replace function public.hit_rate_limit(p_bucket text, p_key text, p_max int, p_window_seconds int)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  insert into rate_limits as r (bucket, key, window_start, hits)
  values (p_bucket, p_key, v_window, 1)
  on conflict (bucket, key, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;
  -- tidy up now and then so the table stays small
  if random() < 0.01 then
    delete from rate_limits where window_start < now() - interval '1 day';
  end if;
  return v_hits <= p_max;
end $$;

revoke execute on function public.hit_rate_limit(text, text, int, int) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, text, int, int) to service_role;
grant all on public.rate_limits to service_role;

-- ---------- votes ------------------------------------------------------
-- The browser could call cast_vote directly with a fresh made-up device id each time,
-- which let one person vote thousands of times. Now only the server can call it, after
-- checking the rate limit for the voter's network.
revoke execute on function public.cast_vote(uuid, text) from public, anon, authenticated;
grant execute on function public.cast_vote(uuid, text) to service_role;

-- ---------- links ------------------------------------------------------
-- A web address (https://, http://) or a path on this site. Blocks javascript:, data: and the like.
create or replace function public.is_web_link(v text) returns boolean
language sql immutable as $$
  select v is null or v ~* '^(https?://[^\s<>"]+|/[^/\\\s<>"][^\s<>"]*)$';
$$;

-- not valid: rows already saved are left alone, every new or edited row is checked
alter table public.fest_settings
  add constraint fest_settings_registration_url_link check (public.is_web_link(registration_url)) not valid,
  add constraint fest_settings_rulebook_url_link check (public.is_web_link(rulebook_url)) not valid;
alter table public.colleges add constraint colleges_logo_url_link check (public.is_web_link(logo_url)) not valid;
alter table public.sports add constraint sports_rulebook_url_link check (public.is_web_link(rulebook_url)) not valid;
alter table public.players add constraint players_photo_url_link check (public.is_web_link(photo_url)) not valid;
alter table public.matches add constraint matches_stream_url_link check (public.is_web_link(stream_url)) not valid;
alter table public.posts add constraint posts_cover_url_link check (public.is_web_link(cover_url)) not valid;
alter table public.media
  add constraint media_url_link check (public.is_web_link(url)) not valid,
  add constraint media_thumb_url_link check (public.is_web_link(thumb_url)) not valid;
alter table public.sponsors
  add constraint sponsors_logo_url_link check (public.is_web_link(logo_url)) not valid,
  add constraint sponsors_website_link check (public.is_web_link(website)) not valid;

-- ---------- media bucket ----------------------------------------------
-- Photos only (the uploader turns everything into WebP). No SVG or HTML, which can carry scripts.
update storage.buckets
   set file_size_limit = 10 * 1024 * 1024,
       allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png', 'image/gif', 'image/avif']
 where id = 'media';

-- ---------- audit log --------------------------------------------------
-- Coordinators could read the match history of every sport. Now only the sports they run.
drop policy "coordinator read own sport audit" on public.audit_log;
create policy "coordinator read own sport audit" on public.audit_log
  for select using (
    case table_name
      when 'matches' then public.can_manage_category(nullif(coalesce(new_data->>'category_id', old_data->>'category_id'), '')::uuid)
      when 'match_events' then public.can_manage_category((select category_id from matches where id = nullif(coalesce(new_data->>'match_id', old_data->>'match_id'), '')::uuid))
      when 'match_participants' then public.can_manage_category((select category_id from matches where id = nullif(coalesce(new_data->>'match_id', old_data->>'match_id'), '')::uuid))
      else false
    end);
