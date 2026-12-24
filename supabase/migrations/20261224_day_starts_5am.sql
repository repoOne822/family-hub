-- Dec 24 2026 (Bobby "All 6", audit item 5): the hub's day starts at 5 AM Pacific, so work between midnight and 5 AM counts toward the day before.
-- One place decides the day: private.hub_day(ts). shared/day.js (fhDay) is the same rule in the apps; tests/day.mjs checks them against each other.
-- The rule starts with the day of Dec 24, 2026 at 5 AM: anything earlier keeps the plain Pacific date it was recorded with, so no old day changes.
create or replace function private.hub_day(ts timestamptz) returns date language sql stable set search_path to '' as $$
  select case when ts < timestamptz '2026-12-24 13:00:00+00' then (ts at time zone 'America/Los_Angeles')::date
              else ((ts at time zone 'America/Los_Angeles') - interval '5 hours')::date end $$;
create or replace function private.la_today() returns date language sql stable set search_path to '' as $$ select private.hub_day(now()) $$;

-- Every function that worked out "today" by itself now asks la_today() / hub_day(). Each edit must match exactly the number of times given, or nothing changes.
do $mig$
declare e record; d text; n int;
  t constant text := $s$(now() at time zone 'America/Los_Angeles')::date$s$;
begin
  for e in select * from (values
    ('private.active_minutes(text,text,date,integer)', $s$(to_timestamp((e->>'ts')::bigint / 1000) at time zone 'America/Los_Angeles')::date$s$, $s$private.hub_day(to_timestamp((e->>'ts')::bigint / 1000))$s$, 1),
    ('private.auto_release_flags(integer)', t, 'private.la_today()', 1),
    ('private.brain_refresh(date)', $s$((now() AT TIME ZONE 'America/Los_Angeles'::text))::date$s$, 'private.la_today()', 1),
    ('private.brain_refresh(date)', t, 'private.la_today()', 1),
    ('private.pts_goal()', $s$(new.created_at at time zone 'America/Los_Angeles')::date$s$, 'private.hub_day(new.created_at)', 1),
    ('private.pts_goal()', 'current_date', 'private.la_today()', 3),
    ('public.award_app_points(text,text,integer,text,text)', t, 'private.la_today()', 1),
    ('public.integrity_scan(date)', $s$(e.started_at at time zone 'America/Los_Angeles')::date$s$, 'private.hub_day(e.started_at)', 2),
    ('public.kid_moods(integer)', 'current_date', 'private.la_today()', 1),
    ('public.kid_redeem(uuid)', $s$(decided_at at time zone 'America/Los_Angeles')::date$s$, 'private.hub_day(decided_at)', 1),
    ('public.kid_redeem(uuid)', t, 'private.la_today()', 2),
    ('public.kid_self_rate(date,jsonb)', t, 'private.la_today()', 1),
    ('public.learn_core(date)', t, 'private.la_today()', 1),
    ('public.learn_refresh(date)', t, 'private.la_today()', 1),
    ('public.log_app_time(text,integer)', t, 'private.la_today()', 1),
    ('public.log_client_error(text,text,text,text)', t, 'private.la_today()', 1),
    ('public.log_idle(text,text,timestamptz,integer)', $s$(p_start at time zone 'America/Los_Angeles')::date$s$, 'private.hub_day(p_start)', 1),
    -- after 6 PM a screen-time deduction comes off tomorrow; from midnight to 5 AM it is still that same evening
    ('public.parent_behavior(text,text,text)', 'd date := now_la::date', 'd date := private.la_today()', 1),
    ('public.parent_behavior(text,text,text)', 'when extract(hour from now_la) >= 18 then d + 1', 'when extract(hour from now_la) >= 18 or d < now_la::date then d + 1', 1),
    ('public.parent_behavior_repair(text)', t, 'private.la_today()', 1),
    ('public.parent_bonus(text,integer,text)', t, 'private.la_today()', 1),
    ('public.parent_decide_redemption(uuid,boolean,text)', $s$(decided_at at time zone 'America/Los_Angeles')::date$s$, 'private.hub_day(decided_at)', 1),
    ('public.parent_decide_redemption(uuid,boolean,text)', t, 'private.la_today()', 1),
    ('public.parent_reminder(text,text)', t, 'private.la_today()', 1),
    -- a tab left open from before this change still sends the calendar date between midnight and 5 AM: count it as the hub's day instead of refusing it
    ('private.journal_guard()', $s$  if tg_op = 'INSERT' and (new.date is null$s$, $s$  if tg_op = 'INSERT' and new.date > td and new.date <= (now() at time zone 'America/Los_Angeles')::date then new.date := td; end if;
  if tg_op = 'INSERT' and (new.date is null$s$, 1),
    ('public.kid_tapin(date,integer,jsonb)', $s$  if p_date is null or p_date > td$s$, $s$  if p_date > td and p_date <= (now() at time zone 'America/Los_Angeles')::date then p_date := td; end if;
  if p_date is null or p_date > td$s$, 1),
    ('public.kid_self_rate(date,jsonb)', $s$  if p_date is null or p_date > d $s$, $s$  if p_date > d and p_date <= (now() at time zone 'America/Los_Angeles')::date then p_date := d; end if;
  if p_date is null or p_date > d $s$, 1)
  ) v(fn, old, new, cnt)
  loop
    d := pg_get_functiondef(e.fn::regprocedure);
    n := (length(d) - length(replace(d, e.old, ''))) / length(e.old);
    if n <> e.cnt then raise exception 'day_starts_5am: % expected % matches of "%", found %', e.fn, e.cnt, left(e.old, 60), n; end if;
    execute replace(d, e.old, e.new);
  end loop;
end $mig$;

-- date columns filled in by the database
alter table public.activity alter column date set default private.la_today();
alter table public.assessments alter column date set default private.la_today();
alter table public.brain_checks alter column date set default private.la_today();
alter table public.client_errors alter column day set default private.la_today();
alter table public.feedback alter column date set default private.la_today();
alter table public.fencing_lessons alter column date set default private.la_today();
alter table public.journal alter column date set default private.la_today();
alter table public.parent_reminders alter column date set default private.la_today();

-- nightly jobs: same times, same work. scan_cp_reward now also looks at the day before, because work after its 9:55 PM run
-- (and now until 5 AM) belongs to that day and would never be checked otherwise.
select cron.alter_job(2, command := $c$select public.integrity_scan(private.la_today() - 1); select public.integrity_scan(private.la_today()); select private.mistake_penalties(private.la_today() - 1); select private.mistake_penalties(private.la_today());$c$);
select cron.alter_job(3, command := $c$select public.integrity_scan(private.la_today()); select private.mistake_penalties(private.la_today());$c$);
select cron.alter_job(4, command := $c$select private.brain_refresh(private.la_today()); select private.brain_refresh(private.la_today() - 1)$c$);
select cron.alter_job(7, command := $c$select private.scan_cp_reward(private.la_today() - 1); select private.scan_cp_reward(private.la_today())$c$);
select cron.alter_job(8, command := $c$select private.scan_cp_reward(private.la_today())$c$);
select cron.alter_job(9, command := $c$select private.behavior_auto(private.la_today() - 1)$c$);
select cron.alter_job(11, command := $c$select private.recompute_active_time(private.la_today() - 1); select private.recompute_active_time(private.la_today())$c$);
select cron.alter_job(12, command := $c$select private.recompute_active_time(private.la_today())$c$);
