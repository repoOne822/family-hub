-- Bobby 2026-12-21: "increase his AMC to Eric's difficulty level".
-- The nightly coach (public.learn_core) capped Ellis's AMC chapter difficulty at 2 (medium); Eric's cap is 3 (hard).
-- Ellis now has the same cap as Eric. Each chapter still only moves up after 5+ new tries at 85%+ mastery, so it climbs as he earns it.
do $mig$
declare
  d text := pg_get_functiondef('public.learn_core'::regproc);
  old_txt text := $o$case when m.app = 'amc' and m.kid = 'ellis' then 2 else 3 end cap,$o$;
  new_txt text := $n$3 cap, -- Ellis AMC cap raised 2 -> 3 on 2026-12-21 (Bobby: match Eric's difficulty)$n$;
begin
  if position(old_txt in d) = 0 then raise exception 'learn_core: expected cap expression not found'; end if;
  execute replace(d, old_txt, new_txt);
end
$mig$;
