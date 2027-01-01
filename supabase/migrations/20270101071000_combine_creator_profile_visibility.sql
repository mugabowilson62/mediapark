-- Consolidate profile visibility for public creator video and media posts.
drop policy if exists "Visitors can read profiles on public creator media posts" on public.profiles;
drop policy if exists "Signed-in users can read profiles on public creator media posts" on public.profiles;

drop policy if exists "Visitors can read public video creator profiles" on public.profiles;
create policy "Visitors can read public video creator profiles"
  on public.profiles for select to anon
  using (
    exists (select 1 from public.creator_videos v where v.author_id = profiles.id and v.audience = 'public')
    or exists (select 1 from public.creator_media_posts p where p.author_id = profiles.id)
  );

drop policy if exists "Creators profiles are visible on public videos" on public.profiles;
create policy "Creators profiles are visible on public videos"
  on public.profiles for select to authenticated
  using (
    exists (select 1 from public.creator_videos v where v.author_id = profiles.id and v.audience = 'public')
    or exists (select 1 from public.creator_media_posts p where p.author_id = profiles.id)
  );
