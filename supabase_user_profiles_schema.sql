-- ============================================================================
-- LovePage Per-Username Folder & Per-Template Usage Mapping Schema
-- Run this in: Supabase Dashboard → SQL Editor → New Query → Run
--
-- Fully idempotent & non-destructive (safe to re-run anytime):
--   1. Maps every user to their own username-based folder:
--        users/<username-slug>__<8-char-user-id>
--   2. Maps every template used by that user to its own subfolder inside their
--      user folder:
--        users/<username-slug>__<id>/scrapbook
--        users/<username-slug>__<id>/little-book
--        users/<username-slug>__<id>/adventure-scrapbook
--        users/<username-slug>__<id>/scrapbook-album
--        users/<username-slug>__<id>/love-flipbook
--        users/<username-slug>__<id>/love-story
--        users/<username-slug>__<id>/anniversary-flipbook
--        users/<username-slug>__<id>/ten-things
--        users/<username-slug>__<id>/photo-booth/<strip-id>
--        users/<username-slug>__<id>/holiday-cards/<card-id>
--   3. Maintains TWO instant-lookup tables in Supabase Table Editor:
--        • `public.user_profiles`         (1 row per User: username, folder,
--                                          how many templates used, which
--                                          templates used, JSON breakdown)
--        • `public.user_template_folders` (1 row per User × Template Folder:
--                                          filter by username or template!)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Pure SQL Helper Functions (1:1 parity with `src/lib/user-storage.ts`)
-- ----------------------------------------------------------------------------

create or replace function public.sanitize_folder_slug(raw_text text)
returns text
language sql
immutable
as $$
  select left(
    trim(
      both '-' from regexp_replace(
        lower(
          translate(
            coalesce(raw_text, ''),
            'ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖòóôõöÙÚÛÜùúûüÑñÇçÝýŸÿ',
            'aaaaaaaaaaaaeeeeeeeeiiiiiiiioooooooooouuuuuuuunnccyyyy'
          )
        ),
        '[^a-z0-9]+',
        '-',
        'g'
      )
    ),
    40
  );
$$;

create or replace function public.build_username_storage_folder(
  p_username text,
  p_email text,
  p_user_id uuid
)
returns text
language sql
immutable
as $$
  select
    'users/' ||
    coalesce(
      nullif(public.sanitize_folder_slug(p_username), ''),
      nullif(public.sanitize_folder_slug(split_part(coalesce(p_email, ''), '@', 1)), ''),
      nullif(public.sanitize_folder_slug(replace(coalesce(p_email, ''), '@', '-')), ''),
      'user'
    ) ||
    '__' ||
    coalesce(
      nullif(left(lower(regexp_replace(coalesce(p_user_id::text, ''), '[^a-z0-9]', '', 'g')), 8), ''),
      'user0000'
    );
$$;

create or replace function public.normalize_template_folder(raw_type text)
returns text
language plpgsql
immutable
as $$
declare
  v text := lower(trim(coalesce(raw_type, '')));
  sub text;
begin
  if v = '' or v = 'unknown' or v = 'general' then
    return 'general';
  elsif v in ('polaroid-scrapbook', 'scrapbook') then
    return 'scrapbook';
  elsif v in ('little-book', 'book') then
    return 'little-book';
  elsif v in ('adventure-scrapbook', 'adventure') then
    return 'adventure-scrapbook';
  elsif v in ('family-album', 'scrapbook-album', 'album') then
    return 'scrapbook-album';
  elsif v in ('love-flipbook', 'flipbook') then
    return 'love-flipbook';
  elsif v = 'love-story' then
    return 'love-story';
  elsif v in ('anniversary-velvet', 'anniversary-flipbook', 'anniversary') then
    return 'anniversary-flipbook';
  elsif v = 'ten-things' then
    return 'ten-things';
  elsif v = 'photo-booth' then
    return 'photo-booth';
  elsif v in ('holiday-card', 'holiday-cards') then
    return 'holiday-cards';
  elsif v in ('custom-music', 'music') then
    return 'custom-music';
  elsif v like 'photo-booth-%' and length(v) > 12 then
    sub := regexp_replace(substr(v, 13), '[^a-z0-9_-]', '', 'g');
    if sub <> '' then
      return 'photo-booth/' || sub;
    end if;
    return 'photo-booth';
  elsif v like 'holiday-card-%' and length(v) > 13 then
    sub := regexp_replace(substr(v, 14), '[^a-z0-9_-]', '', 'g');
    if sub <> '' then
      return 'holiday-cards/' || sub;
    end if;
    return 'holiday-cards';
  else
    sub := trim(both '/' from regexp_replace(v, '[^a-z0-9/_-]', '', 'g'));
    if sub <> '' then
      return sub;
    end if;
    return 'general';
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. Master `public.user_profiles` Table (1 row per User, indexed by Username)
-- ----------------------------------------------------------------------------

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null default '',
  display_name text not null default '',
  email text,
  storage_folder text,
  distinct_templates_count integer not null default 0,
  templates_used text[] not null default '{}'::text[],
  template_folders text[] not null default '{}'::text[],
  total_pages_created integer not null default 0,
  total_photos_uploaded integer not null default 0,
  template_breakdown jsonb not null default '{}'::jsonb,
  last_template_used text,
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles
  add column if not exists username text not null default '',
  add column if not exists display_name text not null default '',
  add column if not exists email text,
  add column if not exists storage_folder text,
  add column if not exists distinct_templates_count integer not null default 0,
  add column if not exists templates_used text[] not null default '{}'::text[],
  add column if not exists template_folders text[] not null default '{}'::text[],
  add column if not exists total_pages_created integer not null default 0,
  add column if not exists total_photos_uploaded integer not null default 0,
  add column if not exists template_breakdown jsonb not null default '{}'::jsonb,
  add column if not exists last_template_used text,
  add column if not exists last_active_at timestamptz,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create index if not exists idx_user_profiles_username
  on public.user_profiles (lower(username));
create index if not exists idx_user_profiles_display_name
  on public.user_profiles (lower(display_name));
create index if not exists idx_user_profiles_email
  on public.user_profiles (lower(email));
create index if not exists idx_user_profiles_storage_folder
  on public.user_profiles (storage_folder);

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

-- ----------------------------------------------------------------------------
-- 2. Dedicated `public.user_template_folders` Table
--    (1 row per User × Template Folder — easy filtering in Table Editor!)
-- ----------------------------------------------------------------------------

create table if not exists public.user_template_folders (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  username text not null default '',
  user_email text,
  user_folder text not null,
  template_folder text not null,
  full_storage_path text not null,
  template_types text[] not null default '{}'::text[],
  pages_count integer not null default 0,
  photos_count integer not null default 0,
  page_slugs text[] not null default '{}'::text[],
  first_used_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_user_template_folder unique (user_id, template_folder)
);

create index if not exists idx_utf_username
  on public.user_template_folders (lower(username));
create index if not exists idx_utf_template_folder
  on public.user_template_folders (template_folder);
create index if not exists idx_utf_user_id
  on public.user_template_folders (user_id);

alter table public.user_template_folders enable row level security;

drop policy if exists "Users can view their own template folders" on public.user_template_folders;
create policy "Users can view their own template folders"
  on public.user_template_folders
  for select
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. Ensure `user_uploads` & `payments` exist, and add `user_name`,
--    `template_folder`, and `storage_folder` onto `love_pages`, `user_uploads`,
--    and `payments`
-- ----------------------------------------------------------------------------

create table if not exists public.user_uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  user_email text,
  user_name text,
  template_type text not null default 'unknown',
  template_folder text,
  storage_folder text,
  slot_name text,
  file_url text not null,
  storage_path text,
  mime_type text,
  file_size integer,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  user_email text,
  user_name text,
  template_id text not null,
  provider text not null default 'paddle',
  transaction_id text unique,
  amount numeric(10, 2) not null default 0,
  currency text not null default 'USD',
  status text not null default 'completed',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.user_uploads enable row level security;
alter table public.payments enable row level security;

alter table public.love_pages
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists user_email text,
  add column if not exists user_name text,
  add column if not exists template_type text default 'polaroid-scrapbook',
  add column if not exists template_folder text,
  add column if not exists storage_folder text,
  add column if not exists photo_urls jsonb default '[]'::jsonb,
  add column if not exists photo_count integer default 0;

create index if not exists idx_love_pages_user_name
  on public.love_pages (lower(user_name));
create index if not exists idx_love_pages_template_folder
  on public.love_pages (template_folder);
create index if not exists idx_love_pages_storage_folder
  on public.love_pages (storage_folder);

alter table public.user_uploads
  add column if not exists user_name text,
  add column if not exists template_folder text,
  add column if not exists storage_folder text;

create index if not exists idx_user_uploads_user_name
  on public.user_uploads (lower(user_name));
create index if not exists idx_user_uploads_template_folder
  on public.user_uploads (template_folder);

alter table public.payments
  add column if not exists user_name text;

create index if not exists idx_payments_user_name
  on public.payments (lower(user_name));

-- ----------------------------------------------------------------------------
-- 4. Automatic Per-User Template Aggregation Function & Recursion-Safe Triggers
-- ----------------------------------------------------------------------------

create or replace function public.refresh_user_template_tracking(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
  v_email text;
  v_user_folder text;
begin
  if target_user_id is null then
    return;
  end if;

  -- Ensure user exists in `public.user_profiles`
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
    ),
    coalesce(
      nullif(trim(u.raw_user_meta_data->>'username'), ''),
      nullif(trim(u.raw_user_meta_data->>'display_name'), ''),
      nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(u.raw_user_meta_data->>'name'), ''),
      ''
    ),
    u.email,
    public.build_username_storage_folder(
      coalesce(
        nullif(trim(u.raw_user_meta_data->>'username'), ''),
        nullif(trim(u.raw_user_meta_data->>'display_name'), ''),
        nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
        nullif(trim(u.raw_user_meta_data->>'name'), ''),
        ''
      ),
      u.email,
      u.id
    ),
    u.created_at,
    now()
  from auth.users u
  where u.id = target_user_id
  on conflict (user_id) do nothing;

  select
    coalesce(nullif(trim(up.username), ''), nullif(trim(up.display_name), ''), ''),
    up.email
  into v_username, v_email
  from public.user_profiles up
  where up.user_id = target_user_id;

  if not found then
    return;
  end if;

  v_user_folder := public.build_username_storage_folder(v_username, v_email, target_user_id);

  -- Rebuild `public.user_template_folders` rows for this user
  delete from public.user_template_folders
  where user_id = target_user_id;

  insert into public.user_template_folders (
    user_id,
    username,
    user_email,
    user_folder,
    template_folder,
    full_storage_path,
    template_types,
    pages_count,
    photos_count,
    page_slugs,
    first_used_at,
    last_used_at,
    updated_at
  )
  with combined_events as (
    select
      public.normalize_template_folder(coalesce(nullif(lp.template_type, ''), 'polaroid-scrapbook')) as tpl_folder,
      coalesce(nullif(lp.template_type, ''), 'polaroid-scrapbook') as raw_type,
      1::int as is_page,
      0::int as is_photo,
      lp.slug as page_slug,
      coalesce(lp.created_at, now()) as first_ts,
      coalesce(lp.updated_at, lp.created_at, now()) as last_ts
    from public.love_pages lp
    where lp.user_id = target_user_id

    union all

    select
      public.normalize_template_folder(uu.template_type) as tpl_folder,
      uu.template_type as raw_type,
      0::int as is_page,
      1::int as is_photo,
      null::text as page_slug,
      coalesce(uu.created_at, now()) as first_ts,
      coalesce(uu.created_at, now()) as last_ts
    from public.user_uploads uu
    where uu.user_id = target_user_id
      and coalesce(uu.template_type, '') not in ('', 'unknown', 'general')
      and public.normalize_template_folder(uu.template_type) <> 'general'
  )
  select
    target_user_id,
    coalesce(nullif(v_username, ''), split_part(coalesce(v_email, ''), '@', 1), 'member'),
    v_email,
    v_user_folder,
    ce.tpl_folder,
    v_user_folder || '/' || ce.tpl_folder,
    array_agg(distinct ce.raw_type order by ce.raw_type),
    sum(ce.is_page)::int,
    sum(ce.is_photo)::int,
    coalesce(array_agg(distinct ce.page_slug) filter (where ce.page_slug is not null), '{}'::text[]),
    min(ce.first_ts),
    max(ce.last_ts),
    now()
  from combined_events ce
  where ce.tpl_folder <> 'general'
  group by ce.tpl_folder;

  -- Update aggregated summary right on `public.user_profiles`
  update public.user_profiles up
  set
    storage_folder = v_user_folder,
    distinct_templates_count = coalesce(agg.distinct_cnt, 0),
    templates_used = coalesce(agg.tpl_names, '{}'::text[]),
    template_folders = coalesce(agg.tpl_paths, '{}'::text[]),
    total_pages_created = (
      select count(*)::int from public.love_pages lp where lp.user_id = target_user_id
    ),
    total_photos_uploaded = (
      select count(*)::int from public.user_uploads uu where uu.user_id = target_user_id
    ),
    template_breakdown = coalesce(agg.breakdown, '{}'::jsonb),
    last_template_used = agg.latest_tpl,
    last_active_at = coalesce(agg.latest_ts, up.updated_at, now()),
    updated_at = now()
  from (
    select
      count(*)::int as distinct_cnt,
      array_agg(utf.template_folder order by utf.last_used_at desc, utf.template_folder asc) as tpl_names,
      array_agg(utf.full_storage_path order by utf.last_used_at desc, utf.template_folder asc) as tpl_paths,
      jsonb_object_agg(
        utf.template_folder,
        jsonb_build_object(
          'folder', utf.full_storage_path,
          'pages', utf.pages_count,
          'photos', utf.photos_count,
          'slugs', utf.page_slugs,
          'lastUsedAt', utf.last_used_at
        )
      ) as breakdown,
      (array_agg(utf.template_folder order by utf.last_used_at desc))[1] as latest_tpl,
      max(utf.last_used_at) as latest_ts
    from public.user_template_folders utf
    where utf.user_id = target_user_id
  ) agg
  where up.user_id = target_user_id;
end;
$$;

-- Trigger on `love_pages` & `user_uploads` to auto-refresh user template counts
create or replace function public.trg_sync_user_template_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() > 1 then
    return null;
  end if;

  if tg_op in ('INSERT', 'UPDATE') and new.user_id is not null then
    perform public.refresh_user_template_tracking(new.user_id);
  end if;

  if tg_op in ('UPDATE', 'DELETE') and old.user_id is not null and (tg_op = 'DELETE' or old.user_id is distinct from new.user_id) then
    perform public.refresh_user_template_tracking(old.user_id);
  end if;

  return null;
end;
$$;

drop trigger if exists trg_love_pages_refresh_user_templates on public.love_pages;
create trigger trg_love_pages_refresh_user_templates
  after insert or update of user_id, template_type, slug or delete
  on public.love_pages
  for each row
  execute function public.trg_sync_user_template_activity();

drop trigger if exists trg_user_uploads_refresh_user_templates on public.user_uploads;
create trigger trg_user_uploads_refresh_user_templates
  after insert or update of user_id, template_type or delete
  on public.user_uploads
  for each row
  execute function public.trg_sync_user_template_activity();

-- Trigger on `user_profiles` when username or email changes to keep `storage_folder`
-- and `user_template_folders` paths synchronized automatically
create or replace function public.trg_sync_profile_username_folder()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() > 1 then
    return null;
  end if;

  perform public.refresh_user_template_tracking(new.user_id);

  if new.username <> '' then
    update public.love_pages
    set
      user_name = new.username,
      template_folder = public.normalize_template_folder(coalesce(nullif(template_type, ''), 'polaroid-scrapbook')),
      storage_folder = public.build_username_storage_folder(new.username, new.email, new.user_id) || '/' ||
        public.normalize_template_folder(coalesce(nullif(template_type, ''), 'polaroid-scrapbook'))
    where user_id = new.user_id;

    update public.user_uploads
    set
      user_name = new.username,
      template_folder = public.normalize_template_folder(template_type),
      storage_folder = public.build_username_storage_folder(new.username, new.email, new.user_id) || '/' ||
        public.normalize_template_folder(template_type)
    where user_id = new.user_id;

    update public.payments
    set user_name = new.username
    where user_id = new.user_id;
  end if;

  return null;
end;
$$;

drop trigger if exists trg_user_profiles_username_changed on public.user_profiles;
create trigger trg_user_profiles_username_changed
  after insert or update of username, display_name, email
  on public.user_profiles
  for each row
  execute function public.trg_sync_profile_username_folder();

-- ----------------------------------------------------------------------------
-- 5. Backfill ALL Existing Auth Users, Pages, Uploads, & Template Folders Now
-- ----------------------------------------------------------------------------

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
  public.build_username_storage_folder(
    coalesce(
      nullif(trim(u.raw_user_meta_data->>'username'), ''),
      nullif(trim(u.raw_user_meta_data->>'display_name'), ''),
      nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(u.raw_user_meta_data->>'name'), ''),
      ''
    ),
    u.email,
    u.id
  ) as storage_folder,
  u.created_at,
  now()
from auth.users u
on conflict (user_id) do update
  set email = excluded.email,
      username = coalesce(nullif(trim(public.user_profiles.username), ''), excluded.username),
      display_name = coalesce(nullif(trim(public.user_profiles.display_name), ''), excluded.display_name),
      storage_folder = public.build_username_storage_folder(
        coalesce(nullif(trim(public.user_profiles.username), ''), excluded.username),
        excluded.email,
        public.user_profiles.user_id
      ),
      updated_at = now();

-- Recover accurate `template_type` from JSON `message` for any legacy rows that defaulted to 'polaroid-scrapbook'
update public.love_pages lp
set template_type = case
  when substring(lp.message from '"type"\s*:\s*"([a-z0-9_-]+)"') = 'photo-booth'
       and substring(lp.message from '"templateId"\s*:\s*"([a-z0-9_-]+)"') is not null
    then 'photo-booth-' || substring(lp.message from '"templateId"\s*:\s*"([a-z0-9_-]+)"')
  when substring(lp.message from '"type"\s*:\s*"([a-z0-9_-]+)"') is not null
    then substring(lp.message from '"type"\s*:\s*"([a-z0-9_-]+)"')
  else coalesce(nullif(lp.template_type, ''), 'polaroid-scrapbook')
end
where lp.template_type is null
   or lp.template_type = ''
   or (
     lp.template_type = 'polaroid-scrapbook'
     and left(ltrim(coalesce(lp.message, '')), 1) = '{'
     and substring(lp.message from '"type"\s*:\s*"([a-z0-9_-]+)"') is not null
     and substring(lp.message from '"type"\s*:\s*"([a-z0-9_-]+)"') <> 'polaroid-scrapbook'
   );

-- Backfill `user_name`, `template_folder`, and `storage_folder` on existing `love_pages` & `user_uploads`
update public.love_pages lp
set
  user_name = case
    when up.username <> '' then up.username
    else lp.user_name
  end,
  template_folder = public.normalize_template_folder(coalesce(nullif(lp.template_type, ''), 'polaroid-scrapbook')),
  storage_folder = up.storage_folder || '/' ||
    public.normalize_template_folder(coalesce(nullif(lp.template_type, ''), 'polaroid-scrapbook'))
from public.user_profiles up
where lp.user_id = up.user_id;

update public.user_uploads uu
set
  user_name = case
    when up.username <> '' then up.username
    else uu.user_name
  end,
  template_folder = public.normalize_template_folder(uu.template_type),
  storage_folder = up.storage_folder || '/' || public.normalize_template_folder(uu.template_type)
from public.user_profiles up
where uu.user_id = up.user_id;

update public.payments pay
set user_name = up.username
from public.user_profiles up
where pay.user_id = up.user_id
  and up.username <> ''
  and (pay.user_name is null or trim(pay.user_name) = '');

-- Refresh `user_template_folders` & `user_profiles` counts for every existing user
do $$
declare
  r record;
begin
  for r in select user_id from public.user_profiles loop
    perform public.refresh_user_template_tracking(r.user_id);
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. Clean Admin Summary View (`public.user_activity_summary`)
--    Shows every user, their username folder, how many templates they used,
--    which template folders exist inside their folder, and full breakdown!
-- ----------------------------------------------------------------------------

drop view if exists public.user_activity_summary;

create view public.user_activity_summary as
select
  p.user_id,
  coalesce(nullif(trim(p.username), ''), '(Username not set)') as username,
  p.email as user_email,
  p.storage_folder as user_folder,
  p.distinct_templates_count as templates_used_count,
  p.templates_used,
  p.template_folders,
  p.total_pages_created as pages_created,
  p.total_photos_uploaded as photos_uploaded,
  p.template_breakdown,
  p.last_template_used,
  p.last_active_at,
  coalesce(pay.payments_count, 0) as payments_count,
  coalesce(pay.total_paid_usd, 0) as total_paid_usd,
  coalesce(pay.unlocked_templates, '{}'::text[]) as unlocked_templates,
  p.created_at as signed_up_at,
  p.updated_at as profile_updated_at
from public.user_profiles p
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
order by p.distinct_templates_count desc, p.total_pages_created desc, p.updated_at desc;

-- Lock down admin summary view so public/anon visitors cannot read other users' data
revoke all on public.user_activity_summary from public, anon, authenticated;
grant select on public.user_activity_summary to service_role;
