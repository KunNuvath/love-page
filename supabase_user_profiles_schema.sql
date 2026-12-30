-- ============================================================================
-- LovePage User Profiles & Username-to-Data Mapping Schema
-- Run this once in: Supabase Dashboard → SQL Editor → New Query → Run
-- Safe to re-run (fully idempotent). Backfills all existing users & fixes
-- `user_activity_summary` so you can find any user by Username or Email.
-- ============================================================================

-- 1. Dedicated `user_profiles` table (1 row per signed-in user)
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null default '',
  display_name text not null default '',
  email text,
  storage_folder text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles
  add column if not exists username text not null default '',
  add column if not exists display_name text not null default '',
  add column if not exists email text,
  add column if not exists storage_folder text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create index if not exists idx_user_profiles_username
  on public.user_profiles (lower(username));
create index if not exists idx_user_profiles_display_name
  on public.user_profiles (lower(display_name));
create index if not exists idx_user_profiles_email
  on public.user_profiles (lower(email));

alter table public.user_profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.user_profiles;
create policy "Users can view their own profile"
  on public.user_profiles
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can update their own profile" on public.user_profiles;
create policy "Users can update their own profile"
  on public.user_profiles
  for update
  using (auth.uid() = user_id);

-- 2. Add `user_name` column directly onto `love_pages`, `user_uploads`, and `payments`
alter table public.love_pages
  add column if not exists user_name text;

create index if not exists idx_love_pages_user_name
  on public.love_pages (lower(user_name));

alter table public.user_uploads
  add column if not exists user_name text;

create index if not exists idx_user_uploads_user_name
  on public.user_uploads (lower(user_name));

alter table public.payments
  add column if not exists user_name text;

create index if not exists idx_payments_user_name
  on public.payments (lower(user_name));

-- 3. Backfill ALL existing Supabase Auth users into `public.user_profiles`
--    Computes the exact same `users/<email-slug>__<8-char-key>` storage folder used by the app.
insert into public.user_profiles (
  user_id,
  username,
  display_name,
  email,
  storage_folder,
  created_at,
  updated_at
)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data->>'username'), ''),
    nullif(trim(u.raw_user_meta_data->>'display_name'), ''),
    nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(u.raw_user_meta_data->>'name'), ''),
    ''
  ) as username,
  coalesce(
    nullif(trim(u.raw_user_meta_data->>'username'), ''),
    nullif(trim(u.raw_user_meta_data->>'display_name'), ''),
    nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(u.raw_user_meta_data->>'name'), ''),
    ''
  ) as display_name,
  u.email,
  'users/' ||
    coalesce(
      nullif(
        left(
          trim(both '-' from regexp_replace(lower(replace(coalesce(u.email, ''), '@', '-')), '[^a-z0-9-]+', '-', 'g')),
          40
        ),
        ''
      ),
      'user'
    ) || '__' || left(lower(regexp_replace(u.id::text, '[^a-z0-9]', '', 'g')), 8) as storage_folder,
  u.created_at,
  now()
from auth.users u
on conflict (user_id) do update
  set email = excluded.email,
      storage_folder = coalesce(nullif(public.user_profiles.storage_folder, ''), excluded.storage_folder),
      username = coalesce(nullif(public.user_profiles.username, ''), excluded.username),
      display_name = coalesce(nullif(public.user_profiles.display_name, ''), excluded.display_name),
      updated_at = now();

-- Backfill `user_name` on existing `love_pages`, `user_uploads`, and `payments`
update public.love_pages lp
set user_name = up.username
from public.user_profiles up
where lp.user_id = up.user_id
  and up.username <> ''
  and (lp.user_name is null or trim(lp.user_name) = '');

update public.user_uploads uu
set user_name = up.username
from public.user_profiles up
where uu.user_id = up.user_id
  and up.username <> ''
  and (uu.user_name is null or trim(uu.user_name) = '');

update public.payments pay
set user_name = up.username
from public.user_profiles up
where pay.user_id = up.user_id
  and up.username <> ''
  and (pay.user_name is null or trim(pay.user_name) = '');

-- 4. Clean Admin Summary View built directly on `public.user_profiles`
--    (Avoids `permission denied for table users` on `auth.users`!)
drop view if exists public.user_activity_summary;

create view public.user_activity_summary as
select
  p.user_id,
  coalesce(nullif(trim(p.username), ''), '(Username not set)') as username,
  p.email as user_email,
  p.storage_folder,
  p.created_at as signed_up_at,
  p.updated_at as profile_updated_at,
  coalesce(lp.pages_count, 0) as pages_created,
  coalesce(lp.templates_used, '{}'::text[]) as templates_used,
  coalesce(up.uploads_count, 0) as photos_uploaded,
  coalesce(pay.payments_count, 0) as payments_count,
  coalesce(pay.total_paid_usd, 0) as total_paid_usd,
  coalesce(pay.unlocked_templates, '{}'::text[]) as unlocked_templates
from public.user_profiles p
left join (
  select
    user_id,
    count(*)::int as pages_count,
    array_agg(distinct template_type) as templates_used
  from public.love_pages
  where user_id is not null
  group by user_id
) lp on lp.user_id = p.user_id
left join (
  select
    user_id,
    count(*)::int as uploads_count
  from public.user_uploads
  where user_id is not null
  group by user_id
) up on up.user_id = p.user_id
left join (
  select
    user_id,
    count(*)::int as payments_count,
    sum(amount)::numeric(10,2) as total_paid_usd,
    array_agg(distinct template_id) as unlocked_templates
  from public.payments
  where user_id is not null and status = 'completed'
  group by user_id
) pay on pay.user_id = p.user_id
order by p.updated_at desc;

-- Lock down admin summary view so public/anon visitors cannot read other users' data
revoke all on public.user_activity_summary from public, anon, authenticated;
grant select on public.user_activity_summary to service_role;
