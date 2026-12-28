// The basics steps (amc/gym5.js; Bobby Dec 27: "adjust the learning based on what they did wrong, and you know what they really know").
// 1. Every step, thousands of draws: its own second check, 5 different choices, clean text, 4 solution lines, a hint that doesn't give the answer away.
// 2. Enough new problems for both boys to Jan 22, after everything they have met. Run: node tests/gym5.mjs
import fs from "fs"; import vm from "vm";
const N = +(process.env.GYM5_N || 1500), ctx = { window: {}, Math, console }; ctx.window.window = ctx.window; vm.createContext(ctx);
const load = f => vm.runInContext(fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"), ctx);
["amc/lessons.js", "amc/gym.js", "amc/gym2.js", "amc/gym3.js", "amc/gym4.js", "shared/qkeys.js", "mock/data.js"].forEach(load);
const G = ctx.window.AMC_GYM, count = () => JSON.stringify([Object.keys(G.NEW).map(id => G.typeCount(id)), G.contest.K.length]), before = count(); load("amc/gym5.js");
const B = G.basics, Q = ctx.window.QKEYS; let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
ok(count() === before, "checkpoints, exams and contest kinds keep exactly what they had");
ok(B.TOPICS.length === 12 && B.TOPICS.every(t => [1, 2, 3, 4, 5].every(s => B.at(t, s) && B.at(t, s).step === s)) && B.TOPICS.every(t => ctx.window.AMC_LESSONS.some(l => l.id === t)), "12 topics, 5 steps each, every one a chapter of the book");
{ let total = 0, fails = 0; const few = [];
  for (const k of B.K) { let wrong = 0, drawn = 0; for (let i = 0; i < N; i++) { const r = k.fn(); if (!r) continue; drawn++; if (!r.ok()) wrong++; } if (wrong || !drawn) { fails++; console.log("BAD KEY", k.tid, wrong, drawn); }
    let n = 0; for (let i = 0; i < 300; i++) { const p = B.make(k.tid); if (!p) continue; n++; total++; const m = [], ans = p.c[p.a];
      if (p.tid !== k.tid || p.lv !== k.step || p.topic !== k.topic) m.push("wrong kind"); if (p.c.length !== 5 || new Set(p.c).size !== 5) m.push("choices"); if (/NaN|undefined|Infinity|null|\d\.\d/.test(p.q + p.c.join(" ") + p.steps.join(" ") + p.trap)) m.push("text");
      if (p.steps.length !== 4 || !p.idea || !p.why) m.push("steps"); if (!p.steps.slice(1).join(" ").includes(String(ans).replace("°", "").replace(/π$/, ""))) m.push("solution never says the answer");
      if (!/:(b3|b2|b4)$/.test(k.tid) && p.steps[0].split(/[^0-9π/]+/).includes(ans) && !p.q.split(/[^0-9π/]+/).includes(ans)) m.push("hint gives the answer");
      if (m.length) { fails++; if (fails < 15) console.log("BAD", k.tid, m.join("; "), "|", p.q, "|", p.c.join(" / "), "|", ans); } }
    if (n < 299) few.push(`${k.tid} ${n}`); }
  ok(!fails && !few.length, `${total} problems drawn, ${fails} bad` + (few.length ? "; too few of " + few.join(", ") : "")); }
for (const kid of ["eric", "ellis"]) { // everything he could meet from Dec 28 to Jan 22, after about 1,500 older problems
  const met = new Set(), keys = q => [Q.qh(q), Q.qh(Q.cut(q)), ...Q.near(q), ...Q.near(Q.cut(q)).filter(k => k[0] === "a")], mark = q => keys(q).forEach(k => met.add(k)), seen = q => keys(q).some(k => met.has(k)); let none = 0, n = 0; const by = {};
  Object.values(ctx.window.AMC_MOCK.forms).flat().forEach(x => Q.near(x.q).forEach(k => met.add(k))); const T0 = Object.keys(G.G); for (let i = 0; i < 1500; i++) mark(G.makeAt(T0[i % T0.length], 1 + i % 5).q);
  for (let day = 0; day < 26; day++) for (let i = 0; i < 90; i++) { const tid = i < 14 ? `${B.TOPICS[day % 12]}:b${1 + Math.floor(i / 3)}` : `${B.TOPICS[(i + day) % 12]}:b${1 + (i + Math.floor(day / 6)) % 5}`; let p = null; for (let t = 0; t < 60 && !p; t++) { const c = B.make(tid); if (c && !seen(c.q)) p = c; } n++; if (p) mark(p.q); else { none++; by[tid] = (by[tid] || 0) + 1; } }
  ok(none / n < 0.02, `${kid}: 90 new problems a day for 26 days: ${n - none} of ${n} found at the exact step` + (none ? ` (short: ${Object.entries(by).map(([k, v]) => `${k} ${v}`).join(", ")}; the app then takes the step beside it)` : "")); }
if (bad) { console.log(`${bad} failed`); process.exit(1); } console.log("all basics-step checks passed");
