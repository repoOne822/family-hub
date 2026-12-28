-- Points a parent keeps on hold (Bobby, Dec 27 2026: "Keep them on hold"; Dec 28: "All four", #1).
-- detail.parent_hold = true on a flag: the 3-day rule never releases it, and it stays open until a parent decides.

-- Live since Dec 27 (migration parent_hold_on_flags); this is the repo's copy.
create or replace function private.auto_release_flags(p_grace integer default 3) returns jsonb
language plpgsql security definer set search_path to '' as $fn$
declare v_low int; v_exp int; v_pts int;
begin
  update public.integrity_flags
    set status = 'cleared', resolved_at = now(),
        detail = coalesce(detail, '{}'::jsonb) || jsonb_build_object('auto', 'low_severity')
    where status = 'open' and severity = 'low';
  get diagnostics v_low = row_count;

  with rel as (
    update public.integrity_flags
      set status = 'cleared', resolved_at = now(),
          detail = coalesce(detail, '{}'::jsonb) || jsonb_build_object('auto', 'expired_' || p_grace || 'd')
      where status = 'open' and date < (private.la_today() - p_grace)
        and not coalesce((detail ->> 'parent_hold')::boolean, false)
      returning points
  ) select count(*), coalesce(sum(points), 0) into v_exp, v_pts from rel;

  return jsonb_build_object('low_cleared', v_low, 'expired_cleared', v_exp, 'points_released', v_pts);
end $fn$;

-- New Dec 28: scanning a day again used to replace the whole detail, which would have dropped parent_hold. It now stays.
create or replace function private.iflag(p_kid text, p_date date, p_rule text, p_key text, p_sev text, p_points numeric, p_refs text[], p_detail jsonb) returns void
language sql security definer set search_path to 'public' as $fn$
  insert into public.integrity_flags (kid, date, rule, key, severity, points, refs, detail) values (p_kid, p_date, p_rule, coalesce(p_key, ''), p_sev, greatest(coalesce(p_points, 0), 0)::int, coalesce(p_refs, '{}'), coalesce(p_detail, '{}'))
  on conflict (kid, date, rule, key) do update set severity = excluded.severity,
    detail = excluded.detail || case when public.integrity_flags.detail ? 'parent_hold' then jsonb_build_object('parent_hold', public.integrity_flags.detail -> 'parent_hold') else '{}'::jsonb end,
    points = case when public.integrity_flags.status = 'open' then excluded.points else public.integrity_flags.points end,
    refs = case when public.integrity_flags.status = 'open' then excluded.refs else public.integrity_flags.refs end
$fn$;
