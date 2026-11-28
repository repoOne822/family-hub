-- 🛡️ Screen history (Bobby 2026-11-28: "track that as part of their behaviors in this hub" — YouTube videos watched,
-- Google searches, sites visited, on the boys' laptops). Logged by the Family Hub browser extension through the
-- screen-log edge function (service role). Parents read everything; a boy only sees that it is on, never the log itself.
-- Additive only.

create table if not exists public.screen_devices (
  id bigserial primary key,
  kid text not null references public.kids(id),
  label text,
  token_hash text not null unique,          -- sha-256 of the pairing code; the code itself is never stored
  browser text,
  created_at timestamptz not null default now(),
  last_seen timestamptz,
  revoked boolean not null default false
);

create table if not exists public.screen_activity (
  id bigserial primary key,
  kid text not null references public.kids(id),
  device_id bigint references public.screen_devices(id),
  ts timestamptz not null,
  date date not null,                       -- Pacific date of ts
  kind text not null check (kind in ('video','search','site','time','deleted','paused','removed','installed')),
  title text,
  query text,
  url text,
  domain text,
  category text,                            -- learning | entertainment | gaming | social | other
  seconds int,
  flag text,                                -- parent-only reason when something needs a look
  created_at timestamptz not null default now()
);
create unique index if not exists screen_activity_dedupe on public.screen_activity (kid, kind, ts, coalesce(url, ''), coalesce(domain, ''));
create index if not exists screen_activity_kid_date on public.screen_activity (kid, date desc);

alter table public.screen_devices enable row level security;
alter table public.screen_activity enable row level security;
drop policy if exists "family manages screen devices" on public.screen_devices;
create policy "family manages screen devices" on public.screen_devices for all using (private.is_family()) with check (private.is_family());
drop policy if exists "family reads screen activity" on public.screen_activity;
create policy "family reads screen activity" on public.screen_activity for select using (private.is_family());
drop policy if exists "family reviews screen activity" on public.screen_activity;
create policy "family reviews screen activity" on public.screen_activity for update using (private.is_family()) with check (private.is_family());

-- Parent makes a pairing code for one boy's laptop. Returns the code once; only its hash is kept.
create or replace function public.make_screen_code(p_kid text, p_label text default null)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare c text;
begin
  if not private.is_family() then raise exception 'parents only'; end if;
  c := upper(substr(encode(extensions.gen_random_bytes(9), 'hex'), 1, 4) || '-' || substr(encode(extensions.gen_random_bytes(9), 'hex'), 1, 4) || '-' || substr(encode(extensions.gen_random_bytes(9), 'hex'), 1, 4));
  insert into public.screen_devices (kid, label, token_hash) values (p_kid, p_label, encode(extensions.digest(c, 'sha256'), 'hex'));
  return c;
end $$;
revoke all on function public.make_screen_code(text, text) from public, anon;
grant execute on function public.make_screen_code(text, text) to authenticated;

-- Kids flag: "screen history is on" shown on his page (transparency)
alter table public.kids add column if not exists screen_history boolean not null default false;

-- added after: parent marks a flagged item as talked about (flag is kept)
alter table public.screen_activity add column if not exists reviewed_at timestamptz;
