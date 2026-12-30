// 🐢 The AMC day is finished work, not minutes (Bobby 2026-12-29: "Build all three", for Eric and Ellis). From Dec 30 to Jan 22:
//   1. The day is the contest set, the topic of the day and 10 careful practice problems. Then AMC practice closes and his game opens (it used to be 90 or 60 minutes).
//   2. After 3 quick misses in a row, practice stops until he has worked one problem out on paper and typed the answer.
//   3. Grammar and reading come before any practice beyond the set and the topic.
// The AMC app, the hub and the fencing app all ask here, so they agree. What the words mean (ours, not Bobby's: he gave no seconds):
//   careful     = at least 20 s with the problem on screen before his first answer, and right by his second try. A stop's paper problem he gets right counts too.
//   quick miss  = not right on the first try, and that first answer came in under 20 s.
//   never stuck = 20 tries at a careful pace finish the day as well, however many were right; a stop opens again after two problems.
// Everything is worked out from the answer log, so two devices can't disagree. Points don't read any of this.
(function (g) {
  const FROM = "2026-12-30", TO = "2027-01-22", KIDS = ["eric", "ellis"], NEED = 10, CAP = 20, SLOW = 20, RUN = 3, MODES = ["gym", "basic", "challenge", "mixed"];
  const on = (kid, d) => KIDS.includes(kid) && d >= FROM && d <= TO;
  const answers = (P, d) => ((P && P.events) || []).filter(e => e && e.d === d && MODES.includes(e.m) && "ok" in e && !e.rep);
  const secs = e => e.vs != null ? +e.vs : +e.s || 0; // vs = seconds on screen, saved when the page was hidden for part of the time
  const got = e => e.ok === true || e.got === 1; // got = right on his second try
  const quickMiss = e => e.ok !== true && secs(e) < SLOW;
  const stops = (P, d) => (((P && P.stops) || {})[d]) || [];
  const openStop = (P, d) => stops(P, d).find(s => !s.doneAt) || null;
  const run = (P, d) => { const since = Math.max(0, ...stops(P, d).map(s => s.doneAt || 0)), l = answers(P, d).filter(e => (e.ts || 0) > since); let n = 0; for (let i = l.length - 1; i >= 0 && quickMiss(l[i]); i--) n++; return n; }; // quick misses in a row, right now
  function tally(P, d) {
    const l = answers(P, d), slow = l.filter(e => secs(e) >= SLOW), st = stops(P, d).filter(s => s.doneAt && !s.skip);
    const right = slow.filter(got).length + st.filter(s => s.ok).length, tries = slow.length + st.length;
    return { n: l.length, first: l.filter(e => e.ok === true).length, right, tries, quick: l.filter(e => secs(e) < SLOW).length, stops: st.length, full: right >= NEED || tries >= CAP }; }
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
  g.AMCDAY = { FROM, TO, KIDS, NEED, CAP, SLOW, RUN, MODES, on, answers, secs, got, quickMiss, stops, openStop, run, tally, doneAt, merge, value, same, unit, typable };
})(typeof window !== "undefined" ? window : globalThis);
