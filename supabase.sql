-- Run once in Supabase > SQL Editor.
create table if not exists public.doc_allowed (
  email text primary key,
  added_at timestamptz not null default now()
);
-- RLS on with no policies: only the server's secret key can read or write.
alter table public.doc_allowed enable row level security;

create table if not exists public.login_codes (
  email text primary key,
  code_hash text,
  expires_at timestamptz not null,
  tries int not null default 0,
  sent_at timestamptz not null,
  window_start timestamptz not null,
  sends int not null
);
alter table public.login_codes enable row level security;

-- Stores a new code. At most one a minute and five an hour per email.
create or replace function public.request_code(p_email text, p_hash text)
returns boolean language plpgsql set search_path = public as $$
begin
  insert into login_codes as c (email, code_hash, expires_at, sent_at, window_start, sends)
  values (p_email, p_hash, now() + interval '10 minutes', now(), now(), 1)
  on conflict (email) do update set
    code_hash = excluded.code_hash, expires_at = excluded.expires_at, tries = 0, sent_at = now(),
    window_start = case when c.window_start < now() - interval '1 hour' then now() else c.window_start end,
    sends = case when c.window_start < now() - interval '1 hour' then 1 else c.sends + 1 end
  where c.sent_at < now() - interval '1 minute'
    and (c.sends < 5 or c.window_start < now() - interval '1 hour');
  return found;
end $$;

-- Checks a code. Five tries per code, and a code works once.
create or replace function public.verify_code(p_email text, p_hash text)
returns boolean language plpgsql set search_path = public as $$
declare stored text;
begin
  update login_codes set tries = tries + 1
  where email = p_email and tries < 5 and expires_at > now()
  returning code_hash into stored;
  if stored is distinct from p_hash then return false; end if;
  update login_codes set code_hash = null, expires_at = now() where email = p_email and code_hash = p_hash;
  return found;
end $$;

revoke execute on function public.request_code(text, text), public.verify_code(text, text) from public, anon, authenticated;
grant execute on function public.request_code(text, text), public.verify_code(text, text) to service_role;
