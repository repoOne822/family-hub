-- 👀 Watched checks (Dec 27, 2026, "Both"): 10 questions, 20 minutes, two topics, once a week. A parent opens each one for a boy and sits beside him.
-- Built on the sealed practice test (20261228_sealed_test.sql): same page, same tables, same rule that a boy's browser never gets a key. New here:
--   private.sealed_tests says what each test is (a full practice test or a check), how long it is and the day it is meant for.
--   A check that was opened must be started within an hour, so it can't be left open for later without a parent.
--   4 of 5 right in a topic opens that topic's harder problems in the AMC app (public.sealed_list → passed).
-- No points are paid for a check. This public file holds NO question or answer: they are loaded straight into private.sealed_items.
create table if not exists private.sealed_tests (
  test text primary key, kind text not null check (kind in ('test','check')), minutes int not null check (minutes between 5 and 90), day date, retired boolean not null default false);
alter table private.sealed_tests enable row level security;
revoke all on private.sealed_tests from public, anon, authenticated;
insert into private.sealed_tests (test, kind, minutes, day, retired) values
  ('dec27b', 'test', 40, '2026-12-27', true), -- taken on paper, so the hub no longer offers it
  ('chk1231', 'check', 20, '2026-12-31', false), ('chk0107', 'check', 20, '2027-01-07', false), ('chk0114', 'check', 20, '2027-01-14', false)
on conflict (test) do nothing;
delete from private.sealed_runs u using private.sealed_tests t where t.test = u.test and t.retired and u.started_at is null; -- a retired test that was opened but never started

create or replace function private.sealed_len(p_test text) returns interval language sql stable security definer set search_path to '' as $$
  select make_interval(mins => coalesce((select minutes from private.sealed_tests where test = p_test), 40)) $$;

create or replace function private.sealed_close(p_kid text, p_test text, p_reason text) returns void language plpgsql security definer set search_path to '' as $$
declare r private.sealed_runs;
begin
  select * into r from private.sealed_runs where kid = p_kid and test = p_test for update;
  if r.started_at is null or r.finished_at is not null then return; end if;
  update private.sealed_runs u set finished_at = least(now(), r.started_at + private.sealed_len(p_test)), reason = p_reason, score = x.score, total = x.total, by_topic = x.by_topic, weak = x.weak, todo = x.todo,
    fix_done = (x.todo = '[]'::jsonb), fix_done_at = case when x.todo = '[]'::jsonb then now() end
  from (with g as (select i.idx, i.t, r.ans ->> i.idx::text as mine, coalesce(r.ans ->> i.idx::text = i.a, false) as ok, coalesce((r.view ->> i.idx::text)::numeric, 0) >= 20000 as seen
          from private.sealed_items i where i.test = p_test and i.kid = p_kid),
        b as (select t, count(*) n, count(*) filter (where ok) r, count(*) filter (where mine is not null or seen) n2 from g group by t)
      select (select count(*) filter (where ok) from g)::int score, (select count(*) from g)::int total,
        (select jsonb_object_agg(t, jsonb_build_object('n', n, 'r', b.r)) from b) by_topic,
        (select coalesce(jsonb_agg(t order by b.r::numeric / n2, t), '[]') from b where n2 > 0 and b.r::numeric / n2 < 0.5) weak,
        (select coalesce(jsonb_agg(idx order by idx) filter (where not ok and (mine is not null or seen)), '[]') from g) todo) x
  where u.kid = p_kid and u.test = p_test;
end $$;

-- the run a boy is on now: the newest one opened (a check not started within an hour of opening is closed again), or the one asked for.
-- Hands it in by itself once the time (plus 20 s for a slow connection) is over.
drop function if exists private.sealed_cur(text);
create or replace function private.sealed_cur(p_kid text, p_test text default null) returns private.sealed_runs language plpgsql security definer set search_path to '' as $$
declare r private.sealed_runs;
begin
  select u.* into r from private.sealed_runs u left join private.sealed_tests t on t.test = u.test
    where u.kid = p_kid and case when p_test is not null then u.test = p_test else not (coalesce(t.kind, 'test') = 'check' and u.started_at is null and u.opened_at < now() - interval '1 hour') end
    order by u.opened_at desc limit 1;
  if r.started_at is not null and r.finished_at is null and now() > r.started_at + private.sealed_len(r.test) + interval '20 seconds' then
    perform private.sealed_close(r.kid, r.test, 'time');
    select * into r from private.sealed_runs where kid = p_kid and test = r.test;
  end if;
  return r;
end $$;

drop function if exists public.sealed_page(text);
create or replace function public.sealed_page(p_kid text default null, p_test text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare me text := private.my_kid(); fam boolean := private.is_family(); k text; r private.sealed_runs; tt private.sealed_tests; o jsonb;
begin
  if me is null and not fam then raise exception 'not allowed'; end if;
  k := case when fam then p_kid else me end;
  r := private.sealed_cur(k, case when fam then p_test end);
  if r.kid is null then return jsonb_build_object('state', 'none', 'parent', fam); end if;
  select * into tt from private.sealed_tests where test = r.test;
  o := jsonb_build_object('parent', fam, 'kid', k, 'kind', tt.kind, 'test', r.test, 'full', k = 'ellis' and tt.kind = 'test', 'minutes', tt.minutes, 'total', (select count(*) from private.sealed_items where test = r.test and kid = k),
    'state', case when r.started_at is null then 'ready' when r.finished_at is null then 'run' when not r.fix_done then 'fix' else 'done' end);
  if r.started_at is null then return o; end if;
  o := o || jsonb_build_object('started_at', r.started_at, 'left_ms', greatest(0, round(extract(epoch from r.started_at + private.sealed_len(r.test) - now()) * 1000)));
  if r.finished_at is null then
    if fam then return o || jsonb_build_object('answered', (select count(*) from jsonb_object_keys(r.ans)), 'away', r.away); end if;
    return o || jsonb_build_object('ans', r.ans, 'view', r.view, 'first', r.first, 'chg', r.chg,
      'items', (select jsonb_agg(jsonb_build_object('q', q, 'c', c, 'fig', fig) order by idx) from private.sealed_items where test = r.test and kid = k));
  end if;
  o := o || jsonb_build_object('score', r.score, 'reason', r.reason, 'used_ms', round(extract(epoch from r.finished_at - r.started_at) * 1000), 'by_topic', r.by_topic);
  if fam then return o || jsonb_build_object('away', r.away, 'items', (select jsonb_agg(jsonb_build_object('t', t, 'q', q, 'c', c, 'fig', fig, 'a', a, 's', s, 'mine', r.ans ->> idx::text, 'view', r.view -> idx::text,
      'first', r.first -> idx::text, 'chg', r.chg -> idx::text, 'fix', r.fix -> idx::text) order by idx) from private.sealed_items where test = r.test and kid = k)); end if;
  if not r.fix_done then return o || jsonb_build_object('fix', (select jsonb_agg(jsonb_build_object('idx', i.idx, 'q', i.q, 'c', i.c, 'fig', i.fig, 'mine', r.ans ->> i.idx::text, 'done', coalesce((f ->> 'done')::boolean, false),
      'reason', f ->> 'reason', 'tried', coalesce(f -> 'tried', '[]'), 'tries', coalesce((f ->> 'tries')::int, 0), 'found', coalesce((f ->> 'found')::boolean, false),
      'wait_ms', case when f ? 'at' then greatest(0, round(30000 - (extract(epoch from now()) * 1000 - (f ->> 'at')::numeric))) else 30000 end, 'hint', case when f ? 'reason' then i.h end) order by i.idx)
      from private.sealed_items i cross join lateral (select coalesce(r.fix -> i.idx::text, '{}'::jsonb) f) x where i.test = r.test and i.kid = k and r.todo @> to_jsonb(i.idx))); end if;
  return o || jsonb_build_object('marks', (select jsonb_agg(jsonb_build_object('t', t, 'm', case when r.ans ? idx::text then (r.ans ->> idx::text = a) end) order by idx) from private.sealed_items where test = r.test and kid = k));
end $$;

-- short status for the hub (the lock, the parents' card, the charts). No question or answer in it.
create or replace function public.sealed_list() returns jsonb language plpgsql security definer set search_path to '' as $$
declare me text := private.my_kid(); fam boolean := private.is_family(); o jsonb := '[]'; k text; r private.sealed_runs; x jsonb;
begin
  if me is null and not fam then return o; end if;
  for k in select distinct kid from private.sealed_items where fam or kid = me order by 1 loop
    r := private.sealed_cur(k);
    if r.kid is null and not fam then continue; end if;
    x := jsonb_build_object('kid', k, 'open', r.kid is not null,
      -- topics where he had at least 4 of 5 right in a check
      'passed', (select coalesce(jsonb_agg(distinct b.key), '[]') from private.sealed_runs u join private.sealed_tests t on t.test = u.test and t.kind = 'check' cross join lateral jsonb_each(u.by_topic) b
        where u.kid = k and u.finished_at is not null and (b.value ->> 'r')::int * 5 >= (b.value ->> 'n')::int * 4));
    if r.kid is not null then
      x := x || jsonb_build_object('test', r.test, 'opened_at', r.opened_at, 'started_at', r.started_at, 'done', r.finished_at is not null, 'fix_done', r.fix_done, 'score', r.score, 'total', r.total,
        'used_ms', round(extract(epoch from r.finished_at - r.started_at) * 1000), 'reason', r.reason, 'by_topic', r.by_topic, 'weak', r.weak, 'answered', case when r.started_at is not null then (select count(*) from jsonb_object_keys(r.ans)) end)
        || coalesce((select jsonb_build_object('kind', t.kind, 'minutes', t.minutes) from private.sealed_tests t where t.test = r.test), '{"kind":"test","minutes":40}')
        || case when fam then jsonb_build_object('away_n', jsonb_array_length(r.away), 'away_s', (select coalesce(sum((e ->> 's')::numeric), 0) from jsonb_array_elements(r.away) e)) else '{}'::jsonb end;
    end if;
    if fam then x := x || jsonb_build_object('checks', (select coalesce(jsonb_agg(jsonb_build_object('test', t.test, 'day', t.day, 'minutes', t.minutes,
        'topics', (select jsonb_agg(g.t order by g.i) from (select i.t, min(i.idx) i from private.sealed_items i where i.test = t.test and i.kid = k group by i.t) g),
        'state', case when u.kid is null or (u.started_at is null and u.opened_at < now() - interval '1 hour') then 'closed' when u.started_at is null then 'open' when u.finished_at is null then 'run' when not u.fix_done then 'fix' else 'done' end,
        'started_at', u.started_at, 'score', u.score, 'total', u.total, 'by_topic', u.by_topic, 'away_n', jsonb_array_length(u.away),
        'away_s', (select coalesce(sum((e ->> 's')::numeric), 0) from jsonb_array_elements(u.away) e)) order by t.day), '[]')
      from private.sealed_tests t left join private.sealed_runs u on u.test = t.test and u.kid = k
      where t.kind = 'check' and not t.retired and exists (select 1 from private.sealed_items i where i.test = t.test and i.kid = k))); end if;
    o := o || jsonb_build_array(x);
  end loop;
  return o;
end $$;

-- a parent opens one test for one boy (or takes it back before he starts). One at a time.
drop function if exists public.sealed_open(text, boolean);
create or replace function public.sealed_open(p_kid text, p_on boolean default true, p_test text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare tt text; r private.sealed_runs;
begin
  if not private.is_family() then raise exception 'parents only'; end if;
  select t.test into tt from private.sealed_tests t where t.test = coalesce(p_test, t.test) and (p_test is not null or t.kind = 'test') and (not t.retired or not p_on)
    and exists (select 1 from private.sealed_items i where i.test = t.test and i.kid = p_kid) order by t.day desc limit 1;
  if tt is null then raise exception 'no test for this child'; end if;
  if p_on then
    r := private.sealed_cur(p_kid); -- closes one whose time is up
    if exists (select 1 from private.sealed_runs u where u.kid = p_kid and u.test <> tt and u.started_at is not null and not u.fix_done) then raise exception 'He is still working on the one before. Let him finish it first.'; end if;
    delete from private.sealed_runs u where u.kid = p_kid and u.test <> tt and u.started_at is null; -- only one open at a time
    insert into private.sealed_runs (kid, test, opened_by) values (p_kid, tt, auth.jwt() ->> 'email')
      on conflict (kid, test) do update set opened_at = now(), opened_by = excluded.opened_by where private.sealed_runs.started_at is null;
  else
    select * into r from private.sealed_runs where kid = p_kid and test = tt for update;
    if r.started_at is not null then raise exception 'He has already started this one.'; end if;
    delete from private.sealed_runs where kid = p_kid and test = tt and started_at is null;
  end if;
  return public.sealed_list();
end $$;

create or replace function public.sealed_start() returns jsonb language plpgsql security definer set search_path to '' as $$
declare k text := private.my_kid(); r private.sealed_runs;
begin
  if k is null then raise exception 'not a kid account'; end if;
  r := private.sealed_cur(k); if r.kid is null or r.finished_at is not null then raise exception 'not open'; end if; -- nothing open, or a check opened more than an hour ago
  update private.sealed_runs set started_at = now(), last_seen = now() where kid = k and test = r.test and started_at is null;
  return public.sealed_page();
end $$;

create or replace function public.sealed_save(p jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare k text := private.my_kid(); r private.sealed_runs;
begin
  if k is null then raise exception 'not a kid account'; end if;
  r := private.sealed_cur(k); if r.kid is null or r.started_at is null then raise exception 'not started'; end if;
  if r.finished_at is not null then return jsonb_build_object('over', true); end if;
  select * into r from private.sealed_runs where kid = k and test = r.test for update;
  if r.finished_at is not null then return jsonb_build_object('over', true); end if;
  perform private.sealed_put(r, p);
  return jsonb_build_object('left_ms', greatest(0, round(extract(epoch from r.started_at + private.sealed_len(r.test) - now()) * 1000)));
end $$;

create or replace function public.sealed_finish(p jsonb default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare k text := private.my_kid(); r private.sealed_runs; early boolean;
begin
  if k is null then raise exception 'not a kid account'; end if;
  r := private.sealed_cur(k); if r.kid is null or r.started_at is null then raise exception 'not started'; end if;
  if r.finished_at is null then
    select * into r from private.sealed_runs where kid = k and test = r.test for update;
    if p is not null then perform private.sealed_put(r, p); select * into r from private.sealed_runs where kid = k and test = r.test; end if;
    early := now() < r.started_at + private.sealed_len(r.test) - interval '5 seconds';
    if early and k = 'ellis' and exists (select 1 from private.sealed_tests t where t.test = r.test and t.kind = 'test') then raise exception 'full time'; end if;
    if early and exists (select 1 from private.sealed_items i where i.test = r.test and i.kid = k and coalesce((r.view ->> i.idx::text)::numeric, 0) < 20000) then raise exception 'look at every question first'; end if;
    perform private.sealed_close(k, r.test, case when early then 'handed-in' else 'time' end);
  end if;
  return public.sealed_page();
end $$;

revoke all on function private.sealed_len(text), private.sealed_cur(text, text), private.sealed_close(text, text, text) from public, anon, authenticated;
revoke all on function public.sealed_page(text, text), public.sealed_list(), public.sealed_open(text, boolean, text), public.sealed_start(), public.sealed_save(jsonb), public.sealed_finish(jsonb) from public, anon;
grant execute on function public.sealed_page(text, text), public.sealed_list(), public.sealed_open(text, boolean, text), public.sealed_start(), public.sealed_save(jsonb), public.sealed_finish(jsonb) to authenticated;
notify pgrst, 'reload schema';
