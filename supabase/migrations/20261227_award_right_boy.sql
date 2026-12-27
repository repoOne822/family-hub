-- 👥 Points go to the right boy (Bobby, Dec 26 2026, "All four"). On Dec 25 and 26 the sign-in changed in another tab while a boy's AMC app was open,
-- so his checkpoint points landed on his brother's account.

-- Does this boy's own save hold the pass behind an AMC checkpoint award? (cp = the pass, cp10 = every answer right; round 1 in cp, round 2 in cp2)
create or replace function private.amc_pass_saved(p_kid text, p_ref text) returns boolean
language sql stable security definer set search_path to '' as $fn$
  select exists (select 1 from public.app_saves s,
      lateral (select split_part(p_ref, ':', 2) = 'r2' r2, split_part(p_ref, ':', case when split_part(p_ref, ':', 2) = 'r2' then 3 else 2 end) ch) x,
      lateral (select s.data -> (p_kid || '_amc_progress') -> (case when x.r2 then 'cp2' else 'cp' end) -> x.ch c) y
    where s.kid = p_kid and s.app = 'amc' and coalesce(y.c ->> 'passed', '') <> ''
      and (p_ref not like 'cp10:%' or (y.c ->> 'score')::numeric >= coalesce((y.c ->> 'of')::numeric, 10))) $fn$;
revoke all on function private.amc_pass_saved(text, text) from public;

-- What an app may still pay today: the daily cap, and one point per 3 seconds of work
create or replace function private.award_room(p_kid text, p_app text, out cap_left int, out time_left int, out act int)
language plpgsql stable security definer set search_path to '' as $fn$
declare used int; apps text[]; d date := private.la_today();
begin
  select coalesce(sum(points), 0) into used from public.point_ledger where kid = p_kid and date = d and source = 'app' and ref like 'app:' || p_app || ':%';
  cap_left := (case when p_app in ('brain', 'chinese') then 40 when p_app = 'review' then 50 when p_app = 'study' then 80 when p_app = 'grammar' then 30 when p_app = 'reading' then 15 else 120 end) - used;
  apps := case p_app when 'study' then array['chem', 'bio', 'prealg', 'english', 'latin', 'history', 'study']
                     when 'quest' then array['quest', 'physics'] when 'physics' then array['physics', 'quest'] else array[p_app] end;
  select coalesce(sum(greatest(live_secs, least(secs, 3 * live_secs))), 0) into act from public.app_time where kid = p_kid and date = d and app = any(apps);
  time_left := (act + 30) / 3 - used;
end $fn$;
revoke all on function private.award_room(text, text) from public;

-- Same rules and caps as before; new: an AMC checkpoint without a saved pass is not paid (-1: save first, then ask again)
create or replace function public.award_app_points(p_app text, p_ref text, p_points integer, p_label text, p_label_zh text default null)
returns integer language plpgsql security definer set search_path to '' as $fn$
declare k text := private.my_kid(); give int; rf text; room record;
begin
  if k is null then return 0; end if;
  if p_app not in ('amc', 'space', 'physics', 'fencing', 'quest', 'brain', 'review', 'chinese', 'study', 'robot', 'grammar', 'reading') or p_ref is null or length(p_ref) > 120 then raise exception 'bad award'; end if;
  if private.journal_frozen(k) then return 0; end if;
  rf := 'app:' || p_app || ':' || p_ref;
  if exists (select 1 from public.point_ledger where kid = k and ref = rf) then return 0; end if;
  if p_app = 'amc' and p_ref ~ '^cp(10)?:' and not private.amc_pass_saved(k, p_ref) then return -1; end if;
  select * into room from private.award_room(k, p_app);
  if room.act = 0 then return 0; end if;
  give := least(greatest(coalesce(p_points, 0), 0), case when p_ref like 'cp:%' or p_ref like 'cp10:%' or p_ref like 'cp:wk:%' then 50 else 25 end, room.cap_left, room.time_left);
  if give <= 0 then return 0; end if;
  insert into public.point_ledger (kid, date, points, source, ref, label, label_zh) values (k, private.la_today(), give, 'app', rf, left(p_label, 120), left(coalesce(p_label_zh, p_label), 120));
  return give;
end $fn$;

-- The page says whose points these are. -2: someone else is signed in now, so nobody is paid. p_late: an award that had to wait is paid in full or
-- not yet (-3: not enough work or room left today), never cut short.
create or replace function public.award_app_points_to(p_kid text, p_app text, p_ref text, p_points integer, p_label text, p_label_zh text default null, p_late boolean default false)
returns integer language plpgsql security definer set search_path to '' as $fn$
declare k text := private.my_kid(); room record;
begin
  if k is null or k is distinct from p_kid then return -2; end if;
  if coalesce(p_late, false) and not exists (select 1 from public.point_ledger where kid = k and ref = 'app:' || p_app || ':' || p_ref) then
    select * into room from private.award_room(k, p_app);
    if private.journal_frozen(k) or room.act = 0 or least(room.cap_left, room.time_left) < p_points then return -3; end if;
  end if;
  return public.award_app_points(p_app, p_ref, p_points, p_label, p_label_zh);
end $fn$;
revoke all on function public.award_app_points_to(text, text, text, integer, text, text, boolean) from public, anon;
grant execute on function public.award_app_points_to(text, text, text, integer, text, text, boolean) to authenticated, service_role;

-- The nightly check uses the same test for AMC
create or replace function private.scan_cp_reward(p_day date) returns integer
language plpgsql security definer set search_path to '' as $fn$
declare r record; ok boolean; n int := 0;
begin
  for r in select l.kid, l.date, l.ref, l.points, split_part(l.ref, ':', 2) app from public.point_ledger l
           where l.date = p_day and l.source = 'app' and l.ref ~ '^app:[a-z]+:cp' loop
    if r.app = 'amc' then ok := private.amc_pass_saved(r.kid, substr(r.ref, 9));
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
end $fn$;
