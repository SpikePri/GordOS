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

-- Usage tracking for the dev panel.
create table if not exists public.usage_events (
  id bigint generated always as identity primary key,
  email text not null,
  kind text not null,
  at timestamptz not null default now()
);
create index if not exists usage_events_at on public.usage_events (at desc);
alter table public.usage_events enable row level security;

create or replace function public.usage_summary()
returns json language sql stable set search_path = public as $$
  with people as (
    select email, true as allowed from doc_allowed
    union
    select distinct email, false from usage_events
      where kind in ('login', 'doc_view') and email not in (select email from doc_allowed)
  )
  select json_build_object(
    'totals', (select json_build_object(
        'logins', count(*) filter (where kind = 'login'),
        'views', count(*) filter (where kind = 'doc_view'),
        'logins24', count(*) filter (where kind = 'login' and at > now() - interval '24 hours'),
        'views24', count(*) filter (where kind = 'doc_view' and at > now() - interval '24 hours'),
        'active7', count(distinct email) filter (where kind in ('login', 'doc_view') and at > now() - interval '7 days'))
      from usage_events),
    'online', (select coalesce(json_agg(distinct email), '[]') from usage_events
      where kind in ('doc_view', 'doc_ping') and at > now() - interval '90 seconds'),
    'days', (select coalesce(json_agg(d order by d.day), '[]') from (
      select g::date as day,
        count(e.id) filter (where e.kind = 'login') as logins,
        count(e.id) filter (where e.kind = 'doc_view') as views
      from generate_series(current_date - 13, current_date, interval '1 day') g
      left join usage_events e on e.at::date = g::date
      group by g) d),
    'users', (select coalesce(json_agg(u), '[]') from (
      select p.email, p.allowed,
        count(e.id) filter (where e.kind = 'login') as logins,
        count(e.id) filter (where e.kind = 'doc_view') as views,
        count(e.id) filter (where e.kind = 'doc_ping') as pings,
        max(e.at) filter (where e.kind = 'login') as last_login,
        max(e.at) as last_seen
      from people p left join usage_events e on e.email = p.email
      group by p.email, p.allowed
      order by max(e.at) desc nulls last) u),
    'recent', (select coalesce(json_agg(r), '[]') from (
      select email, kind, at from usage_events where kind <> 'doc_ping' order by at desc limit 30) r)
  );
$$;

-- Pings come every 30 seconds while the document is open; keep 90 days.
create or replace function public.prune_usage() returns void language sql set search_path = public as $$
  delete from usage_events where at < now() - interval '90 days';
$$;

revoke execute on function public.usage_summary(), public.prune_usage() from public, anon, authenticated;
grant execute on function public.usage_summary(), public.prune_usage() to service_role;


-- Admin-only code requests bypass the per-email sending throttle.
-- The API calls this only after roleOf() confirms the configured ADMIN_EMAIL.
create or replace function public.request_admin_code(p_email text, p_hash text)
returns boolean language plpgsql set search_path = public as $$
begin
  insert into login_codes as c (email, code_hash, expires_at, tries, sent_at, window_start, sends)
  values (p_email, p_hash, now() + interval '10 minutes', 0, now(), now(), 1)
  on conflict (email) do update set
    code_hash = excluded.code_hash,
    expires_at = excluded.expires_at,
    tries = 0,
    sent_at = now(),
    window_start = now(),
    sends = 1;
  return true;
end $$;

revoke execute on function public.request_admin_code(text, text) from public, anon, authenticated;
grant execute on function public.request_admin_code(text, text) to service_role;
