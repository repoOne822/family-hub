-- Dec 24 2026 (Bobby: "Count fencing as work"): real fencing classes count as Ellis's work time in the hub. Additive only.
-- A parent enters each class. Kids can read their own rows and can't add, change or delete any (row-level security).
-- One row per boy, day and type, 15 to 240 minutes, today or up to 7 days back. Not in app_time, so points, AMC goals,
-- game locks, the Piste Duel limit and the nightly scans don't use it.
create table if not exists public.fencing_classes (
  id uuid primary key default gen_random_uuid(),
  kid text not null references public.kids(id) on delete cascade,
  date date not null default private.la_today(),
  kind text not null check (kind in ('group', 'private')),
  minutes int not null check (minutes between 15 and 240),
  author text,
  created_at timestamptz not null default now(),
  unique (kid, date, kind)
);
alter table public.fencing_classes enable row level security;
revoke all on public.fencing_classes from anon;
drop policy if exists "parents manage fencing classes" on public.fencing_classes;
create policy "parents manage fencing classes" on public.fencing_classes for all to authenticated
  using (private.is_family() and private.my_kid() is null) with check (private.is_family() and private.my_kid() is null);
drop policy if exists "kid reads own fencing classes" on public.fencing_classes;
create policy "kid reads own fencing classes" on public.fencing_classes for select to authenticated using (kid = private.my_kid());

create or replace function private.fencing_classes_guard() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.date > private.la_today() then raise exception 'A class can only be added on the day or after it.'; end if;
  if new.date < private.la_today() - 7 then raise exception 'Classes can be added up to 7 days back.'; end if;
  new.author := coalesce(auth.jwt() ->> 'email', new.author); -- who entered it, from the sign-in
  return new;
end $$;
revoke all on function private.fencing_classes_guard() from public;
drop trigger if exists fencing_classes_guard on public.fencing_classes;
create trigger fencing_classes_guard before insert or update on public.fencing_classes for each row execute function private.fencing_classes_guard();
