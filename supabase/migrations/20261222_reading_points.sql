-- 📖 Daily Reading (Bobby 2026-12-22: daily reading for Eric, Ellis and Jonah; each boy picks his story type).
-- award_app_points accepts the new app 'reading', capped at 15 points a day (+10 for the day, +5 for a clean written answer).
-- Same time-backed rule as every app: no points without active time in Daily Reading today.
-- Everything else in the function is unchanged from the live definition (grammar stays in).
CREATE OR REPLACE FUNCTION public.award_app_points(p_app text, p_ref text, p_points integer, p_label text, p_label_zh text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare k text := private.my_kid(); d date := (now() at time zone 'America/Los_Angeles')::date; used int; give int; rf text; cap int; act int; apps text[];
begin
  if k is null then return 0; end if;
  if p_app not in ('amc', 'space', 'physics', 'fencing', 'quest', 'brain', 'review', 'chinese', 'study', 'robot', 'grammar', 'reading') or p_ref is null or length(p_ref) > 120 then raise exception 'bad award'; end if;
  if private.journal_frozen(k) then return 0; end if;
  cap := case when p_app in ('brain', 'chinese') then 40 when p_app = 'review' then 50 when p_app = 'study' then 80 when p_app = 'grammar' then 30 when p_app = 'reading' then 15 else 120 end;
  rf := 'app:' || p_app || ':' || p_ref;
  if exists (select 1 from public.point_ledger where kid = k and ref = rf) then return 0; end if;
  select coalesce(sum(points), 0) into used from public.point_ledger where kid = k and date = d and source = 'app' and ref like 'app:' || p_app || ':%';
  apps := case p_app when 'study' then array['chem', 'bio', 'prealg', 'english', 'latin', 'history', 'study']
                     when 'quest' then array['quest', 'physics'] when 'physics' then array['physics', 'quest'] else array[p_app] end;
  select coalesce(sum(secs), 0) into act from public.app_time where kid = k and date = d and app = any(apps);
  if act = 0 then return 0; end if;
  give := least(greatest(coalesce(p_points, 0), 0), case when p_ref like 'cp:%' or p_ref like 'cp10:%' or p_ref like 'cp:wk:%' then 50 else 25 end, cap - used, (act + 30) / 3 - used);
  if give <= 0 then return 0; end if;
  insert into public.point_ledger (kid, date, points, source, ref, label, label_zh) values (k, d, give, 'app', rf, left(p_label, 120), left(coalesce(p_label_zh, p_label), 120));
  return give;
end $function$;
