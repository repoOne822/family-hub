// Basics first from Dec 28 (Bobby, Dec 27, 2026: "adjust the learning based on what they did wrong, and you know what they really know").
// Checks: the daily set and the topic of the day start from the basics; a step is taught before its problems; three right open the next step, misses teach
// it again; no answer key anywhere; homework never opens contest-level problems; the focus signs are saved; nothing changes before Dec 28.
// Run: node tests/basics.mjs (needs jsdom)
import http from "node:http";
import "../shared/amcday.js"; // the hub's merge asks it
import fs from "node:fs";
import path from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => { const u = new URL(req.url, "http://x"); let p = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); } if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
  if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res); });
await new Promise(r => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`, sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
async function open(kid, P, day, extra = "") {
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch|speechSynthesis|AudioContext/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/amc/index.html?k=${kid}${extra}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.__FIXWAIT = 0; w.__PLWAIT = 0; w.__PRWAIT = 0; w.__awardLog = []; w.scrollTo = () => {}; w.confirm = () => true; w.document.hasFocus = () => !w.__blur; Object.defineProperty(w.document, "hidden", { configurable: true, get: () => !!w.__hide });
      const RD = w.Date, d0 = RD.now(), t0 = RD.parse(day + "T20:00:00Z"), now = () => t0 + (RD.now() - d0) + (w.__skip || 0); class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } } w.Date = FD;
      const o = JSON.parse(JSON.stringify(P || {})); if (!o.method) o.method = kid === "eric" ? { sumdiff: { done: "2026-12-25", tries: [] } } : { primes: { done: "2026-12-30", tries: [] } }; w.localStorage.setItem(`${kid}_amc_progress`, JSON.stringify(o)); } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r)); await sleep(300);
  const w = dom.window; return { w, errors, S: () => JSON.parse(w.localStorage.getItem(`${kid}_amc_progress`)), txt: () => w.document.getElementById("app").textContent, T: w.__amcT };
}
const click = (w, sel) => { const e = w.document.querySelector(sel); if (!e) throw new Error("missing " + sel + " in: " + w.document.getElementById("app").textContent.slice(0, 200)); e.click(); };
const doneSet = d => ({ sprint: { [d]: { start: 1, items: [], ans: {}, view: {}, done: true, fixDone: true, score: 0, of: 0, used: 0 } } });
const D = "2026-12-28", isB = t => /^[a-z]+:b[1-5]$/.test(t);

for (const kid of ["eric", "ellis"]) { // ---------- the daily set ----------
  const { w, errors, S, txt, T } = await open(kid, {}, D); ok(/start from the basics/.test(txt()) && !/problems 19 to 25/.test(txt()), `${kid} Dec 28: the daily set says it starts from the basics`);
  click(w, "#ctGo"); await sleep(200); const s = S().sprint[D];
  ok(s.base === 1 && !s.hard && s.items.length === 10 && s.items.every(x => isB(x.tid) && x.c.length === 5) && new Set(s.items.map(x => x.q)).size === 10, `${kid}: 10 different basics problems`);
  ok(s.items.every(x => x.lv <= T.baStep(x.topic)) && s.items.filter(x => T.BA.weak.includes(x.topic)).length >= 6, `${kid}: none above the step he has reached, most from the topics he is building (steps ${s.items.map(x => x.lv).join("")})`);
  ok(s.items.every((x, i) => T.ctUnlock(i) === 20000), `${kid}: choices open after 20 s`); ok(!errors.length, "no errors: " + errors.join(" | ")); w.close(); }
{ const { w, S, T } = await open("eric", {}, "2026-12-27"); click(w, "#ctGo"); await sleep(200); const s = S().sprint["2026-12-27"]; ok(!T.baOn() && s.hard === 1 && !s.items.some(x => isB(x.tid)), "Dec 27 is unchanged"); w.close(); }

{ // ---------- topic of the day: teach, climb, teach again (Eric: both boys climb like this, except Ellis in Factors: tests/audit28.mjs) ----------
  const { w, errors, S, txt, T } = await open("eric", doneSet(D), D), pl = () => S().plan[D], cur = () => { const s = pl(), it = (s.ladDone ? s.rev : s.lad).items; return it[it.length - 1]; };
  const ans = async right => { const p = cur(); [...w.document.querySelectorAll("[data-j]")].find(b => (+b.dataset.j === p.a) === right).click(); await sleep(30); return p; }, go = async () => { await sleep(600); click(w, "#baGo"); await sleep(50); };
  ok(/Factors/.test(txt()) && /step 1 of 5/.test(txt()) && /Watch one get solved/.test(txt()) && w.document.querySelectorAll("ol li").length >= 2, "he starts at step 1 of factors: idea, method and a worked example first");
  const ex1 = pl().lad.ex.q; ok(w.__amcSeen.qSeen(ex1), "the worked example is marked as met, so it is never asked"); await go();
  ok(/problem 1 of 12 · step 1 of 5/.test(txt()) && cur().tid === "factors:b1", "then his own problems of that step");
  for (let i = 0; i < 3; i++) await ans(true); ok(/step 2 of 5/.test(txt()) && w.document.querySelector("#baGo") && S().base.factors.st === 2, "3 right in a row: step 2, taught before it is asked"); await go();
  const m1 = await ans(false); ok(/Not this time/.test(txt()) && /Remember:/.test(txt()) && !txt().includes(m1.steps[2]), "a miss brings back the idea, never the solution");
  await ans(false); ok(w.document.querySelector("#baGo") && /once more/.test(txt()) && pl().lad.lv === 2, "2 misses in a row: the same step is taught again with a new example"); await go();
  await ans(false); await ans(false); ok(/step 1 of 5/.test(txt()) && S().base.factors.st === 1, "2 more misses: one step back"); await go();
  for (let i = 0; i < 12 && !pl().ladDone; i++) { if (w.document.querySelector("#baGo")) await go(); await ans(true); }
  const L = pl().lad.items; ok(L.length === 12 && L.every(x => x.topic === "factors" && isB(x.tid)) && new Set(L.map(x => x.q)).size === 12 && !L.some(x => x.q === ex1), "12 different problems of the day's topic, the example not among them");
  ok(/Review · problem 1 of 5/.test(txt()), "review next"); for (let i = 0; i < 5; i++) await ans(true); ok(pl().rev.items.every(x => x.topic !== "factors" && x.lv <= T.baStep(x.topic)), "review comes from other topics, at his step");
  ok(/Fix your mistakes/.test(txt()), "then his 4 misses"); const miss = [...pl().lad.items, ...pl().rev.items].filter(x => x.you !== x.a), opt = j => [...w.document.querySelectorAll(".fixopt")].find(b => +b.dataset.j === j);
  for (let k = 0; k < miss.length; k++) { click(w, "[data-r=method]"); await sleep(350); ok(!txt().includes(miss[k].steps[2]), "fixing: a hint, never the solution"); opt(miss[k].a).click(); await sleep(30); const ta = w.document.querySelector(".fixnote"); ta.value = "I will list the pairs in order next time"; ta.dispatchEvent(new w.Event("input")); click(w, "#fixNext"); await sleep(350);
    const key = Object.keys(pl().fix)[k], tw = pl().fix[key].twin; ok(tw && tw.q !== miss[k].q && /The big idea/.test(txt()), "then the idea on a new problem"); opt(k === miss.length - 1 ? (tw.a + 1) % 5 : tw.a).click(); await sleep(30); click(w, "#fixNext"); await sleep(40); }
  ok(/Plan done for today/.test(txt()) && w.__awardLog.filter(a => a.ref === "day:" + D).every(a => a.pts === 10) && w.__awardLog.length > 0, "the day is done, with the same 10 points as before");
  const ev = S().events.filter(e => e.m === "plan"); ok(ev.length === 17 && ev.every(e => isB(e.k) && !("t0" in e)), "17 answers logged, each with its step"); ok(!errors.length, "no errors: " + errors.join(" | "));
  // the next day
  const P = S(); w.close(); const n = await open("eric", { ...P, sprint: { ...P.sprint, ...doneSet("2026-12-29").sprint } }, "2026-12-29"); const st = P.base.factors.st;
  ok(n.S().plan["2026-12-29"].lad.lv === Math.max(1, st - 1), `the next day starts one step back (step ${Math.max(1, st - 1)}) to warm up`); ok(n.T.baDue().includes(miss[miss.length - 1].tid), "the idea he missed again on a new problem is due in a later set"); n.w.close(); }

{ // ---------- the rest of AMC ----------
  const { w, errors, S, T, txt } = await open("eric", { ...doneSet(D), base: { counting: { st: 2, at: 1 } }, plan: { [D]: { kind: "topic", topics: ["factors"], ladDone: true, revDone: true, fixDone: true, doneAt: 1, base: 1, lad: { items: [], top: 1 }, rev: { items: [] }, fix: {} } } }, D);
  ok(/Step 2 of 5/.test(txt()) && w.document.querySelector("[data-l]"), "the chapter tiles show his step"); const l = T.LES.find(x => x.id === "counting"), got = []; for (let i = 0; i < 40; i++) { const p = T.gymNext(l); if (p) got.push(p); }
  ok(got.length === 40 && got.every(p => isB(p.tid) && p.lv <= 2) && new Set(got.map(p => p.q)).size === 40, "gym: 40 different problems, none above his step");
  const p2 = got.find(p => p.lv === 2); let up = null; for (let i = 0; i < 4; i++) up = T.baGymMark({ ...p2 }, true); ok(up && up.up.step === 3 && T.baStep("counting") === 3, "gym: 4 first-try rights in a row open the next step"); ok(T.baGymMark({ ...p2, lv: 3 }, false) === null, "a miss starts the count again");
  T.BA.weak.concat(T.BA.known).forEach(id => T.baSet(id, 5, true)); const set = T.ctBuild(), ex = T.buildExam("daily"), g = T.LES.filter(x => T.MYCH.includes(x.id)).map(x => T.gymNext(x)).filter(Boolean);
  ok(set.length === 10 && set.every(x => isB(x.tid)) && g.every(p => isB(p.tid) || p.glv <= 3) && ex.length === 5 && ex.every(x => isB(x.tid) || !T.BA.weak.includes(x.topic)), "even with every step finished on homework, no contest-level problem opens");
  T.BA.open.push("counting"); ok(!T.gymNext(l) || !isB(T.gymNext(l).tid), "adding a topic to BA.open (after a watched check) brings its harder problems back"); T.BA.open.pop();
  { const q = "Two angles of a triangle measure 50 degrees and 61 degrees. What is the third angle?", tri = T.LES.find(x => x.id === "triangles"); T.baSet("triangles", 1); const kinds = new Set(); for (let i = 0; i < 40; i++) kinds.add(T.kindOf(w.AMC_GYM.basics.make("triangles:b1").q)); const d = D; kinds.forEach(k => { T.P.pause[k] = { d, at: 3, back: 1e9 }; });
    const n0 = Object.keys(T.P.qseen).length, r = T.gymNext(tri); ok(r === null && Object.keys(T.P.qseen).length === n0, "gym: when his step is paused it says so; no harder problem slips in and no unshown problem is used up"); T.P.pause = {}; T.baSet("triangles", 5, true); }
  T.mixed(); await sleep(50); ok(w.document.querySelectorAll("[data-j]").length === 5, "mixed review works"); ok(!errors.length, "no errors: " + errors.join(" | ")); w.close(); }

{ // ---------- focus signs ----------
  const { w, S, T } = await open("ellis", doneSet(D), D); await sleep(600); click(w, "#baGo"); await sleep(50); const right = () => { const it = S().plan[D].lad.items, p = it[it.length - 1]; [...w.document.querySelectorAll("[data-j]")].find(b => +b.dataset.j === p.a).click(); };
  right(); await sleep(50); ok(!S().events[0].sg, "nothing saved when he stays on the page");
  w.__blur = true; await sleep(700); w.__skip = 30000; await sleep(700); w.__blur = false; await sleep(700); w.document.dispatchEvent(new w.Event("copy", { bubbles: true })); w.document.dispatchEvent(new w.Event("contextmenu", { bubbles: true })); right(); await sleep(50);
  const g = S().events[1].sg; ok(g && g.w >= 28 && g.w <= 34 && g.c === 1 && g.r === 1, "another window for 30 s, one copy and one right-click are saved with that answer: " + JSON.stringify(g));
  right(); await sleep(50); ok(!S().events[2].sg, "and not with the next one"); ok(!/window|copy|right-click/i.test(w.document.getElementById("app").textContent), "his page says nothing about it"); w.close(); }

{ // ---------- nothing new left at a step: the day still has all its problems ----------
  const { w, S, T } = await open("ellis", doneSet(D), D); await sleep(600); const mk = w.AMC_GYM.basics.make; w.AMC_GYM.basics.make = t => t === "factors:b1" ? null : mk(t); click(w, "#baGo"); await sleep(50);
  const it = S().plan[D].lad.items; ok(it.length === 1 && it[0].topic !== "factors" && !S().plan[D].ladDone, "a dry step takes another topic instead of ending the day"); w.close(); }

{ // ---------- two devices ----------
  const { w, T } = await open("eric", doneSet(D), D), a = { events: [], sessions: [], base: { factors: { st: 2, at: 5 } } }, b = { events: [], sessions: [], base: { factors: { st: 3, at: 9 }, parity: { st: 2, at: 1 } } };
  const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), i = src.indexOf("function mergeAmcP("), f = new Function("evKey", src.slice(i, src.indexOf("window.fhMergeAmcP", i)) + "; return mergeAmcP;")(e => e.ts), m1 = f(a, b).base, m2 = T.mergeP(JSON.parse(JSON.stringify(a)), b).base;
  ok([m1, m2].every(m => m.factors.st === 3 && m.parity.st === 2) && !f({ events: [] }, { events: [] }).base, "his steps from both devices are kept, the newest one wins"); w.close(); }
{ const { w } = await open("eric", { sprint: { [D]: { start: 1, base: 1, items: [{ q: "x", c: ["1", "2", "3", "4", "5"], a: 1, lv: 2, topic: "factors", tid: "factors:b2" }], ans: { 0: 0 }, view: { 0: 30000 }, first: {}, capped: {}, done: true, fixDone: true, score: 0, of: 1, used: 60000 } } }, D, "&p=1"); ok(/step 2 of 5: Finding every factor/.test(w.document.body.textContent), "parents see which step each problem was"); w.close(); }
for (const d of ["2027-01-04", "2027-01-11", "2027-01-18"]) { const { w, T } = await open("ellis", doneSet(d), d); ok(!T.plDay(), `${d}: practice test day, no topic, as before`); w.close(); }
{ const { w, T } = await open("eric", {}, "2027-01-23"); ok(!T.baOn(), "after Jan 22 it switches off with the rest of the contest plan"); w.close(); }
server.close(); console.log(bad ? `${bad} failed` : "all basics checks passed"); process.exit(bad ? 1 : 0);
