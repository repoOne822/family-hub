-- Dec 24 2026 (Bobby "All 6", audit item 2): the nightly checkpoint scan read "r2" in app:amc:cp:r2:<chapter> as the chapter and looked
-- under cp, so every round 2 pass was held. Round 2 passes are saved under cp2.<chapter>. (The live migration also saved every function,
-- cron job, date default and open flag to private.backup_20261224 first.)
create or replace function private.scan_cp_reward(p_day date)
 returns integer language plpgsql security definer set search_path to ''
as $function$
declare r record; ok boolean; n int := 0; ch text; fld text;
begin
  for r in select l.kid, l.date, l.ref, l.points, split_part(l.ref, ':', 2) app from public.point_ledger l
           where l.date = p_day and l.source = 'app' and l.ref ~ '^app:[a-z]+:cp' loop
    if r.app = 'amc' then
      -- round 1: app:amc:cp:<chapter> saved under cp; round 2: app:amc:cp:r2:<chapter> saved under cp2
      if split_part(r.ref, ':', 4) = 'r2' then fld := 'cp2'; ch := split_part(r.ref, ':', 5);
      else fld := 'cp'; ch := split_part(r.ref, ':', 4); end if;
      select exists (select 1 from public.app_saves s where s.kid = r.kid and s.app = 'amc'
        and jsonb_path_exists(s.data, ('$.*.' || fld || '."' || replace(ch, '"', '') || '".passed')::jsonpath)) into ok;
    else
      select exists (select 1 from public.app_saves s where s.kid = r.kid
        and jsonb_path_exists(s.data, '$.**.passed ? (@ == $d || @ == true)', jsonb_build_object('d', r.date::text))) into ok;
    end if;
    if not ok then
      perform private.iflag(r.kid, r.date, 'cp_reward_no_pass', r.ref, 'high', r.points, array[r.ref],
        jsonb_build_object('msg', 'Checkpoint points with no matching pass saved in the app'));
      n := n + 1;
    end if;
  end loop;
  return n;
end $function$;
