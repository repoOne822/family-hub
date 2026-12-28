// Checks for the Jan 23 contest prep (Dec 23, 2026, Bobby "Build all of it" + "no answer keys" + "never the same question twice").
// Run: node tests/contest.mjs  (needs the jsdom dev dependency)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { JSDOM, VirtualConsole } from "jsdom";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => { const u = new URL(req.url, "http://x"); let p = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); } if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
  if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res); });
await new Promise(r => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`, sleep = ms => new Promise(r => setTimeout(r, ms));
const AMC_NOW = Date.parse("2026-12-27T20:00:00Z"), DAY = "2026-12-27"; // 🏁 the AMC app checks below run on Dec 27, the last day of the contest-level sets; from Dec 28 the sets start from the basics (tests/basics.mjs)
let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
async function open(rel, seed = {}, now) {
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch|speechSynthesis|AudioContext/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/${rel}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.__FIXWAIT = 0; w.scrollTo = () => {}; w.confirm = () => true; if (!now && /amc\/index/.test(rel)) now = AMC_NOW; if (now) { const RD = w.Date, d0 = RD.now(), at = () => now + (RD.now() - d0); class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(at()); } static now() { return at(); } } w.Date = FD; }
      for (const [k, v] of Object.entries(seed)) w.localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
      if (/amc\/index\.html\?k=eric/.test(rel)) { const k = "eric_amc_progress", o = JSON.parse(w.localStorage.getItem(k) || "{}"); if (!o.method) { o.method = { sumdiff: { done: "2026-12-25", tries: [] } }; w.localStorage.setItem(k, JSON.stringify(o)); } } // the one-time method lesson is behind him (tests/all7.mjs checks it)
    } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r));
  await sleep(400); return { w: dom.window, errors };
}
const click = (w, sel) => { const e = w.document.querySelector(sel); if (!e) throw new Error("missing " + sel); e.click(); };
const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, "mock/data.js"), "utf8"), ctx); const M = ctx.window.AMC_MOCK;

// ---------- Jan 4 test: no key for him, fix-your-mistakes before the hub opens ----------
{ const jan4 = Date.parse("2027-01-04T18:00:00Z"), F = M.forms.C, ans = {}, view = {};
  for (let i = 0; i < 25; i++) view[i] = 25000; ans[0] = F[0].a; ans[1] = "ABCDE".replace(F[1].a, "")[0];
  const { w, errors } = await open("mock/index.html?k=eric", { eric_mock: { v: 1, tests: { base: { done: true, score: 7 }, jan4: { form: "C", startedAt: jan4 - 41 * 60000, ans, view, first: {}, chg: {}, done: false } } } }, jan4);
  const t = JSON.parse(w.localStorage.getItem("eric_mock")).tests.jan4;
  ok(t.done && !t.fixDone && t.score === 1, "Jan 4: Eric's form C hands itself in at 40:00, mistakes still to fix");
  const body = w.document.body.textContent;
  ok(/Fix your mistakes/.test(body) && !body.includes(F[1].s), "after the test he goes straight to fixing, and no solution is shown");
  const wrongTxt = F[1].c["ABCDE".indexOf(F[1].a)];
  ok(!w.document.querySelector(".fixok"), "no answer revealed before he works it out");
  // 24 problems to fix: 1 wrong + 23 blanks seen >= 20 s. Do the first: reason, then right answer, then a sentence.
  click(w, "[data-r=slip]"); await sleep(400);
  const right = [...w.document.querySelectorAll(".fixopt")].find(b => b.dataset.j === String("ABCDE".indexOf(F[1].a)));
  ok(right && !right.disabled, "after the hint, the choices open (wait set to 0 in tests)");
  ok(w.document.querySelector(".fixx"), "the choice he picked on the test is crossed out");
  right.click(); await sleep(50);
  ok(/You found it yourself/.test(w.document.body.textContent), "a right rework says he found it himself");
  const ta = w.document.querySelector(".fixnote"); ta.value = "I will check the sign before I subtract"; ta.dispatchEvent(new w.Event("input")); click(w, "#fixNext"); await sleep(50);
  // second item: two wrong tries, then it goes on the list, still no answer
  click(w, "[data-r=method]"); await sleep(400);
  const it2 = F[2], wrongs = [...w.document.querySelectorAll(".fixopt")].filter(b => !b.disabled && b.dataset.j !== String("ABCDE".indexOf(it2.a)));
  wrongs[0].click(); await sleep(400); [...w.document.querySelectorAll(".fixopt")].filter(b => !b.disabled && b.dataset.j !== String("ABCDE".indexOf(it2.a)))[0].click(); await sleep(50);
  const txt = w.document.body.textContent; ok(/Not found yet/.test(txt) && !txt.includes(it2.s), "two misses: it goes on his list, the answer is never shown");
  const t2 = JSON.parse(w.localStorage.getItem("eric_mock")).tests.jan4; ok(t2.fix["1"].found && t2.fix["1"].reason === "slip" && t2.fix["1"].note, "his reason and sentence are saved for parents");
  ok(!errors.length, "no errors: " + errors.join(" | ")); w.close(); }
// ---------- Sun Dec 27 test (Bobby Dec 26: "Set it for tomorrow AM"), forms K and L: opens at 3 AM, same rules as Jan 4 ----------
for (const [kid, form] of [["eric", "K"], ["ellis", "L"]]) { const t0 = Date.parse("2026-12-27T17:00:00Z"), F = M.forms[form], old = { base: { done: true, score: 9 }, retake: { done: true, fixDone: true, score: 9, total: 25, byTopic: {} } }, view = {}; for (let i = 0; i < 25; i++) view[i] = 25000;
  { const { w } = await open(`mock/index.html?k=${kid}`, { [`${kid}_mock`]: { v: 1, tests: old } }, Date.parse("2026-12-27T10:50:00Z")); ok(!w.document.getElementById("mStart"), `${kid}: before 3 AM on Dec 27 the new test isn't open`); w.close(); }
  { const { w, errors } = await open(`mock/index.html?k=${kid}`, { [`${kid}_mock`]: { v: 1, tests: old } }, t0); const rule = /can't hand this one in early/.test(w.document.body.textContent); click(w, "#mStart"); await sleep(300);
    const P = JSON.parse(w.localStorage.getItem(`${kid}_mock`)).tests; ok(P.dec27 && P.dec27.form === form && P.retake.fixDone && w.document.body.textContent.includes(F[0].q), `${kid}: Dec 27 starts form ${form}, earlier results kept`);
    ok(rule === (kid === "ellis"), `${kid}: ${kid === "ellis" ? "must use the full 40 minutes" : "may hand in early"}`); ok(!errors.length, "no errors: " + errors.join(" | ")); w.close(); }
  { const { w } = await open(`mock/index.html?k=${kid}`, { [`${kid}_mock`]: { v: 1, tests: { ...old, dec27: { form, startedAt: t0 - (40 * 60000 - 90000), ans: { 0: "A" }, view, first: {}, chg: {}, done: false } } } }, t0); await sleep(400);
    ok(/2 minutes left: fill in every blank \(24 left\)/.test(w.document.body.textContent) && w.document.getElementById("mFinish").disabled === (kid === "ellis"), `${kid}: 2-minute fill-every-blank warning; hand-in button ${kid === "ellis" ? "off" : "on"}`); w.close(); }
  { const ans = {}; F.forEach((x, i) => { ans[i] = x.a; }); ans[3] = "ABCDE".replace(F[3].a, "")[0];
    const { w } = await open(`mock/index.html?k=${kid}`, { [`${kid}_mock`]: { v: 1, tests: { ...old, dec27: { form, startedAt: t0 - 41 * 60000, ans, view, first: {}, chg: {}, done: false } } } }, t0), get = () => JSON.parse(w.localStorage.getItem(`${kid}_mock`)).tests.dec27;
    ok(get().score === 24 && get().done && !get().fixDone && !w.document.body.textContent.includes(F[3].s), `${kid}: 24/25 scored, the one miss waits to be fixed, no solution shown`);
    click(w, "[data-r=slip]"); await sleep(400); ok(w.document.body.textContent.includes(F[3].h), `${kid}: one hint`); [...w.document.querySelectorAll(".fixopt")].find(b => b.dataset.j === String("ABCDE".indexOf(F[3].a))).click(); await sleep(50);
    const ta = w.document.querySelector(".fixnote"); ta.value = "I will read the question two times first"; ta.dispatchEvent(new w.Event("input")); click(w, "#fixNext"); await sleep(50); ok(get().fixDone, `${kid}: fixes done, the hub can open`); w.close(); } }
// the hub's own lock, run with the real code at different times
{ const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), a = src.indexOf('const MOCK_KIDS = ['), b = src.indexOf("async function mockGateOk(", a);
  const at = (iso, tests) => new Function("S", "localStorage", "isKid", "preview", "Date", src.slice(a, b) + "; return { need: mockNeeded('eric'), next: mockNextStart(), cur: (mockCur() || {}).id };")({ mock: [{ kid: "eric", data: { eric_mock: { tests } } }] }, { getItem: () => null }, () => true, false, class extends Date { static now() { return Date.parse(iso); } });
  const old = { base: { done: true }, retake: { done: true, fixDone: true } };
  ok(!at("2026-12-27T10:59:00Z", old).need && at("2026-12-27T10:59:00Z", old).next === Date.parse("2026-12-27T11:00:00Z"), "hub: open until 3:00 AM on Dec 27");
  ok(at("2026-12-27T11:00:01Z", old).need && at("2026-12-28T20:00:00Z", { ...old, dec27: { done: true, startedAt: 1 } }).need, "hub: locked from 3 AM until the test AND the fixes are done");
  ok(!at("2026-12-28T20:00:00Z", { ...old, dec27: { done: true, fixDone: true } }).need && at("2027-01-04T11:00:01Z", { ...old, dec27: { done: true, fixDone: true } }).need && at("2027-01-04T11:00:01Z", old).cur === "jan4", "hub: then open until Jan 4, which still comes with its own test");
  const S = M.schedule.map(x => [x.id, x.start, !!x.fix]).join("|"), H = new Function(src.slice(a, src.indexOf("const MOCK_START", a)) + "; return MOCK_TESTS;")().map(x => [x.id, x.start, !!x.fix]).join("|"); ok(S === H, "hub schedule matches the test's own schedule"); }
// parent view of the same test shows the key and his fixes
{ const jan4 = Date.parse("2027-01-04T18:00:00Z");
  const { w } = await open("mock/index.html?k=ellis&p=1", { ellis_mock: { v: 1, tests: { jan4: { form: "D", startedAt: jan4 - 41 * 60000, ans: { 0: "A" }, view: { 0: 30000 }, first: {}, chg: {}, done: false } } } }, jan4);
  ok(/Key/.test(w.document.body.textContent) && /His fix/.test(w.document.body.textContent), "parents see the key and his fixes"); w.close(); }
// kid view of the Dec 23 test no longer shows keys
{ const { w } = await open("mock/index.html?k=eric", { eric_mock: { v: 1, tests: { base: { form: "A", startedAt: Date.parse("2026-12-23T16:45:00Z"), ans: { 0: "B" }, view: {}, first: {}, chg: {}, done: false } } } }, Date.parse("2026-12-23T18:00:00Z"));
  const b = w.document.body.textContent; ok(/1 \/ 25|0 \/ 25/.test(b) && !b.includes(M.forms.A[0].s) && !/How to solve/.test(b), "Dec 23 result: score only, no answers or solutions for him"); w.close(); }

// ---------- AMC app: daily contest set first ----------
{ const { w, errors } = await open("amc/index.html?k=eric");
  ok(/Today's contest set/.test(w.document.body.textContent) && !w.document.querySelector("[data-l]"), "AMC opens on today's contest set; lessons wait");
  click(w, "#ctGo"); await sleep(200);
  const P = JSON.parse(w.localStorage.getItem("eric_amc_progress")), d = Object.keys(P.sprint)[0], s = P.sprint[d];
  ok(s && s.items.length === 10 && new Set(s.items.map(x => x.q)).size === 10, "10 different problems");
  ok(s.items.every(x => P.qseen && Object.keys(P.qseen).length >= 10), "every problem is marked as seen");
  ok([...w.document.querySelectorAll("[data-j]")].every(b => b.disabled), "choices locked for the first 20 s");
  const X = w.AMC_GYM.contest, wk = Math.floor((Date.parse(d) - Date.parse("2026-12-23")) / (7 * 864e5)), T = w.__amcT;
  ok(s.hard === 1 && s.items.filter(x => x.lv === 5).length === X.mix(wk)[5] && X.mix(wk)[5] >= 5 && s.items.every(x => X.BY[x.tid] && X.BY[x.tid].band === x.lv), `${s.items.filter(x => x.lv === 5).length} of 10 are end-of-contest kinds`);
  ok(s.items.every((x, i) => T.ctUnlock(i) === { 3: 20000, 4: 30000, 5: 45000 }[x.lv]), "harder problems open their choices later (20, 30 or 45 s)");
  ok(!errors.length, "no errors: " + errors.join(" | ")); w.close(); }
{ // a set where he worked every problem: hand in, fix, then lessons open
  const d = DAY, items = [];
  for (let i = 0; i < 10; i++) items.push({ q: `Test problem ${i} about ${i * 7 + 3} apples?`, c: ["1", "2", "3", "4", "5"], a: 2, steps: ["Look: count them.", "Plan"], topic: "counting", lv: 3, tid: "" });
  const view = {}; for (let i = 0; i < 10; i++) view[i] = 50000;
  const ans = { 0: 2, 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2, 7: 2, 8: 0 }; // 8 right, 1 wrong, 1 blank (seen)
  const { w, errors } = await open("amc/index.html?k=ellis", { ellis_amc_progress: { sprint: { [d]: { start: AMC_NOW - 5 * 60000, items, ans, view, first: {}, capped: {}, away: 0, done: false } } } });
  click(w, "#ctSub"); await sleep(100);
  const s = JSON.parse(w.localStorage.getItem("ellis_amc_progress")).sprint[d];
  ok(s.done && s.score === 8 && !s.fixDone, "hand-in scores 8/10 and asks for fixes");
  { const bt = w.document.getElementById("app").textContent; ok(/Fix your mistakes/.test(bt) && !/Correct:/.test(bt), "fixing comes next, with no answer key" + (/Fix your mistakes/.test(bt) && !/Correct:/.test(bt) ? "" : ": " + w.document.getElementById("app").innerHTML.slice(0, 900))); }
  for (let k = 0; k < 2; k++) { click(w, "[data-r=rushed]"); await sleep(400); [...w.document.querySelectorAll(".fixopt")].find(b => b.dataset.j === "2").click(); await sleep(30);
    const ta = w.document.querySelector(".fixnote"); ta.value = "I will slow down and read every word first"; ta.dispatchEvent(new w.Event("input")); click(w, "#fixNext"); await sleep(50); }
  const s2 = JSON.parse(w.localStorage.getItem("ellis_amc_progress")).sprint[d]; ok(s2.fixDone, "after both fixes the set counts as done");
  click(w, "#ctHome"); await sleep(100); ok(w.document.querySelector("[data-l]") || /Today's contest training/.test(w.document.getElementById("app").textContent), "then his AMC lessons open (or, Dec 24 to Jan 21, his daily plan: tests/plan.mjs)");
  ok(!errors.length, "no errors: " + errors.join(" | ")); w.close(); }
{ // Dec 26 Bobby "make sure they understand the concepts thorougly": after each fix, the big idea and a new problem of the same kind; a missed idea comes back
  const seedItems = async () => { const { w } = await open("amc/index.html?k=eric"); const X = w.AMC_GYM.contest, L = ["factors:c0", "counting:c5", "stats:c0"].map(t => X.make(t)); w.close(); return JSON.parse(JSON.stringify(L)); };
  const d = DAY, L = await seedItems(), items = L.map(p => ({ q: p.q, c: p.c, a: p.a, steps: p.steps, topic: p.topic, lv: 5, tid: p.tid })), wrong = i => (items[i].a + 1) % 5;
  const { w, errors } = await open("amc/index.html?k=eric", { eric_amc_progress: { sprint: { [d]: { start: AMC_NOW - 5 * 60000, items, ans: { 0: wrong(0), 1: wrong(1), 2: items[2].a }, view: { 0: 50000, 1: 50000, 2: 50000 }, first: {}, capped: {}, away: 0, done: false, hard: 1 } } } });
  const S = () => JSON.parse(w.localStorage.getItem("eric_amc_progress")).sprint[d], txt = () => w.document.getElementById("app").textContent, opt = j => [...w.document.querySelectorAll(".fixopt")].find(b => +b.dataset.j === j);
  click(w, "#ctSub"); await sleep(100);
  // first miss: fixed, then the idea on a new problem, right
  click(w, "[data-r=slip]"); await sleep(400); opt(items[0].a).click(); await sleep(30);
  { const ta = w.document.querySelector(".fixnote"); ta.value = "I will take the remainder away before I start"; ta.dispatchEvent(new w.Event("input")); click(w, "#fixNext"); await sleep(400); }
  let t = S().fix["0"].twin; ok(t && t.q !== items[0].q && !S().fix["0"].done && txt().includes(t.idea) && txt().includes(t.q) && /The big idea/.test(txt()), "after a fix: the big idea and a new problem of the same kind, before the next miss");
  ok(w.__amcT.qSeen(t.q), "the new problem counts as met, so it never comes back"); opt(t.a).click(); await sleep(30); ok(/used the idea on a new problem/.test(txt()) && S().fix["0"].twin.ok, "right: he used the idea"); click(w, "#fixNext"); await sleep(50);
  // second miss: found, then the new one missed: no answer shown, and it is due again
  click(w, "[data-r=method]"); await sleep(400); opt(items[1].a).click(); await sleep(30);
  { const ta = w.document.querySelector(".fixnote"); ta.value = "I will count each size of square one by one"; ta.dispatchEvent(new w.Event("input")); click(w, "#fixNext"); await sleep(400); }
  t = S().fix["1"].twin; opt((t.a + 1) % 5).click(); await sleep(30); ok(/Not yet/.test(txt()) && !/Correct|answer is/i.test(txt()), "wrong: the idea again, never the answer"); click(w, "#fixNext"); await sleep(50);
  const s = S(); ok(s.fixDone && s.fix["0"].done && s.fix["1"].done && /New problems with the same idea: 1 of 2 right/.test(txt()), "then the set is done and says how the new problems went");
  ok(!errors.length, "no errors: " + errors.join(" | ")); const P = JSON.parse(w.localStorage.getItem("eric_amc_progress")); w.close();
  const y = new Date(d + "T12:00:00"); y.setDate(y.getDate() - 1); const yd = y.toLocaleDateString("en-CA"); P.sprint = { [yd]: P.sprint[d] };
  { const { w } = await open("amc/index.html?k=eric", { eric_amc_progress: P }); ok(JSON.stringify(w.__amcT.ctDue()) === JSON.stringify(["counting:c5"]), "next day: only the idea he missed is due"); click(w, "#ctGo"); await sleep(200);
    const n = JSON.parse(w.localStorage.getItem("eric_amc_progress")).sprint[d], b = n.items.filter(x => x.back); ok(b.length === 1 && b[0].tid === "counting:c5" && ![items[1].q, t.q].includes(b[0].q), "it comes back in the next set with new numbers"); w.close(); }
  { const { w } = await open("amc/index.html?k=eric&p=1", { eric_amc_progress: P }); ok(/like #19–25/.test(w.document.body.textContent) && /New problem, same idea/.test(w.document.body.textContent), "parents see where each problem would sit in a real contest, the idea, and how he did on the new one"); w.close(); } }
{ // never the same problem twice: the gym never repeats a problem, and seen problems never come back
  const d = DAY;
  const { w } = await open("amc/index.html?k=eric", { eric_amc_progress: { sprint: { [d]: { start: AMC_NOW - 20 * 60000, items: [], ans: {}, view: {}, done: true, fixDone: true, score: 0, of: 0, used: 0 } } } });
  const A = w.__amc, S = w.__amcSeen, l = A.LES.find(x => A.GYM.G[x.id]), seen = new Set(); let dup = 0, n = 0;
  for (let i = 0; i < 150; i++) { const p = A.gymNext(l); if (!p) break; n++; if (seen.has(p.q)) dup++; seen.add(p.q); }
  ok(n > 20 && dup === 0, `gym: ${n} problems in a row, no repeats`);
  ok(S.qSeen(M.forms.A[0].q) && S.qSeen(M.forms.H[24].q), "practice-test questions are reserved and never generated in practice"); w.close(); }
server.close(); console.log(bad ? `${bad} failed` : "all contest checks passed"); process.exit(bad ? 1 : 0);
