// Checks for the Dec 24 learning-audit fixes (Dec 25, 2026, Bobby "All 7"). Run: node tests/all7.mjs  (needs the jsdom dev dependency)
// 1. A plus or minus sign doesn't make a new kind of problem, in the app and in the database formula.
// 2. A very fast checkpoint pass tells him the points wait for a parent.
// 3. Eric gets the sum-and-difference method once: never an answer after a miss, never a problem twice, no points, no effect on his answer log.
// 4. Eric's free-practice choices open after 10 s; Ellis and parents are unchanged.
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
const DAY = "2026-12-26", IDS = ["factors", "parity", "bases", "sequences", "ratios", "equations", "venn", "triangles", "polygons", "circles", "volumes", "stats", "counting", "probability"];
const dayDone = { sprint: { [DAY]: { start: 1, items: [], ans: {}, view: {}, done: true, fixDone: true, score: 0, of: 0, used: 0 } }, plan: { [DAY]: { kind: "topic", topics: [], ladDone: true, revDone: true, fixDone: true, lad: { items: [], top: 3 }, rev: { items: [] }, fix: {} } },
  cp: Object.fromEntries(IDS.map(id => [id, { passed: "2026-12-10", score: 8, of: 10, tries: [] }])), lessons: Object.fromEntries(IDS.map(id => [id, { read: 3 }])) };
const METHOD_DONE = { method: { sumdiff: { done: "2026-12-25", tries: [] } } };
async function open(q, P, init) {
  const errors = [], vc = new VirtualConsole(), kid = /k=(\w+)/.exec(q)[1]; vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch|speechSynthesis|AudioContext|navigation/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/amc/index.html?${q}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    w.__FIXWAIT = 0; w.__PLWAIT = 0; w.__PRWAIT = 0; w.__MWAIT = 0; w.__awardLog = []; w.scrollTo = () => {}; w.confirm = () => true; w.__shift = 0;
    const RD = w.Date, d0 = RD.now(), t0 = RD.parse(DAY + "T20:00:00Z"), now = () => t0 + (RD.now() - d0) + w.__shift; class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } } w.Date = FD;
    w.localStorage.setItem(`${kid}_amc_progress`, JSON.stringify(P)); if (init) init(w); } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r)); await sleep(150);
  return { w: dom.window, T: dom.window.__amcT, errors, $: s => dom.window.document.querySelector(s), $$: s => [...dom.window.document.querySelectorAll(s)], text: () => dom.window.document.getElementById("app").textContent };
}
const until = async (f, ms = 3000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await sleep(25); return !!f(); };

// ---------- 1. kinds ----------
{ const { w, T, errors } = await open("k=eric", { ...dayDone, ...METHOD_DONE }); const k = T.kindOf;
  ok(k("How many integers x satisfy -6 < 3x + 9 ≤ 25?") === k("How many integers x satisfy -14 < 6x − 5 ≤ 46?"), "3x + 9 and 6x − 5 are one kind");
  ok(k("How many integers x satisfy -6 < 3x + 9 ≤ 25?") === "how many integers x satisfy # < #x ± # ≤ #?", "the kind text is the one the database makes");
  ok(k("Two numbers add to 90, and their difference is 2. What is the larger number?") !== k("Two numbers add to 90. One of them is 2 more than the other. What is the SMALLER number?"), "really different wordings stay different kinds");
  ok(k("What is the mean of 4, 8, 9, 11, 13?") === "what is the mean of #, #, #, #, #?" && k("How many 2-digit numbers have at least one digit 5?") === "how many #-digit numbers have at least one digit #?", "kinds without a sign are written as before (their old charges keep matching)");
  // every generator: joining signs never joins two different templates
  const G = w.AMC_GYM, old = q => q.slice(0, 90).toLowerCase().replace(/-?\d+([.,/]\d+)?/g, "#").replace(/\s+/g, " ").slice(0, 60), byNew = new Map(), byOld = new Map();
  for (const id of Object.keys(G.G)) for (let lv = 1; lv <= 5; lv++) for (let i = 0; i < 250; i++) { const p = G.makeAt(id, lv); if (!p || !p.tid) continue; for (const [m, f] of [[byNew, k(p.q)], [byOld, old(p.q)]]) { if (!m.has(f)) m.set(f, new Set()); m.get(f).add(p.tid); } }
  const two = m => [...m].filter(([, s]) => s.size > 1).length; ok(two(byNew) <= two(byOld), `${byNew.size} kinds: the sign rule joins no two different problem types`);
  const sql = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226_audit_all7.sql"), "utf8"); ok(sql.includes("'[-−]?\\d+([.,/]\\d+)?', '#'") && sql.includes("' ?[+−] ?#', ' ± #'"), "the database formula uses the same two patterns");
  ok(!errors.length, "no page errors " + errors[0]); w.close(); }

// ---------- 2. very fast passes ----------
for (const kid of ["eric", "ellis"]) for (const [secs, quick] of [[6, true], [14, false]]) {
  const { w, T, $, $$, text } = await open(`k=${kid}`, { ...dayDone, ...METHOD_DONE }); const li = T.LES.findIndex(l => l.id === T.R2[0]);
  T.r2Start(T.R2[0]); if (quick) ok(kid === "eric" ? /choices open after 10 seconds/.test(text()) : /very fast pass wait/.test(text()), `${kid}: the start page says ${kid === "eric" ? "the choices open after 10 s" : "fast passes wait for a check"}`);
  $("#cpGo").click(); const L = w.__cpList; for (let n = 0; n < 10; n++) { w.__shift += secs * 1000; $$("[data-j]")[L[n].a].click(); }
  ok(/Checkpoint passed/.test(text()) && !!$("#cpQuick") === quick, `${kid}: 10 right at ${secs} s each: ${quick ? "told that the points wait" : "no such line"}`);
  ok(w.__awardLog.some(a => a.ref === `cp:r2:${T.R2[0]}`), `${kid}: the pass still counts and is still sent to the ledger`); w.close(); }
{ const { w, T } = await open("k=eric", { ...dayDone, ...METHOD_DONE }); const m = T.cpMedian; ok(m([5, 9, 17, 13, 7, 8, 6, 9, 7, 7].map(secs => ({ secs }))) === 7.5 && m([{ secs: 46, left: true }, ...[13, 7, 10, 9, 9, 8, 9, 6, 7].map(secs => ({ secs }))]) === 9 && m([{ secs: 3 }]) === null, "middle time: even counts average the two middle ones, pages he left don't count"); w.close(); }

// ---------- 3. the method lesson ----------
{ const { w, T, errors, $, $$, text } = await open("k=eric", { ...dayDone, sprint: {}, plan: {} }); const M = T.METHODS.sumdiff, marks = []; w.__onMark = (q, seen) => marks.push([q, seen]);
  ok(/Sum and difference/.test(text()) && /1 of 3/.test(text()), "Eric's next AMC visit opens with the method, before the contest set");
  const ev0 = T.P.events.length; await until(() => !$("#mNext").disabled); $("#mNext").click();
  for (let i = 0; i < 20 && !w.__lastMethod; i++) { await until(() => !$("#mNext").disabled); $("#mNext").click(); await sleep(10); }
  ok(!!w.__lastMethod, "both worked examples, then his turn"); ok(w.AMC_CTX.test === true, "Ask Buddy rests during his turn");
  // three misses, then right; on the second type miss four times
  const asked = []; let leak = 0; const pick = async right => { await until(() => $$("[data-j]").some(b => !b.disabled)); const p = w.__lastMethod; asked.push(p.q); const c = p.c[p.a]; $$("[data-j]")[right ? p.a : (p.a + 1) % 5].click(); if (!right) { const f = $(".fb.no"); if (f && f.textContent.replace(/[^\d ]/g, " ").split(/\s+/).includes(c)) leak++; if ($(".sol") || /answer is/i.test(text())) leak++; } };
  for (let i = 0; i < 3; i++) await pick(false); ok(/Not yet/.test(text()) && leak === 0, "a miss points to the step and never shows the answer"); await pick(true); ok(/different words/.test(text()) && /2 of 3/.test(text()), "right: on to the next wording");
  w.localStorage.setItem("probe", "1"); ok(JSON.parse(w.localStorage.getItem("eric_amc_progress")).method.sumdiff.at === 3, "his place is saved");
  for (let i = 0; i < 4; i++) await pick(false); ok(/list to work out with Mom or Dad/.test(text()) && /3 of 3/.test(text()), "four misses: it goes on his list and he isn't stuck"); await pick(true);
  const R = T.P.method.sumdiff; ok(R.done === DAY && R.tries.length === 9 && R.ask[0] === "story", "finished once, with every try kept for parents");
  ok(new Set(asked).size === asked.length && !marks.filter(([q]) => asked.includes(q)).some(([, seen]) => seen), "no problem twice, none he had met");
  ok(T.P.events.length === ev0 && !w.__awardLog.length, "nothing in his answer log and no points, so a miss here can't cost him anything");
  $("#mDone").click(); ok(w.AMC_CTX.screen === "contest set" && !T.methodDue(), "then today's contest set; the lesson doesn't come back");
  ok(!errors.length, "no page errors " + errors[0]); w.close(); }
{ const { w, T, text } = await open("k=eric", { ...dayDone, method: { sumdiff: { start: 1, at: 3, tries: [] } } }); ok(/2 of 3/.test(text()) && /your turn/.test(text()), "closed halfway: it opens where he stopped"); w.close(); }
{ const item = { q: "What is 6 × 7?", c: ["42", "41", "36", "48", "13"], a: 0, steps: ["Six sevens."], trap: "", topic: "factors", lv: 3 }, run = { start: Date.parse(DAY + "T19:55:00Z"), items: Array(10).fill(item), ans: {}, view: {}, done: false };
  const { w, text } = await open("k=eric", { ...dayDone, sprint: { [DAY]: run } }); ok(w.AMC_CTX.screen !== "method lesson" && !/Sum and difference/.test(text()), "a contest set already running isn't interrupted (its clock doesn't stop)"); w.close(); }
{ const a = await open("k=ellis", { ...dayDone }); ok(!a.T.methodDue() && !/Sum and difference/.test(a.text()), "Ellis doesn't get it"); a.w.close();
  const b = await open("k=eric&p=1", { ...dayDone }); ok(!b.T.methodDue() && /not opened yet/.test(b.text()), "parents aren't stopped by it and see where he is"); b.w.close(); }
{ const { w, T } = await open("k=eric", { ...dayDone, ...METHOD_DONE }); const M = T.METHODS.sumdiff; let wrong = 0, n = 0;
  ok(M.ex.every(e => !T.qSeen(e.q)), "worked examples aren't marked until he sees them");
  M.turn.forEach((t, k) => { for (let i = 0; i < 300; i++) { const p = T.methodProblem(M, k); if (!p) { wrong++; continue; } n++; const v = p.q.match(/\d+/g).map(Number), a = +p.c[p.a];
    const [S, D] = t.k === "rectangle" ? [v[1] / 2, v[0]] : [v[0], v[1]], big = (S + D) / 2, small = (S - D) / 2, want = t.k === "smaller" ? small : big;
    if (a !== want || new Set(p.c).size !== 5 || p.c.some(x => !(+x > 0) || +x % 1) || p.h.match(/\d/)) wrong++; } });
  ok(n === 900 && wrong === 0, `900 made problems: right key, 5 different whole-number choices, no numbers in the hint (${wrong} bad)`);
 w.close(); }
{ const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), a = src.indexOf("function mergeAmcP"), b = src.indexOf("window.fhMergeAmcP"), f = new Function("evKey", src.slice(a, b) + "; return mergeAmcP;")(e => JSON.stringify(e));
  ok(f({ events: [] }, { events: [], method: { sumdiff: { done: "x", tries: [] } } }).method.sumdiff.done === "x" && f({ events: [], method: { sumdiff: { at: 2, tries: [] } } }, { events: [], method: { sumdiff: { at: 1, tries: [] } } }).method.sumdiff.at === 2, "two devices: the copy that got further is kept"); }

// ---------- 4. ten seconds in Eric's free practice ----------
{ const { w, T, $, $$, errors } = await open("k=eric", { ...dayDone, ...METHOD_DONE }, w => { w.__PRWAIT = 1; }); const l = T.LES.find(x => x.id === "counting"), i = T.LES.indexOf(l);
  T.practice([{ ...T.gymNext(l), from: l }], i, "gym"); const p = w.__lastGym || null, n0 = T.P.events.length; ok($$("[data-j]").length === 5 && $$("[data-j]").every(b => b.disabled) && /open in 10 s/.test($("[data-wait]").textContent), "gym: the five choices start closed, with a 10 s count");
  $$("[data-j]")[0].disabled = false; $$("[data-j]")[0].click(); ok(T.P.events.length === n0 && !$("#fb").textContent, "a forced tap does nothing"); $$("[data-j]")[0].disabled = true;
  Object.defineProperty(w.document, "hidden", { value: true, configurable: true }); await sleep(1600); const h = $("[data-wait] b").textContent; Object.defineProperty(w.document, "hidden", { value: false, configurable: true }); ok(+h >= 9, "time with the page hidden doesn't count");
  await sleep(7500); ok($$("[data-j]").every(b => b.disabled), "still closed at about 7.5 s on screen"); ok(await until(() => $$("[data-j]").every(b => !b.disabled), 4000) && !$("[data-wait]"), "open after 10 s");
  $$("[data-j]")[(p.a + 1) % 5].click(); ok($$("[data-j]").filter(b => !b.disabled).length === 4, "the second try has no new wait"); $$("[data-j]")[p.a].click(); ok(T.P.events[T.P.events.length - 1].s >= 9, "his answer time is logged as before"); ok(!errors.length, "no page errors " + errors[0]); w.close(); }
{ const { w, T, $$ } = await open("k=eric", { ...dayDone, ...METHOD_DONE }, w => { w.__PRWAIT = 1; }); T.mixed(); ok($$("[data-j]").length === 5 && $$("[data-j]").every(b => b.disabled), "mixed review waits too"); w.close(); }
for (const q of ["k=ellis", "k=eric&p=1"]) { const { w, T, $$, $ } = await open(q, { ...dayDone, ...METHOD_DONE }, w => { w.__PRWAIT = 1; }); const l = T.LES.find(x => x.id === "counting"); T.practice([{ ...T.gymNext(l), from: l }], T.LES.indexOf(l), "gym"); ok($$("[data-j]").every(b => !b.disabled) && !$("[data-wait]"), `${q}: no wait`); w.close(); }

server.close(); console.log(bad ? `${bad} failed` : "\nall 'All 7' checks passed"); process.exit(bad ? 1 : 0);
