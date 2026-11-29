-- ⚙️ Manual load tracker (2026-11-29): per week (Mon–Sun), how much the system decides on its own vs what waits on a parent.
-- Parents only. Shown on Family → ⚙️ Manual load. Estimated parent minutes use fixed weights: tap 0.25 min, form 1 min, note 2 min.
create or replace function public.parent_manual_load(p_weeks int default 4)
returns table (week date, auto_actions int, decisions_needed int, decisions_answered int, parent_taps int, parent_forms int,
               parent_notes int, est_parent_min numeric, auto_share numeric, answered_share numeric,
               open_flags int, held_points int, pending_proposals int, pending_rewards int)
language plpgsql stable security definer set search_path to 'public' as $$
#variable_conflict use_column
declare w0 date; w date; i int;
begin
  if not (private.is_family() and private.my_kid() is null) then raise exception 'parents only'; end if;
  w0 := private.week_of(private.la_today());
  for i in 0 .. least(greatest(coalesce(p_weeks, 4), 1), 12) - 1 loop
    w := w0 - 7 * i; week := w;
    auto_actions := (select count(*) from point_ledger where date between w and w + 6 and source not in ('behavior', 'bonus', 'adjust', 'spend', 'carryover'))
      + (select count(*) from integrity_flags where date between w and w + 6)
      + (select count(*) from decisions where date between w and w + 6)
      + (select count(*) from insights where created_at::date between w and w + 6)
      + (select count(*) from journal_replies where created_at::date between w and w + 6)
      + (select count(*) from screen_deductions where date between w and w + 6 and created_by is null);
    decisions_needed := (select count(*) from integrity_flags where date between w and w + 6)
      + (select count(*) from decisions where date between w and w + 6)
      + (select count(*) from redemptions where requested_at::date between w and w + 6);
    decisions_answered := (select count(*) from integrity_flags where date between w and w + 6 and status <> 'open')
      + (select count(*) from decisions where date between w and w + 6 and parent_decision is not null)
      + (select count(*) from redemptions where requested_at::date between w and w + 6 and status in ('approved', 'declined'));
    parent_taps := (select count(*) from screen_deductions where date between w and w + 6 and created_by is not null)
      + (select count(*) from point_ledger where date between w and w + 6 and source in ('behavior', 'bonus'))
      + (select count(*) from parent_checks where week = w and done)
      + decisions_answered;
    parent_forms := (select count(*) from checkins where date between w and w + 6 and (behavior is not null or effort is not null or focus is not null or traits is not null))
      + (select count(*) from body_log where date between w and w + 6)
      + (select count(*) from readings r join metrics m on m.id = r.metric where r.date between w and w + 6 and m.type = 'level')
      + (select count(*) from home_ratings where month between w and w + 6)
      + (select count(*) from assessments where date between w and w + 6)
      + (select count(*) from goals where created_at::date between w and w + 6 and not coalesce(proposed_by_kid, false))
      + (select count(*) from metrics where created_at::date between w and w + 6)
      + (select count(*) from calendar_events where created_at::date between w and w + 6 and coalesce(source, '') <> 'ics');
    parent_notes := (select count(*) from entries where date between w and w + 6 and not coalesce(by_kid, false))
      + (select count(*) from feedback where date between w and w + 6)
      + (select count(*) from fencing_lessons where date between w and w + 6)
      + (select count(*) from kid_warnings where created_at::date between w and w + 6)
      + (select count(*) from family_events where date between w and w + 6);
    est_parent_min := round(parent_taps * 0.25 + parent_forms * 1 + parent_notes * 2, 1);
    auto_share := case when auto_actions + decisions_needed > 0 then round(100.0 * auto_actions / (auto_actions + decisions_needed)) end;
    answered_share := case when decisions_needed > 0 then round(100.0 * decisions_answered / decisions_needed) end;
    open_flags := (select count(*) from integrity_flags where status = 'open' and date <= w + 6);
    held_points := (select coalesce(sum(points), 0) from integrity_flags where status = 'open' and date between w and w + 6);
    pending_proposals := (select count(*) from decisions where parent_decision is null and date <= w + 6);
    pending_rewards := (select count(*) from redemptions where status = 'requested');
    return next;
  end loop;
end $$;
revoke all on function public.parent_manual_load(int) from public, anon;
grant execute on function public.parent_manual_load(int) to authenticated;
