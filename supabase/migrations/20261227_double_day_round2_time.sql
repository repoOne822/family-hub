-- Double day (Bobby, Dec 27 2026: "Double Ellis's work for today"): a second contest set is saved under "<date>#2" and its answers carry r: 2.
-- private.answer_spans caps a set's answers at the moment that set's clock ran out, so round 2 must look at round 2's own finish time.
-- Without this, round 2's minutes would be moved back onto round 1 and lost. Nothing else changes (tried on Dec 23 to 27 for both boys: same numbers).
do $m$ declare s text := pg_get_functiondef('private.answer_spans(text,date,integer)'::regprocedure); a text := $a$rec.js -> 'sprint' -> (z ->> 'd') -> 'finishedAt'$a$;
begin
  if position('#2' in s) > 0 then return; end if;
  if (length(s) - length(replace(s, a, ''))) / length(a) <> 1 then raise exception 'answer_spans changed: look first'; end if;
  execute replace(s, a, $b$rec.js -> 'sprint' -> ((z ->> 'd') || case when z ->> 'r' = '2' then '#2' else '' end) -> 'finishedAt'$b$);
end $m$;
