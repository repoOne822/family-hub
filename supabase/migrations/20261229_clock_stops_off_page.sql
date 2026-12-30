-- The clock stops when he leaves the page (Bobby, Dec 29, 2026: "Yes, fix the clock").
-- Before: only trips of 2 minutes or more came off the time, and seconds the answers themselves recorded as off the page were ignored.
-- Now: every trip of 2 s or more, to another tab, app or window, comes off, for every subject. The page reports where it was (private.app_front); answers from before that carry their own count of seconds.
-- Already live in the database; kept here so it can be rebuilt. Needs 20261226_accurate_time.sql first.
create table if not exists private.app_front (id bigint generated always as identity primary key, kid text not null, app text not null, s timestamptz not null, e timestamptz not null, kind text not null check (kind in ('f', 'h', 'w')), created_at timestamptz not null default now(), check (e > s));
create index if not exists app_front_kid_e on private.app_front (kid, e);
alter table private.app_front enable row level security;
revoke all on private.app_front from public, anon, authenticated;
create or replace function private.mr_secs(m tstzmultirange) returns numeric language sql immutable set search_path to '' as $function$
  select coalesce(sum(extract(epoch from upper(r) - lower(r))), 0) from unnest(m) r $function$;

create or replace function private.mr_tail(m tstzmultirange, p numeric) returns tstzmultirange language sql immutable set search_path to '' as $function$
  select coalesce(range_agg(tstzrange(greatest(x.a, x.b - make_interval(secs => (p - x.before)::double precision)), x.b)), '{}'::tstzmultirange) from (
    select lower(r) a, upper(r) b, coalesce(sum(extract(epoch from upper(r) - lower(r))) over (order by upper(r) desc rows between unbounded preceding and 1 preceding), 0) before from unnest(m) r) x
  where x.before < p $function$;

-- Time off the page, per app: out of sight, behind another window, or closed between two stretches in front.
create or replace function private.off_page(p_kid text, p_day date) returns table(app text, m tstzmultirange)
language sql stable security definer set search_path to '' as $function$
  with q as (select f.* from private.app_front f where f.kid = p_kid and f.e > (p_day::timestamp at time zone 'America/Los_Angeles') and f.s < ((p_day + 2)::timestamp at time zone 'America/Los_Angeles')),
  g as (select q.app, coalesce(range_agg(tstzrange(q.s, q.e)) filter (where q.kind = 'f'), '{}') f, coalesce(range_agg(tstzrange(q.s, q.e)) filter (where q.kind <> 'f'), '{}') hw, min(q.s) filter (where q.kind = 'f') a, max(q.e) filter (where q.kind = 'f') b from q group by q.app)
  -- closed between two stretches in front, unless another device with the older page sent touches then
  select g.app, (g.hw + case when g.a is null then '{}'::tstzmultirange else tstzmultirange(tstzrange(g.a, g.b)) - coalesce((select range_agg(tstzrange(x.s, x.e)) from private.app_spans x where x.kid = p_kid and x.app = g.app and x.e > g.a and x.s < g.b), '{}') end) - g.f from g $function$;

-- The window in which each answer was open, and how many seconds of it count
create or replace function private.work_parts(p_kid text, p_day date)
returns table(app text, kind text, a timestamptz, b timestamptz, len numeric, off numeric, ok int, n int)
language plpgsql stable security definer set search_path to '' as $function$
declare v_amc jsonb; v_mock jsonb; rec record; cap constant numeric := 180;
begin
  select x.data -> (p_kid || '_amc_progress') into v_amc from public.app_saves x where x.kid = p_kid and x.app = 'amc';
  return query
    with ev as (
      select z ->> 'm' m, coalesce(z ->> 'r', '') r, z ->> 'd' d, private.jms(z -> 'ts') t,
        case when jsonb_typeof(coalesce(z -> 'total', z -> 's')) = 'number' then greatest((coalesce(z -> 'total', z -> 's') #>> '{}')::numeric, 0) end s,
        case when jsonb_typeof(z -> 'sg' -> 'h') = 'number' then (z -> 'sg' ->> 'h')::numeric else 0 end h, case when jsonb_typeof(z -> 'sg' -> 'w') = 'number' then (z -> 'sg' ->> 'w')::numeric else 0 end w,
        case when z ->> 'ok' in ('true', '1') then 1 when z ->> 'ok' in ('false', '0') then 0 end k
      from jsonb_array_elements(case when jsonb_typeof(v_amc -> 'events') = 'array' then v_amc -> 'events' else '[]' end) z
      where not coalesce(z ->> 'left' in ('1', 'true'), false)
    ), e2 as (select ev.*, private.jms(v_amc -> 'sprint' -> (ev.d || case when ev.r = '2' then '#2' else '' end) -> 'start') st, private.jms(v_amc -> 'sprint' -> (ev.d || case when ev.r = '2' then '#2' else '' end) -> 'finishedAt') fi from ev where ev.t is not null
    ), sets as ( -- handed in all at once
      select e2.m || e2.r kd, coalesce(min(case when e2.m = 'sprint' then e2.st end), max(e2.t) - make_interval(secs => sum(coalesce(e2.s, 0))::double precision)) a0, least(max(e2.t), coalesce(max(case when e2.m = 'sprint' then e2.fi end), max(e2.t))) b0,
        sum(least(cap, greatest(coalesce(e2.s, 0) - e2.w - case when e2.m = 'sprint' then 0 else e2.h end, 0))) l, sum(e2.h + e2.w) o, sum(e2.k)::int k, count(*)::int c
      from (select q.*, sum(q.nw) over (partition by q.m, q.r order by q.t, q.rn) g from (select e2.*, row_number() over (order by e2.t) rn, case when e2.t - lag(e2.t) over (partition by e2.m, e2.r order by e2.t) <= interval '2 seconds' then 0 else 1 end nw from e2 where e2.m in ('sprint', 'daily', 'weekly')) q) e2
      group by e2.m, e2.r, e2.g
    ), one as (select e2.*, extract(epoch from e2.t - lag(e2.t) over (order by e2.t)) gap from e2 where e2.m not in ('sprint', 'daily', 'weekly') and private.hub_day(e2.t) = p_day)
    select 'amc'::text, sets.kd, sets.a0, sets.b0, sets.l, sets.o, sets.k, sets.c from sets where private.hub_day(sets.b0) = p_day and sets.b0 > sets.a0
    union all select 'amc', one.m || one.r, one.t - make_interval(secs => (coalesce(one.s, case when one.gap <= cap then one.gap else 0 end) + case when one.m = 'plan' then one.h else 0 end)::double precision), one.t,
      least(cap, greatest(coalesce(one.s, case when one.gap <= cap then one.gap else 0 end) - one.w - case when one.m = 'plan' then 0 else one.h end, 0)), one.h + one.w, one.k, case when one.k is null then 0 else 1 end from one;
  -- the other apps' logs: a quiz handed in at once is laid end to end; no seconds saved = the gap since the last answer when it's short
  for rec in select x.app ap, case x.app when 'physics' then x.data -> (p_kid || '_physics_progress') when 'quest' then x.data -> (p_kid || '_quest_save') when 'robot' then x.data -> (p_kid || '_robot_state') else x.data -> (p_kid || '_study_' || x.app) end js
      from public.app_saves x where x.kid = p_kid and x.app in ('physics','quest','robot','chem','bio','prealg','english','latin','history') loop
    return query
      with ev as (select private.jms(z -> 'ts') at_, case when jsonb_typeof(coalesce(z -> 's', z -> 'secs')) = 'number' then least(greatest((coalesce(z ->> 's', z ->> 'secs'))::numeric, 0), 21600) end sc
        from jsonb_array_elements(case when jsonb_typeof(coalesce(rec.js -> 'events', rec.js -> 'log')) = 'array' then coalesce(rec.js -> 'events', rec.js -> 'log') else '[]' end) z where not coalesce(z ->> 'left' in ('1', 'true'), false)
      ), c as (select q.at_, q.sc, sum(q.nw) over (order by q.at_, q.rn) g from (select ev.at_, ev.sc, row_number() over (order by ev.at_) rn, case when ev.at_ - lag(ev.at_) over (order by ev.at_) <= interval '2 seconds' then 0 else 1 end nw from ev where ev.at_ is not null and private.hub_day(ev.at_) = p_day) q
      ), g as (select max(c.at_) at_, sum(c.sc) sc, sum(least(c.sc, cap)) cs from c group by c.g), h as (select g.at_, coalesce(g.sc, case when extract(epoch from g.at_ - lag(g.at_) over (order by g.at_)) <= cap then extract(epoch from g.at_ - lag(g.at_) over (order by g.at_)) else 0 end) l, g.cs from g)
      select rec.ap, ''::text, h.at_ - make_interval(secs => h.l::double precision), h.at_, coalesce(h.cs, h.l), 0::numeric, null::int, 0 from h;
  end loop;
  -- fixes, from the reason he picks to the end, with the new problems of the same kind he answered on the way (3 min each)
  select x.data -> (p_kid || '_mock') -> 'tests' into v_mock from public.app_saves x where x.kid = p_kid and x.app = 'mock';
  return query
    with st as (
      select 'amc'::text ap, d.value -> 'fix' fx from jsonb_each(case when jsonb_typeof(v_amc -> 'sprint') = 'object' then v_amc -> 'sprint' else '{}' end) d
      union all select 'amc', d.value -> 'fix' from jsonb_each(case when jsonb_typeof(v_amc -> 'plan') = 'object' then v_amc -> 'plan' else '{}' end) d
      union all select 'amc', d.value -> 'store' from jsonb_array_elements(case when jsonb_typeof(v_amc -> 'fixLog') = 'array' then v_amc -> 'fixLog' else '[]' end) d
      union all select 'amc', v_amc -> 'fixq' -> 'store'
      union all select 'mock', d.value -> 'fix' from jsonb_each(case when jsonb_typeof(v_mock) = 'object' then v_mock else '{}' end) d
    ), f as (select distinct st.ap, private.jms(i.value -> 'reasonAt') r, private.jms(i.value -> 'doneAt') dn,
        (select coalesce(sum(case when jsonb_typeof(t.v -> 'sg' -> 'h') = 'number' then (t.v -> 'sg' ->> 'h')::numeric else 0 end + case when jsonb_typeof(t.v -> 'sg' -> 'w') = 'number' then (t.v -> 'sg' ->> 'w')::numeric else 0 end), 0) from (select i.value -> 'twin' v union all select m.value from jsonb_array_elements(case when jsonb_typeof(i.value -> 'miss') = 'array' then i.value -> 'miss' else '[]' end) m) t) o,
        case when jsonb_typeof(i.value -> 'twin') = 'object' then 1 else 0 end + case when jsonb_typeof(i.value -> 'miss') = 'array' then jsonb_array_length(i.value -> 'miss') else 0 end tw
      from st, jsonb_each(case when jsonb_typeof(st.fx) = 'object' then st.fx else '{}' end) i)
    select f.ap, 'fix'::text, f.r, f.dn, least(cap * (1 + f.tw), greatest(extract(epoch from f.dn - f.r) - f.o, 0)), f.o, null::int, 0 from f where f.dn is not null and f.r is not null and f.dn > f.r and f.dn - f.r < interval '6 hours' and private.hub_day(f.dn) = p_day;
  -- practice tests: first answers (their seconds already leave hidden time out)
  return query
    select 'mock'::text, ''::text, q.at_ - make_interval(secs => (least(q.v, cap) + coalesce((select private.mr_secs(f.m * tstzmultirange(tstzrange(coalesce(q.pv, q.st), q.at_))) from private.off_page(p_kid, p_day) f where f.app = 'mock'), 0))::double precision), q.at_, greatest(least(q.v, cap + ww.x) - ww.x, 0), 0::numeric, null::int, 0 from (
      select private.jms(d.value -> 'startedAt') + make_interval(secs => case when jsonb_typeof(i.value) = 'number' then (i.value #>> '{}')::double precision / 1000 end) at_,
        case when jsonb_typeof(d.value -> 'view' -> i.key) = 'number' then greatest((d.value -> 'view' ->> i.key)::numeric, 0) / 1000 else 0 end v, private.jms(d.value -> 'startedAt') st,
        lag(private.jms(d.value -> 'startedAt') + make_interval(secs => case when jsonb_typeof(i.value) = 'number' then (i.value #>> '{}')::double precision / 1000 end)) over (partition by d.key order by case when jsonb_typeof(i.value) = 'number' then (i.value #>> '{}')::numeric end) pv
      from jsonb_each(case when jsonb_typeof(v_mock) = 'object' then v_mock else '{}' end) d, jsonb_each(case when jsonb_typeof(d.value -> 'first') = 'object' then d.value -> 'first' else '{}' end) i) q
      cross join lateral (select coalesce(private.mr_secs(range_agg(tstzrange(f.s, f.e)) * tstzmultirange(tstzrange(coalesce(q.pv, q.st), q.at_))), 0) x from private.app_front f where f.kid = p_kid and f.app = 'mock' and f.kind = 'w' and f.e > q.st and f.s < q.at_) ww -- view leaves out hidden time, but not another window
    where q.at_ is not null and private.hub_day(q.at_) = p_day;
  -- grammar and reading before the page heard clicks (up to Dec 29): the app's own start, finish and seconds, at most a minute a grammar question
  if p_day between date '2026-12-28' and date '2026-12-29' then return query
    select x.app, ''::text, private.jms(coalesce(v.value -> 't0', v.value -> 'rs')), (v.value ->> 'at')::timestamptz, least((v.value ->> 'secs')::numeric, case when x.app = 'grammar' then 60 * (v.value ->> 'i')::numeric else 3600 end), 0::numeric, null::int, 0
    from public.app_saves x cross join lateral jsonb_each(case when jsonb_typeof(x.data -> (p_kid || '_' || x.app) -> 'days') = 'object' then x.data -> (p_kid || '_' || x.app) -> 'days' else '{}' end) v
    where x.kid = p_kid and x.app in ('grammar', 'reading') and left(v.key, 10) = p_day::text and v.value ? 'at' and jsonb_typeof(v.value -> 'secs') = 'number' and private.jms(coalesce(v.value -> 't0', v.value -> 'rs')) < (v.value ->> 'at')::timestamptz
      and not exists (select 1 from private.app_front o where o.kid = p_kid and o.app = x.app and o.e > private.jms(coalesce(v.value -> 't0', v.value -> 'rs')) and o.s < (v.value ->> 'at')::timestamptz);
  end if;
end $function$;

-- Where in the window those seconds lie
create or replace function private.work_pieces(p_kid text, p_day date)
returns table(app text, kind text, a timestamptz, b timestamptz, r tstzmultirange, hole tstzmultirange, off numeric, ok int, n int)
language sql stable security definer set search_path to '' as $function$
  with o as (select q.app, q.m from private.off_page(p_kid, p_day) q),
  aw as (select i.app, range_agg(tstzrange(i.started_at, i.started_at + i.secs * interval '1 second')) m from public.app_idle i where i.kid = p_kid and i.kind = 'away' and i.date between p_day - 1 and p_day + 1 group by i.app),
  p as (select w.*, tstzmultirange(tstzrange(w.a, w.b)) - coalesce(o.m, '{}') m1, coalesce(aw.m, '{}') m2, coalesce(o.m, '{}') om from private.work_parts(p_kid, p_day) w left join o on o.app = w.app left join aw on aw.app = w.app where w.b > w.a),
  t as (select p.*, private.mr_tail(p.m1 - p.m2, p.len) x from p),
  u as (select t.*, tstzmultirange(tstzrange(t.a, t.b)) - t.x fr from t), v as (select u.*, u.fr * (u.m2 + u.om) kn from u)
  -- hole: the time off the page. The trips we know the clock time of, then the rest of the seconds the answer recorded, placed just before the counted time
  select v.app, v.kind, v.a, v.b, v.x, v.kn + private.mr_tail(v.fr - v.kn, greatest(v.off - private.mr_secs(v.kn), 0)), v.off, v.ok, v.n from v $function$;

-- One subject at a time: answers, up to 60 s between two problems, and touches, minus the time off the page
create or replace function private.work_segments(p_kid text, p_day date)
returns table(app text, s timestamptz, e timestamptz, touch_secs numeric, answer_secs numeric)
language sql stable security definer set search_path to '' as $function$
  with o as (select q.app, q.m from private.off_page(p_kid, p_day) q),
  pc as (select x.app, tstzrange(x.a, x.b) w, x.r, x.hole from private.work_pieces(p_kid, p_day) x),
  win as (select pc.app, range_agg(pc.w) w, range_agg(tstzrange(lower(pc.w), upper(pc.w) + interval '60 seconds')) w60 from pc group by pc.app),
  joins as ( -- up to 60 s between one answer and the next problem counts (reading the solution, pressing Next)
    select win.app, range_agg(tstzrange(lower(z), upper(z) - interval '60 seconds')) - win.w m from win, unnest(win.w60) z group by win.app, win.w),
  ans as (select q.app, range_agg(y) m from (select pc.app, pc.r m from pc union all select joins.app, joins.m from joins) q, unnest(q.m) y group by q.app),
  tch as (select p.app, range_agg(tstzrange(p.s, p.e)) m from private.app_spans p where p.kid = p_kid and p.e > (p_day::timestamp at time zone 'America/Los_Angeles') and p.e < ((p_day + 2)::timestamp at time zone 'America/Los_Angeles') and private.hub_day(p.e) = p_day group by p.app),
  tot as (select coalesce(ans.app, tch.app) app, (coalesce(ans.m, '{}') + coalesce(tch.m, '{}')) - coalesce(o.m, '{}') m, private.mr_secs(tch.m) ts, private.mr_secs(ans.m) az from ans full join tch on tch.app = ans.app left join o on o.app = coalesce(ans.app, tch.app)),
  mrg as (select tot.app, lower(z) lo, upper(z) hi, tot.ts, tot.az from tot, unnest(tot.m) z where upper(z) > lower(z)),
  pts as (select lo t from mrg union select hi from mrg),
  seg as (select t a, lead(t) over (order by t) b from pts),
  own as (select distinct on (seg.a) seg.a, seg.b, mrg.app, mrg.ts, mrg.az from seg join mrg on mrg.lo <= seg.a and mrg.hi >= seg.b where seg.b > seg.a order by seg.a, mrg.lo desc, mrg.app) -- two windows or devices at once: the subject opened last
  select g.app, lower(z), upper(z), g.ts, g.az from (select own.app, own.ts, own.az, range_agg(tstzrange(own.a, own.b)) m from own group by own.app, own.ts, own.az) g, unnest(g.m) z $function$;

create or replace function private.work_time(p_kid text, p_day date)
returns table(app text, secs int, touch_secs int, answer_secs int)
language sql stable security definer set search_path to '' as $function$
  select x.app, round(sum(extract(epoch from x.e - x.s)))::int, coalesce(round(max(x.touch_secs)), 0)::int, coalesce(round(max(x.answer_secs)), 0)::int from private.work_segments(p_kid, p_day) x group by x.app $function$;

revoke all on function private.off_page(text, date), private.mr_secs(tstzmultirange), private.mr_tail(tstzmultirange, numeric), private.work_parts(text, date), private.work_pieces(text, date), private.work_segments(text, date), private.work_time(text, date) from public, anon, authenticated;

create or replace function private.recount_time(p_kid text, p_day date) returns int
language plpgsql security definer set search_path to '' as $function$
declare n int; m int; keep boolean := p_day < private.la_today() - 1; -- the apps trim their oldest answers, so a day before yesterday only ever grows
begin
  if p_day < date '2026-12-28' then return 0; end if; -- earlier days keep what they were recorded with (Dec 23 to 27 by the rules of 20261226_accurate_time.sql)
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

create or replace function public.log_app_spans(p_app text, p_secs integer, p_now bigint, p_spans jsonb, p_healed integer default 0)
 returns void language plpgsql security definer set search_path to '' as $function$
declare k text := private.my_kid(); d date := private.la_today(); off interval; cl timestamptz; days date[]; days2 date[]; x date;
begin
  if k is null or p_app is null or p_app !~ '^[a-z0-9_-]{2,20}$' or p_now is null then return; end if;
  perform pg_advisory_xact_lock(hashtext('work_time:' || k));
  perform private.live_clock(k, d, p_app, p_secs);
  -- keep the device's own clock, because the answer logs use it too; only a clock that is half a day off is moved
  cl := to_timestamp(p_now / 1000.0); off := case when abs(extract(epoch from now() - cl)) > 43200 then now() - cl else interval '0' end;
  if jsonb_typeof(p_spans) = 'array' then
    with ins as (insert into private.app_spans (kid, app, s, e, src, healed)
      select k, p_app, y.s + off, y.e + off, case when y.e < cl - interval '15 minutes' then 'late' else 'live' end, least(greatest(coalesce(p_healed, 0), 0), 1000) from (
        select private.jms(z -> 0) s, private.jms(z -> 1) e from (select z from jsonb_array_elements(p_spans) z limit 3000) q where jsonb_typeof(q.z) = 'array' and jsonb_array_length(case when jsonb_typeof(q.z) = 'array' then q.z else '[]' end) = 2) y
      where y.s is not null and y.e is not null and y.e - y.s >= interval '1 second' and y.s >= cl - interval '7 days' and y.e <= cl + interval '2 seconds'
        and not exists (select 1 from private.app_spans o where o.kid = k and o.app = p_app and o.s = y.s + off and o.e = y.e + off) -- sent again
      returning e)
    select array_agg(distinct private.hub_day(ins.e)) into days from ins;
    -- [start, end, kind]: where the page was. f in front, h out of sight, w behind another window
    with ins as (insert into private.app_front (kid, app, s, e, kind)
      select k, p_app, y.s + off, y.e + off, y.w from (
        select private.jms(z -> 0) s, private.jms(z -> 1) e, z ->> 2 w from (select z from jsonb_array_elements(p_spans) z limit 3000) q where jsonb_typeof(q.z) = 'array' and jsonb_array_length(case when jsonb_typeof(q.z) = 'array' then q.z else '[]' end) = 3) y
      where y.s is not null and y.e is not null and y.w in ('f', 'h', 'w') and y.e > y.s and y.s >= cl - interval '7 days' and y.e <= cl + interval '2 seconds'
        and not exists (select 1 from private.app_front o where o.kid = k and o.app = p_app and o.s = y.s + off and o.e = y.e + off and o.kind = y.w)
      returning e)
    select array_agg(distinct private.hub_day(ins.e)) into days2 from ins;
  end if;
  for x in select distinct u from unnest(coalesce(days, '{}') || coalesce(days2, '{}') || d) u loop if x <= d then perform private.recount_time(k, x); end if; end loop;
end $function$;

-- What the daily chart draws. Bars are the minutes that count, so a bar breaks where he left the page; the fourth item per boy is the time off the page.
create or replace function private.day_timeline(p_day date default private.hub_day(now()))
returns table(day date, as_of text, d jsonb, goals jsonb, offpage jsonb, classes jsonb)
language sql stable security definer set search_path to '' as $function$
  with kids(kid) as (values ('eric'), ('ellis')),
  sv as materialized (select s.kid, s.app, s.data, s.updated_at from public.app_saves s where s.kid in ('eric', 'ellis')),
  seg as materialized (select k.kid, x.app, x.s, x.e from kids k cross join lateral private.work_segments(k.kid, p_day) x),
  pcs as materialized (select k.kid, x.* from kids k cross join lateral private.work_pieces(k.kid, p_day) x),
  m0 as (select seg.kid, seg.app, range_agg(tstzrange(seg.s, seg.e)) m from seg group by seg.kid, seg.app),
  mk as (select pcs.*, case when pcs.kind like 'sprint%' then 1 when pcs.kind like 'plan%' then 2 when pcs.kind = 'fix' then 3 when pcs.kind like 'checkpoint%' then 5 when pcs.kind like 'daily%' then 6 when pcs.kind like 'mixed%' then 7 when pcs.kind like 'weekly%' then 8 else 4 end o,
      case when pcs.kind like 'sprint%' then 'AMC contest set' when pcs.kind like 'plan%' then 'AMC topic of the day' when pcs.kind = 'fix' then 'Fixing mistakes' when pcs.kind = 'checkpoint2' then 'AMC round 2 tests' when pcs.kind like 'checkpoint%' then 'AMC checkpoints' when pcs.kind like 'daily%' then 'AMC daily exam' when pcs.kind like 'mixed%' then 'AMC mixed set' when pcs.kind like 'weekly%' then 'AMC weekly test' else 'AMC practice' end
      || case when pcs.kind in ('sprint2', 'plan2') then ' 2' else '' end l,
      lag(pcs.b) over (partition by pcs.kid order by pcs.b) pb from pcs where pcs.app = 'amc'),
  sc0 as (select mk.kid, mk.l, sum(mk.ok) || ' of ' || sum(mk.n) sc from mk where mk.n > 0 group by mk.kid, mk.l),
  -- each minute of AMC goes to the part it was spent on; the up to 60 s before a problem goes with that problem
  amc as (select mk.kid, mk.o, mk.l, range_agg(z) m from mk join m0 on m0.kid = mk.kid and m0.app = 'amc',
      unnest(m0.m * tstzmultirange(tstzrange(case when mk.pb < mk.a and mk.a - mk.pb <= interval '60 seconds' then mk.pb else mk.a end, mk.b))) z group by mk.kid, mk.o, mk.l),
  rest as (select m0.kid, m0.m - coalesce((select range_agg(y) from amc, unnest(amc.m) y where amc.kid = m0.kid), '{}') m from m0 where m0.app = 'amc'),
  rows0 as (
    select amc.kid, 1 g, amc.o, amc.l, amc.m, false est, coalesce((select sc0.sc from sc0 where sc0.kid = amc.kid and sc0.l = amc.l), '') sc from amc
    union all select rest.kid, 1, 9, 'Reading and reviewing', rest.m, false, '' from rest where private.mr_secs(rest.m) >= 60
    union all select m0.kid, 1, 10, 'AMC practice test', m0.m, false, coalesce((select string_agg((v ->> 'score') || ' of ' || (v ->> 'total'), ', ' order by (v ->> 'finishedAt')::numeric) from sv, jsonb_each(case when jsonb_typeof(sv.data -> (sv.kid || '_mock') -> 'tests') = 'object' then sv.data -> (sv.kid || '_mock') -> 'tests' else '{}' end) z(k, v) where sv.kid = m0.kid and sv.app = 'mock' and v ? 'finishedAt' and private.hub_day(private.jms(v -> 'finishedAt')) = p_day), '') from m0 where m0.app = 'mock'
    union all select m0.kid, 2, case m0.app when 'grammar' then 2 when 'reading' then 3 when 'review' then 4 when 'fencing' then 7 else 5 end, case m0.app when 'grammar' then 'Grammar' when 'reading' then 'Reading' when 'review' then 'Look Back' when 'fencing' then 'Fencing app' when 'bio' then 'Biology' when 'chem' then 'Chemistry' when 'prealg' then 'Pre-algebra' when 'quest' then 'Science quest' when 'chinese' then 'Panda Chinese' when 'brain' then 'Brain Park' when 'space' then 'Space Quest' else initcap(m0.app) end, m0.m, false,
      coalesce(case m0.app
        when 'grammar' then (select string_agg(case when v ->> 'done' = 'true' then (v ->> 'first') || ' of 10' else 'not finished' end, ', ' order by y) from sv, unnest(array['', '#2']) y, lateral (select sv.data -> (sv.kid || '_grammar') -> 'days' -> (p_day::text || y) v) q where sv.kid = m0.kid and sv.app = 'grammar' and v ? 't0')
        when 'reading' then (select string_agg(case when v ->> 'stage' = 'done' then (v ->> 'first') || ' of 5' else 'not finished' end, ', ' order by y) from sv, unnest(array['', '#2']) y, lateral (select sv.data -> (sv.kid || '_reading') -> 'days' -> (p_day::text || y) v) q where sv.kid = m0.kid and sv.app = 'reading' and v ? 'rs')
        when 'review' then (select sum((x ->> 'ok')::int) || ' of ' || count(*) from sv, jsonb_array_elements(case when jsonb_typeof(sv.data -> (sv.kid || '_review_progress') -> 'log') = 'array' then sv.data -> (sv.kid || '_review_progress') -> 'log' else '[]' end) x where sv.kid = m0.kid and sv.app = 'review' and x ->> 'd' = p_day::text and x ->> 'first' = '1')
        when 'fencing' then (select count(*) || case when count(*) = 1 then ' duel won' else ' duels won' end from sv, jsonb_array_elements(case when jsonb_typeof(sv.data -> 'ellis_perfLog') = 'array' then sv.data -> 'ellis_perfLog' else '[]' end) y where sv.kid = m0.kid and sv.app = 'fencing' and y ->> 'type' = 'duel' and y ->> 'won' = 'true' and private.hub_day(private.jms(y -> 'ts')) = p_day)
        else (select correct || ' of ' || attempts from public.learn_days ld where ld.kid = m0.kid and ld.app = m0.app and ld.date = p_day) end, '') from m0 where m0.app not in ('amc', 'mock')
    union all select j.kid, 2, 1, 'Journal', tstzmultirange(tstzrange(j.created_at - make_interval(secs => coalesce((j.process ->> 'active_min')::float8, 0) * 60), j.created_at, '[]')), true, j.words || ' words' from public.journal j where j.kid in ('eric', 'ellis') and private.hub_day(j.created_at) = p_day
    union all select w.kid, 2, 6, 'Weekly exam', tstzmultirange(tstzrange(w.started_at, w.finished_at)), false, w.score || ' of ' || w.total from public.weekly_exams w where w.kid in ('eric', 'ellis') and w.finished_at is not null and w.finished_at > w.started_at and private.hub_day(w.finished_at) = p_day),
  z as (select r.kid, r.g, r.o, r.l, max(r.sc) sc, bool_or(r.est) est, range_agg(y) m from rows0 r, unnest(r.m) y group by r.kid, r.g, r.o, r.l),
  -- bars less than 20 s apart are drawn as one; every longer break shows
  j as (select z.*, tstzrange(lower(y), upper(y) - interval '20 seconds') y from z, unnest((select range_agg(tstzrange(lower(q), upper(q) + interval '20 seconds')) from unnest(z.m) q)) y where z.est or upper(y) - lower(y) >= interval '30 seconds'),
  mn as (select j.kid, j.g, j.o, j.l, j.sc, j.est, extract(epoch from (lower(j.y) at time zone 'America/Los_Angeles') - p_day::timestamp) / 60 a, extract(epoch from (upper(j.y) at time zone 'America/Los_Angeles') - p_day::timestamp) / 60 b from j),
  rw as (select mn.kid, mn.g, mn.o, mn.l, coalesce(max(mn.sc), '') sc, min(mn.a) st, jsonb_agg(jsonb_build_array(round(mn.a, 1), round(mn.b, 1), mn.est::int) order by mn.a) sp from mn group by mn.kid, mn.g, mn.o, mn.l),
  -- time off the page between his first and last counted minute: in the middle of a problem, or with the app left open
  lim as (select seg.kid, min(seg.s) a, max(seg.e) b from seg where seg.e - seg.s >= interval '10 seconds' group by seg.kid),
  h0 as (select pcs.kid, y from pcs, unnest(pcs.hole) y
    union all select i.kid, tstzrange(i.started_at, i.started_at + i.secs * interval '1 second') from public.app_idle i where i.kid in ('eric', 'ellis') and i.kind = 'away' and i.app <> 'hub' and i.date = p_day
    union all select f.kid, tstzrange(f.s, f.e) from private.app_front f where f.kid in ('eric', 'ellis') and f.kind <> 'f' and private.hub_day(f.e) = p_day),
  h1 as (select h0.kid, range_agg(h0.y) m from h0 where not isempty(h0.y) group by h0.kid),
  h2 as (select h1.kid, h1.m * tstzmultirange(tstzrange(lim.a, lim.b)) - coalesce((select range_agg(tstzrange(seg.s, seg.e)) from seg where seg.kid = h1.kid), '{}') - coalesce((select range_agg(y) from rows0 r, unnest(r.m) y where r.kid = h1.kid and r.l in ('Journal', 'Weekly exam')), '{}') m from h1 join lim on lim.kid = h1.kid),
  hs as (select h2.kid, jsonb_agg(jsonb_build_array(round((extract(epoch from (lower(y) at time zone 'America/Los_Angeles') - p_day::timestamp) / 60)::numeric, 1), round((extract(epoch from (upper(y) at time zone 'America/Los_Angeles') - p_day::timestamp) / 60)::numeric, 1), 0) order by lower(y)) sp, count(*) c, round(sum(extract(epoch from upper(y) - lower(y))) / 60) mins from h2, unnest(h2.m) y where upper(y) - lower(y) >= interval '5 seconds' group by h2.kid)
  select p_day, to_char(now() at time zone 'America/Los_Angeles', 'HH12:MI AM'),
    (select jsonb_agg(jsonb_build_array(initcap(k.kid), coalesce((select jsonb_agg(jsonb_build_array(rw.l, rw.sc, rw.sp) order by rw.o, rw.st) from rw where rw.kid = k.kid and rw.g = 1), '[]'), coalesce((select jsonb_agg(jsonb_build_array(rw.l, rw.sc, rw.sp) order by rw.o, rw.st) from rw where rw.kid = k.kid and rw.g = 2), '[]'), coalesce((select hs.sp from hs where hs.kid = k.kid), '[]')) order by k.kid desc) from kids k),
    (select jsonb_object_agg(initcap(k.kid), jsonb_build_array(coalesce((select round(t.secs / 60.0) from public.app_time t where t.kid = k.kid and t.date = p_day and t.app = 'amc'), 0), case when k.kid = 'eric' then 90 when p_day = date '2026-12-27' then 120 else 60 end)) from kids k),
    (select jsonb_object_agg(initcap(hs.kid), jsonb_build_array(hs.c, hs.mins)) from hs),
    (select jsonb_agg(jsonb_build_array(f.kid, f.kind, f.minutes)) from public.fencing_classes f where f.date = p_day) $function$;
revoke all on function private.day_timeline(date) from public, anon, authenticated;
