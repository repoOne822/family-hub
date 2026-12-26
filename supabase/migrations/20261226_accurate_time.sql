-- Accurate time, part 1: when he was really working, from the apps' own answer logs (Bobby 2026-12-25).
-- Applied to the database Dec 25-26, 2026 as work_time_answer_spans(_v2), work_time_spans, accurate_time_counting and accurate_time_sets_end_to_end; this file is the end state.
create or replace function private.jms(v jsonb) returns timestamptz language sql immutable set search_path to '' as $function$
  select case when jsonb_typeof(v) = 'number' and (v #>> '{}')::numeric between 1.7e12 and 2.2e12 then to_timestamp((v #>> '{}')::numeric / 1000.0) end $function$;
revoke all on function private.jms(jsonb) from public, anon, authenticated;

create or replace function private.answer_spans(p_kid text, p_day date, p_cap integer default 180)
returns table(app text, s timestamptz, e timestamptz)
language plpgsql stable security definer set search_path to '' as $function$
-- Each answered problem = the time it was on his screen before the answer, at most p_cap seconds. A set handed in all at once (contest set, exam)
-- is laid end to end before the moment it was handed in, or before its clock ran out if he came back to it later. Practice tests use the moment of each first answer. Fixes count between their two taps.
declare v_amc jsonb; v_mock jsonb; rec record;
begin
  for rec in select x.app ap, case x.app when 'amc' then x.data -> (p_kid || '_amc_progress') when 'physics' then x.data -> (p_kid || '_physics_progress')
        when 'quest' then x.data -> (p_kid || '_quest_save') when 'robot' then x.data -> (p_kid || '_robot_state') else x.data -> (p_kid || '_study_' || x.app) end js
      from public.app_saves x where x.kid = p_kid and x.app in ('amc','physics','quest','robot','chem','bio','prealg','english','latin','history') loop
    return query
      with ev as (
        select case when rec.ap = 'amc' and z ->> 'm' = 'sprint' then least(private.jms(z -> 'ts'), private.jms(rec.js -> 'sprint' -> (z ->> 'd') -> 'finishedAt')) else private.jms(z -> 'ts') end at_, case when jsonb_typeof(coalesce(z -> 's', z -> 'secs')) = 'number' then least(greatest((coalesce(z ->> 's', z ->> 'secs'))::numeric, 0), p_cap) end sc
        from jsonb_array_elements(case when jsonb_typeof(coalesce(rec.js -> 'events', rec.js -> 'log')) = 'array' then coalesce(rec.js -> 'events', rec.js -> 'log') else '[]'::jsonb end) z
        where not coalesce(z ->> 'left' in ('1', 'true'), false) -- a checkpoint question voided because he left the page: its seconds are time away
      ), c as (select o.at_, o.sc, sum(o.nw) over (order by o.at_, o.rn) grp from (select ev.at_, ev.sc, row_number() over (order by ev.at_) rn, case when ev.at_ - lag(ev.at_) over (order by ev.at_) <= interval '2 seconds' then 0 else 1 end nw from ev where ev.at_ is not null and private.hub_day(ev.at_) = p_day) o
      ), g as (select max(c.at_) at_, sum(c.sc) sc from c group by c.grp
      ), h as (select g.at_, g.sc, extract(epoch from g.at_ - lag(g.at_) over (order by g.at_)) gap from g)
      select rec.ap, h.at_ - make_interval(secs => coalesce(h.sc, case when h.gap <= p_cap then h.gap else 0 end)::double precision), h.at_ from h; -- no seconds saved: use the gap since the last answer when it's short
    if rec.ap = 'amc' then v_amc := rec.js; end if;
  end loop;
  select x.data -> (p_kid || '_mock') -> 'tests' into v_mock from public.app_saves x where x.kid = p_kid and x.app = 'mock';
  -- fixes in contest sets, daily plans, exams and checkpoints (AMC) and in the practice tests
  return query
    with st as (
      select 'amc'::text ap, d.value -> 'fix' fx from jsonb_each(case when jsonb_typeof(v_amc -> 'sprint') = 'object' then v_amc -> 'sprint' else '{}' end) d
      union all select 'amc', d.value -> 'fix' from jsonb_each(case when jsonb_typeof(v_amc -> 'plan') = 'object' then v_amc -> 'plan' else '{}' end) d
      union all select 'amc', d.value -> 'store' from jsonb_array_elements(case when jsonb_typeof(v_amc -> 'fixLog') = 'array' then v_amc -> 'fixLog' else '[]' end) d
      union all select 'amc', v_amc -> 'fixq' -> 'store'
      union all select 'mock', d.value -> 'fix' from jsonb_each(case when jsonb_typeof(v_mock) = 'object' then v_mock else '{}' end) d
    ), f as (select st.ap, private.jms(i.value -> 'reasonAt') r, private.jms(i.value -> 'doneAt') dn from st, jsonb_each(case when jsonb_typeof(st.fx) = 'object' then st.fx else '{}' end) i)
    select f.ap, greatest(f.r, f.dn - make_interval(secs => p_cap)), f.dn from f where f.dn is not null and f.r is not null and f.dn >= f.r and private.hub_day(f.dn) = p_day
    union all select f.ap, f.r, f.r from f where f.r is not null and private.hub_day(f.r) = p_day;
  -- practice tests: first answers
  return query
    select 'mock'::text, q.at_ - make_interval(secs => least(q.v, p_cap)::double precision), q.at_ from (
      select private.jms(d.value -> 'startedAt') + make_interval(secs => case when jsonb_typeof(i.value) = 'number' then (i.value #>> '{}')::double precision / 1000 end) at_,
        case when jsonb_typeof(d.value -> 'view' -> i.key) = 'number' then greatest((d.value -> 'view' ->> i.key)::numeric, 0) / 1000 else 0 end v
      from jsonb_each(case when jsonb_typeof(v_mock) = 'object' then v_mock else '{}' end) d, jsonb_each(case when jsonb_typeof(d.value -> 'first') = 'object' then d.value -> 'first' else '{}' end) i) q
    where q.at_ is not null and private.hub_day(q.at_) = p_day;
end $function$;
revoke all on function private.answer_spans(text, date, integer) from public, anon, authenticated;

-- Accurate time, part 2: one method for every subject (Bobby 2026-12-25: "Please be accurate about boys time on AMC and all other subjects").
-- private.app_spans = stretches of work with real start and end times. app_time.secs is always worked out from them plus the apps' answer logs,
-- by the same function whenever it runs, so a day's number means the same thing at noon and at night. app_time.live_secs keeps the old
-- "touched in the last 90 s" clock, used only by the points guard (award_app_points), so points are never harder to earn than before.
create table if not exists private.app_spans (
  id bigint generated always as identity primary key,
  kid text not null, app text not null, s timestamptz not null, e timestamptz not null check (e > s),
  src text not null default 'live', healed int not null default 0, created_at timestamptz not null default now());
create index if not exists app_spans_kid_e on private.app_spans (kid, e);
alter table private.app_spans enable row level security;
revoke all on private.app_spans from public, anon, authenticated;
alter table public.app_time add column if not exists live_secs int not null default 0;
alter table public.app_time add column if not exists live_at timestamptz;

create or replace function private.work_time(p_kid text, p_day date)
returns table(app text, secs int, touch_secs int, answer_secs int)
language sql stable security definer set search_path to '' as $function$
  with away as ( -- logged stretches of 2+ min with the page out of sight
    select i.started_at a, i.started_at + i.secs * interval '1 second' b from public.app_idle i
     where i.kid = p_kid and i.kind = 'away' and i.date between p_day - 1 and p_day + 1),
  ans as ( -- answers, minus time the page was out of sight. An away stretch still running at the moment of the answer belongs to another window, so it doesn't count against this one.
    select x.app, unnest(tstzmultirange(tstzrange(x.s, x.e, '[]')) - coalesce((select range_agg(tstzrange(w.a, w.b)) from away w where w.b > x.s and w.a < x.e and w.b <= x.e), '{}'::tstzmultirange)) r
      from private.answer_spans(p_kid, p_day) x),
  ansj as ( -- up to 60 s between one answer and the start of the next problem (reading the solution, pressing Next) joins them
    select z.app, tstzrange(lower(z.r), upper(z.r) - interval '60 seconds', '[]') r, 'answers'::text src from (
      select ans.app, unnest(range_agg(tstzrange(lower(ans.r), upper(ans.r) + interval '60 seconds', '[]'))) r from ans group by ans.app) z),
  tch as (select p.app, tstzrange(p.s, p.e, '[]') r, 'touch'::text src from private.app_spans p where p.kid = p_kid and p.e > (p_day::timestamp at time zone 'America/Los_Angeles') and p.e < ((p_day + 2)::timestamp at time zone 'America/Los_Angeles') and private.hub_day(p.e) = p_day),
  allr as (select * from ansj union all select * from tch),
  mrg as (select m.app, lower(m.r) lo, upper(m.r) hi from (select allr.app, unnest(range_agg(allr.r)) r from allr group by allr.app) m),
  pts as (select lo t from mrg union select hi from mrg),
  seg as (select t a, lead(t) over (order by t) b from pts),
  own as ( -- two windows or devices at once: each moment counts once, for the subject he opened last
    select distinct on (seg.a) seg.a, seg.b, mrg.app from seg join mrg on mrg.lo <= seg.a and mrg.hi >= seg.b where seg.b > seg.a order by seg.a, mrg.lo desc, mrg.app),
  tot as (select own.app, sum(extract(epoch from own.b - own.a)) n from own group by own.app),
  bys as (select u.app, u.src, sum(extract(epoch from upper(u.r) - lower(u.r))) n from (select allr.app, allr.src, unnest(range_agg(allr.r)) r from allr group by allr.app, allr.src) u group by u.app, u.src)
  select tot.app, round(tot.n)::int, coalesce((select round(b.n)::int from bys b where b.app = tot.app and b.src = 'touch'), 0), coalesce((select round(b.n)::int from bys b where b.app = tot.app and b.src = 'answers'), 0) from tot $function$;
revoke all on function private.work_time(text, date) from public, anon, authenticated;

create or replace function private.recount_time(p_kid text, p_day date) returns int
language plpgsql security definer set search_path to '' as $function$
declare n int; m int; keep boolean := p_day < private.la_today() - 1; -- the apps trim their oldest answers, so a day before yesterday only ever grows
begin
  if p_day < date '2026-12-23' then return 0; end if; -- earlier days keep what they were recorded with
  perform pg_advisory_xact_lock(hashtext('work_time:' || p_kid)); -- two devices saving at once take turns
  insert into public.app_time as t (kid, date, app, secs, updated_at)
    select p_kid, p_day, w.app, w.secs, now() from private.work_time(p_kid, p_day) w where w.secs > 0
  on conflict (kid, date, app) do update set secs = excluded.secs, updated_at = now() where t.secs is distinct from excluded.secs and (excluded.secs > t.secs or not keep);
  get diagnostics n = row_count;
  if keep then return n; end if;
  -- all of a subject's time can turn out to belong to another window
  update public.app_time t set secs = 0, updated_at = now() where t.kid = p_kid and t.date = p_day and t.secs > 0
    and exists (select 1 from private.app_spans x where x.kid = p_kid and x.app = t.app and x.e > p_day::timestamp at time zone 'America/Los_Angeles' and private.hub_day(x.e) = p_day)
    and not exists (select 1 from private.work_time(p_kid, p_day) w where w.app = t.app and w.secs > 0);
  get diagnostics m = row_count; return n + m;
end $function$;
revoke all on function private.recount_time(text, date) from public, anon, authenticated;

-- the nightly job keeps its name; it now runs the same count again so answers synced late are included
create or replace function private.recompute_active_time(p_day date) returns integer
language plpgsql security definer set search_path to '' as $function$
declare r record; n int := 0;
begin
  for r in select id from public.kids loop n := n + private.recount_time(r.id, p_day); end loop;
  return n;
end $function$;

-- old clock, for the points guard only
create or replace function private.live_clock(p_kid text, p_day date, p_app text, p_secs int) returns int
language plpgsql security definer set search_path to '' as $function$
declare s int; prev timestamptz;
begin
  s := least(greatest(coalesce(p_secs, 0), 0), 180);
  select live_at into prev from public.app_time where kid = p_kid and date = p_day and app = p_app;
  if prev is not null then s := least(s, greatest(0, floor(extract(epoch from now() - prev))::int + 15)); end if;
  if s = 0 then return 0; end if;
  insert into public.app_time (kid, date, app, secs, live_secs, live_at, updated_at) values (p_kid, p_day, p_app, 0, s, now(), now())
    on conflict (kid, date, app) do update set live_secs = least(public.app_time.live_secs + excluded.live_secs, 8 * 3600), live_at = now();
  return s;
end $function$;
revoke all on function private.live_clock(text, date, text, int) from public, anon, authenticated;

create or replace function public.log_app_spans(p_app text, p_secs int, p_now bigint, p_spans jsonb, p_healed int default 0) returns void
language plpgsql security definer set search_path to '' as $function$
declare k text := private.my_kid(); d date := private.la_today(); off interval; cl timestamptz; days date[]; x date;
begin
  if k is null or p_app is null or p_app !~ '^[a-z0-9_-]{2,20}$' or p_now is null then return; end if;
  perform pg_advisory_xact_lock(hashtext('work_time:' || k));
  perform private.live_clock(k, d, p_app, p_secs);
  -- keep the device's own clock, because the answer logs use it too; only a clock that is half a day off is moved
  cl := to_timestamp(p_now / 1000.0); off := case when abs(extract(epoch from now() - cl)) > 43200 then now() - cl else interval '0' end;
  if jsonb_typeof(p_spans) = 'array' then
    with ins as (insert into private.app_spans (kid, app, s, e, src, healed)
      select k, p_app, y.s + off, y.e + off, case when y.e < cl - interval '15 minutes' then 'late' else 'live' end, least(greatest(coalesce(p_healed, 0), 0), 1000) from (
        select private.jms(z -> 0) s, private.jms(z -> 1) e from jsonb_array_elements(p_spans) z limit 1500) y
      where y.s is not null and y.e is not null and y.e - y.s >= interval '1 second' and y.s >= cl - interval '7 days' and y.e <= cl + interval '2 seconds'
        and not exists (select 1 from private.app_spans o where o.kid = k and o.app = p_app and o.s = y.s + off and o.e = y.e + off) -- sent again
      returning e)
    select array_agg(distinct private.hub_day(ins.e)) into days from ins;
  end if;
  foreach x in array coalesce(days, '{}') || d loop if x <= d then perform private.recount_time(k, x); end if; end loop;
end $function$;
revoke all on function public.log_app_spans(text, int, bigint, jsonb, int) from public, anon;
grant execute on function public.log_app_spans(text, int, bigint, jsonb, int) to authenticated;

-- pages still running the old code
create or replace function public.log_app_time(p_app text, p_secs integer) returns void
language plpgsql security definer set search_path to '' as $function$
declare k text := private.my_kid(); d date := private.la_today(); s int;
begin
  if k is null or p_app is null or p_app !~ '^[a-z0-9_-]{2,20}$' then return; end if;
  perform pg_advisory_xact_lock(hashtext('work_time:' || k));
  s := private.live_clock(k, d, p_app, p_secs);
  if s > 0 then insert into private.app_spans (kid, app, s, e, src) values (k, p_app, now() - make_interval(secs => s), now(), 'old'); end if;
  perform private.recount_time(k, d);
end $function$;

-- Points, habit taps and the AMC focus award use whichever clock is larger, so better counting never takes anything away. For points paid in the moment the new
-- count can add at most twice what the old clock heard, so a made-up stretch can't pay. The nightly learning table shows the same minutes as everywhere else.
do $do$
declare q text[]; f text; g text;
begin
  foreach q slice 1 in array array[
    ['public.award_app_points(text,text,integer,text,text)', 'coalesce(sum(greatest(live_secs, least(secs, 3 * live_secs))), 0) into act from public.app_time', 'coalesce(sum(greatest(secs, live_secs)), 0) into act from public.app_time', 'coalesce(sum(secs), 0) into act from public.app_time'],
    ['public.kid_tapin(date,integer,jsonb)', 'coalesce(sum(greatest(secs, live_secs)), 0) / 60.0 into mins from app_time', 'coalesce(sum(secs), 0) / 60.0 into mins from app_time', null],
    ['private.behavior_auto(date)', 'coalesce(sum(greatest(secs, live_secs)), 0) / 60.0 into mins from public.app_time', 'coalesce(sum(secs), 0) / 60.0 into mins from public.app_time', null],
    ['public.integrity_scan(date)', 'greatest(coalesce((select sum(greatest(t.secs, t.live_secs)) from app_time t', 'greatest(coalesce((select sum(t.secs) from app_time t', null],
    ['public.learn_refresh(date)', E'  res := public.learn_core(d0);\n  update public.learn_days l set active_secs = t.secs from public.app_time t where t.kid = l.kid and t.date = l.date and t.app = l.app and t.date >= date \'2026-12-23\' and l.active_secs is distinct from t.secs; -- accurate time: one count everywhere', '  res := public.learn_core(d0);', null]] loop
    f := pg_get_functiondef(q[1]::regprocedure);
    if position(q[2] in f) = 0 then
      g := replace(f, q[3], q[2]); if g = f and q[4] is not null then g := replace(f, q[4], q[2]); end if;
      if g = f then raise exception '% is not as expected, look at it by hand', q[1]; end if; execute g;
    end if;
  end loop;
end $do$;

-- One-off, already run (the boys' own times stay out of this public file): Dec 23-25 were rebuilt from the answer logs and the saved totals.
