// Checks for Ellis's daily AMC plan (Dec 23, 2026, Bobby: "build AMC 8 exercise for ellis based on the two baseline tests ... a learning plan for him everyday"; "Build it")
// and the full-40-minute rule on his Jan 4/11/18 practice tests. Run: node tests/plan.mjs (needs jsdom)
import http from "node:http";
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
async function open(rel, seed, at) { // at: local noon of a day, e.g. "2026-12-24"
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch|speechSynthesis|AudioContext/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/${rel}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.__FIXWAIT = 0; w.__PLWAIT = 0; w.__awardLog = []; w.scrollTo = () => {}; w.confirm = () => true;
      if (at) { const RD = w.Date, d0 = RD.now(), t0 = typeof at === "number" ? at : RD.parse(at + "T20:00:00Z"), now = () => t0 + (RD.now() - d0);
        class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } } w.Date = FD; }
      for (const [k, v] of Object.entries(seed || {})) w.localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
      if (/amc\/index\.html\?k=eric/.test(rel)) { const k = "eric_amc_progress", o = JSON.parse(w.localStorage.getItem(k) || "{}"); if (!o.method) { o.method = { sumdiff: { done: "2026-12-25", tries: [] } }; w.localStorage.setItem(k, JSON.stringify(o)); } } // the one-time method lesson is behind him (tests/all7.mjs checks it)
      if (/amc\/index\.html\?k=ellis/.test(rel)) { const k = "ellis_amc_progress", o = JSON.parse(w.localStorage.getItem(k) || "{}"); if (!o.method) { o.method = { primes: { done: "2026-12-30", tries: [] } }; w.localStorage.setItem(k, JSON.stringify(o)); } } // and so is Ellis's (tests/audit28.mjs checks it)
    } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r));
  await sleep(400); return { w: dom.window, errors, dom };
}
const click = (w, sel) => { const e = w.document.querySelector(sel); if (!e) throw new Error("missing " + sel); e.click(); };
const doneSet = d => ({ sprint: { [d]: { start: 1, items: [], ans: {}, view: {}, done: true, fixDone: true, score: 0, of: 0, used: 0 } } });
const appText = w => w.document.getElementById("app").textContent;
async function answer(w, right) { // pick a choice on the current plan problem
  const P = JSON.parse(w.localStorage.getItem("ellis_amc_progress")), s = P.plan[w.__d], st = s.revDone ? null : s.ladDone ? s.rev : s.lad, p = st.items[st.items.length - 1];
  const bs = [...w.document.querySelectorAll("[data-j]")]; const b = right ? bs.find(x => +x.dataset.j === p.a) : bs.find(x => +x.dataset.j !== p.a);
  b.click(); await sleep(30); return p;
}

// ---------- Dec 24: Ellis gets factors, key ideas, a 12-problem climb, review, fixes ----------
{ const d = "2026-12-24", { w, errors } = await open("amc/index.html?k=ellis", { ellis_amc_progress: doneSet(d) }, d); w.__d = d;
  await sleep(100);
  ok(/Today's contest training/.test(appText(w)) && /Factors/.test(appText(w)) && !w.document.querySelector("[data-l]"), "after the contest set, AMC opens on today's plan: factors key ideas; lessons wait");
  ok(w.document.querySelectorAll("ol li").length >= 3, "key ideas card lists the lesson's moves");
  await sleep(600); click(w, "#plRead"); await sleep(50);
  ok(/problem 1 of 12 · level 3/.test(appText(w)), "climb starts at level 3");
  for (let i = 0; i < 3; i++) await answer(w, true);
  ok(/Up to level 4/.test(appText(w)) && /level 4/.test(appText(w)), "3 right in a row moves him to level 4");
  const p = await answer(w, false);
  ok(/fix list/.test(appText(w)) && !appText(w).includes((p.steps || [])[1] || "@@"), "a miss says it goes on his fix list, with no solution shown");
  for (let i = 0; i < 8; i++) await answer(w, true);
  let P = JSON.parse(w.localStorage.getItem("ellis_amc_progress")); const s = P.plan[d];
  ok(s.ladDone && s.lad.items.length === 12 && s.lad.top === 5 && s.lad.items.every(x => x.topic === "factors"), `climb done: 12 factor problems, reached level ${s.lad.top}`);
  ok(new Set(s.lad.items.map(x => x.q)).size === 12, "12 different problems");
  ok(/Review · problem 1 of 5/.test(appText(w)), "review comes next: 5 problems");
  for (let i = 0; i < 5; i++) await answer(w, i !== 2);
  P = JSON.parse(w.localStorage.getItem("ellis_amc_progress")); const s2 = P.plan[d];
  ok(s2.revDone && s2.rev.items.every(x => x.topic !== "factors"), "review problems come from other weak topics");
  const all = [...s2.lad.items, ...s2.rev.items].map(x => x.q); ok(all.every(q => w.__amcSeen.qSeen(q)), "every plan problem is marked as seen so it never comes back");
  ok(/Fix your mistakes/.test(appText(w)) && !/Correct:/.test(appText(w)), "then fix-your-mistakes for the 2 misses, no key");
  for (let k = 0; k < 2; k++) { click(w, "[data-r=method]"); await sleep(400); const it = JSON.parse(w.localStorage.getItem("ellis_amc_progress")).plan[d];
    const miss = [...it.lad.items, ...it.rev.items].filter(x => x.you !== x.a)[k]; [...w.document.querySelectorAll(".fixopt")].find(b => +b.dataset.j === miss.a).click(); await sleep(30);
    const ta = w.document.querySelector(".fixnote"); ta.value = "I will list the prime bricks before I count"; ta.dispatchEvent(new w.Event("input")); click(w, "#fixNext"); await sleep(50); }
  ok(/Plan done for today/.test(appText(w)), "plan done after the fixes");
  click(w, "#plHome"); await sleep(100); ok(w.document.querySelector("[data-l]"), "then his AMC lessons open");
  const ev = JSON.parse(w.localStorage.getItem("ellis_amc_progress")).events.filter(e => e.m === "plan"); ok(ev.length === 17, `17 plan answers logged for the nightly audit (${ev.length})`);
  ok(!errors.length, "no errors: " + errors.join(" | ")); w.close(); }
// ---------- Eric has no plan; trip days are review only; test days have none ----------
{ const d = "2026-12-24", { w, errors } = await open("amc/index.html?k=eric", { eric_amc_progress: doneSet(d) }, d);
  ok(/Today's contest training/.test(appText(w)) && /Factors/.test(appText(w)), "Eric Dec 24: his daily plan starts with factors");
  ok(!errors.length, "no errors: " + errors.join(" | ")); w.close(); }
{ const d = "2027-01-03", { w } = await open("amc/index.html?k=eric", { eric_amc_progress: doneSet(d) }, d); ok(/Odd|Parity/i.test(appText(w)) && /step 1 of 5/.test(appText(w)), "Eric Jan 3 (trip): odd and even, from step 1"); w.close(); }
{ const d = "2026-12-28", { w, errors } = await open("amc/index.html?k=ellis", { ellis_amc_progress: doneSet(d) }, d);
  ok(/Today's contest training/.test(appText(w)) && /Factor/i.test(appText(w)) && w.document.querySelector("#baGo"), "trip day Dec 28: a full topic day (factors), taught from step 1 (more in tests/basics.mjs)");
  ok(!errors.length, "no errors: " + errors.join(" | ")); w.close(); }
{ const d = "2027-01-04", { w } = await open("amc/index.html?k=ellis", { ellis_amc_progress: doneSet(d) }, d); ok(w.document.querySelector("[data-l]") && !/Today's contest training/.test(appText(w)), "Jan 4 test day: no plan"); w.close(); }
{ const d = "2027-01-13", { w } = await open("amc/index.html?k=ellis", { ellis_amc_progress: doneSet(d) }, d); ok(/Mean|Median|Data/i.test(appText(w)) && /step 1 of 5/.test(appText(w)), "Jan 13: mean and median, from step 1"); w.close(); }
{ const d = "2026-12-24", { w } = await open("amc/index.html?k=ellis&p=1", { ellis_amc_progress: { plan: { [d]: { kind: "topic", topics: ["factors"], ladDone: true, revDone: true, fixDone: true, lad: { items: [{ q: "x", c: ["1","2","3","4","5"], a: 1, you: 1, lv: 3, view: 40000, topic: "factors" }], top: 3 }, rev: { items: [] }, fix: {} } } } }, d);
  ok(/Daily plan/.test(w.document.body.textContent) && /top L3/.test(w.document.body.textContent), "parent view shows the daily plan table"); w.close(); }
// ---------- Jan 4 practice test: Ellis can't hand in early, Eric still can ----------
for (const kid of ["ellis", "eric"]) { const t0 = Date.parse("2027-01-04T18:00:00Z"), view = {}; for (let i = 0; i < 25; i++) view[i] = 25000;
  const { w } = await open(`mock/index.html?k=${kid}`, { [`${kid}_mock`]: { v: 1, tests: { jan4: { form: kid === "ellis" ? "D" : "C", startedAt: t0 - 10 * 60000, ans: {}, view, first: {}, chg: {}, done: false } } } }, t0);
  await sleep(500); const fb = w.document.getElementById("mFinish");
  if (kid === "ellis") ok(fb && fb.disabled && /hands itself in when the 40 minutes are up/.test(w.document.body.textContent), "Ellis Jan 4: hand-in stays off until 40:00");
  else ok(fb && !fb.disabled, "Eric Jan 4: early hand-in still opens once every question had 20 s");
  w.close(); }
// ---------- Starter / Challenge sets never repeat (Dec 24: Eric "getting the same problems over and over") ----------
{ const d = "2027-01-04", { w, errors } = await open("amc/index.html?k=eric", { eric_amc_progress: { ...doneSet(d), lessons: { factors: { read: 3 } } } }, d);
  const A = w.__amc, l = A.LES[0], seenTwice = [];
  A.lesson(0, 4, "basic"); await sleep(100); let P = JSON.parse(w.localStorage.getItem("eric_amc_progress"));
  const S = w.__amcSeen, first = A.LES[0].pr.map(p => p.q);
  ok(first.every(q => S.qSeen(q)), "first Starter visit: every problem shown is marked as seen");
  const sets = []; for (let v = 0; v < 4; v++) { A.lesson(0, 4, v % 2 ? "challenge" : "basic"); await sleep(60); sets.push(w.document.getElementById("pr").textContent); }
  const qsShown = []; // read the problems each visit put on screen through the seen list growing
  P = JSON.parse(w.localStorage.getItem("eric_amc_progress")); const n = Object.keys(P.qseen || {}).length;
  ok(n >= 5 + 3 + 5 + 3 + 5 - 1, `4 more Starter/Challenge visits each brought new problems (${n} problems marked seen)`);
  ok(!errors.length, "no errors: " + errors.join(" | ")); w.close(); }
// ---------- ⭐ 10 points once a whole AMC day is done (Bobby "Add 10 a day") ----------
{ const d = "2026-12-24", plan = { kind: "topic", topics: ["factors"], ladDone: true, revDone: true, fixDone: true, doneAt: 1, lad: { items: [], top: 3 }, rev: { items: [] }, fix: {} };
  { const { w } = await open("amc/index.html?k=ellis", { ellis_amc_progress: doneSet(d) }, d); ok(!w.__awardLog.some(a => a.ref.startsWith("day:")), "no day points while the plan isn't done"); w.close(); }
  { const { w } = await open("amc/index.html?k=ellis", { ellis_amc_progress: { ...doneSet(d), plan: { [d]: plan } } }, d);
    const a = w.__awardLog.filter(x => x.ref === "day:" + d); ok(a.length >= 1 && a.every(x => x.pts === 10), "set + plan + fixes done: 10 points, ref day:" + d);
    ok(/plus 10 for finishing the whole day's plan/.test(appText(w)), "the screen says where points come from"); w.close(); }
  { const { w } = await open("amc/index.html?k=eric", { eric_amc_progress: { sprint: { [d]: { ...doneSet(d).sprint[d], fixDone: false, items: [{ q: "x?", c: ["1","2","3","4","5"], a: 0 }], ans: { 0: 1 }, view: { 0: 30000 } } }, plan: { [d]: plan } } }, d);
    ok(!w.__awardLog.some(a => a.ref.startsWith("day:")), "contest-set fixes not done: no day points"); w.close(); }
  { const t = "2027-01-04", { w } = await open("amc/index.html?k=eric", { eric_amc_progress: doneSet(t) }, t); ok(w.__awardLog.some(a => a.ref === "day:" + t), "test day (no plan): set + fixes done earns the day's 10"); w.close(); }
  { const t = "2026-12-23", { w } = await open("amc/index.html?k=eric", { eric_amc_progress: doneSet(t) }, t); ok(!w.__awardLog.some(a => a.ref.startsWith("day:")), "nothing for Dec 23: it starts Dec 24"); w.close(); }
  // once per day: award_app_points refuses a ref it has paid before, and point_ledger has a unique (kid, ref) key; the ref is day:<date>
}
// ---------- 2 minutes left: fill every blank (contest set and practice test) ----------
{ const d = "2026-12-24", items = []; for (let i = 0; i < 10; i++) items.push({ q: `Blank check ${i} with ${i * 3 + 1} marbles?`, c: ["1", "2", "3", "4", "5"], a: 1, steps: ["Look"], topic: "counting", lv: 3, tid: "" });
  const t0 = Date.parse(d + "T20:00:00Z"), { w } = await open("amc/index.html?k=eric", { eric_amc_progress: { sprint: { [d]: { start: t0 - (15 * 60000 - 90000), items, ans: { 0: 1 }, view: {}, first: {}, capped: {}, away: 0, done: false } } } }, t0);
  await sleep(500); ok(/2 minutes left: fill in every blank \(9 left\)/.test(appText(w)), "contest set: 2-minute warning to fill every blank"); w.close(); }
{ const t0 = Date.parse("2027-01-04T18:00:00Z"), view = {}; for (let i = 0; i < 25; i++) view[i] = 25000;
  const { w } = await open("mock/index.html?k=eric", { eric_mock: { v: 1, tests: { jan4: { form: "C", startedAt: t0 - (40 * 60000 - 90000), ans: { 0: "A" }, view, first: {}, chg: {}, done: false } } } }, t0);
  await sleep(500); ok(/2 minutes left: fill in every blank \(24 left\)/.test(w.document.body.textContent), "practice test: 2-minute warning to fill every blank"); w.close(); }
// ---------- targets beside the score in the parent view ----------
{ const t0 = Date.parse("2027-01-04T18:00:00Z");
  const { w } = await open("mock/index.html?k=eric&p=1", { eric_mock: { v: 1, tests: { jan4: { form: "C", startedAt: t0 - 41 * 60000, ans: {}, view: {}, first: {}, chg: {}, done: false } } } }, t0);
  ok(/Target for this test: 9/.test(w.document.body.textContent) && /9 short/.test(w.document.body.textContent), "Jan 4 parent view: Eric's target 9 beside his score"); w.close(); }
{ const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), ctx = {}; const m = src.match(/const MOCK_TARGET = (\{[^\n;]*\});/);
  const T = Function("return " + m[1])(), D = {}; ({ window: D.w = {} }); const c = { window: {} }; (await import("node:vm")).runInNewContext(fs.readFileSync(path.join(ROOT, "mock/data.js"), "utf8"), c);
  ok(c.window.AMC_MOCK.schedule.filter(x => x.target).every(x => T[x.id] && T[x.id].eric === x.target.eric && T[x.id].ellis === x.target.ellis), "hub targets match the test schedule (Eric 9/11/13, Ellis 5/7/9)"); }
server.close(); console.log(bad ? `${bad} failed` : "all plan checks passed"); process.exit(bad ? 1 : 0);
