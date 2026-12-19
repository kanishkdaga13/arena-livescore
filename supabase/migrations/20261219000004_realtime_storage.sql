-- =====================================================================
-- Arena — realtime publication and storage bucket
-- =====================================================================

-- Realtime: live scores, play-by-play, heats, poll counts, announcements
alter publication supabase_realtime add table
  public.matches, public.match_events, public.match_participants, public.poll_options, public.posts;

-- Send full rows on update so clients can diff scores
alter table public.matches replica identity full;
alter table public.match_participants replica identity full;

-- Storage bucket for gallery media, logos and player photos
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

create policy "public read media bucket" on storage.objects
  for select using (bucket_id = 'media');
create policy "staff upload media bucket" on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and public.is_staff());
create policy "super admin delete media bucket" on storage.objects
  for delete to authenticated using (bucket_id = 'media' and public.is_super_admin());
