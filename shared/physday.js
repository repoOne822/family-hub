// 🧲 Eric's physics hour (Bobby 2026-12-29: "Eric really needs work on his physics, set 1 hour plan each day plus AMC"). Every day from FROM on, with no end date.
// The hour is a set plan inside the Physics app (physics/hour.js), on top of the AMC day: warm-up, lesson, problems that climb in small steps, fixing his mistakes,
// explaining the idea in his own words, and a last stretch of mixed problems up to 60 minutes. The Physics app and the hub both ask here, so they agree.
// The hour is Bobby's number. The rest is ours:
//   counted  = time with the page in front, up to 3 minutes for each answer or page he reads (the hub's own clock uses the same 3 minutes, so app_time is never lower for the same work)
//   quick    = a wrong answer in under 20 s. It counts nothing, so guessing can't fill the hour. Right or wrong, careful work counts, so he can't get stuck.
//   a mistake is kept by KIND of problem (due["disp.3.0"] = idea, step, kind) and stays open until he gets that same kind right (Bobby 2026-12-30, "All four"). Until Dec 30 it was kept by step.
//   done     = every part finished AND 60 counted minutes. A day he doesn't finish stays as it is; nothing is carried to the next day except the ideas he still misses.
// ⏱️ From QUAL_FROM on only QUALIFIED minutes count, as in his AMC (Bobby 2026-12-30, "All four": "Count only qualified minutes, as in AMC"; shared/amcday.js has the AMC rule):
//   a problem adds its time, right or wrong, up to 3 minutes for both tries together, when he had the page in front all through it, copied nothing, had no side panel open
//   and took at least 20 s before his first answer. Otherwise that problem adds nothing; minutes he already has stay.
//   Unlike AMC, the parts of the hour that are reading or writing (the idea, worked examples, what went wrong, his own explanation) count too, on the same terms, because they are
//   part of Bobby's hour. Days before QUAL_FROM keep the minutes they had.
// Everything is worked out from the answer log (events with m "hour"), so two devices can't disagree. No points read or pay any of this.
// To change a number, change it in the next lines.
(function (g) {
  const FROM = "2026-12-30", KIDS = ["eric"], MIN = 60, NEED = MIN * 60, CAP = 180, SLOW = 20, OPEN = 10, WARM = 5, CLIMB_TO = 40 * 60, FIXMAX = 5, ROW = 4, ROW_S = 40; // seconds, except MIN (minutes), WARM and FIXMAX (problems)
  const PARTS = ["warm", "learn", "climb", "fix", "say", "last"];
  const QUAL_FROM = "2026-12-31", OLD_AWAY = 3; // OLD_AWAY: seconds off the page in an answer from a page opened before this rule (it has no v and no signs)
  const on = (kid, d) => KIDS.includes(kid) && d >= FROM;
  const log = (P, d) => ((P && P.events) || []).filter(e => e && e.m === "hour" && e.d === d);
  const secs = e => Math.max(0, +(e.vs != null ? e.vs : e.secs) || 0); // vs = seconds with the page in front, saved when he left it for part of the time
  const answer = e => "ok" in e || e.try === 2;
  const own = e => e.a != null ? +e.a || 0 : secs(e); // on this problem alone; vs also holds up to 45 s of reading the feedback of the one before
  const quick = e => answer(e) && e.ok !== true && e.got !== 1 && own(e) < SLOW;
  // four problems in a row missed on the first try, each in under 40 s: from the fourth on they count nothing until he takes his time or gets one right (guessing slowly)
  const rushed = (e, run) => "ok" in e && e.ok !== true && own(e) < ROW_S && run >= ROW - 1;
  function rushing(list) { let run = 0, last = false; for (const e of list) if ("ok" in e) { last = rushed(e, run); run = e.ok !== true && own(e) < ROW_S ? run + 1 : 0; } return last; } // was his last answer one of those?
  function counted(list) { // seconds; two devices at once count once
    let sum = 0, end = 0, run = 0;
    for (const e of list.slice().sort((a, b) => a.ts - b.ts)) { const from = e.ts - (+e.secs || 0) * 1000, free = Math.max(0, (e.ts - Math.max(end, from)) / 1000), no = quick(e) || rushed(e, run); if ("ok" in e) run = e.ok !== true && own(e) < ROW_S ? run + 1 : 0; if (!no) sum += Math.min(CAP, secs(e), free); end = Math.max(end, e.ts); }
    return Math.round(sum); }
  // why an entry of the log adds no time: "left" | "copy" | "panel" | "" (it does). The page notes what happened as sg, like AMC: h, w = seconds away (trips of 2 s or more), c = copies, p = seconds beside a side panel
  const why = e => { const g = e.sg || {}; return (+g.h || 0) + (+g.w || 0) > 0 || (!e.v && (+e.secs || 0) - secs(e) >= OLD_AWAY) ? "left" : e.cp || g.c ? "copy" : g.p ? "panel" : ""; };
  function qual(list) { // { secs, n = problems that count, left, copy, panel, quick = problems that don't, last = the newest answer: { no, got } }
    const o = { secs: 0, n: 0, left: 0, copy: 0, panel: 0, quick: 0, last: null }; let run = 0, cur = null; const used = []; // used = the stretches of the clock that already count: two devices at the same moment count once, and a second device can never take minutes away. cur = the problem he is on: q, why it adds nothing, seconds it gave so far
    for (const e of list.slice().sort((a, b) => a.ts - b.ts)) {
      const from = e.ts - (+e.secs || 0) * 1000, first = "ok" in e; let no = why(e), got = 0;
      if (first) { const slowRun = rushed(e, run); run = e.ok !== true && own(e) < ROW_S ? run + 1 : 0; if (!no && own(e) < SLOW) no = "quick"; if (no) o[no]++; else if (slowRun) no = "row"; else o.n++; cur = { q: e.q, no, got: 0 }; }
      else if (e.try === 2) { const same = cur && cur.q === e.q; if (same && cur.no) no = cur.no; else if (no) { if (same) { cur.no = no; o.n--; o[no]++; } } else if (quick(e)) no = "fast"; }
      if (!no) { const free = (e.ts - from - used.reduce((n, [a, b]) => n + Math.max(0, Math.min(b, e.ts) - Math.max(a, from)), 0)) / 1000; let a = from, b = e.ts; for (let i = used.length - 1; i >= 0; i--) if (used[i][0] <= b && used[i][1] >= a) { a = Math.min(a, used[i][0]); b = Math.max(b, used[i][1]); used.splice(i, 1); } used.push([a, b]);
        got = Math.min(CAP - (cur && cur.q === e.q && answer(e) ? cur.got : 0), secs(e), free); got = Math.max(0, got); o.secs += got; if (cur && answer(e)) cur.got += got; }
      if (answer(e)) o.last = { no, got: Math.round(got) }; }
    o.secs = Math.round(o.secs); return o; }
  const day = (P, d) => (((P && P.hour) || {}).days || {})[d] || null;
  function tally(P, d) {
    const l = log(P, d), a = l.filter(e => "ok" in e), D = day(P, d) || {};
    const s = !l.length && D.sum ? D.sum : null; // the answer log keeps his last 1500 answers; older days keep their totals
    const Q = d >= QUAL_FROM && !s ? qual(l) : null, out = s ? s.out : Q ? { left: Q.left, copy: Q.copy, panel: Q.panel, quick: Q.quick } : null; // out = problems that added nothing, and why
    return { secs: s ? s.secs : Q ? Q.secs : counted(l), ...(out ? { out } : {}), n: s ? s.n : a.length, first: s ? s.first : a.filter(e => e.ok === true).length, quick: s ? s.quick || 0 : a.filter(quick).length, slowWrong: a.filter(e => e.ok !== true && own(e) >= SLOW && own(e) <= SLOW + 4).length,
      done: !!D.doneAt, doneAt: D.doneAt || 0, part: D.part || "", idea: D.idea || "", title: D.title || "", step: D.step || 0, fixed: D.fixed || 0, open: D.open || 0, started: l.length > 0 || !!D.at }; }
  // ---- two copies of the save (two tabs, two devices, an old open page): a is kept as the same object, because its page may be using it ----
  const keyOf = e => `${e.ts || 0}|${e.m || ""}|${e.t || ""}|${e.q || ""}|${e.part || ""}|${e.try || ""}|${e.s == null ? "" : e.s}`;
  function merge(a, b) {
    if (!a || typeof a !== "object") return b; if (!b || typeof b !== "object" || a === b) return a;
    if (Array.isArray(b.events)) { const seen = new Set((a.events || []).map(keyOf)), add = b.events.filter(e => e && !seen.has(keyOf(e)) && seen.add(keyOf(e))); if (add.length) { a.events = (a.events || []).concat(add).sort((x, y) => (x.ts || 0) - (y.ts || 0)).slice(-1500); } }
    if (Array.isArray(b.sessions)) { a.sessions = a.sessions || []; for (const x of b.sessions) { if (!x || x.id == null) continue; const o = a.sessions.find(y => y.id === x.id); if (!o) a.sessions.push(x); else if ((x.active || 0) > (o.active || 0)) o.active = x.active; } a.sessions.sort((x, y) => x.id - y.id); if (a.sessions.length > 300) a.sessions.splice(0, a.sessions.length - 300); }
    const far = { cp: x => (x.passed ? 1e6 : 0) + (x.tries || []).length, tests: x => (x.log || []).length, lessons: x => (x.read == null ? -1 : x.read) * 100 + (x.best || 0) * 10 + (x.pBest || 0) };
    for (const f of Object.keys(far)) { if (!b[f]) continue; a[f] = a[f] || {}; for (const k of Object.keys(b[f])) if (!a[f][k]) a[f][k] = b[f][k]; else if (far[f](b[f][k]) > far[f](a[f][k])) Object.assign(a[f][k], b[f][k]); }
    if (Array.isArray(b.cpAsked)) { const s = new Set(a.cpAsked || []); const add = b.cpAsked.filter(q => !s.has(q)); if (add.length) a.cpAsked = (a.cpAsked || []).concat(add); }
    if (Array.isArray(b.quizzes) && b.quizzes.length > (a.quizzes || []).length) a.quizzes = b.quizzes;
    if (b.hour) { const H = a.hour = a.hour || {}, B = b.hour; H.days = H.days || {}; H.base = H.base || {}; H.due = H.due || {}; H.seen = H.seen || {};
      for (const d of Object.keys(B.days || {})) { const x = H.days[d], y = B.days[d]; if (!x) H.days[d] = y; else if (x !== y && ((y.doneAt && !x.doneAt) || (!!y.doneAt === !!x.doneAt && (y.rev || 0) > (x.rev || 0)))) { for (const k of Object.keys(x)) delete x[k]; Object.assign(x, y); } }
      for (const k of Object.keys(B.due || {})) if (!H.due[k] || (B.due[k].at || 0) > (H.due[k].at || 0)) H.due[k] = B.due[k];
      for (const k of Object.keys(B.base || {})) { const x = H.base[k], y = B.base[k]; if (!x) H.base[k] = y; else if (x !== y) { const nw = (y.at || 0) > (x.at || 0) ? y : x, xr = x.r || 0, yr = y.r || 0, s = xr === yr ? Math.max(x.s || 0, y.s || 0) : (yr > xr ? y : x).s; Object.assign(x, { s, r: Math.max(xr, yr), days: nw.days, at: nw.at }); } } // a passed step stays passed; r counts the times an idea was started over
      for (const k of Object.keys(B.seen || {})) H.seen[k] = 1; }
    return a; }
  // ---- the hour is also kept beside the Physics save, under its own name. A page opened before Dec 30 rewrites the Physics save without it and never touches this one ----
  const hourKey = kid => `${kid}_physics_hour`, progKey = kid => `${kid}_physics_progress`;
  const pack = P => { const ds = Object.keys((P.hour || {}).days || {}).sort().slice(-2); return { hour: P.hour, events: (P.events || []).filter(e => e && e.m === "hour" && ds.includes(e.d)) }; };
  const join = (P, X) => X && X.hour ? merge(P || { events: [] }, X) : P; // the save with the hour put back
  const both = (get, kid) => { const p = get(progKey(kid)), x = get(hourKey(kid)); return p || x ? join(p, x) : null; }; // get(key) → the parsed copy
  g.PHYDAY = { QUAL_FROM, why, qual, hourKey, progKey, pack, join, both, rushing, ROW, ROW_S, FROM, KIDS, MIN, NEED, CAP, SLOW, OPEN, WARM, CLIMB_TO, FIXMAX, PARTS, on, log, secs, quick, counted, day, tally, merge };
})(typeof window !== "undefined" ? window : globalThis);
