// The Dec 28, 2026 audit fixes for Ellis (Bobby, Dec 29: "All three"). Run: node tests/audit28.mjs (needs the jsdom dev dependency)
// 1. His mistake closes only when he gets a new problem of the same kind right. After a miss he reads a worked example of ANOTHER problem. After 3 missed new
//    problems (or one each, once 6 were missed in a list) it stays open, he can go on, and the idea comes back. No answer is ever shown.
// 2. Every topic ("Slow all his topics"): a step opens after 4 right in his last 5; 3 misses in his last 5 go one step back. In the gym too. 3. A short lesson on prime numbers.
// Eric's page is as before.
import "../shared/amcday.js"; // the hub's merge asks it
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const server = http.createServer((req, res) => { const p = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" }[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res); });
await new Promise(r => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`, sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
async function open(kid, P, day, extra = "", wait = 0, opened = null) {
  const errors = [], vc = new VirtualConsole(); vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch|speechSynthesis|AudioContext/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/amc/index.html?k=${kid}${extra}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    w.__FIXWAIT = wait; w.__PLWAIT = 0; w.__PRWAIT = 0; w.__MWAIT = 0; w.__awardLog = []; w.scrollTo = () => {}; w.confirm = () => true; w.document.hasFocus = () => true;
    const RD = w.Date, d0 = RD.now(), t0 = RD.parse(day + "T20:00:00Z"), now = () => t0 + (RD.now() - d0); class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } } w.Date = FD;
    w.localStorage.setItem(`${kid}_amc_progress`, JSON.stringify(P || {})); if (opened) w.localStorage.setItem(`fh_open_${kid}`, JSON.stringify(opened)); } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r)); await sleep(300);
  const w = dom.window, box = () => w.document.getElementById("app");
  return { w, errors, S: () => JSON.parse(w.localStorage.getItem(`${kid}_amc_progress`)), txt: () => box().textContent, T: w.__amcT, q: s => w.document.querySelector(s), opt: j => [...w.document.querySelectorAll(".fixopt")].find(b => +b.dataset.j === j) };
}
const until = async (f, ms = 4000) => { const e = Date.now() + ms; for (;;) { const v = f(); if (v) return v; if (Date.now() > e) return null; await sleep(20); } };
const D = "2026-12-29", LESSONS = { eric: { sumdiff: { done: "2026-12-25", tries: [] } }, ellis: { primes: { done: "2026-12-30", tries: [] } } };
const doneSet = d => ({ sprint: { [d]: { start: 1, items: [], ans: {}, view: {}, done: true, fixDone: true, score: 0, of: 0, used: 0 } } }), donePlan = d => ({ plan: { [d]: { kind: "topic", topics: ["factors"], ladDone: true, revDone: true, fixDone: true, doneAt: 1, base: 1, lad: { items: [], top: 1 }, rev: { items: [] }, fix: {} } } });
// a daily set handed in with `n` misses, made by the app's own basics
async function missedSet(kid, n, extra = {}) {
  const a = await open(kid, { method: LESSONS[kid] }, D), kinds = ["factors:b1", "factors:b2", "parity:b1", "counting:b1", "volumes:b1", "triangles:b1", "ratios:b1", "equations:b1", "sequences:b1", "stats:b1"], items = [], seen = new Set();
  for (const k of kinds) { let p; do p = a.w.AMC_GYM.basics.make(k); while (!p || seen.has(p.q)); seen.add(p.q); a.w.__amcSeen.qMark(p.q); items.push({ q: p.q, c: p.c, a: p.a, steps: p.steps, trap: p.trap, topic: p.topic, lv: p.lv, tid: k }); }
  a.T.save(); const P = a.S(); a.w.close(); const ans = {}, view = {}; items.forEach((x, i) => { ans[i] = i < n ? (x.a + 1) % 5 : x.a; view[i] = 40000; });
  return { ...P, ...extra, sprint: { [D]: { start: 1, base: 1, items, ans, view, first: {}, capped: {}, away: 0, done: true, score: 10 - n, of: 10, used: 1000, reason: "handed-in", fix: {} } } }; }
// answers whatever the fix screen shows. want(stage, st) → true = right, false = wrong
async function step(o, items, store, want, log) {
  const key = items.map(x => x.key).find(k => !(store()[k] || {}).done); if (key == null) return false; const it = items.find(x => x.key === key), st = store()[key] || {};
  if (o.q("[data-r]")) { o.q("[data-r=method]").click(); return true; }
  if (o.q(".fixex")) { log.push(["example", o.txt(), it, st]); (await until(() => o.q("#fixNext") && !o.q("#fixNext").disabled && o.q("#fixNext"))).click(); return true; }
  if (o.q(".fixnote")) { const ta = o.q(".fixnote"); ta.value = "I will list the pairs in order next time"; ta.dispatchEvent(new o.w.Event("input")); o.q("#fixNext").click(); return true; }
  if (o.q("#fixNext")) { log.push(["result", o.txt(), it, st]); o.q("#fixNext").click(); return true; }
  const twin = st.learn, prob = twin ? st.twin : it, right = want(twin ? "new" : "old", it, st), tried = twin ? [] : st.tried || [], j = right ? prob.a : [0, 1, 2, 3, 4].find(x => x !== prob.a && !tried.includes(x));
  log.push([twin ? "new" : "old", o.txt(), it, st, prob.q]); await until(() => o.opt(j) && !o.opt(j).disabled); o.opt(j).click(); return true; }
const asItems = s => s.items.map((p, i) => ({ key: String(i), q: p.q, a: p.a, steps: p.steps, tid: p.tid })).filter((x, i) => s.ans[i] !== s.items[i].a);
const run = async (o, items, store, want, max = 400) => { const log = []; for (let i = 0; i < max && await step(o, items, store, want, log); i++) await sleep(5); return log; };

{ // ---------- right at the first new problem: closed ----------
  const o = await open("ellis", await missedSet("ellis", 2), D), items = asItems(o.S().sprint[D]), fix = () => o.S().sprint[D].fix || {};
  ok(/a new problem like it right/.test(o.txt()), "Ellis is told what closes a mistake");
  const log = await run(o, items, fix, () => true); const f = fix();
  ok(["0", "1"].every(k => f[k].done && f[k].found && f[k].twin.ok && !f[k].open && !f[k].miss) && o.S().sprint[D].fixDone, "found it, then a new problem of the same kind right: closed, and the set is done");
  ok(log.filter(l => l[0] === "result").every(l => /this mistake is closed/.test(l[1])) && !log.some(l => l[0] === "example"), "he is told it is closed, and needs no example"); ok(!o.errors.length, "no errors: " + o.errors.join(" | ")); o.w.close(); }

{ // ---------- never finds the old one, then misses a new one, then gets it ----------
  const o = await open("ellis", await missedSet("ellis", 1), D), items = asItems(o.S().sprint[D]), fix = () => o.S().sprint[D].fix || {}; let n = 0;
  const log = await run(o, items, fix, stage => stage === "new" && ++n === 2), f = fix()["0"], kinds = log.map(l => l[0]).join(" ");
  ok(kinds === "old example old example new result example new result", `order: ${kinds}`);
  ok(f.done && f.found === false && f.miss.length === 1 && f.twin.ok && !f.open, "two wrong picks don't close it; the new problem he gets right does");
  const ex = log.filter(l => l[0] === "example"); ok(f.exq.length === 3 && f.exq.every(q => q !== items[0].q && q !== f.twin.q && q !== f.miss[0].q) && new Set(f.exq).size === 2, "each worked example is another problem, never his own or one he is asked, and a day uses up at most 2 of a kind");
  ok(f.exq.concat(f.twin.q, f.miss[0].q).every(q => o.w.__amcSeen.qSeen(q)), "all of them count as met, so none comes back"); ok(ex.every(l => !l[1].includes(items[0].steps[2])) && log.every(l => !l[1].includes(items[0].steps[2])), "his own problem's solution is never shown");
  o.w.close(); }

{ // ---------- never gets one right: stays open, the day goes on, the idea comes back ----------
  const P = await missedSet("ellis", 10), o = await open("ellis", P, D), items = asItems(o.S().sprint[D]), fix = () => o.S().sprint[D].fix || {}, log = await run(o, items, fix, () => false), f = Object.values(fix());
  const asked = f.map(x => (x.miss || []).length + (x.twin ? 1 : 0)), total = asked.reduce((a, b) => a + b, 0);
  ok(f.length === 10 && f.every(x => x.done && x.open === 1) && o.S().sprint[D].fixDone, "10 misses, everything wrong: all stay open, and he can still finish"); ok(asked[0] === 3 && total <= 10 + 6 && asked.slice(-4).every(x => x === 1), `at most 3 new problems each and 1 each after 6 misses: ${asked.join(" ")}`);
  ok(log.filter(l => l[0] === "result").some(l => /stays open/.test(l[1])) && /10 still open/.test(o.txt()), "he is told they stay open and come back"); ok(!log.some(l => /(the|correct) answer is/i.test(l[1])), "no answer is given away");
  const S = o.S(); ok(!S.events.some(e => f.some(x => x.twin && x.twin.q.slice(0, 90) === e.q)), "new problems stay out of the answer log, so they can't cost points"); o.w.close();
  const n = await open("ellis", { ...S, method: LESSONS.ellis }, "2026-12-30"), due = n.T.baDue(); ok(items.every(x => due.includes(x.tid)), "every open idea is due again"); const set = n.T.ctBuild(); ok(set.filter(x => x.back).length === 2 && set.length === 10, "two of them are in the next set, with new numbers"); n.w.close();
  const g = await open("ellis", { ...S, sprint: { ...S.sprint, "2026-12-30": { start: 1, base: 1, items: [{ ...set.find(x => x.back) }], ans: { 0: set.find(x => x.back).a }, view: {}, done: true, fixDone: true, score: 1, of: 1, used: 1, fix: {} } } }, "2026-12-31"); ok(!g.T.baDue().includes(set.find(x => x.back).tid), "getting it right there closes the idea"); g.w.close();
  const p = await open("ellis", S, D, "&p=1"); ok(/10 left open that day/.test(p.w.document.body.textContent), "parents see how many are still open"); p.w.close(); }

{ // ---------- a kind with nothing new left ----------
  const o = await open("ellis", await missedSet("ellis", 1), D); o.w.AMC_GYM.basics.make = () => null; await run(o, asItems(o.S().sprint[D]), () => o.S().sprint[D].fix || {}, () => false); const f = o.S().sprint[D].fix["0"]; ok(f.done && f.open && !f.twin && o.S().sprint[D].fixDone, "no new problem can be made: it stays open and he goes on"); o.w.close(); }

{ // ---------- a reload in the middle ----------
  const o = await open("ellis", await missedSet("ellis", 1), D), items = asItems(o.S().sprint[D]), fix = () => o.S().sprint[D].fix || {}, log = []; for (let i = 0; i < 6; i++) { await step(o, items, fix, () => false, log); await sleep(5); }
  const S = o.S(), before = JSON.stringify(S.sprint[D].fix); o.w.close(); const r = await open("ellis", S, D); ok(/Fix your mistakes/.test(r.txt()) && (JSON.stringify(r.S().sprint[D].fix) === before || ((r.S().sprint[D].fix["0"].miss || []).slice(-1)[0] || {}).void === "closed"), "after a reload he is at the same place (with another new problem, if one was open: tests/stay.mjs)"); await run(r, items, () => r.S().sprint[D].fix, () => true); ok(r.S().sprint[D].fix["0"].twin.ok && r.S().sprint[D].fixDone, "and can finish"); r.w.close(); }

{ // ---------- the waits ----------
  const o = await open("ellis", await missedSet("ellis", 1), D, "", 900); o.q("[data-r=method]").click(); await sleep(50); const p = o.S().sprint[D].items[0]; ok(o.opt(p.a).disabled, "the choices wait"); await until(() => !o.opt((p.a + 2) % 5).disabled); o.opt((p.a + 2) % 5).click(); await sleep(50);
  ok(o.q(".fixex") && o.q("#fixNext").disabled, "the worked example has to be read before he goes on"); await until(() => !o.q("#fixNext").disabled); ok(!o.q("#fixNext").disabled, "then it opens"); o.w.close(); }

{ // ---------- exams and checkpoints ----------
  const P0 = { method: LESSONS.ellis, ...doneSet(D), ...donePlan(D) }, o = await open("ellis", P0, D), T = o.T, ex = T.buildExam("weekly"); ok(ex.length === 25, "a weekly exam");
  T.fixQueue("weekly", "Weekly exam", ex.map((p, j) => ({ num: j + 1, q: p.q, c: p.c, a: p.a, you: j < 6 ? (p.a + 1) % p.c.length : p.a, steps: p.steps, t: p.topic, k: p.tid })));
  const items = o.S().fixq.items; ok(items.length === 6 && items.every(x => x.t), "6 misses queued, each with its topic"); T.fixPending(); let n = 0; const store = () => (o.S().fixq || { store: Object.fromEntries(items.map(x => [x.key, { done: 1 }])) }).store;
  await run(o, items, store, (stage, it) => stage === "new" && it.key !== items[0].key); const S = o.S(), L = S.fixLog[S.fixLog.length - 1]; ok(!S.fixq && Object.keys(L.store).length === 6, "the list can be finished");
  ok(items.slice(1).every(x => L.store[x.key].twin && L.store[x.key].twin.ok && !L.store[x.key].open) && L.store[items[0].key].open, "each closed by a new problem; the one he kept missing stays open");
  ok(items.every(x => { const f = L.store[x.key], q = f.twin.q; return q !== x.q; }), "the new problems are new"); const on = P => Object.values(P.still || {}).filter(x => !x.gone); ok(on(S).length === 1 && on(S)[0].q === items[0].q && on(S)[0].n === 1, "it waits on the open list");
  // the next test brings it back
  const c = await open("ellis", S, D), C = c.T, q = C.buildExam("daily"); C.fixQueue("daily", "Daily exam", q.map((p, j) => ({ num: j + 1, q: p.q, c: p.c, a: p.a, you: j ? p.a : (p.a + 1) % 5, steps: p.steps, t: p.topic, k: p.tid }))); const fq = c.S().fixq, it2 = fq.items.concat(fq.back); ok(it2.length === 2 && it2[1].back === 1 && fq.items.length === 1 && !on(c.S()).length, "the open one comes back with the next test's fixes"); C.fixPending();
  const log = await run(c, it2, () => (c.S().fixq || { store: { [it2[0].key]: { done: 1 }, b0: { done: 1 } } }).store, () => true); const Z = c.S(), zf = Z.fixLog[Z.fixLog.length - 1].store; ok(zf.b0.twin.ok && !zf.b0.open && !on(Z).length, "right this time: closed for good"); ok(log.some(l => /an idea from an earlier test/.test(l[1])), "and it says where it comes from"); ok(!c.errors.length && !o.errors.length, "no errors: " + o.errors.concat(c.errors).join(" | ")); c.w.close(); o.w.close();
  { const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), i = src.indexOf("function mergeAmcP("), f = new Function("evKey", src.slice(i, src.indexOf("window.fhMergeAmcP", i)) + "; return mergeAmcP;")(e => e.ts), mk = still => ({ events: [], sessions: [], ...(still ? { still } : {}) }), C2 = o.T;
    for (const m of [f, (a, b) => C2.mergeP(a, b)]) { const x = m(mk({ a: { q: "a", at: 1 } }), mk({ a: { q: "a", at: 5, gone: 1 }, b: { q: "b", at: 2 } })).still, y = m(mk(null), mk({ b: { q: "b", at: 2 } })).still; ok(x.a.gone === 1 && x.b.q === "b" && y.b.q === "b", "open mistakes from two devices are merged, the newest change wins"); } ok(!("still" in f(mk(null), mk(null))), "and nothing is added for his brother"); }
  // a list begun before this version: no topic or kind saved, one try already used
  const old = { ...P0, exams: { daily: {}, weekly: {}, log: [{ kind: "weekly", date: D, week: "2026-12-28", items: ex.map(p => ({ q: p.q, topic: p.topic })) }] }, fixq: { kind: "weekly", label: "Weekly exam", d: D, done: false, items: items.slice(0, 3).map(x => ({ key: x.key, num: x.num, q: x.q, c: x.c, you: x.you, a: x.a, hint: x.hint })), store: { [items[0].key]: { tries: 1, tried: [0, 1].map(k => (items[0].a + 1 + k) % items[0].c.length), reason: "slip", reasonAt: 1 } } } };
  const v = await open("ellis", old, D); ok(/Fix your mistakes/.test(v.txt()), "a list begun before this version goes on"); const vi = v.S().fixq.items; await run(v, vi, () => (v.S().fixq || { store: Object.fromEntries(vi.map(x => [x.key, { done: 1 }])) }).store, stage => stage === "new"); ok(!v.S().fixq && Object.values(v.S().fixLog[0].store).every(f => f.twin && f.twin.ok), "and its misses close with a new problem too"); v.w.close(); }
{ // word and "why" questions of a checkpoint; a contest-level kind in a topic a watched check opened
  const o = await open("ellis", { method: LESSONS.ellis, ...doneSet(D), ...donePlan(D) }, D), T = o.T, l = T.LES.find(x => x.id === "stats"); T.P.qseen = {}; T.P.qk = {}; T.P.qn = {}; const w0 = l.words[0], m0 = l.moves[0], a = T.fqNew({ q: `What does "${w0[0]}" mean?`, t: "stats" }), b = T.fqNew({ q: `Power move: "${m0.m}"\nWhy does it work?`, t: "stats" });
  ok(/^What does "/.test(a.q) && a.c.length === 5 && new Set(a.c).size === 5 && l.words.some(x => a.q === `What does "${x[0]}" mean?` && a.c[a.a] === x[2]) && /^Power move: /.test(b.q) && l.moves.some(x => b.q.includes(`"${x.m}"`) && b.c[b.a] === x.why), "a word question is followed by another word question, a why by another why");
  const c = T.fqNew({ q: "Something nobody ever asked about zebras", t: "stats" }); ok(c && c.near === 1, "and when no such kind exists, one from the same topic, marked as such"); o.w.close(); }
{ // the same kind can be made for nearly every exam problem
  const o = await open("ellis", { method: LESSONS.ellis, ...doneSet(D), ...donePlan(D) }, D), T = o.T; let n = 0, none = 0, kind = 0, rep = 0; for (let i = 0; i < 3; i++) for (const p of T.buildExam("weekly")) { n++; const c = T.fqNew({ q: p.q, t: p.topic, k: p.tid }); if (!c) { none++; continue; } if (p.tid && c.tid === p.tid) kind++; if (c.q === p.q || c.c.length !== 5 || !c.steps.length) rep++; }
  ok(none === 0 && rep === 0 && kind >= n * 0.7, `${n} exam problems: ${kind} got one of exactly the same kind, the others one from the same topic, ${none} none`); o.w.close(); }

{ // ---------- Eric is as before ----------
  const o = await open("eric", await missedSet("eric", 2), D), items = asItems(o.S().sprint[D]), log = await run(o, items, () => o.S().sprint[D].fix || {}, () => false), f = o.S().sprint[D].fix;
  ok(log.map(l => l[0]).join(" ") === "old old result new result old old result new result" && ["0", "1"].every(k => f[k].done && !f[k].open && !f[k].miss && !f[k].exq) && o.S().sprint[D].fixDone, "Eric: one new problem after two tries, no example, closes as before"); ok(!/closed|stays open/.test(log.map(l => l[1]).join(" ")), "and his page says nothing new");
  ok(o.T.methodDue() === null && !(o.T.P.still || []).length, "no prime lesson for him"); o.w.close(); }

{ // ---------- Factors: 4 of 5 up, 3 misses down ----------
  const climb = (T, seq, lad, id = "factors") => { const s = { topics: [id], lad: { items: [], lv: 1, streak: 0, top: 1, taught: 1, ...lad } }; for (const r of seq) { s.lad.taught = s.lad.lv; T.baClimb(s, { tid: `${id}:b${s.lad.lv}`, topic: id, lv: s.lad.lv }, !!r); } return s.lad; };
  const o = await open("ellis", { method: LESSONS.ellis, ...doneSet(D), ...donePlan(D) }, D), T = o.T; T.baSet("factors", 2);
  ok(climb(T, [1, 1, 1], { lv: 2 }).lv === 2 && climb(T, [1, 1, 1, 1], { lv: 2 }).lv === 2 && T.baStep("factors") === 2, "3 or 4 right in a row no longer open a step"); let L = climb(T, [1, 0, 1, 1, 1], { lv: 2 }); ok(L.lv === 3 && T.baStep("factors") === 3 && /4 right out of 5/.test(L.msg) && !L.last.length, "4 right out of 5 do, and the count starts again");
  L = climb(T, [1, 1, 1, 1, 0], { lv: 2 }); ok(L.lv === 3 && /^✗ Not that one: it goes on your fix list/.test(L.msg) && /on to step 3/.test(L.msg), "also when the fifth is the miss, and he is told both"); T.baSet("factors", 3); L = climb(T, [0, 1, 0, 1, 0], { lv: 3 }); ok(L.lv === 2 && T.baStep("factors") === 2 && L.taught === 0, "3 misses out of 5: one step back, taught again"); L = climb(T, [0, 1, 0, 1, 0], { lv: 2, down: 1 }); ok(L.lv === 1 && T.baStep("factors") === 2, "at most one saved step back a day");
  L = climb(T, [0, 0], { lv: 3 }); ok(L.lv === 3 && L.taught === 0 && /once more/.test(L.msg), "2 misses in a row still teach the step again"); L = climb(T, [0, 0, 0], { lv: 1 }); ok(L.lv === 1 && L.taught === 0, "at step 1 he stays and is taught again"); L = climb(T, [1, 1, 1, 1, 1], { lv: 5, top: 5 }); ok(L.over === 1 && L.lv === 5, "after step 5 they come mixed");
  ok(T.BA.weak.concat(T.BA.known).every(id => climb(T, [1, 1, 1, 1], { lv: 1 }, id).lv === 1 && climb(T, [1, 1, 0, 1, 1], { lv: 1 }, id).lv === 2 && climb(T, [0, 1, 0, 0], { lv: 2 }, id).lv === 1), "all 12 topics climb the same way");
  T.baSet("factors", 2); const g = (r, lv = 2) => T.baGymMark({ topic: "factors", lv }, !!r); ok([1, 1, 1, 1].every(r => g(r) === null) && g(1).up.step === 3 && T.baStep("factors") === 3, "gym: 4 of his last 5, not 4 in a row"); g(0, 3); g(1, 3); g(0, 3); const down = g(0, 3); ok(down && down.down.step === 2 && T.baStep("factors") === 2, "gym: 3 misses out of 5 go one step back"); g(0); g(0); ok(T.baStep("factors") === 2, "and the count starts again there");
  T.baSet("factors", 2); g(1); g(1); g(1); g(1); T.baSet("factors", 3); ok(g(1, 3) === null && T.baStep("factors") === 3, "when the topic of the day opens a step, the gym starts counting again");
  T.baSet("factors", 1); g(0, 1); g(0, 1); ok(g(0, 1) === null && T.baStep("factors") === 1, "never below step 1"); T.baSet("counting", 2); const gc = (r, lv = 2) => T.baGymMark({ topic: "counting", lv }, !!r); ok([1, 1, 0, 1].every(r => gc(r) === null) && gc(1).up.step === 3, "gym: his other topics the same way");
  { const A = o.w.ADAPT, up = (a, seq) => seq.reduce((m, x) => m + a.record("t", !!x, { firstTry: true }).moved, 0); ok(up(A.create("x1", { slow: true }), [1, 1, 1, 1]) === 0 && up(A.create("x2", { slow: true }), [1, 1, 0, 1, 1]) === 1 && up(A.create("x3", { slow: true }), [0, 0]) === 0 && up(A.create("x4", { slow: true }), [0, 1, 0, 0]) === -1, "contest-level gym, once a topic is open: the same rule"); ok(up(A.create("x5"), [1, 1, 1]) === 1 && up(A.create("x6"), [0, 0]) === -1, "and as before without it (Eric, Physics)"); }
  T.P.plan[D] = undefined; delete T.P.plan[D]; T.save(); o.w.close();
  const y = await open("ellis", { method: LESSONS.ellis, ...doneSet("2026-12-28") }, "2026-12-28"); await until(() => /4 right out of 5 opens/.test(y.txt())); ok(/4 right out of 5 opens the next step/.test(y.txt()), "his page says what opens the next step"); ok(!y.errors.length && !o.errors.length, "no errors"); y.w.close();
  // a topic a watched check has opened: its contest levels, on the page itself
  { const d = "2027-01-01", x = await open("ellis", { method: LESSONS.ellis, ...doneSet(d), plan: { /* Factors done on Dec 31: tests/dec30.mjs */ "2026-12-31": { kind: "topic", topics: ["factors"], start: 1, read: 1, base: 1, ladDone: true, revDone: true, fix: {}, fixDone: true, doneAt: 1, rev: { items: [], topics: [] }, lad: { lv: 1, top: 1, streak: 0, items: [1, 2, 3, 4, 5].map(i => ({ q: "made up " + i, c: ["1", "2", "3", "4", "5"], a: 0, you: 0, topic: "factors", lv: 1, tid: "factors:b1", steps: [] })) } } } }, d, "", 0, ["counting"]); ok(/Get 4 right out of 5 to move up/.test(x.txt()), "an opened topic says the same"); await until(() => !x.q("#plRead").disabled); x.q("#plRead").click(); await sleep(30);
    const L = () => x.S().plan[d].lad, a = async r => { const p = L().items[L().items.length - 1]; await until(() => !x.q("[data-j]").disabled); [...x.w.document.querySelectorAll("[data-j]")].find(b => (+b.dataset.j === p.a) === !!r).click(); await sleep(20); }; for (const r of [1, 1, 1, 1]) await a(r); ok(L().lv === 3, "4 in a row stay at level 3"); await a(1); ok(L().lv === 4 && /4 right out of 5! Up to level 4/.test(x.txt()), "4 of 5: level 4"); for (const r of [0, 0, 0]) await a(r); ok(L().lv === 3 && /level 3 solid/.test(x.txt()), "3 misses: back to level 3"); ok(!x.errors.length, "no errors: " + x.errors.join(" | ")); x.w.close(); }
  const e = await open("eric", { method: LESSONS.eric, ...doneSet(D), ...donePlan(D) }, D); e.T.baSet("factors", 2); ok(climb(e.T, [1, 1, 1], { lv: 2 }).lv === 3, "Eric climbs as before"); ok(e.T.baGymMark({ topic: "factors", lv: 3 }, true) === null && [1, 1].every(() => e.T.baGymMark({ topic: "factors", lv: 3 }, true) === null) && e.T.baGymMark({ topic: "factors", lv: 3 }, true).up.step === 4, "Eric's gym as before"); e.w.close(); }

{ // ---------- the prime number lesson ----------
  const b = await open("ellis", {}, D); ok(b.T.methodDue() === null, "Dec 29: not yet"); b.w.close();
  const o = await open("ellis", {}, "2026-12-30"), T = o.T, M = T.METHODS.primes, prime = n => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; }; ok(/Prime numbers/.test(o.txt()) && /exactly two factors/.test(o.txt()), "Dec 30: the lesson comes first");
  const click = s => { const x = o.q(s); if (!x) throw new Error("missing " + s); x.disabled = false; x.click(); }; click("#mNext"); let g = 0; while (!/your turn/.test(o.txt()) && g++ < 30) { click("#mNext"); await sleep(5); }
  ok(/your turn, 1 of 3/.test(o.txt()), "idea, two worked examples, then his turn"); let wrongs = 0; for (let i = 0; i < 12 && /your turn/.test(o.txt()); i++) { const p = o.w.__lastMethod, r = i !== 1; if (!r) wrongs++; [...o.w.document.querySelectorAll("[data-j]")].find(x => (+x.dataset.j === p.a) === r).click(); await sleep(10); if (!r) ok(/Not yet/.test(o.txt()) && o.w.__lastMethod.q !== p.q && !o.txt().includes("answer is"), "a miss: a hint and new numbers, no answer"); }
  ok(o.S().method.primes.done === "2026-12-30" && /test 2, 3, 5 and 7/.test(o.txt()), "done after 3 right"); click("#mDone"); await sleep(50); ok(/contest set/.test(o.txt()), "then his day starts"); ok(T.methodDue() === null && !o.w.__awardLog.length, "it comes once, and pays nothing");
  let badP = 0, n = 0; const nums = q => q.match(/\d+/g).map(Number); for (let i = 0; i < 4000; i++) for (const [k, t] of M.turn.entries()) { const p = t.make(0, 0); n++; if (p.c.length !== 5 || new Set(p.c).size !== 5 || !p.h) badP++; if (k === 0) { const N = nums(p.q)[0]; if (p.c.filter(d => N % d === 0).length !== 1 || N % p.c[0]) badP++; } else if (k === 1) { if (p.c.filter(prime).length !== 1 || !prime(p.c[0]) || nums(p.q).sort().join() !== p.c.slice().sort().join()) badP++; } else if (nums(p.q).filter(prime).length !== p.c[0] || nums(p.q).length !== 4) badP++; }
  ok(!badP, `${n} lesson problems checked a second way, ${badP} wrong`); ok(prime(53) && prime(89) && 7 * 11 === 77 && 3 * 29 === 87 && 3 * 17 === 51 && 53 % 7 === 4 && 89 % 7 === 5, "the worked examples add up"); ok(!o.errors.length, "no errors: " + o.errors.join(" | ")); o.w.close(); }
server.close(); console.log(bad ? `${bad} failed` : "all Dec 28 audit checks passed"); process.exit(bad ? 1 : 0);
