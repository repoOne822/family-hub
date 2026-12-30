// 🐢 The AMC day is finished work, not minutes (Bobby 2026-12-29: "Build all three", for Eric and Ellis). From Dec 30 to Jan 22:
//   1. The day is the contest set, the topic of the day and 10 careful practice problems. Then AMC practice closes and his game opens (it used to be 90 or 60 minutes).
//   2. After 3 quick misses in a row, practice stops until he has worked one problem out on paper and typed the answer.
//   3. Grammar and reading come before any practice beyond the set and the topic.
// The AMC app, the hub and the fencing app all ask here, so they agree. What the words mean (ours, not Bobby's: he gave no seconds):
//   careful     = at least 20 s with the problem on screen before his first answer, and right by his second try. A stop's paper problem he gets right counts too.
//   quick miss  = not right on the first try, and that first answer came in under 20 s.
//   never stuck = 20 tries at a careful pace finish the day as well, however many were right; a stop opens again after two problems.
// Everything is worked out from the answer log, so two devices can't disagree. Points don't read any of this.
//
// ⏱️ Lost time (Bobby 2026-12-29: "If the error rate remains high and the negative behaviors remains consistent, then add the lost time to his overall time").
//   lost   = time off the page in the MIDDLE of an AMC problem (another tab, app or window, trips of 2 s or more). A trip of 10 minutes or more is a break (lunch, a class)
//            and isn't lost time, nor is anything between two problems. From one window straight to the next is one trip.
//   a sign day = more than half of his first tries wrong AND 10 minutes or more lost (with at least 10 problems, so a short day proves nothing).
//   two sign days in a row (the first one that can count is Dec 29) add the lost minutes of the second one to the day after it, 30 at most. Nothing carries further.
//   making it up = after the 10 careful problems, the time on the page of every problem he takes at a careful pace, right or wrong: up to 3 minutes a problem,
//            and up to 1 minute before it for reading the last solution. Quick answers add nothing, and two devices at once count once. The day ends at 5 AM either way.
// To change a number, change it in the next lines: SIGN_FROM, WRONG, LOST, LEAST, ADD, BREAK, EACH, READ.
(function (g) {
  const FROM = "2026-12-30", TO = "2027-01-22", KIDS = ["eric", "ellis"], NEED = 10, CAP = 20, SLOW = 20, RUN = 3, MODES = ["gym", "basic", "challenge", "mixed"];
  const SIGN_FROM = "2026-12-29", WRONG = 0.5, LOST = 10, LEAST = 10, ADD = 30, BREAK = 600, EACH = 180, READ = 60; // a share, minutes, problems, minutes, then seconds
  const on = (kid, d) => KIDS.includes(kid) && d >= FROM && d <= TO;
  const answers = (P, d) => ((P && P.events) || []).filter(e => e && e.d === d && MODES.includes(e.m) && "ok" in e && !e.rep);
  const secs = e => e.vs != null ? +e.vs : +e.s || 0; // vs = seconds on the page, saved when he left it for part of the time
  const got = e => e.ok === true || e.got === 1; // got = right on his second try
  const quickMiss = e => e.ok !== true && secs(e) < SLOW;
  const stops = (P, d) => (((P && P.stops) || {})[d]) || [];
  const openStop = (P, d) => stops(P, d).find(s => !s.doneAt) || null;
  const run = (P, d) => { const since = Math.max(0, ...stops(P, d).map(s => s.doneAt || 0)), l = answers(P, d).filter(e => (e.ts || 0) > since); let n = 0; for (let i = l.length - 1; i >= 0 && quickMiss(l[i]); i--) n++; return n; }; // quick misses in a row, right now
  function tally(P, d) {
    const l = answers(P, d), slow = l.filter(e => secs(e) >= SLOW), st = stops(P, d).filter(s => s.doneAt && !s.skip);
    const right = slow.filter(got).length + st.filter(s => s.ok).length, tries = slow.length + st.length;
    const over = ((P && P.prac) || {})[d], fin = !!(over && over.doneAt), base = right >= NEED || tries >= CAP, add = fin ? +over.add || 0 : extra(P, d), made = fin ? add * 60 : add && base ? Math.min(add * 60, madeUp(P, d)) : 0; // add = minutes added to this day, made = seconds of them done. A finished day keeps what it finished with
    return { n: l.length, first: l.filter(e => e.ok === true).length, right, tries, quick: l.filter(e => secs(e) < SLOW).length, stops: st.length, base, add, made, full: base && made >= add * 60 }; }
  const back = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() - n); return x.toISOString().slice(0, 10); };
  const offOf = sg => { const o = (+(sg || {}).h || 0) + (+(sg || {}).w || 0); if (!o) return [0, 0]; const b = "b" in sg ? Math.min(o, +sg.b || 0) : o >= BREAK ? o : 0; return [o - b, b]; }; // [lost, break] in seconds. b = the part of h and w that was trips of 10 min or more; answers saved before Dec 30 don't have it
  function dayOf(P, d) { // one AMC day, every kind of problem: how much he missed on the first try, and how long he was off the page in the middle of a problem
    const l = ((P && P.events) || []).filter(e => e && e.d === d && "ok" in e && !e.left && e.m !== "read" && e.m !== "scratch"), tried = l.filter(e => !e.rep && !e.blank);
    let lost = 0, brk = 0; const add = sg => { const [a, b] = offOf(sg); lost += a; brk += b; }; l.forEach(e => add(e.sg));
    const day = (x, k) => x.doneAt && g.fhDay ? g.fhDay(x.doneAt) : k, fixes = (l, k) => Object.values(l || {}).forEach(x => { if (x && day(x, k) === d) [].concat(x.miss || [], x.twin || []).forEach(t => add(t && t.sg)); }); // the new problems inside a fix list, on the day he did them
    [(P && P.sprint) || {}, (P && P.plan) || {}].forEach(o => Object.keys(o).forEach(k => fixes(o[k] && o[k].fix, k.slice(0, 10)))); ((P && P.fixLog) || []).forEach(f => f && fixes(f.store, f.d));
    const n = tried.length, wrong = tried.filter(e => e.ok !== true).length; return { n, wrong, lost, brk, sign: d >= SIGN_FROM && n >= LEAST && wrong > n * WRONG && lost >= LOST * 60 }; }
  function extra(P, d) { if (!P || d < FROM || d > TO) return 0; const y = dayOf(P, back(d, 1)); return y.sign && dayOf(P, back(d, 2)).sign ? Math.min(ADD, Math.round(y.lost / 60)) : 0; } // minutes added to day d
  function madeUp(P, d) { // seconds, counted from the moment the 10 careful problems (or the 20 tries) were in
    let right = 0, tries = 0, sum = 0, end = 0; const list = answers(P, d).map(e => { const slow = secs(e) >= SLOW; const all = +e.total || +e.s || 0, read = Math.min(READ, +e.g || 0); return { ts: e.ts || 0, slow, ok: got(e), from: (e.ts || 0) - (all + read) * 1000, s: Math.min(EACH, Math.max(0, all - (+(e.sg || {}).h || 0) - (+(e.sg || {}).w || 0))) + read }; }) // g = seconds he read the solution before going on
      .concat(stops(P, d).filter(s => s.doneAt && !s.skip).map(s => ({ ts: s.doneAt, slow: true, ok: !!s.ok, s: (s.items || []).reduce((n, x) => n + Math.min(EACH, (x.tries || []).reduce((m, t) => m + (+t.s || 0), 0)), 0), stop: 1 }))).sort((a, b) => a.ts - b.ts);
    for (const x of list) { if (x.slow) { if (right >= NEED || tries >= CAP) sum += x.stop ? x.s : Math.min(x.s, Math.max(0, (x.ts - Math.max(end, x.from)) / 1000)); tries++; if (x.ok) right++; } if (!x.stop) end = Math.max(end, x.ts); }
    return Math.round(sum); }
  const doneAt = (P, d) => (((P && P.prac) || {})[d] || {}).doneAt || 0;
  // two copies of the save (two tabs or two devices): keep every stop, the further copy of each, and the first finish. a is kept as the same object, because its page may be using it.
  function merge(a, b) {
    if (b && b.stops) { a.stops = a.stops || {}; for (const d of Object.keys(b.stops)) { const mine = a.stops[d] = a.stops[d] || [], far = s => (s.doneAt ? 1e3 : 0) + (s.items || []).reduce((n, x) => n + 10 + (x.tries || []).length, 0);
      for (const s of b.stops[d] || []) { const o = mine.find(x => x.at === s.at); if (!o) mine.push(s); else if (far(s) > far(o)) Object.assign(o, s); } mine.sort((x, y) => x.at - y.at); } }
    if (b && b.prac) { a.prac = a.prac || {}; for (const d of Object.keys(b.prac)) { const x = a.prac[d], y = b.prac[d]; if (!x || (y.doneAt && (!x.doneAt || y.doneAt < x.doneAt))) a.prac[d] = y; } }
    return a; }
  // typed answers: a plain number, a fraction, a mixed number or a decimal; $, commas, %, °, π and spaces don't matter
  const value = t => { const mix = /^\s*(\d+)\s+(\d+)\s*\/\s*(\d+)\s*$/.exec(String(t == null ? "" : t)); if (mix) return +mix[3] ? +mix[1] + +mix[2] / +mix[3] : null;
    const s = String(t == null ? "" : t).replace(/pi\b/ig, "").replace(/[\s,$%°π]/g, "").replace(/[−–]/g, "-"), m = /^(-?\d+(?:\.\d+)?|-?\.\d+)(?:\/(\d+(?:\.\d+)?))?$/.exec(s); if (!m || +m[2] === 0) return null; return m[2] ? +m[1] / +m[2] : +m[1]; };
  const same = (x, y) => { let a = value(x); const b = value(y), near = (p, q) => Math.abs(p - q) < 1e-9 * Math.max(1, Math.abs(q)); if (a == null || b == null) return false; const pc = /%/.test(x) && !/%/.test(y); if (pc) a /= 100; // y is the key; 50% is right for 1/2
    if (near(a, b)) return true; const dec = /\.(\d+)/.exec(String(x)), k = (dec ? dec[1].length : 0) + (pc ? 2 : 0); return /\//.test(String(y)) && !/\//.test(String(x)) && k >= 2 && near(a, +b.toFixed(k)); }; // 0.33 or 33% for 1/3
  const unit = c => { const m = /(π|°|%)\s*$/.exec(String(c)); return m ? m[1] : /^\s*\$/.test(String(c)) ? "$" : ""; };
  const typable = p => !!(p && p.q && p.c && p.c.length && p.c.every(x => value(x) != null) && new Set(p.c.map(unit)).size === 1 && !/^which\b|of the (five|choices)|answer choices/i.test(p.q)); // a problem that makes sense with no choices to look at
  g.AMCDAY = { FROM, TO, KIDS, NEED, CAP, SLOW, RUN, MODES, LOST, ADD, on, back, dayOf, extra, answers, secs, got, quickMiss, stops, openStop, run, tally, doneAt, merge, value, same, unit, typable };
})(typeof window !== "undefined" ? window : globalThis);
