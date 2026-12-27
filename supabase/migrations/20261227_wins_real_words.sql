-- ⭐ A win needs real words (Bobby, Dec 26 2026, "All four"): random letters passed the 5-word minimum and paid 24 points on Dec 26.
-- Eric and Ellis type their wins. Jonah's come from buttons, so his are left alone.
create or replace function private.win_ok(p_title text) returns boolean
language plpgsql immutable set search_path to '' as $fn$
declare t text; w text; n int := 0; bad int := 0; known text[] := '{}'; seen text[] := '{}'; cjk text := regexp_replace(coalesce(p_title, ''), '[^㐀-鿿]', '', 'g');
  common constant text[] := string_to_array('a about above after again all almost alone already also always am an and answer answered any anything are around art as ask asked at ate away baby back bad ball baseball basketball be beat became because bed been before began behind being best better between big bike bit book books both bought box boy break brother build built but buy by cake call called came can car card cards care carefully chapter check checked chess chinese clean cleaned clear class close coach code coding cold comic cook cooked cool could dad day days did didn''t different dinner dishes do does dog doing don''t done down draw drawing drew drill each early easy eat eight end english enough essay even ever every everything explained extra family fast favorite feel feeling feels felt fencing few fifth fight figured finally find fine finish finished first five fix fixed focus focused food for found four free friend friends from full fun game games gave get getting give given go goal goes going gold good got grade grades grammar great group had half happy hard harder has have he help helped helping her here high him his hit home homework hour hours house how i i''m i''ve idea if improved in instead into is it it''s its job journal jump jumped just keep kept kid kids kind knew know last late learn learned learning less lesson let level library like little lived long longer look looked lost lot lots loud love lunch lunge made make makes making many match math maybe me mean medal messy minute minutes miss missed mistake mistakes mom more morning most move much music my myself near need needed never new next nice night no not nothing now number of off old on once one only open or other our out over own paper parent parents park part pass passed people perfect physics piano pick picked place plan planned play played playing please poem point points practice practiced practise practised problem problems project proud put question questions quick quickly quiet quiz ran read reading ready real really remember remembered rest review right robot robotics room round run said same save saved saw say school science score scored second see set seven share shared she short show showed sister six sleep slow slowly small so solve solved some someone something sorry speech spelling sport started stayed step still stop stopped story strong studied study stuff swam swim take taking talk talked teacher team ten test than thank that the their them then there these they thing things think third this thought three through time times to today together told tomorrow too took topic touch touches tournament training tried tries trouble try trying turn two under understand understood until up us use used very video wait waited walk walked want wanted was wasn''t watch watched water way we week weekend well went were what when where which while who whole why will win with without woke won word words work worked working workout world would write writing written wrong wrote year yes yesterday yet you your', ' ');
begin
  -- Chinese: at least 8 characters, at least 5 of them different
  if length(cjk) >= 8 then return (select count(distinct c) >= 5 from regexp_split_to_table(cjk, '') c); end if;
  foreach t in array regexp_split_to_array(replace(coalesce(p_title, ''), '’', ''''), '\s+') loop
    w := regexp_replace(t, '^[^A-Za-z0-9]+|[^A-Za-z0-9]+$', '', 'g'); if w = '' then continue; end if;
    n := n + 1; if not lower(w) = any(seen) then seen := seen || lower(w); end if;
    if lower(w) = any(common) then if not lower(w) = any(known) then known := known || lower(w); end if;
    elsif w ~ '[0-9]' or w ~ '^[A-Z]{2,4}$' then null;                                   -- 15-9, 10/10, AMC
    elsif lower(w) !~ '[aeiouy]' or length(w) < 2 or length(w) > 20                       -- hjnb, m
       or lower(w) ~ '[bcdfghjklmnpqrstvwxz]{5}' or lower(w) ~ '[aeiou]{4}' or lower(w) ~ '(.)\1\1'
       or lower(w) ~ '(asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|tyui|yuio|uiop|zxcv|xcvb|cvbn|vbnm)' or lower(w) in ('asd', 'qwe', 'zxc', 'jkl') then bad := bad + 1; end if;
  end loop;
  -- at least 5 words, 4 of them different, 2 everyday words (a quarter of a long one), and at most one in five that can't be a word (typos are fine)
  return n + length(cjk) / 2 >= 5 and cardinality(seen) + length(cjk) >= 4 and (cardinality(known) >= 2 or length(cjk) >= 4) and cardinality(known) * 4 >= least(n, 24) - length(cjk) and bad * 5 <= n;
end $fn$;
revoke all on function private.win_ok(text) from public;

-- the boy hears why, before anything is saved; the same win can't be logged twice in a day (a double tap paid twice)
create or replace function private.win_guard() returns trigger
language plpgsql security definer set search_path to '' as $fn$
begin
  if not new.by_kid or new.kid = 'jonah' or private.my_kid() is null then return new; end if;
  if tg_op = 'UPDATE' and new.title is not distinct from old.title then return new; end if;
  if not private.win_ok(new.title) then raise exception 'Tell it in a sentence with real words: at least 5 words about what you did.' using hint = 'win_words'; end if;
  perform pg_advisory_xact_lock(hashtext('win:' || new.kid));
  if exists (select 1 from public.entries e where e.kid = new.kid and e.date = new.date and e.by_kid and e.id <> new.id and lower(btrim(e.title)) = lower(btrim(new.title))) then
    raise exception 'You already logged this win today.' using hint = 'win_twice'; end if;
  return new;
end $fn$;
create or replace trigger win_guard before insert or update on public.entries for each row execute function private.win_guard();

-- and no points without real words, whichever page sent it
create or replace function private.pts_entry() returns trigger
language plpgsql security definer set search_path to '' as $fn$
declare r record := coalesce(new, old); n int;
begin
  if tg_op = 'DELETE' or new.tone is distinct from 'positive' then perform private.unaward(r.kid, 'win:' || r.id); perform private.unaward(r.kid, 'praise:' || r.id); return null; end if;
  if r.date < private.points_start() then return null; end if;
  if new.by_kid then
    if r.kid <> 'jonah' and not private.win_ok(new.title) then return null; end if;
    select count(*) into n from public.point_ledger where kid = r.kid and date = r.date and source = 'win' and ref <> 'win:' || r.id;
    if n < 3 or exists (select 1 from public.point_ledger where kid = r.kid and ref = 'win:' || r.id) then
      perform private.award(r.kid, r.date, 8, 'win', 'win:' || r.id, 'Logged a win: ' || left(new.title, 60), '记录进步：' || left(new.title, 60)); end if;
  else
    perform private.award(r.kid, r.date, 10, 'praise', 'praise:' || r.id, 'A parent noticed: ' || left(new.title, 60), '爸妈看到了：' || left(new.title, 60));
  end if;
  return null;
end $fn$;
