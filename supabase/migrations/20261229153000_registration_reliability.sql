-- Phase 2: reliable account registration and case-insensitive usernames.
-- The auth trigger creates the profile in the same transaction as the auth user.
-- The private schema keeps the trigger function out of the public Data API.

create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username))
  where username is not null;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate_username text;
  candidate_full_name text;
begin
  candidate_username := lower(regexp_replace(
    coalesce(new.raw_user_meta_data ->> 'username', ''),
    '^@',
    ''
  ));

  if candidate_username !~ '^[a-z0-9_.-]{3,24}$' then
    candidate_username := null;
  end if;

  candidate_full_name := left(
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'MediaPark creator'
    ),
    60
  );

  insert into public.profiles (id, username, full_name, bio, updated_at)
  values (new.id, candidate_username, candidate_full_name, '', now())
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();
