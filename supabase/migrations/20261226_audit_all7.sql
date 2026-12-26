-- Dec 25 2026 (Bobby "All 7", learning audit of Dec 24). Before this ran, every function, cron job and open flag, and both boys'
-- points rows since Dec 23, were copied to private.backup_20261225.

-- 1. One formula for "the same kind of AMC problem" (audit F14). Numbers are ignored, and now so is a plus or minus sign:
--    "3x + 9" and "3x − 2" in the same problem were counted as two kinds. amc/index.html kindOf() must stay the same formula.
create or replace function private.amc_kind(p_q text) returns text language sql immutable set search_path to ''
as $function$
  select left(regexp_replace(regexp_replace(regexp_replace(lower(left(p_q, 90)),
    '[-−]?\d+([.,/]\d+)?', '#', 'g'), '\s+', ' ', 'g'), ' ?[+−] ?#', ' ± #', 'g'), 60) $function$;
revoke all on function private.amc_kind(text) from public, anon, authenticated;

do $mig$
declare src text; old text := $o$left(regexp_replace(regexp_replace(lower(left(e->>'q', 90)), '-?\d+([.,/]\d+)?', '#', 'g'), '\s+', ' ', 'g'), 60) sk$o$;
begin
  src := pg_get_functiondef('private.mistake_penalties(date)'::regprocedure);
  if (length(src) - length(replace(src, old, ''))) <> length(old) then raise exception 'mistake_penalties: kind formula not found once'; end if;
  execute replace(src, old, $n$private.amc_kind(e->>'q') sk$n$);
end $mig$;

-- 2. Very fast AMC checkpoint passes wait for a parent check, both boys (audit L26). "Very fast" = the middle answer time of the 10
--    questions is under 10 s (questions voided by leaving the page don't count). Starts with Dec 25. One flag per checkpoint holds the pass
--    and its perfect bonus. A row already held or decided under another rule is left alone. Like other holds it releases after 3 days.
create or replace function private.scan_fast_cp(p_day date) returns integer language plpgsql security definer set search_path to ''
as $function$
declare r record; m record; bonus record; n int := 0; r2 boolean; ch text;
  start_day constant date := '2026-12-25'; fast_s constant numeric := 10;
begin
  if p_day is null or p_day < start_day then return 0; end if;
  for r in select l.kid, l.date, l.ref, l.points from public.point_ledger l
           where l.kid in ('eric', 'ellis') and l.date = p_day and l.source = 'app' and l.ref like 'app:amc:cp:%'
             and not exists (select 1 from public.integrity_flags f where f.kid = l.kid and f.rule <> 'fast_checkpoint' and l.ref = any(f.refs)) loop
    r2 := split_part(r.ref, ':', 4) = 'r2';
    ch := split_part(r.ref, ':', case when r2 then 5 else 4 end);
    -- a chapter's checkpoint can't be taken again after a pass, so its last 10 answers are the pass
    select percentile_cont(0.5) within group (order by x.s) filter (where not x.left_page) med, count(*) filter (where not x.left_page) answered,
           count(*) filter (where x.ok) rgt, count(*) total into m
      from (select coalesce((e->>'s')::numeric, 0) s, coalesce(e->>'ok', '') = 'true' ok, e ? 'left' left_page
            from public.app_saves a, jsonb_array_elements(coalesce(a.data -> (r.kid || '_amc_progress') -> 'events', '[]'::jsonb)) e
            where a.kid = r.kid and a.app = 'amc' and e->>'m' = 'checkpoint' and e->>'t' = ch and (coalesce(e->>'r', '') = '2') = r2
            order by (e->>'ts')::bigint desc limit 10) x;
    if m.answered >= 5 and m.med < fast_s then
      select coalesce(sum(l.points), 0)::int pts, coalesce(array_agg(l.ref), '{}') refs into bonus from public.point_ledger l
        where l.kid = r.kid and l.date = r.date and l.ref = replace(r.ref, 'app:amc:cp:', 'app:amc:cp10:')
          and not exists (select 1 from public.integrity_flags f where f.kid = l.kid and f.rule <> 'fast_checkpoint' and l.ref = any(f.refs));
      perform private.iflag(r.kid, r.date, 'fast_checkpoint', r.ref, 'med', r.points + bonus.pts, array[r.ref] || bonus.refs,
        jsonb_build_object('chapter', ch, 'round', case when r2 then 2 else 1 end, 'median_s', round(m.med::numeric, 1), 'right', m.rgt, 'of', m.total,
          'msg', format('Passed the %s%s checkpoint at about %s s a problem (%s of %s right). These points wait for your check.',
            case when r2 then 'round 2 ' else '' end, ch, round(m.med), m.rgt, m.total)));
      n := n + 1;
    end if;
  end loop;
  return n;
end $function$;
revoke all on function private.scan_fast_cp(date) from public, anon, authenticated;

-- run it first inside the nightly scan, so a fast pass is labelled as fast and the cp_review rule (R11) doesn't hold it a second time
do $mig$
declare src text; old text := $o$  foreach k in array array['eric','ellis','jonah'] loop$o$;
begin
  src := pg_get_functiondef('public.integrity_scan(date)'::regprocedure);
  if (length(src) - length(replace(src, old, ''))) <> length(old) then raise exception 'integrity_scan: loop not found once'; end if;
  execute replace(src, old, $n$  n := n + private.scan_fast_cp(d); -- R13 very fast AMC checkpoint passes (Bobby 12/25)
$n$ || old);
end $mig$;
