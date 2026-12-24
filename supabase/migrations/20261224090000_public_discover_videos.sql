-- Public Discover access for public creator videos only.
-- The creator-videos storage bucket intentionally remains private.
drop policy if exists "Visitors can read public creator videos" on public.creator_videos;
create policy "Visitors can read public creator videos"
on public.creator_videos
for select
to anon
using (audience = 'public');

drop policy if exists "Visitors can read public video creator profiles" on public.profiles;
create policy "Visitors can read public video creator profiles"
on public.profiles
for select
to anon
using (
  exists (
    select 1 from public.creator_videos v
    where v.author_id = profiles.id and v.audience = 'public'
  )
);

drop policy if exists "Creators profiles are visible on public videos" on public.profiles;
create policy "Creators profiles are visible on public videos"
on public.profiles
for select
to authenticated
using (
  exists (
    select 1 from public.creator_videos v
    where v.author_id = profiles.id and v.audience = 'public'
  )
);

drop policy if exists "Visitors can sign public creator video files" on storage.objects;
create policy "Visitors can sign public creator video files"
on storage.objects
for select
to anon
using (
  bucket_id = 'creator-videos'
  and exists (
    select 1 from public.creator_videos v
    where v.storage_path = objects.name and v.audience = 'public'
  )
);

drop policy if exists "Visitors can read comments on public creator videos" on public.creator_video_comments;
create policy "Visitors can read comments on public creator videos"
on public.creator_video_comments
for select
to anon
using (
  exists (
    select 1 from public.creator_videos v
    where v.id = creator_video_comments.video_id and v.audience = 'public'
  )
);
