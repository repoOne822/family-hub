// Round 2 checkpoints (Dec 23, 2026, Bobby: "Same points", "Build round 2"). Run: node tests/round2.mjs (needs jsdom)
// Checks: opens only after every round 1 checkpoint; weakest topics first; one chapter open at a time; 10 contest-level problems never seen before;
// pass pays the same points once (Eric 40 +10, Ellis 25 +5) with cp:r2:<id> refs; a miss goes to fix-your-mistakes, a 1-hour wait and a "what went wrong" line;
// two devices keep a pass; and 14 chapters × 3 tries for both boys never repeat a problem.
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { JSDOM, VirtualConsole } from "jsdom";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => { const u = new URL(req.url, "http://x"); let p = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); } if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
  if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res); });
await new Promise(r => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`, sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
const IDS = ["factors", "parity", "bases", "sequences", "ratios", "equations", "venn", "triangles", "polygons", "circles", "volumes", "stats", "counting", "probability"];
const allPassed = () => Object.fromEntries(IDS.map(id => [id, { passed: "2026-12-10", score: 9, of: 10, tries: [{ d: "2026-12-10", score: 9 }] }]));
const day = "2026-12-23", setDone = { [day]: { start: 1, items: [], ans: {}, view: {}, done: true, fixDone: true, score: 0, of: 0, used: 0 } };
async function open(kid, extra, raw, at) {
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch|speechSynthesis|AudioContext/i.test(String(e.message))) errors.push(String(e.message)); });
  const seed = { [`${kid}_amc_progress`]: raw || Object.assign({ cp: allPassed(), sprint: setDone, lessons: Object.fromEntries(IDS.map(id => [id, { read: 3 }])) }, extra || {}) };
  const dom = await JSDOM.fromURL(`${base}/amc/index.html?k=${kid}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.__FIXWAIT = 0; w.__PLWAIT = 0; w.__PRWAIT = 0; w.__awardLog = []; w.__off = 0; w.scrollTo = () => {}; w.confirm = () => true;
      const RD = w.Date, d0 = RD.now(), t0 = RD.parse((at || day) + "T20:00:00Z"), now = () => t0 + (RD.now() - d0) + w.__off;
      class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } } w.Date = FD;
      for (const [k, v] of Object.entries(seed)) w.localStorage.setItem(k, JSON.stringify(v)); } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r));
  await sleep(400); return { w: dom.window, errors };
}
const T = w => w.document.getElementById("app").textContent, click = (w, sel) => { const e = w.document.querySelector(sel); if (!e) throw new Error("missing " + sel); e.click(); };
async function take(w, right) { // answer all 10, waiting past the minimum reading time each time
  for (let n = 0; n < 10; n++) { const p = w.__cpList[n]; w.__off += 7000; await sleep(5); const bs = [...w.document.querySelectorAll("[data-j]")];
    const b = (typeof right === "function" ? right(n) : right) ? bs.find(x => +x.dataset.j === p.a) : bs.find(x => +x.dataset.j !== p.a); b.click(); await sleep(5); } }

// ---------- Eric: round 2 shows up, weakest first, pass pays 40 +10 once ----------
{ const { w, errors } = await open("eric");
  ok(/Round 2 checkpoints: 0\/14 passed/.test(T(w)), "home shows round 2 once every round 1 checkpoint is passed");
  click(w, "#r2Go"); await sleep(20);
  const tiles = [...w.document.querySelectorAll("[data-r2]")].map(b => b.dataset.r2);
  ok(tiles.slice(0, 4).join() === "factors,counting,triangles,parity" && tiles.length === 14, `Eric's order starts with his weakest topics: ${tiles.slice(0, 4).join(", ")}`);
  ok(!w.document.querySelector('[data-r2="factors"]').classList.contains("locked") && w.document.querySelector('[data-r2="counting"]').classList.contains("locked"), "only the first round 2 chapter is open");
  click(w, '[data-r2="counting"]'); await sleep(10); ok(/is locked/.test(T(w)), "a locked one says to pass the one before it");
  click(w, "#r2B"); await sleep(10); click(w, '[data-r2="factors"]'); await sleep(10); click(w, "#cpGo"); await sleep(20);
  const L = w.__cpList; ok(L.length === 10 && /Round 2 checkpoint/.test(T(w)), "10 problems, titled round 2");
  ok(new Set(L.map(p => p.q)).size === 10, "10 different problems");
  const r2k = L.filter(p => /:r\d+$/.test(p.tid || "")).length, deep = L.filter(p => p.kind === "deep").length, lv = L.filter(p => p.kind === "apply").map(p => p.glv);
  ok(r2k >= 5 && deep === 2 && lv.every(v => v >= 3), `contest level: ${r2k} new contest kinds, 2 deep, apply levels ${lv.join(",")}`);
  const before = JSON.parse(w.localStorage.getItem("eric_amc_progress")); ok(L.every(p => w.__amcT.qSeen(p.q)), "every problem is marked as seen");
  await take(w, true); await sleep(20);
  const aw = w.__awardLog.map(a => `${a.ref}=${a.pts}`).join(" ");
  ok(aw === "cp:r2:factors=40 cp10:r2:factors=10", `10/10 pays the same points as round 1: ${aw}`);
  const P = JSON.parse(w.localStorage.getItem("eric_amc_progress")); ok(P.cp2.factors.passed === day && P.cp.factors.passed === "2026-12-10", "round 2 pass saved; round 1 record untouched");
  ok(/Round 2 · Lesson 13: .*is now open/.test(T(w)), "says counting (next in his order) is open"); if (!/Round 2 · Lesson 13/.test(T(w))) console.log(T(w).slice(0, 300));
  click(w, "#cpDone"); await sleep(20); ok(!w.document.querySelector('[data-r2="counting"]').classList.contains("locked"), "counting opens next");
  ok(P.events.filter(e => e.m === "checkpoint" && e.r === 2).length === 10, "the 10 answers are logged as checkpoint, round 2");
  ok(!errors.length, "no page errors" + (errors.length ? ": " + errors[0] : "")); }

// ---------- Ellis: his order and points; a miss goes to fixes, a wait, then a why-line ----------
{ let { w, errors } = await open("ellis");
  click(w, "#r2Go"); await sleep(20); const tiles = [...w.document.querySelectorAll("[data-r2]")].map(b => b.dataset.r2);
  ok(tiles.slice(0, 4).join() === "stats,triangles,circles,factors" && tiles.length === 14, `Ellis's order starts with his weakest topics: ${tiles.slice(0, 4).join(", ")}`);
  click(w, '[data-r2="stats"]'); await sleep(10); ok(/25 points/.test(T(w)), "Ellis's round 2 pays 25 like round 1");
  click(w, "#cpGo"); await sleep(20); await take(w, n => n < 5); await sleep(20);
  ok(/5\/10/.test(T(w)) && !w.__awardLog.length, "5/10 fails and pays nothing");
  ok(/Fix my mistakes/.test(T(w)) && !/Answer:/.test(T(w)), "the miss goes to fix-your-mistakes, with no answers shown");
  const P = JSON.parse(w.localStorage.getItem("ellis_amc_progress")); ok(P.fixq && !P.fixq.done && P.fixq.items.length === 5, "5 misses queued to fix");
  w.__amcT.P.fixq.done = true; w.__amcT.save(); w.__amcT.r2Start("stats"); await sleep(10);
  ok(/Try again in 60 min/.test(T(w)) && !w.document.querySelector("#cpGo"), "then a 1-hour wait");
  w.__off += 61 * 60e3; w.__amcT.r2Start("stats"); await sleep(10);
  ok(w.document.querySelector("#cpWhy"), "after the wait, one line on what went wrong comes first");
  w.document.querySelector("#cpWhy").value = "rush"; click(w, "#cpGo"); await sleep(10); ok(/at least 4 words/.test(T(w)), "a one-word reason isn't enough");
  w.document.querySelector("#cpWhy").value = "I rushed the last three problems"; click(w, "#cpGo"); await sleep(20);
  ok(/opens tomorrow/.test(T(w)) || w.__cpList.length === 10, "same day: a retake needs kinds of problems he hasn't met today, so it may say come back tomorrow");
  const P2 = JSON.parse(w.localStorage.getItem("ellis_amc_progress")); P2.sprint["2026-12-24"] = { ...setDone[day] }; P2.plan = { "2026-12-24": { ladDone: true, revDone: true, fixDone: true, lad: { items: [] }, rev: { items: [] } } };
  ({ w } = await open("ellis", null, P2, "2026-12-24")); w.__amcT.r2Start("stats"); await sleep(10);
  if (w.document.querySelector("#cpWhy")) { w.document.querySelector("#cpWhy").value = "I rushed the last three problems"; }
  click(w, "#cpGo"); await sleep(20);
  ok(w.__cpList.length === 10 && w.__cpList.every(p => !P.cpAsked.includes(p.q.replace(/\s+/g, " ").trim().toLowerCase().slice(0, 140))), "next day: the retake has 10 new problems");
  await take(w, n => n !== 3); await sleep(20);
  const aw2 = w.__awardLog.filter(a => /^cp/.test(a.ref)).map(a => `${a.ref}=${a.pts}`).join(" "); ok(aw2 === "cp:r2:stats=25", `9/10 pays 25, no perfect bonus: ${aw2}`);
  ok(!errors.length, "no page errors" + (errors.length ? ": " + errors[0] : "")); }

// ---------- not before round 1 is done; two devices keep a pass ----------
{ const cp = allPassed(); delete cp.probability; const { w } = await open("eric", { cp });
  ok(!/Round 2 checkpoints/.test(T(w)), "round 2 stays hidden while a round 1 checkpoint is still open");
  const a = { cp2: { factors: { tries: [{ score: 5 }] } } }, b = { cp2: { factors: { passed: day, score: 9, tries: [{ score: 9 }] } }, cp: { factors: { passed: "2026-12-10" } } };
  const m = w.__amcT.mergeP(JSON.parse(JSON.stringify(a)), b); ok(m.cp2.factors.passed === day && m.cp.factors.passed, "AMC merge keeps a pass from the other device");
  const fs2 = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"); ok(/for \(const f of \["cp", "cp2"\]\)/.test(fs2), "hub merge also keeps checkpoint passes"); }

// ---------- 14 chapters × 3 tries, both boys: always 10, never a repeat ----------
for (const kid of ["eric", "ellis"]) { const { w } = await open(kid); let rep = 0, short = 0, n = 0, r2k = 0; w.__onMark = (q, seen) => { if (seen) rep++; };
  for (let t = 0; t < 3; t++) for (const id of w.__amcT.R2) { const l = w.__amcT.LES.find(x => x.id === id); const L = w.__amcT.cp2Build(l); n += L.length; if (L.length < 10) short++; r2k += L.filter(p => /:r\d+$/.test(p.tid || "")).length; }
  ok(rep === 0, `${kid}: ${n} round 2 problems over 42 builds, ${rep} repeats`); ok(short <= 2, `${kid}: ${short} builds came up short (they wait until tomorrow; nothing is used up)`); console.log(`  ${kid}: ${r2k} of ${n} from the new contest kinds`); }

server.close(); if (bad) { console.log(`${bad} round 2 checks failed`); process.exit(1); } console.log("all round 2 checks passed"); process.exit(0);
