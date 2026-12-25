-- ============================================================================
-- NFT AI AGENT — complete Supabase / PostgreSQL schema
-- ----------------------------------------------------------------------------
-- Apply ONCE in the Supabase SQL editor of a project dedicated to NFT AI AGENT
-- (do NOT apply on top of another app's schema — enum/type names may collide).
--
-- Design rules enforced here:
--   * UUID primary keys, user ownership (user_id → auth.users), created/updated
--     timestamps and indexes on every hot path.
--   * Row Level Security on every table: users only touch their own rows;
--     admins read everything through security-definer helpers (no recursion).
--   * Roles are ('admin','user') only. Clients can NEVER assign themselves
--     admin: profile writes by non-admins are rejected by trigger, and role /
--     status changes go through admin-only SECURITY DEFINER RPCs.
--   * No blockchain private keys, seed phrases, wallet data or payment data
--     are stored anywhere in this schema.
-- ============================================================================

create extension if not exists pgcrypto;

-- ------------------------------- types ------------------------------------

do $$ begin
  create type public.app_role as enum ('admin','user');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.account_status as enum ('active','suspended');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.task_status as enum ('pending','running','paused','completed','failed','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.approval_status as enum ('pending','approved','rejected');
exception when duplicate_object then null; end $$;

-- ------------------------------ profiles ----------------------------------

create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text,
  display_name  text not null default '',
  role          public.app_role not null default 'user',
  status        public.account_status not null default 'active',
  avatar_url    text,
  bio           text,
  locale        text not null default 'en' check (locale in ('en','ar')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_created_at_idx on public.profiles (created_at desc);

-- Helper: admin check as a SECURITY DEFINER function (avoids RLS recursion).
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

-- New auth user → profile row. Role is ALWAYS 'user' here; there is no code
-- path in the client that can insert a profile with role 'admin'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data->>'display_name',''), split_part(coalesce(new.email,''), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Block any non-admin attempt to change role/status, and block admins from
-- accidentally removing the last admin via direct table writes.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  admin_count integer;
begin
  if new.role is distinct from old.role or new.status is distinct from old.status then
    -- Bootstrap: the SQL editor (session_user = postgres, table owner) may set
    -- the FIRST admin. Every API path (PostgREST/edge → session_user =
    -- authenticator) still requires an admin caller — no self-promotion.
    if not public.is_admin() and session_user <> 'postgres' then
      raise exception 'Only administrators can change roles or account status';
    end if;
    if new.role <> 'admin' or new.status = 'suspended' then
      select count(*) into admin_count from public.profiles
        where role = 'admin' and status = 'active' and id <> old.id;
      if admin_count = 0 then
        raise exception 'Cannot remove or suspend the last administrator';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- Admin-only RPCs (the client store calls these; RLS alone is not the only
-- barrier — these functions verify the caller server-side).
create or replace function public.admin_set_role(target_user uuid, new_role public.app_role)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  admin_count integer;
begin
  if not public.is_admin() then
    raise exception 'Admin privileges required';
  end if;
  if new_role <> 'admin' then
    select count(*) into admin_count from public.profiles
      where role = 'admin' and status = 'active' and id <> target_user;
    if admin_count = 0 then
      raise exception 'Cannot demote the last administrator';
    end if;
  end if;
  update public.profiles
     set role = new_role, updated_at = now()
   where id = target_user;

  -- Audit trail: role changes are recorded against the target account.
  insert into public.activity_logs (user_id, action, detail, kind)
  values (target_user, 'admin_role_change',
          format('role -> %s (changed by %s)', new_role::text, coalesce(auth.uid()::text, 'service')),
          'warn');
end;
$$;

create or replace function public.admin_set_status(target_user uuid, new_status public.account_status)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin privileges required';
  end if;
  if target_user = auth.uid() and new_status = 'suspended' then
    raise exception 'Cannot suspend your own account';
  end if;
  update public.profiles
     set status = new_status, updated_at = now()
   where id = target_user;

  -- Audit trail: status changes are recorded against the target account.
  insert into public.activity_logs (user_id, action, detail, kind)
  values (target_user, 'admin_status_change',
          format('status -> %s (changed by %s)', new_status::text, coalesce(auth.uid()::text, 'service')),
          'warn');
end;
$$;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_set_role(uuid, public.app_role) to authenticated;
grant execute on function public.admin_set_status(uuid, public.account_status) to authenticated;

-- --------------------------- updated_at trigger ---------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------- conversations -------------------------------

create table if not exists public.conversations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null default 'New conversation' check (char_length(title) <= 200),
  category    text not null default 'education'
              check (category in ('education','market','ideas','art','blockchain')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists conversations_user_idx on public.conversations (user_id, updated_at desc);
drop trigger if exists conversations_updated_at on public.conversations;
create trigger conversations_updated_at before update on public.conversations
  for each row execute function public.set_updated_at();

-- ------------------------------- messages ---------------------------------

create table if not exists public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  role            text not null check (role in ('user','assistant')),
  content         text not null check (char_length(content) <= 30000),
  is_demo         boolean not null default false,
  created_at      timestamptz not null default now()
);
create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at);
create index if not exists messages_user_idx on public.messages (user_id, created_at desc);

-- ----------------------------- nft_projects -------------------------------

create table if not exists public.nft_projects (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 160),
  description text not null default '' check (char_length(description) <= 8000),
  status      text not null default 'idea' check (status in ('idea','draft','in_progress','complete')),
  tags        text[] not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists nft_projects_user_idx on public.nft_projects (user_id, updated_at desc);
drop trigger if exists nft_projects_updated_at on public.nft_projects;
create trigger nft_projects_updated_at before update on public.nft_projects
  for each row execute function public.set_updated_at();

-- ------------------------------ collections -------------------------------

create table if not exists public.collections (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 160),
  description text not null default '' check (char_length(description) <= 8000),
  theme       text not null default '',
  cover_url   text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists collections_user_idx on public.collections (user_id, updated_at desc);
drop trigger if exists collections_updated_at on public.collections;
create trigger collections_updated_at before update on public.collections
  for each row execute function public.set_updated_at();

-- -------------------------------- artworks --------------------------------

create table if not exists public.artworks (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  collection_id uuid references public.collections(id) on delete set null,
  title        text not null check (char_length(title) between 1 and 200),
  description  text not null default '' check (char_length(description) <= 8000),
  image_url    text not null,
  prompt       text,
  style        text,
  traits       jsonb not null default '[]',
  ai_generated boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists artworks_user_idx on public.artworks (user_id, updated_at desc);
create index if not exists artworks_collection_idx on public.artworks (collection_id);
drop trigger if exists artworks_updated_at on public.artworks;
create trigger artworks_updated_at before update on public.artworks
  for each row execute function public.set_updated_at();

-- -------------------------------- watchlists ------------------------------

create table if not exists public.watchlists (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  slug       text not null check (char_length(slug) between 1 and 120),
  name       text not null check (char_length(name) between 1 and 200),
  category   text not null default 'Other',
  notes      text not null default '' check (char_length(notes) <= 4000),
  source     text not null default 'User entry',
  added_at   timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, slug)
);
create index if not exists watchlists_user_idx on public.watchlists (user_id, added_at desc);

-- ---------------------------- research_reports ----------------------------

create table if not exists public.research_reports (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 240),
  collection   text,
  summary      text not null default '' check (char_length(summary) <= 4000),
  content      text not null default '' check (char_length(content) <= 60000),
  sources      text[] not null default '{}',
  limitations  text[] not null default '{}',
  created_at   timestamptz not null default now()
);
create index if not exists research_reports_user_idx on public.research_reports (user_id, created_at desc);

-- ----------------------------- activity_logs ------------------------------

create table if not exists public.activity_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade,
  action     text not null check (char_length(action) <= 160),
  detail     text not null default '' check (char_length(detail) <= 2000),
  kind       text not null default 'info' check (kind in ('info','success','warn','error')),
  created_at timestamptz not null default now()
);
create index if not exists activity_logs_user_idx on public.activity_logs (user_id, created_at desc);
create index if not exists activity_logs_kind_idx on public.activity_logs (kind, created_at desc);

-- --------------------------- platform_settings ----------------------------

create table if not exists public.platform_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users(id) on delete set null
);

-- ------------------------------- api_usage --------------------------------

create table if not exists public.api_usage (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade,
  date       date not null default current_date,
  feature    text not null check (char_length(feature) <= 80),
  requests   integer not null default 1 check (requests >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, date, feature)
);
create index if not exists api_usage_date_idx on public.api_usage (date desc);

-- ----------------------------- agent tables --------------------------------

create table if not exists public.agent_tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 240),
  objective   text not null default '' check (char_length(objective) <= 8000),
  agent       text not null check (agent in ('research','market','artwork','collection','report','verification')),
  priority    text not null default 'medium' check (priority in ('low','medium','high')),
  deadline    date,
  status      public.task_status not null default 'pending',
  progress    integer not null default 0 check (progress between 0 and 100),
  result      text,
  simulated   boolean not null default true,
  error       text,
  started_at  timestamptz,
  finished_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists agent_tasks_user_idx on public.agent_tasks (user_id, updated_at desc);
create index if not exists agent_tasks_status_idx on public.agent_tasks (status);
drop trigger if exists agent_tasks_updated_at on public.agent_tasks;
create trigger agent_tasks_updated_at before update on public.agent_tasks
  for each row execute function public.set_updated_at();

create table if not exists public.agent_approvals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  task_id     uuid references public.agent_tasks(id) on delete cascade,
  type        text not null check (type in ('publish','spend','subscription','external','irreversible')),
  title       text not null check (char_length(title) <= 240),
  detail      text not null default '' check (char_length(detail) <= 4000),
  status      public.approval_status not null default 'pending',
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists agent_approvals_user_idx on public.agent_approvals (user_id, status);

create table if not exists public.agent_memories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null default 'preference' check (kind in ('preference','research','project','history')),
  label      text not null check (char_length(label) between 1 and 200),
  content    text not null default '' check (char_length(content) <= 8000),
  created_at timestamptz not null default now()
);
create index if not exists agent_memories_user_idx on public.agent_memories (user_id, created_at desc);

create table if not exists public.agent_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  task_id     uuid references public.agent_tasks(id) on delete set null,
  agent       text not null check (agent in ('research','market','artwork','collection','report','verification')),
  action      text not null check (char_length(action) <= 500),
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  api_usage   integer not null default 0 check (api_usage >= 0),
  error       text,
  approval    text not null default 'not_required'
              check (approval in ('not_required','pending','approved','rejected')),
  created_at  timestamptz not null default now()
);
create index if not exists agent_logs_user_idx on public.agent_logs (user_id, started_at desc);

-- ----------------------------- push tokens --------------------------------
-- Expo push tokens for optional mobile notifications (registered from the
-- mobile app after the user enables notifications; deletable by the owner).

create table if not exists public.push_tokens (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  token        text not null unique check (char_length(token) <= 400),
  platform     text not null default 'unknown' check (platform in ('ios','android','web','unknown')),
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;
drop policy if exists push_tokens_owner_all on public.push_tokens;
create policy push_tokens_owner_all on public.push_tokens
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

alter table public.profiles         enable row level security;
alter table public.conversations    enable row level security;
alter table public.messages         enable row level security;
alter table public.nft_projects     enable row level security;
alter table public.collections      enable row level security;
alter table public.artworks         enable row level security;
alter table public.watchlists       enable row level security;
alter table public.research_reports enable row level security;
alter table public.activity_logs    enable row level security;
alter table public.platform_settings enable row level security;
alter table public.api_usage        enable row level security;
alter table public.agent_tasks      enable row level security;
alter table public.agent_approvals  enable row level security;
alter table public.agent_memories   enable row level security;
alter table public.agent_logs       enable row level security;

-- profiles: users read/update their own row (role/status changes are guarded
-- by trigger), admins read everyone.
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
-- No insert/delete policies: rows are created by the auth trigger only.

-- Owner CRUD + admin read for all user-owned tables.
drop policy if exists conversations_owner_all on public.conversations;
create policy conversations_owner_all on public.conversations
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists messages_owner_all on public.messages;
create policy messages_owner_all on public.messages
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists nft_projects_owner_all on public.nft_projects;
create policy nft_projects_owner_all on public.nft_projects
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists collections_owner_all on public.collections;
create policy collections_owner_all on public.collections
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists artworks_owner_all on public.artworks;
create policy artworks_owner_all on public.artworks
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists watchlists_owner_all on public.watchlists;
create policy watchlists_owner_all on public.watchlists
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists research_reports_owner_all on public.research_reports;
create policy research_reports_owner_all on public.research_reports
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists activity_logs_owner_all on public.activity_logs;
create policy activity_logs_owner_all on public.activity_logs
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or user_id is null);

drop policy if exists agent_tasks_owner_all on public.agent_tasks;
create policy agent_tasks_owner_all on public.agent_tasks
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists agent_approvals_owner_all on public.agent_approvals;
create policy agent_approvals_owner_all on public.agent_approvals
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists agent_memories_owner_all on public.agent_memories;
create policy agent_memories_owner_all on public.agent_memories
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists agent_logs_owner_all on public.agent_logs;
create policy agent_logs_owner_all on public.agent_logs
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

-- platform settings: readable by any signed-in user (site config), writable
-- only by admins.
drop policy if exists platform_settings_read on public.platform_settings;
create policy platform_settings_read on public.platform_settings
  for select to authenticated using (true);

drop policy if exists platform_settings_write on public.platform_settings;
create policy platform_settings_write on public.platform_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Per-user notification preferences (key = 'notifications_<uid>'): each user
-- may read/write ONLY their own key; platform-wide keys stay admin-only.
drop policy if exists platform_settings_user_prefs on public.platform_settings;
create policy platform_settings_user_prefs on public.platform_settings
  for all to authenticated
  using (key = 'notifications_' || auth.uid()::text)
  with check (key = 'notifications_' || auth.uid()::text);

-- api_usage: users read/insert their own; admins read all; edge functions use
-- the service role (bypasses RLS) for aggregation.
drop policy if exists api_usage_own on public.api_usage;
create policy api_usage_own on public.api_usage
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists api_usage_insert_own on public.api_usage;
create policy api_usage_insert_own on public.api_usage
  for insert with check (user_id = auth.uid());

drop policy if exists api_usage_update_own on public.api_usage;
create policy api_usage_update_own on public.api_usage
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================================
-- STORAGE — user-scoped artwork bucket
-- ============================================================================
-- Path convention: <user-uuid>/<filename> — enforced by the policies below.

insert into storage.buckets (id, name, public)
values ('nft-artworks', 'nft-artworks', false)
on conflict (id) do nothing;

drop policy if exists artworks_bucket_select on storage.objects;
create policy artworks_bucket_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'nft-artworks'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists artworks_bucket_insert on storage.objects;
create policy artworks_bucket_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'nft-artworks'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists artworks_bucket_delete on storage.objects;
create policy artworks_bucket_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'nft-artworks'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- ============================================================================
-- GRANTS (Supabase usually applies default privileges; explicit for clarity)
-- ============================================================================

grant usage on schema public to authenticated, anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- ============================================================================
-- SEED — default platform settings (idempotent)
-- ============================================================================

insert into public.platform_settings (key, value) values
  ('ai', '{"provider":"Not configured","model":"—","features":{"assistant":true,"researchSummary":true,"generators":true,"imageGeneration":false,"agentAutomation":true},"dailyRequestLimit":500,"perUserDailyLimit":50,"maxResponseLength":1200,"temperature":0.7}'::jsonb),
  ('platform', '{"siteName":"NFT AI AGENT","tagline":"AI-assisted NFT research, creation & market intelligence","homepageHero":"Welcome to NFT AI AGENT.","announcement":"Demo environment · every synthetic figure is labeled · no financial transactions.","contactEmail":"support@nftai-agent.example","supportPhone":"","footerText":"NFT AI AGENT · Educational workspace. Not financial advice. No wallets, no keys, no trades.","language":"en","logoUrl":"","accentColor":"#a855f7","showDemoBanner":true,"navVisibility":{"dashboard":true,"assistant":true,"creator":true,"research":true,"market":true,"collections":true,"watchlist":true,"reports":true,"agents":true,"settings":true,"admin":true}}'::jsonb),
  ('notifications', '{"reportReady":true,"announcements":true,"account":true,"savedUpdates":false,"email":false}'::jsonb)
on conflict (key) do nothing;

-- ============================================================================
-- SCHEDULING (optional) — enable pg_cron, then schedule server-side jobs.
-- Never run financial or blockchain actions from cron.
-- ============================================================================

-- select cron.schedule('daily-usage-rollup', '5 0 * * *', $cron$
--   insert into public.api_usage (user_id, date, feature, requests)
--   select user_id, current_date, 'daily-rollup', count(*)::int
--   from public.activity_logs
--   where created_at >= now() - interval '1 day'
--   group by user_id
--   on conflict (user_id, date, feature) do update set requests = excluded.requests;
-- $cron$);

-- ============================================================================
-- POST-DEPLOY VERIFICATION (run manually in the SQL editor)
-- ============================================================================
-- select count(*) from public.profiles;          -- expect 0 (grows on signup)
-- select key from public.platform_settings;       -- expect ai, platform, notifications
-- RLS check: as an authenticated non-admin, `select * from public.nft_projects`
-- must return only rows where user_id = auth.uid().
