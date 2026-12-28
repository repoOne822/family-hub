-- ⏸️ Points earned while a journal entry needs fixes are paid once it is fixed (Bobby, Dec 28 2026: "All four", #2).
-- Before: the database refused them and nothing asked again. On Dec 27 that cost Eric his check-in 15, reading 10 + 5 and a checkpoint 40.
-- The pause itself is unchanged: nothing is paid while the entry has too many mistakes. Each award now waits in private.award_waits,
-- with the day it was earned, and is paid once, in full, as soon as no entry of his is over the limit. Daily caps count waiting points too.

create table if not exists private.award_waits (
  id bigint generated always as identity primary key,
  kid text not null, date date not null, points int not null check (points > 0),
  source text not null, ref text not null, label text, label_zh text,
  refused_at timestamptz not null default now(),
  settled_at timestamptz, result text -- paid | already | over_limit | cancelled
);
create unique index if not exists award_waits_open on private.award_waits (kid, ref) where settled_at is null;
alter table private.award_waits enable row level security;
revoke all on private.award_waits from public, anon, authenticated;

create or replace function private.award_wait(p_kid text, p_date date, p_points int, p_source text, p_ref text, p_label text, p_label_zh text) returns void
language plpgsql security definer set search_path to '' as $fn$
begin
  if exists (select 1 from public.point_ledger where kid = p_kid and ref = p_ref and points = p_points) then -- he already has exactly this
    update private.award_waits set settled_at = now(), result = 'already' where kid = p_kid and ref = p_ref and settled_at is null; return;
  end if;
  insert into private.award_waits (kid, date, points, source, ref, label, label_zh) values (p_kid, p_date, p_points, p_source, p_ref, p_label, p_label_zh)
  on conflict (kid, ref) where settled_at is null do update set points = excluded.points, date = excluded.date, label = excluded.label, label_zh = excluded.label_zh;
end $fn$;

-- Pay everything that waits for this boy. Does nothing while an entry still needs fixes, so it is safe to call at any time.
create or replace function private.award_settle(p_kid text) returns int
language plpgsql security definer set search_path to '' as $fn$
declare w record; n int := 0; res text; cps date[] := '{}'; cprefs text[] := '{}'; d date; r record;
begin
  if not exists (select 1 from private.award_waits where kid = p_kid and settled_at is null) or private.journal_frozen(p_kid) then return 0; end if;
  for w in with u as (update private.award_waits set settled_at = now(), result = 'paid' where kid = p_kid and settled_at is null returning *) select * from u order by id loop
    res := 'paid';
    -- the same daily limits as when they are earned: 3 wins, 2 ideas, one Brain Games challenge in 13 days
    if (w.source = 'win' and (select count(*) from public.point_ledger where kid = w.kid and date = w.date and source = 'win' and ref <> w.ref) >= 3)
      or (w.source = 'idea' and w.ref like 'idea:%' and (select count(*) from public.point_ledger where kid = w.kid and date = w.date and source = 'idea' and ref like 'idea:%' and ref <> w.ref) >= 2)
      or (w.source = 'braincheck' and exists (select 1 from public.point_ledger where kid = w.kid and source = 'braincheck' and date > w.date - 13 and ref <> w.ref)) then res := 'over_limit';
    elsif w.source = 'app' then
      insert into public.point_ledger (kid, date, points, source, ref, label, label_zh) values (w.kid, w.date, w.points, w.source, w.ref, w.label, w.label_zh) on conflict (kid, ref) do nothing;
      if not found then res := 'already'; elsif w.ref ~ '^app:[a-z]+:(.*:)?cp(10)?:' then cps := cps || w.date; cprefs := cprefs || w.ref; end if;
    else
      insert into public.point_ledger (kid, date, points, source, ref, label, label_zh) values (w.kid, w.date, w.points, w.source, w.ref, w.label, w.label_zh)
      on conflict (kid, ref) do update set points = excluded.points, date = excluded.date, label = excluded.label, label_zh = excluded.label_zh;
    end if;
    if res = 'paid' then n := n + w.points; else update private.award_waits set result = res where id = w.id; end if;
  end loop;
  -- 🛡️ Checkpoint points paid late get the same checks as any other (the nightly scan only looks at today and yesterday)
  for d in select distinct x from unnest(cps) x loop perform private.scan_fast_cp(d); perform private.scan_cp_reward(d); end loop;
  if cardinality(cprefs) > 0 and coalesce((select value::text = 'true' from public.integrity_settings where kid = p_kid and key = 'cp_review'), false) then
    for r in select l.date, l.ref, l.points from public.point_ledger l where l.kid = p_kid and l.ref = any(cprefs)
        and not exists (select 1 from public.integrity_flags f where f.kid = p_kid and l.ref = any(f.refs)) loop
      perform private.iflag(p_kid, r.date, 'checkpoint_review', r.ref, 'med', r.points, array[r.ref], jsonb_build_object('msg', 'Checkpoint points wait for a parent check (cp_review is on after earlier away-during-checkpoint flags)'));
    end loop;
  end if;
  return n;
end $fn$;
revoke all on function private.award_wait(text, date, int, text, text, text, text), private.award_settle(text) from public, anon, authenticated;

-- Points from the hub itself (check-in, habits, wins, goals, praise). Same as before, except that a paused award waits instead of being dropped.
create or replace function private.award(p_kid text, p_date date, p_points integer, p_source text, p_ref text, p_label text, p_label_zh text default null) returns void
language plpgsql security definer set search_path to '' as $fn$
begin
  if p_points is null or p_points <= 0 then perform private.unaward(p_kid, p_ref); return; end if;
  -- ⏸️ points pause: while a journal entry has too many mistakes, nothing new is paid (existing points stay untouched); it waits until he fixes it
  if p_source <> 'journal' then
    if private.journal_frozen(p_kid) then perform private.award_wait(p_kid, p_date, p_points, p_source, p_ref, p_label, p_label_zh); return; end if;
    perform private.award_settle(p_kid);
  end if;
  insert into public.point_ledger (kid, date, points, source, ref, label, label_zh) values (p_kid, p_date, p_points, p_source, p_ref, p_label, p_label_zh)
  on conflict (kid, ref) do update set points = excluded.points, date = excluded.date, label = excluded.label, label_zh = excluded.label_zh;
end $fn$;

-- Undone while it was waiting (a check-in or a win deleted): it no longer waits either
create or replace function private.unaward(p_kid text, p_ref text) returns void
language sql security definer set search_path to '' as $fn$
  update private.award_waits set settled_at = now(), result = 'cancelled' where kid = p_kid and ref = p_ref and settled_at is null;
  delete from public.point_ledger where kid = p_kid and ref = p_ref $fn$;

-- What an app may still pay today: points that wait count as used, so a pause never lifts a cap
create or replace function private.award_room(p_kid text, p_app text, out cap_left int, out time_left int, out act int)
language plpgsql stable security definer set search_path to '' as $fn$
declare used int; apps text[]; d date := private.la_today();
begin
  select coalesce(sum(points), 0) into used from (
    select points from public.point_ledger where kid = p_kid and date = d and source = 'app' and ref like 'app:' || p_app || ':%'
    union all select points from private.award_waits where kid = p_kid and date = d and settled_at is null and source = 'app' and ref like 'app:' || p_app || ':%') x;
  cap_left := (case when p_app in ('brain', 'chinese') then 40 when p_app = 'review' then 50 when p_app = 'study' then 80 when p_app = 'grammar' then 30 when p_app = 'reading' then 15 else 120 end) - used;
  apps := case p_app when 'study' then array['chem', 'bio', 'prealg', 'english', 'latin', 'history', 'study']
                     when 'quest' then array['quest', 'physics'] when 'physics' then array['physics', 'quest'] else array[p_app] end;
  select coalesce(sum(greatest(live_secs, least(secs, 3 * live_secs))), 0) into act from public.app_time where kid = p_kid and date = d and app = any(apps);
  time_left := (act + 30) / 3 - used;
end $fn$;

-- Points from the apps. Same rules, caps and answers (-1 = no saved pass yet); while points are paused the award is worked out the same way, then waits.
create or replace function public.award_app_points(p_app text, p_ref text, p_points integer, p_label text, p_label_zh text default null)
returns integer language plpgsql security definer set search_path to '' as $fn$
declare k text := private.my_kid(); give int; rf text; room record; paused boolean;
begin
  if k is null then return 0; end if;
  if p_app not in ('amc', 'space', 'physics', 'fencing', 'quest', 'brain', 'review', 'chinese', 'study', 'robot', 'grammar', 'reading') or p_ref is null or length(p_ref) > 120 then raise exception 'bad award'; end if;
  paused := private.journal_frozen(k);
  if not paused then perform private.award_settle(k); end if;
  rf := 'app:' || p_app || ':' || p_ref;
  if exists (select 1 from public.point_ledger where kid = k and ref = rf) or exists (select 1 from private.award_waits where kid = k and ref = rf and settled_at is null) then return 0; end if;
  if p_app = 'amc' and p_ref ~ '^cp(10)?:' and not private.amc_pass_saved(k, p_ref) then return -1; end if;
  select * into room from private.award_room(k, p_app);
  if room.act = 0 then return 0; end if;
  give := least(greatest(coalesce(p_points, 0), 0), case when p_ref like 'cp:%' or p_ref like 'cp10:%' or p_ref like 'cp:wk:%' then 50 else 25 end, room.cap_left, room.time_left);
  if give <= 0 then return 0; end if;
  if paused then perform private.award_wait(k, private.la_today(), give, 'app', rf, left(p_label, 120), left(coalesce(p_label_zh, p_label), 120)); return 0; end if;
  insert into public.point_ledger (kid, date, points, source, ref, label, label_zh) values (k, private.la_today(), give, 'app', rf, left(p_label, 120), left(coalesce(p_label_zh, p_label), 120));
  return give;
end $fn$;

-- A late award (kept on the laptop) no longer has to wait for the journal there: the database keeps it
create or replace function public.award_app_points_to(p_kid text, p_app text, p_ref text, p_points integer, p_label text, p_label_zh text default null, p_late boolean default false)
returns integer language plpgsql security definer set search_path to '' as $fn$
declare k text := private.my_kid(); room record;
begin
  if k is null or k is distinct from p_kid then return -2; end if;
  if coalesce(p_late, false) and not exists (select 1 from public.point_ledger where kid = k and ref = 'app:' || p_app || ':' || p_ref)
     and not exists (select 1 from private.award_waits where kid = k and ref = 'app:' || p_app || ':' || p_ref and settled_at is null) then
    select * into room from private.award_room(k, p_app);
    if room.act = 0 or least(room.cap_left, room.time_left) < p_points then return -3; end if;
  end if;
  return public.award_app_points(p_app, p_ref, p_points, p_label, p_label_zh);
end $fn$;

-- The moment the entry is saved without too many mistakes, what waited is paid. Named to run after pts_journal.
create or replace function private.journal_settle() returns trigger
language plpgsql security definer set search_path to '' as $fn$
begin perform private.award_settle(coalesce(new.kid, old.kid)); return null; end $fn$;
revoke all on function private.journal_settle() from public, anon, authenticated;
drop trigger if exists zz_journal_settle on public.journal;
create trigger zz_journal_settle after insert or update or delete on public.journal for each row execute function private.journal_settle();
