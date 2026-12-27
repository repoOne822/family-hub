// Eric's thinking time and Ellis's "try first" (Bobby, Dec 26 2026 "Build all three"). Run: node tests/tryfirst.mjs  (needs the jsdom dev dependency)
// 1. Eric's contest set, daily plan and free practice: no answer counts in the first 10 s on screen (real waits, nothing sped up).
//    His daily exam, weekly test and both rounds of checkpoints wait 10 s too ("All four", Dec 26).
// 2. Ellis: in every kind of practice, and in the basics, the hint opens only after he has tried an answer. Ask Buddy rests until then.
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
const DAY = "2026-12-26", IDS = ["factors", "parity", "bases", "sequences", "ratios", "equations", "venn", "triangles", "polygons", "circles", "volumes", "stats", "counting", "probability"];
const dayDone = { sprint: { [DAY]: { start: 1, items: [], ans: {}, view: {}, done: true, fixDone: true, score: 0, of: 0, used: 0 } }, plan: { [DAY]: { kind: "topic", topics: [], ladDone: true, revDone: true, fixDone: true, lad: { items: [], top: 3 }, rev: { items: [] }, fix: {} } },
  cp: Object.fromEntries(IDS.map(id => [id, { passed: "2026-12-10", score: 8, of: 10, tries: [] }])), lessons: Object.fromEntries(IDS.map(id => [id, { read: 3 }])) };
const METHOD_DONE = { method: { sumdiff: { done: "2026-12-25", tries: [] } } };
async function open(q, P, init) {
  const errors = [], vc = new VirtualConsole(), kid = /k=(\w+)/.exec(q)[1]; vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch|speechSynthesis|AudioContext|navigation/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/amc/index.html?${q}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    w.__FIXWAIT = 0; w.__MWAIT = 0; w.__awardLog = []; w.scrollTo = () => {}; w.confirm = () => true; w.__shift = 0;
    const RD = w.Date, d0 = RD.now(), t0 = RD.parse(DAY + "T20:00:00Z"), now = () => t0 + (RD.now() - d0) + w.__shift; class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } } w.Date = FD;
    w.localStorage.setItem(`${kid}_amc_progress`, JSON.stringify(P)); if (init) init(w); } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r)); await sleep(150);
  return { w: dom.window, T: dom.window.__amcT, errors, $: s => dom.window.document.querySelector(s), $$: s => [...dom.window.document.querySelectorAll(s)], text: () => dom.window.document.getElementById("app").textContent };
}
const until = async (f, ms = 3000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await sleep(25); return !!f(); };

const dayDone2 = () => JSON.parse(JSON.stringify({ ...dayDone, ...METHOD_DONE }));
const { sprint, plan, ...before } = { ...dayDone, ...METHOD_DONE };
const L = (T, id = "counting") => { const l = T.LES.find(x => x.id === id); return [l, T.LES.indexOf(l)]; }, probs = (T, n = 2) => { const [l] = L(T); return Array.from({ length: n }, () => ({ ...T.gymNext(l), from: l })); };

// ---------- 1. Eric's waits ----------
{ const shut = x => x.$$("[data-j]").length >= 4 && x.$$("[data-j]").every(b => b.disabled), force = x => { const b = x.$$("[data-j]")[0]; b.disabled = false; b.click(); b.disabled = true; };
  const A = await open("k=eric", { ...before, sprint: {}, plan: {} }); ok(/contest set/i.test(A.text()) && !!A.$("#ctGo"), "Eric's AMC opens with his contest set"); A.$("#ctGo").click();
  const readAt = { start: 1, kind: "topic", topics: ["parity"], ladDone: false, revDone: false, fix: {}, fixDone: false, read: 1, lad: { items: [], lv: 3, streak: 0, top: 3 } };
  const B = await open("k=eric", { ...before, sprint, plan: { [DAY]: readAt } });
  const C = await open("k=eric", { ...before, sprint, plan }); C.T.practice(probs(C.T), L(C.T)[1], "gym");
  ok(shut(A) && !!A.$("#ctWait"), "contest set: the choices start shut"); ok(shut(B) && !!B.$("#plWait"), "daily plan: the choices start shut"); ok(shut(C), "free practice: the choices start shut");
  await sleep(9000); ok(shut(A) && shut(B) && shut(C), "all three are still shut after 9 s");
  force(A); force(B); const s = A.T.P.sprint[DAY], p = B.T.P.plan[DAY]; ok(!Object.keys(s.ans).length && p.lad.items[0].you == null, "a forced early tap is not taken as an answer");
  await sleep(2000); ok(shut(A) && shut(B), "contest set and daily plan are still shut after 11 s"); ok(await until(() => !shut(C), 3000), "free practice opens after its 10 s");
  for (const x of [A, B, C]) { ok(!x.errors.length, "no page errors " + (x.errors[0] || "")); x.w.close(); } }

// ---------- 1b. Eric's daily exam, weekly test and checkpoints (Bobby, Dec 26 "All four") ----------
{ const shut = x => x.$$("[data-j]").length >= 4 && x.$$("[data-j]").every(b => b.disabled), force = x => { const b = x.$$("[data-j]")[0]; b.disabled = false; b.click(); b.disabled = true; };
  const D = await open("k=eric", dayDone2()), W = await open("k=eric", dayDone2()), R = await open("k=eric", dayDone2()), One = await open("k=eric", (() => { const p = dayDone2(); delete p.cp.probability; return p; })());
  D.T.exam("daily"); W.T.exam("weekly"); R.T.r2Start(R.T.R2[0]); R.$("#cpGo").click(); One.T.checkpoint(One.T.LES.findIndex(l => l.id === "probability"));
  const all = [["daily exam", D], ["weekly test", W], ["round 2 checkpoint", R], ["round 1 checkpoint", One]];
  for (const [n, x] of all) ok(shut(x) && /open in 10 s/.test(x.$("[data-wait]").textContent), `${n}: the choices start shut for 10 s`);
  for (const [, x] of all) force(x); ok(R.T.P.events.length === 0 && One.T.P.events.length === 0 && !D.$(".dots .ans") && !W.$(".dots .ans"), "a forced early tap is not taken as an answer");
  await sleep(5000); W.$("#nxt").click(); ok(shut(W), "weekly test: he can skip ahead, and the next one starts shut too"); W.$("#prev").click(); ok(shut(W) && +W.$("[data-wait] b").textContent <= 6, "and what he has waited is kept when he comes back");
  await sleep(3500); ok(all.every(([, x]) => shut(x)), "all still shut after 8.5 s");
  for (const [n, x] of all) ok(await until(() => !shut(x) && !x.$("[data-wait]"), 4000), `${n}: open after 10 s`);
  D.$$("[data-j]")[0].click(); ok(D.$$(".dots .ans").length === 1 && shut(D), "daily exam: his answer counts, and the next problem has its own wait"); D.$("#prev").click(); ok(!shut(D), "a problem that opened stays open");
  R.$$("[data-j]")[0].click(); ok(R.T.P.events.length === 1 && R.T.P.events[0].s >= 10 && shut(R), "checkpoint: the answer is logged with at least 10 s, then the next wait");
  for (const [, x] of all) { ok(!x.errors.length, "no page errors " + (x.errors[0] || "")); x.w.close(); } }
for (const q of ["k=ellis", "k=eric&p=1"]) { const x = await open(q, dayDone2()); x.T.exam("daily"); ok(x.$$("[data-j]").every(b => !b.disabled) && !x.$("[data-wait]"), `${q}: the daily exam has no wait`); x.T.checkpoint(0, true); ok(x.$$("[data-j]").every(b => !b.disabled) && !x.$("[data-wait]"), `${q}: nor do checkpoints`); x.w.close(); }

// ---------- 2. Ellis tries first ----------
const gymEv = n => Array.from({ length: n }, (_, i) => ({ ts: Date.parse(DAY + "T18:00:00Z") + i, d: DAY, m: "gym", t: "counting", ok: true, tr: 1, h: 0, q: `Earlier gym problem ${i} about ${i * 13 + 7} coins` }));
for (const mode of ["gym", "basic", "challenge", "mixed"]) {
  const { w, T, $, $$, text, errors } = await open("k=ellis", { ...dayDone, events: gymEv(10) }), list = probs(T); T.practice(list, mode === "mixed" ? -1 : L(T)[1], mode); let p = list[0];
  const shut = () => $("#hint").disabled && /Try an answer first/.test($("#hint").textContent) && w.AMC_CTX.test === true;
  ok(shut(), `${mode}: the hint is shut and Ask Buddy rests before his first answer`);
  $("#hint").disabled = false; $("#hint").click(); ok(!$("#fb").textContent, `${mode}: a forced tap shows nothing`); $("#hint").disabled = true;
  $$("[data-j]")[(p.a + 1) % p.c.length].click(); ok(!$("#hint").disabled && $("#hint").textContent === "💡 Hint" && w.AMC_CTX.test === false, `${mode}: after a miss both open`);
  $("#hint").click(); ok(/What to notice/.test(text()), `${mode}: the hint works`);
  $$("[data-j]")[p.a].click(); const e = T.P.events[T.P.events.length - 1]; ok(e.h === 1 && e.tr === 2 && e.ok === false, `${mode}: logged as a second-try answer with one hint, as before`);
  $("#nx").click(); p = w.__lastGym; ok(shut(), `${mode}: shut again on the next problem`);
  $$("[data-j]")[p.a].click(); ok($("#hint").style.display === "none" && T.P.events[T.P.events.length - 1].h === 0, `${mode}: right first time needs no hint`);
  ok(!errors.length, "no page errors " + (errors[0] || "")); w.close(); }
for (const q of ["k=eric", "k=ellis&p=1"]) { const { w, T, $ } = await open(q, { ...dayDone, ...METHOD_DONE }); T.practice(probs(T), L(T)[1], "basic"); ok(!$("#hint").disabled && $("#hint").textContent === "💡 Hint" && w.AMC_CTX.test === false, `${q}: hints as before`); w.close(); }
{ const { w, T, $, $$, errors } = await open("k=ellis", { ...dayDone }); w.AMC_GO({ lesson: T.LES[0].id, block: 0 });
  for (let n = 0; n < 60 && $("#more"); n++) { $("#more").disabled = false; $("#more").click(); }
  ok(!!$("[data-hintshut]") && !$("[data-hint]"), "basics: the check's hint is shut until he tries");
  $$("[data-j]")[0].click(); ok(!!$("[data-hint='0']") && !$("[data-hintshut='0']"), "basics: it opens after his answer"); ok(!errors.length, "no page errors " + (errors[0] || "")); w.close(); }

server.close(); console.log(bad ? `${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
