-- Run once in Supabase > SQL Editor
-- GordOS Upgrade Pack: Announcements, User Profiles, Notification Reads

-- ── Announcements ────────────────────────────────────────────────────────────
create table if not exists public.announcements (
  id          bigint generated always as identity primary key,
  title       text not null,
  body        text not null,
  pinned      boolean not null default false,
  author_email text not null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz
);
alter table public.announcements enable row level security;
revoke all on public.announcements from public, anon, authenticated;
grant all on public.announcements to service_role;

-- ── User Profiles ─────────────────────────────────────────────────────────────
create table if not exists public.user_profiles (
  email          text primary key,
  display_name   text,
  status_message text,
  accent_color   text,
  avatar_seed    text,
  layout_compact boolean not null default false,
  updated_at     timestamptz not null default now()
);
alter table public.user_profiles enable row level security;
revoke all on public.user_profiles from public, anon, authenticated;
grant all on public.user_profiles to service_role;

-- ── Notification read tracking ────────────────────────────────────────────────
create table if not exists public.notification_reads (
  email           text not null,
  announcement_id bigint not null,
  read_at         timestamptz not null default now(),
  primary key (email, announcement_id)
);
alter table public.notification_reads enable row level security;
revoke all on public.notification_reads from public, anon, authenticated;
grant all on public.notification_reads to service_role;
