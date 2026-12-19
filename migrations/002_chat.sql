-- Run once in Supabase > SQL Editor
-- GordOS Upgrade Pack: Group Chat

create table if not exists public.chat_messages (
  id           bigint generated always as identity primary key,
  email        text not null,
  display_name text,
  body         text not null,
  created_at   timestamptz not null default now()
);
create index if not exists chat_messages_created_at on public.chat_messages (created_at desc);
alter table public.chat_messages enable row level security;
revoke all on public.chat_messages from public, anon, authenticated;
grant all on public.chat_messages to service_role;

-- Allow chat_ping events in usage_events (already exists, just documents the new kind)
-- No schema change needed; chat_ping is a new value for the existing `kind` text column.
