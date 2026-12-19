-- Run once in Supabase > SQL Editor
-- GordOS Upgrade Pack: Dashboard layout persistence

alter table public.user_profiles
  add column if not exists dashboard_layout jsonb,
  add column if not exists dashboard_theme jsonb;
