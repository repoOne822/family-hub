-- Dec 26 2026 (Bobby: "Build all three"): Jonah's story star, one tap a day. Additive only.
-- It fills his own "Read together" habit (<kid>-readaloud) for the hub's today. The habit's usual points come from the trigger that was
-- already on readings; nothing new is paid. A second tap the same day changes nothing. It never touches checkins, so it can't clear his mood.
create or replace function public.kid_story_tap() returns date language plpgsql security definer set search_path to '' as $$
declare k text := private.my_kid(); d date := private.la_today(); mid text;
begin
  if k is null then raise exception 'not a kid account'; end if;
  select id into mid from public.metrics where id = k || '-readaloud' and kid = k and type = 'rate';
  if mid is null then raise exception 'no story habit'; end if;
  insert into public.readings (metric, date, kid, value, updated_at) values (mid, d, k, 1, now())
    on conflict (metric, date) do update set value = 1, updated_at = now() where public.readings.value < 1;
  return d;
end $$;
revoke all on function public.kid_story_tap() from public, anon;
grant execute on function public.kid_story_tap() to authenticated;
