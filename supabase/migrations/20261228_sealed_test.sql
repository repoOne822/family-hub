-- 🔐 Practice test with the answers kept on the server (Dec 27, 2026: "Regen the test for both boys").
-- The older practice tests load questions, answers, hints and solutions into the browser (mock/data.js). For this one a boy's browser gets
-- only the questions, only after he starts, and only after a parent has opened the test for him. Grading, hints and the
-- fix-your-mistakes check run here. This public file holds NO question or answer: the content is loaded straight into private.sealed_items.
-- What it can't stop: a second device or tab. So time away from the page is logged for parents, and the paper version with a parent there counts.
create table if not exists private.sealed_items (
  test text not null, kid text not null, idx int not null check (idx between 0 and 24), t text not null, q text not null, c jsonb not null,
  fig text, a text not null check (a in ('A','B','C','D','E')), h text not null, s text not null, primary key (test, kid, idx));
create table if not exists private.sealed_runs (
  kid text not null, test text not null, opened_at timestamptz not null default now(), opened_by text, started_at timestamptz, last_seen timestamptz,
  finished_at timestamptz, reason text, ans jsonb not null default '{}', view jsonb not null default '{}', first jsonb not null default '{}', chg jsonb not null default '{}',
  away jsonb not null default '[]', score int, total int, by_topic jsonb, weak jsonb, todo jsonb not null default '[]', fix jsonb not null default '{}',
  fix_done boolean not null default false, fix_done_at timestamptz, primary key (kid, test));
alter table private.sealed_items enable row level security;
alter table private.sealed_runs enable row level security;
revoke all on private.sealed_items, private.sealed_runs from public, anon, authenticated;

-- grade and close a run
create or replace function private.sealed_close(p_kid text, p_test text, p_reason text) returns void language plpgsql security definer set search_path to '' as $$
declare r private.sealed_runs;
begin
  select * into r from private.sealed_runs where kid = p_kid and test = p_test for update;
  if r.started_at is null or r.finished_at is not null then return; end if;
  update private.sealed_runs u set finished_at = least(now(), r.started_at + interval '40 minutes'), reason = p_reason, score = x.score, total = x.total, by_topic = x.by_topic, weak = x.weak, todo = x.todo,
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

-- a boy's newest opened test; hands it in by itself once the 40 minutes (plus 20 s for a slow connection) are over
create or replace function private.sealed_cur(p_kid text) returns private.sealed_runs language plpgsql security definer set search_path to '' as $$
declare r private.sealed_runs;
begin
  select * into r from private.sealed_runs where kid = p_kid order by opened_at desc limit 1;
  if r.started_at is not null and r.finished_at is null and now() > r.started_at + interval '40 minutes 20 seconds' then
    perform private.sealed_close(r.kid, r.test, 'time');
    select * into r from private.sealed_runs where kid = p_kid and test = r.test;
  end if;
  return r;
end $$;

-- keep only what can be true: question numbers 0-24, letters A-E, no more seconds than have passed
create or replace function private.sealed_nums(p jsonb, p_max numeric) returns jsonb language sql immutable set search_path to '' as $$
  select coalesce(jsonb_object_agg(key, least(greatest(value::text::numeric, 0), p_max)), '{}') from jsonb_each(case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end)
  where key ~ '^([0-9]|1[0-9]|2[0-4])$' and jsonb_typeof(value) = 'number' $$;
create or replace function private.sealed_put(r private.sealed_runs, p jsonb) returns void language plpgsql security definer set search_path to '' as $$
declare ms numeric := extract(epoch from now() - r.started_at) * 1000; gap numeric := extract(epoch from now() - coalesce(r.last_seen, r.started_at)); aw jsonb := r.away;
begin
  if gap > 45 then aw := aw || jsonb_build_array(jsonb_build_object('at', round(ms - gap * 1000), 's', round(gap), 'k', 'closed')); end if;
  aw := aw || coalesce((select jsonb_agg(jsonb_build_object('at', round((e ->> 'at')::numeric), 's', round(least((e ->> 's')::numeric, 2400)), 'k', case when e ->> 'k' = 'hidden' then 'hidden' else 'window' end))
    from jsonb_array_elements(case when jsonb_typeof(p -> 'away') = 'array' then p -> 'away' else '[]'::jsonb end) e
    where jsonb_typeof(e -> 'at') = 'number' and jsonb_typeof(e -> 's') = 'number' and not exists (select 1 from jsonb_array_elements(r.away) o where o ->> 'at' = round((e ->> 'at')::numeric)::text and o ->> 'k' <> 'closed')), '[]');
  update private.sealed_runs u set last_seen = now(), away = case when jsonb_array_length(aw) > 400 then r.away else aw end,
    ans = case when jsonb_typeof(p -> 'ans') = 'object' then (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each(p -> 'ans') where key ~ '^([0-9]|1[0-9]|2[0-4])$' and value #>> '{}' in ('A','B','C','D','E')) else u.ans end,
    view = case when p ? 'view' then private.sealed_nums(p -> 'view', ms) else u.view end, first = case when p ? 'first' then private.sealed_nums(p -> 'first', ms) else u.first end,
    chg = case when p ? 'chg' then private.sealed_nums(p -> 'chg', 999) else u.chg end
  where u.kid = r.kid and u.test = r.test and u.finished_at is null;
end $$;

-- what the page may show. A boy: his own test only, never a key or a solution, and a hint only on a problem he missed after he says what went wrong.
create or replace function public.sealed_page(p_kid text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare me text := private.my_kid(); fam boolean := private.is_family(); k text; r private.sealed_runs; o jsonb;
begin
  if me is null and not fam then raise exception 'not allowed'; end if;
  k := case when fam then p_kid else me end;
  r := private.sealed_cur(k);
  if r.kid is null then return jsonb_build_object('state', 'none', 'parent', fam); end if;
  o := jsonb_build_object('parent', fam, 'kid', k, 'full', k = 'ellis', 'minutes', 40, 'total', (select count(*) from private.sealed_items where test = r.test and kid = k),
    'state', case when r.started_at is null then 'ready' when r.finished_at is null then 'run' when not r.fix_done then 'fix' else 'done' end);
  if r.started_at is null then return o; end if;
  o := o || jsonb_build_object('started_at', r.started_at, 'left_ms', greatest(0, round(extract(epoch from r.started_at + interval '40 minutes' - now()) * 1000)));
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
declare me text := private.my_kid(); fam boolean := private.is_family(); o jsonb := '[]'; k text; r private.sealed_runs;
begin
  if me is null and not fam then return o; end if;
  for k in select distinct kid from private.sealed_items where fam or kid = me order by 1 loop
    r := private.sealed_cur(k);
    if r.kid is null then if fam then o := o || jsonb_build_array(jsonb_build_object('kid', k, 'open', false)); end if; continue; end if;
    o := o || jsonb_build_array(jsonb_build_object('kid', k, 'open', true, 'opened_at', r.opened_at, 'started_at', r.started_at, 'done', r.finished_at is not null, 'fix_done', r.fix_done, 'score', r.score, 'total', r.total,
      'used_ms', round(extract(epoch from r.finished_at - r.started_at) * 1000), 'reason', r.reason, 'by_topic', r.by_topic, 'weak', r.weak, 'answered', case when r.started_at is not null then (select count(*) from jsonb_object_keys(r.ans)) end)
      || case when fam then jsonb_build_object('away_n', jsonb_array_length(r.away), 'away_s', (select coalesce(sum((e ->> 's')::numeric), 0) from jsonb_array_elements(r.away) e)) else '{}'::jsonb end);
  end loop;
  return o;
end $$;

create or replace function public.sealed_open(p_kid text, p_on boolean default true) returns jsonb language plpgsql security definer set search_path to '' as $$
declare tt text; r private.sealed_runs;
begin
  if not private.is_family() then raise exception 'parents only'; end if;
  select max(test) into tt from private.sealed_items where kid = p_kid; if tt is null then raise exception 'no test for this child'; end if;
  if p_on then insert into private.sealed_runs (kid, test, opened_by) values (p_kid, tt, auth.jwt() ->> 'email') on conflict do nothing;
  else
    select * into r from private.sealed_runs where kid = p_kid and test = tt for update;
    if r.started_at is not null then raise exception 'He has already started this test.'; end if;
    delete from private.sealed_runs where kid = p_kid and test = tt and started_at is null;
  end if;
  return public.sealed_list();
end $$;

create or replace function public.sealed_start() returns jsonb language plpgsql security definer set search_path to '' as $$
declare k text := private.my_kid(); r private.sealed_runs;
begin
  if k is null then raise exception 'not a kid account'; end if;
  r := private.sealed_cur(k); if r.kid is null then raise exception 'not open'; end if;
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
  return jsonb_build_object('left_ms', greatest(0, round(extract(epoch from r.started_at + interval '40 minutes' - now()) * 1000)));
end $$;

create or replace function public.sealed_finish(p jsonb default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare k text := private.my_kid(); r private.sealed_runs; early boolean;
begin
  if k is null then raise exception 'not a kid account'; end if;
  r := private.sealed_cur(k); if r.kid is null or r.started_at is null then raise exception 'not started'; end if;
  if r.finished_at is null then
    select * into r from private.sealed_runs where kid = k and test = r.test for update;
    if p is not null then perform private.sealed_put(r, p); select * into r from private.sealed_runs where kid = k and test = r.test; end if;
    early := now() < r.started_at + interval '39 minutes 55 seconds';
    if early and k = 'ellis' then raise exception 'full time'; end if;
    if early and exists (select 1 from private.sealed_items i where i.test = r.test and i.kid = k and coalesce((r.view ->> i.idx::text)::numeric, 0) < 20000) then raise exception 'look at every question first'; end if;
    perform private.sealed_close(k, r.test, case when early then 'handed-in' else 'time' end);
  end if;
  return public.sealed_page();
end $$;

-- 🔧 fix your mistakes, one step at a time: reason → hint → answer (two tries, 30 s to think) → one sentence. The right answer is never sent.
create or replace function public.sealed_fix(p_idx int, p jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare k text := private.my_kid(); r private.sealed_runs; f jsonb; ky text; x text; ms numeric := round(extract(epoch from clock_timestamp()) * 1000);
begin
  if k is null then raise exception 'not a kid account'; end if;
  r := private.sealed_cur(k); if r.finished_at is null or r.fix_done then raise exception 'nothing to fix'; end if;
  select * into r from private.sealed_runs where kid = k and test = r.test for update;
  if not r.todo @> to_jsonb(p_idx) then raise exception 'not on your list'; end if;
  f := coalesce(r.fix -> p_idx::text, '{}'::jsonb); if coalesce((f ->> 'done')::boolean, false) then return public.sealed_page(); end if;
  if p ? 'reason' and not f ? 'reason' then
    if p ->> 'reason' not in ('misread','slip','method','rushed','time') then raise exception 'bad reason'; end if;
    f := jsonb_build_object('reason', p ->> 'reason', 'at', ms, 'tries', 0, 'tried', case when r.ans ? p_idx::text then jsonb_build_array(r.ans -> p_idx::text) else '[]'::jsonb end);
  elsif p ? 'ans' and f ? 'reason' and not f ? 'found' and (f ->> 'tries')::int < 2 then
    x := p ->> 'ans'; if x not in ('A','B','C','D','E') or f -> 'tried' ? x then raise exception 'pick another'; end if;
    if ms - (f ->> 'at')::numeric < 28000 then raise exception 'too soon'; end if;
    select a into ky from private.sealed_items where test = r.test and kid = k and idx = p_idx;
    f := f || jsonb_build_object('tried', (f -> 'tried') || to_jsonb(x), 'at', ms) || case when x = ky then '{"found":true}'::jsonb else jsonb_build_object('tries', (f ->> 'tries')::int + 1) end;
  elsif p ? 'note' and coalesce((f ->> 'found')::boolean, false) then
    if (select count(*) from regexp_matches(p ->> 'note', '[A-Za-z一-龥'']+', 'g')) < 6 then raise exception 'write at least 6 words'; end if;
    f := f || jsonb_build_object('note', left(trim(p ->> 'note'), 500), 'done', true, 'done_at', ms);
  elsif p ? 'next' and not f ? 'found' and coalesce((f ->> 'tries')::int, 0) >= 2 then f := f || jsonb_build_object('done', true, 'done_at', ms);
  else return public.sealed_page(); end if;
  update private.sealed_runs u set fix = jsonb_set(r.fix, array[p_idx::text], f) where u.kid = k and u.test = r.test returning * into r;
  if not exists (select 1 from jsonb_array_elements_text(r.todo) i where not coalesce((r.fix -> i ->> 'done')::boolean, false)) then
    update private.sealed_runs u set fix_done = true, fix_done_at = now() where u.kid = k and u.test = r.test; end if;
  return public.sealed_page();
end $$;

revoke all on function private.sealed_close(text, text, text), private.sealed_cur(text), private.sealed_nums(jsonb, numeric), private.sealed_put(private.sealed_runs, jsonb) from public, anon, authenticated;
revoke all on function public.sealed_page(text), public.sealed_list(), public.sealed_open(text, boolean), public.sealed_start(), public.sealed_save(jsonb), public.sealed_finish(jsonb), public.sealed_fix(int, jsonb) from public, anon;
grant execute on function public.sealed_page(text), public.sealed_list(), public.sealed_open(text, boolean), public.sealed_start(), public.sealed_save(jsonb), public.sealed_finish(jsonb), public.sealed_fix(int, jsonb) to authenticated;
