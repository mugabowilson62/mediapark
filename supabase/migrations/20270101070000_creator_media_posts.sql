-- Public creator audio, photo and news publishing.
create table if not exists public.creator_media_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('audio','photo','news')),
  storage_path text,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  caption text not null default '' check (char_length(caption) <= 1800),
  file_size_bytes bigint not null default 0 check (file_size_bytes >= 0),
  created_at timestamptz not null default now(),
  constraint creator_media_storage_kind_check check (
    (kind = 'news' and storage_path is null and file_size_bytes = 0)
    or (kind in ('audio','photo') and storage_path is not null and file_size_bytes > 0)
  )
);
create index if not exists creator_media_posts_kind_created_idx
  on public.creator_media_posts(kind, created_at desc);
alter table public.creator_media_posts enable row level security;
grant select on public.creator_media_posts to anon;
grant select, insert, update, delete on public.creator_media_posts to authenticated;
drop policy if exists "Anyone can read public creator media posts" on public.creator_media_posts;
create policy "Anyone can read public creator media posts"
  on public.creator_media_posts for select to anon, authenticated using (true);
drop policy if exists "Creators can publish their own media posts" on public.creator_media_posts;
create policy "Creators can publish their own media posts"
  on public.creator_media_posts for insert to authenticated with check ((select auth.uid()) = author_id);
drop policy if exists "Creators can update their own media posts" on public.creator_media_posts;
create policy "Creators can update their own media posts"
  on public.creator_media_posts for update to authenticated using ((select auth.uid()) = author_id) with check ((select auth.uid()) = author_id);
drop policy if exists "Creators can delete their own media posts" on public.creator_media_posts;
create policy "Creators can delete their own media posts"
  on public.creator_media_posts for delete to authenticated using ((select auth.uid()) = author_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'creator-media', 'creator-media', true, 52428800,
  array['image/jpeg','image/png','image/webp','image/gif','image/avif','image/bmp','image/heic','image/heif','image/tiff','audio/mpeg','audio/mp4','audio/m4a','audio/x-m4a','audio/wav','audio/x-wav','audio/ogg','audio/webm','audio/aac','audio/flac','audio/aiff','audio/x-aiff','audio/opus','audio/amr','audio/x-ms-wma']
)
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Visitors can read profiles on public creator media posts" on public.profiles;
create policy "Visitors can read profiles on public creator media posts"
  on public.profiles for select to anon
  using (exists (select 1 from public.creator_media_posts p where p.author_id = profiles.id));
drop policy if exists "Signed-in users can read profiles on public creator media posts" on public.profiles;
create policy "Signed-in users can read profiles on public creator media posts"
  on public.profiles for select to authenticated
  using (exists (select 1 from public.creator_media_posts p where p.author_id = profiles.id));

drop policy if exists "Creators upload to their own public media folder" on storage.objects;
create policy "Creators upload to their own public media folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'creator-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Creators update their own public media files" on storage.objects;
create policy "Creators update their own public media files"
  on storage.objects for update to authenticated
  using (bucket_id = 'creator-media' and owner_id = (select auth.uid())::text)
  with check (bucket_id = 'creator-media' and owner_id = (select auth.uid())::text);
drop policy if exists "Creators delete their own public media files" on storage.objects;
create policy "Creators delete their own public media files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'creator-media' and owner_id = (select auth.uid())::text);
