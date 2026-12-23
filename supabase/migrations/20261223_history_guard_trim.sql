-- 2026-12-23 (learning audit fix 3, Bobby "All 5"): the 🧽 history_rewritten check treated the apps' normal trimming of their oldest
-- answers (AMC keeps the last 1,500) as deleted wrong answers. Days at or before the first day still in the new copy (any answer, right or wrong) are now skipped,
-- because that is where trimming cuts. Whole-log wipes and removals from later days are still flagged exactly as before.
-- Existing flags, points and penalties are not changed.
create or replace function private.first_days(p jsonb)
 returns table(path text, d1 text)
 language sql
 immutable
 set search_path to ''
as $function$
  select k.key || '.' || a.p, min(e ->> 'd')
  from jsonb_each(case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end) k
  cross join unnest(array['events', 'log']) a(p)
  cross join lateral jsonb_array_elements(case when jsonb_typeof(k.value) = 'object' and jsonb_typeof(k.value -> a.p) = 'array' then k.value -> a.p else '[]'::jsonb end) e
  where e ? 'd'
  group by 1 $function$;
revoke all on function private.first_days(jsonb) from public, anon, authenticated;

create or replace function private.app_saves_guard()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare k text := private.my_kid(); td date := private.la_today(); gone int; det jsonb;
begin
  if k is null or tg_op <> 'UPDATE' then return new; end if;
  insert into private.app_saves_history (kid, app, day, kind, data) values (old.kid, old.app, td, 'daily', old.data) on conflict (kid, app, day) where kind = 'daily' do nothing;
  with o as (select * from private.miss_counts(old.data)), first_day as (select path, min(day) d0 from o group by path),
       nw as (select * from private.miss_counts(new.data)), new_first as (select * from private.first_days(new.data))
  select coalesce(sum(o.n - coalesce(nw.n, 0)), 0), jsonb_agg(jsonb_build_object('where', o.path, 'day', o.day, 'was', o.n, 'now', coalesce(nw.n, 0))) into gone, det
  from o join first_day f on f.path = o.path left join new_first n1 on n1.path = o.path left join nw on nw.path = o.path and nw.day = o.day
  where o.day >= (td - 13)::text and o.day > f.d0 and o.day > coalesce(n1.d1, '') and coalesce(nw.n, 0) < o.n;
  if gone > 0 then
    insert into private.app_saves_history (kid, app, day, kind, data) values (old.kid, old.app, td, 'rewrite', old.data);
    perform private.iflag(old.kid, td, 'history_rewritten', old.app, 'high', 0, '{}', jsonb_build_object('app', old.app, 'wrong_answers_removed', gone, 'detail', det, 'msg', format('%s wrong answer(s) disappeared from the %s history (older copy kept)', gone, upper(old.app))));
  end if;
  return new;
end $function$;
