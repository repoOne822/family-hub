// Contest-set problem kinds (amc/gym4.js; Bobby Dec 26: "Make them harder", "we want to make sure they understand the concepts thorougly").
// 1. Every kind, thousands of draws: its own second check, 5 different choices, clean text, a big idea that gives nothing away.
// 2. Every daily set from Dec 27 to Jan 22 for both boys: 10 problems, the promised share from the end of the contest, half from weak topics,
//    never one he has met, and an idea he missed comes back once.
import fs from "fs"; import vm from "vm";
const N = +(process.env.GYM4_N || 600);
const ctx = { window: {}, Math, console }; ctx.window.window = ctx.window; vm.createContext(ctx);
for (const f of ["amc/gym.js", "amc/gym2.js", "amc/gym3.js", "shared/qkeys.js", "mock/data.js", "amc/realtests.js"]) vm.runInContext(fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"), ctx);
const G = ctx.window.AMC_GYM, before = JSON.stringify(Object.keys(G.NEW).map(id => [id, G.typeCount(id)]));
vm.runInContext(fs.readFileSync(new URL("../amc/gym4.js", import.meta.url), "utf8"), ctx);
const X = G.contest, Q = ctx.window.QKEYS; let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
ok(JSON.stringify(Object.keys(G.NEW).map(id => [id, G.typeCount(id)])) === before, "the gym, checkpoints, exams and daily plan keep exactly the kinds they had");
ok(X.K.filter(k => k.old).length === 62 && X.K.filter(k => !k.old).length === 65, `65 new kinds and 62 older ones, each with its place (${X.K.length} in all)`);
{ let total = 0, fails = 0; const few = [];
  for (const k of X.K) { let n = 0; for (let i = 0; i < (k.old ? 60 : N); i++) { const p = X.make(k.tid); if (!p) continue; n++; total++; const m = [];
      if (p.tid !== k.tid || p.lv !== k.band) m.push("wrong kind"); if (p.a < 0 || p.c.length !== 5 || new Set(p.c).size !== 5) m.push("choices"); if (/NaN|undefined|Infinity|null|\d\.\d{4}/.test(p.q + p.c.join(" ") + p.steps.join(" ") + p.trap)) m.push("text");
      if (p.steps.length !== 4 || !p.idea) m.push("steps"); if (/\d{2}/.test(p.idea.replace(/360°|180°|\b25\b|\b10\b/g, ""))) m.push("numbers in the big idea");
      if (m.length) { fails++; if (fails < 15) console.log("BAD", k.tid, m.join("; "), "|", p.q, "|", p.c.join(" / ")); } }
    if (n < (k.old ? 50 : N * 0.9)) few.push(`${k.tid} ${n}`); }
  ok(!fails && !few.length, `${total} problems drawn, ${fails} bad` + (few.length ? "; too few of " + few.join(", ") : "")); }
// the real contest's topic mix, as in amc/index.html (WEIGHT, pickTopic)
const topics = Object.keys(G.G), W = {}; Object.values(ctx.window.AMC_REAL).forEach(t => t.forEach(x => { W[x] = (W[x] || 0) + 1; })); topics.forEach(id => { W[id] = Math.max(W[id] || 0, 3); });
const pickTopic = pool => { const tot = pool.reduce((s, id) => s + W[id], 0); let r = Math.random() * tot; for (const id of pool) { r -= W[id]; if (r <= 0) return id; } return pool[pool.length - 1]; };
for (const [kid, weak] of [["eric", ["parity", "stats", "factors", "counting"]], ["ellis", ["parity", "circles", "factors", "volumes", "stats", "probability"]]]) {
  const met = new Set(); Object.values(ctx.window.AMC_MOCK.forms).flat().forEach(x => Q.near(x.q).forEach(k => met.add(k)));
  const keys = q => [Q.qh(q), ...Q.near(q)], mark = q => keys(q).forEach(k => met.add(k)), seen = q => keys(q).some(k => met.has(k));
  for (let i = 0; i < 1500; i++) mark(G.makeAt(topics[i % topics.length], 3 + i % 3).q); // he has already met about 1,500 problems
  const past = {}; let rep = 0, short = 0, mixBad = 0, weakBad = 0, sameKind = 0, backs = 0, wantBack = 0, due = [], sets = 0; const heavy = [];
  for (let day = 4; day <= 30; day++) { const week = Math.floor(day / 7), hits = []; const L = X.build({ week, day, weak, topics, pickTopic, seen, mark: q => { if (seen(q)) hits.push(q); mark(q); }, past, due }); sets++;
    rep += hits.length; if (L.length !== 10) short++; wantBack += Math.min(2, due.length); backs += L.filter(p => p.back && due.includes(p.tid)).length;
    const m = X.mix(week), c = { 3: 0, 4: 0, 5: 0 }; L.forEach(p => c[p.lv]++); if (!due.length && (c[5] !== m[5] || c[4] !== m[4])) mixBad++; if (!due.length && L.filter(p => weak.includes(p.topic)).length < 5) weakBad++;
    if (new Set(L.map(p => p.tid)).size !== L.length) sameKind++; if (L.some((p, i) => i && p.lv < L[i - 1].lv)) mixBad++; heavy.push(c[5]);
    L.forEach(p => { past[p.tid] = (past[p.tid] || 0) + 1; const t = X.make(p.tid); if (t && !seen(t.q)) mark(t.q); }); due = day % 3 === 0 ? L.slice(0, 3).map(p => p.tid) : []; }
  ok(!rep && !short, `${kid}: ${sets} daily sets, all with 10 problems, ${rep} he had met`); ok(!mixBad && !weakBad && !sameKind, `${kid}: easiest first, ${Math.min(...heavy)} to ${Math.max(...heavy)} from the end of the contest, at least half from weak topics, no kind twice in a set`);
  ok(backs === wantBack, `${kid}: ideas he missed came back with new numbers (${backs} of ${wantBack})`); }
if (bad) { console.log(`${bad} failed`); process.exit(1); } console.log("all contest-kind checks passed");
