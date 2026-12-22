-- 2026-12-22 · Eric's behavior plan (Bobby: "All 5"). Additive only.
-- 1. Chore points in his deal: chore_pass (+10, passed the done card on the first check), chore_fixed (+5, passed after one fix).
-- 2. Done cards: public.chore_cards, one card per chore with 3–4 checkable lines; kids read their own, parents manage.
-- 3. Reminder counter: public.parent_reminders + parent_reminder(kid, note) / parent_reminder_undo(id). Parent-only, no points.
-- 4. Self-rating: kid_self_rate also accepts the new "chores" key ("I did my chores to the card").
-- 5. Journal depth bonus: kids.journal_depth_bonus (Eric 3) added in quality mode when thinking >= 3 and the entry isn't padded.

-- 1 ------------------------------------------------------------------
insert into public.behavior_rules (kid, code, kind, label, label_zh, how, how_zh, points, auto, active, sort)
values
  ('eric', 'chore_pass', 'reward', '🧽 Chore passed the done card on the first check', '🧽 家务第一次检查就符合完成卡',
   'Read every line of the card against the job, then say "Done, check please."', '对照完成卡的每一行检查一遍，然后说“做完了，请检查”。', 10, false, true, 9),
  ('eric', 'chore_fixed', 'reward', '🔧 Chore passed after one fix', '🔧 改了一次后家务符合完成卡',
   'Fixed the line that was missed. Learning counts.', '把漏掉的那一行改好了。学会了也算数。', 5, false, true, 10)
on conflict (kid, code) do update set label = excluded.label, label_zh = excluded.label_zh, how = excluded.how, how_zh = excluded.how_zh,
  points = excluded.points, active = true, sort = excluded.sort;

-- 2 ------------------------------------------------------------------
create table if not exists public.chore_cards (
  id uuid primary key default gen_random_uuid(),
  kid text not null references public.kids(id) on delete cascade,
  title text not null,
  title_zh text,
  lines jsonb not null default '[]'::jsonb,  -- [{"en": "...", "zh": "..."}]
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.chore_cards enable row level security;
drop policy if exists "family manages chore cards" on public.chore_cards;
create policy "family manages chore cards" on public.chore_cards for all using (private.is_family()) with check (private.is_family());
drop policy if exists "kid reads own chore cards" on public.chore_cards;
create policy "kid reads own chore cards" on public.chore_cards for select using (kid = private.my_kid());

insert into public.chore_cards (kid, title, title_zh, lines, sort)
select 'eric', '🍽️ Dishes away', '🍽️ 把碗盘放好',
  '[{"en":"Plates with plates, bowls with bowls, cups with cups","zh":"盘子和盘子放一起，碗和碗放一起，杯子和杯子放一起"},
    {"en":"Nothing stacked on a different shape","zh":"不同形状的不要叠在一起"},
    {"en":"Rack empty and counter dry","zh":"碗架清空，台面擦干"}]'::jsonb, 1
where not exists (select 1 from public.chore_cards where kid = 'eric' and title = '🍽️ Dishes away');

-- 3 ------------------------------------------------------------------
create table if not exists public.parent_reminders (
  id uuid primary key default gen_random_uuid(),
  kid text not null references public.kids(id) on delete cascade,
  date date not null default ((now() at time zone 'America/Los_Angeles')::date),
  note text,
  created_by text,
  created_at timestamptz not null default now()
);
create index if not exists parent_reminders_kid_date on public.parent_reminders (kid, date);
alter table public.parent_reminders enable row level security;
drop policy if exists "family reads reminders" on public.parent_reminders;
create policy "family reads reminders" on public.parent_reminders for select using (private.is_family());

create or replace function public.parent_reminder(p_kid text, p_note text default null)
returns int language plpgsql security definer set search_path to '' as $$
declare d date := (now() at time zone 'America/Los_Angeles')::date; n int;
begin
  if not private.is_family() then raise exception 'parents only'; end if;
  if not exists (select 1 from public.kids where id = p_kid) then raise exception 'no such kid'; end if;
  insert into public.parent_reminders (kid, date, note, created_by) values (p_kid, d, left(nullif(trim(p_note), ''), 100), auth.jwt() ->> 'email');
  select count(*) into n from public.parent_reminders where kid = p_kid and date = d;
  return n;
end $$;

create or replace function public.parent_reminder_undo(p_id uuid)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if not private.is_family() then raise exception 'parents only'; end if;
  delete from public.parent_reminders where id = p_id and created_at > now() - interval '1 day';
end $$;

revoke all on function public.parent_reminder(text, text) from public, anon;
revoke all on function public.parent_reminder_undo(uuid) from public, anon;
grant execute on function public.parent_reminder(text, text) to authenticated;
grant execute on function public.parent_reminder_undo(uuid) to authenticated;

-- 4 ------------------------------------------------------------------
create or replace function public.kid_self_rate(p_date date, p_traits jsonb)
 returns void language plpgsql security definer set search_path to '' as $function$
declare k text := private.my_kid(); d date := (now() at time zone 'America/Los_Angeles')::date; clean jsonb;
begin
  if k is null then raise exception 'not a kid'; end if;
  if p_date is null or p_date > d or p_date < d - 1 then raise exception 'bad date'; end if;
  select coalesce(jsonb_object_agg(key, value::int), '{}'::jsonb) into clean
    from jsonb_each_text(coalesce(p_traits, '{}'::jsonb))
    where key in ('mem', 'finish', 'pause', 'conseq', 'chores') and value in ('0', '1', '2');
  insert into public.checkins (kid, date, kid_traits, updated_at) values (k, p_date, nullif(clean, '{}'::jsonb), now())
  on conflict (kid, date) do update set kid_traits = excluded.kid_traits, updated_at = now();
end $function$;

-- 5 ------------------------------------------------------------------
alter table public.kids add column if not exists journal_depth_bonus int not null default 0 check (journal_depth_bonus between 0 and 10);
update public.kids set journal_depth_bonus = 3 where id = 'eric';

create or replace function private.pts_journal()
 returns trigger language plpgsql security definer set search_path to '' as $function$
declare r record := coalesce(new, old); mn int; per int; w int; ok boolean; pts int; qmode boolean; q int; pad boolean; dep int; th int; got_dep boolean := false;
begin
  if tg_op = 'DELETE' then perform private.unaward(r.kid, 'journal:' || r.id); return null; end if;
  if r.date < private.points_start() then return null; end if;
  select journal_min_words, journal_err_per, journal_quality_points, journal_depth_bonus into mn, per, qmode, dep from public.kids where id = r.kid; mn := coalesce(mn, 500); per := greatest(coalesce(per, 50), 10);
  w := private.word_count(new.body);
  ok := w > 0 and (w >= mn or new.created_at < timestamptz '2026-11-21 04:00:00+00');
  if ok and new.mistakes is not null and mn > 0 and new.mistakes >= greatest(1, floor(greatest(coalesce(new.words, w), mn)::numeric / per)) then ok := false; end if;
  if coalesce(qmode, false) then
    q := least(100, greatest(0, coalesce(new.quality, 0)));
    pad := coalesce((new.traits ->> 'padded')::boolean, false);
    pts := case when not ok then 0 when pad then greatest(0, round(q * 0.15)::int - 5) else 5 + round(q * 0.15)::int end;
    -- 🧠 depth bonus (2026-12-22): a real "why" earns a little more than a long story
    th := case when (new.traits ->> 'think') ~ '^\d+$' then (new.traits ->> 'think')::int else null end;
    if pts > 0 and not pad and coalesce(dep, 0) > 0 and th >= 3 then pts := pts + dep; got_dep := true; end if;
  else
    pts := case when not ok then 0 when mn > 0 and w >= 2 * mn then 20 else 12 end;
  end if;
  if pts > 0 and exists (select 1 from public.point_ledger where kid = r.kid and date = r.date and source = 'journal' and ref <> 'journal:' || r.id) then pts := 0; got_dep := false; end if;
  if coalesce(qmode, false) then
    perform private.award(r.kid, r.date, pts, 'journal', 'journal:' || r.id,
      'Journal (writing score ' || coalesce(new.quality::text, '–') || coalesce(', thinking ' || (new.traits ->> 'think') || '/5', '') || case when pad then ', filling words' else '' end || case when got_dep then ', depth bonus +' || dep else '' end || ')',
      '写日记（写作分 ' || coalesce(new.quality::text, '–') || coalesce('，思考 ' || (new.traits ->> 'think') || '/5', '') || case when pad then '，凑字数' else '' end || case when got_dep then '，深度奖励 +' || dep else '' end || '）');
  else
    perform private.award(r.kid, r.date, pts, 'journal', 'journal:' || r.id, 'Journal entry (' || w || ' words)', '写日记（' || w || ' 字）');
  end if;
  return null;
end $function$;
