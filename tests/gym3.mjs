// Round 2 problem kinds (amc/gym3.js): every template, every tier, thousands of draws.
// Fails if any problem's own check fails, an answer isn't among the choices, choices repeat, fewer than 5 choices, or text is broken.
import fs from "fs"; import vm from "vm";
const N = +(process.env.GYM3_N || 1500);
const ctx = { window: {}, Math, console }; ctx.window.window = ctx.window; vm.createContext(ctx);
for (const f of ["amc/gym.js", "amc/gym2.js", "amc/gym3.js"]) vm.runInContext(fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"), ctx);
const G = ctx.window.AMC_GYM; let bad = 0, total = 0; const per = {};
for (const id of G.r3) G.NEW[id].filter(t => /:r\d+$/.test(t.tid)).forEach(t => { for (const d of [1, 2, 3]) for (let i = 0; i < N; i++) {
  let raw; try { raw = t.fn(d); } catch (e) { bad++; console.log("THROWS", t.tid, d, e.message); break; } if (!raw) continue; total++; per[t.tid] = (per[t.tid] || 0) + 1;
  const p = G.build(raw), msg = [];
  if (!p.ok) msg.push("own check failed"); if (p.a < 0) msg.push("answer missing"); if (p.c.length < 5) msg.push(`only ${p.c.length} choices`); if (new Set(p.c).size !== p.c.length) msg.push("repeated choice");
  if (p.c.some(c => /NaN|undefined|Infinity|null/.test(c)) || /NaN|undefined|Infinity|null/.test(p.q + p.steps.join(" "))) msg.push("broken text"); if (p.steps.length !== 4) msg.push("steps");
  if (msg.length) { bad++; if (bad < 30) console.log("BAD", t.tid, d, msg.join("; "), "|", p.q, "|", p.c.join(" / "), "| a=", p.c[p.a]); } } });
const empty = G.r3.flatMap(id => G.NEW[id].filter(t => /:r\d+$/.test(t.tid)).map(t => t.tid)).filter(tid => !per[tid]);
if (empty.length) { console.log("NEVER MADE A PROBLEM:", empty.join(", ")); bad++; }
console.log(`${total} problems from ${Object.keys(per).length} kinds; ${bad} bad`); if (bad) process.exit(1); console.log("all gym3 checks passed");
