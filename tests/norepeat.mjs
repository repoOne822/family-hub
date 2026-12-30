// No AMC problem is ever shown twice to the same boy (Bobby, Dec 23: "dont ever generate the same question twice";
// Dec 24: "make sure you qa this and make sure this doesn't happen again"). Every place that shows a problem marks it with qMark,
// and tests listen there: marking a problem that is already seen (same text, same first 90 characters, or a near copy) fails the test.
// The one intended exception, reworking a missed problem in fix-your-mistakes (shared/fixit.js), never goes through qMark.
// Simulates many days for both boys with reloads between visits, two devices whose saves are merged, and a lost save.
// Run: node tests/norepeat.mjs  (needs jsdom)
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
const DAYS = +(process.env.NOREPEAT_DAYS || 10);
async function open(kid, store, day) {
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch|speechSynthesis|AudioContext|navigation/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/amc/index.html?k=${kid}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.__FIXWAIT = 0; w.__PLWAIT = 0; w.scrollTo = () => {}; w.confirm = () => true;
      const RD = w.Date, d0 = RD.now(), t0 = RD.parse(day + "T20:00:00Z"), now = () => t0 + (RD.now() - d0);
      class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } } w.Date = FD;
      for (const [k, v] of Object.entries(store)) w.localStorage.setItem(k, v); } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r));
  await sleep(150); return { w: dom.window, errors };
}
const dump = w => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
const addDays = (d, n) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return x.toLocaleDateString("en-CA"); };
// one visit: call every builder the way the app does; count marks of problems that were already seen
async function visit(kid, store, day, rnd) {
  const { w, errors } = await open(kid, store, day), T = w.__amcT; const hits = []; let shown = 0;
  w.__onMark = (q, seen) => { shown++; if (seen) hits.push(q); };
  const mine = T.LES.filter(l => T.MYCH.includes(l.id)), L = k => mine[(rnd + k) % mine.length];
  T.ctBuild();
  if (T.baOn()) for (let k = 0; k < 20; k++) T.baNew(k < 12 ? T.plDay(day) && T.plDay(day).topics[0] || "factors" : T.BA.weak[k % 6], k < 12 ? 1 + Math.floor(k / 3) : null); // 🧱 topic of the day and review from Dec 28
  const pd = T.plDay(day); if (pd && !T.baOn()) { const s = { tids: [] }; (pd.topics.length ? pd.topics : ["factors"]).forEach((id, i) => { for (let k = 0; k < 12; k++) T.plMake(s, id, Math.min(5, 3 + Math.floor(k / 4))); }); for (let k = 0; k < 5; k++) { const rt = T.plRevTopics(); T.plMake(s, rt[k % rt.length], T.ctLevels()[1]); } }
  for (let k = 0; k < 3; k++) { T.freshSet(L(k), "basic"); T.freshSet(L(k + 5), "challenge"); }
  for (const l of [L(1), L(2), T.LES.find(x => x.id === "counting"), T.LES.find(x => x.id === "probability")]) for (let k = 0; k < 15; k++) if (!T.gymNext(l)) break;
  T.buildExam("daily"); if (rnd % 3 === 0) T.buildExam("weekly");
  T.cpBuild(L(3)); T.mixed();
  T.save(); const out = dump(w); w.close(); return { out, hits, shown, errors };
}
for (const kid of ["eric", "ellis"]) {
  let store = {}, day = "2026-12-24", total = 0, hitsAll = [], errs = [];
  for (let d = 0; d < DAYS; d++) {
    for (const v of [0, 1]) { const r = await visit(kid, store, day, d * 2 + v); store = r.out; total += r.shown; hitsAll.push(...r.hits.map(q => `${day}: ${q.slice(0, 70)}`)); errs.push(...r.errors); } // a reload between visits
    day = addDays(day, 1);
  }
  ok(total > 200 && hitsAll.length === 0, `${kid}: ${DAYS} days, ${total} problems shown, ${hitsAll.length} repeats` + (hitsAll.length ? "\n    " + hitsAll.slice(0, 5).join("\n    ") : ""));
  ok(!errs.length, `${kid}: no page errors ` + errs.slice(0, 3).join(" | "));
  // two devices: both start from the same save, each shows problems, the saves are merged; the next day nothing either showed comes back
  const A = await visit(kid, store, day, 101), B = await visit(kid, store, day, 202);
  const { w } = await open(kid, A.out, day); const key = `${kid}_amc_progress`, PA = JSON.parse(A.out[key]), PB = JSON.parse(B.out[key]);
  const M = w.__amcT.mergeP(PA, PB); w.close();
  const merged = { ...A.out, [key]: JSON.stringify(M) }, next = await visit(kid, merged, addDays(day, 1), 303);
  ok(A.hits.length + B.hits.length === 0 && next.hits.length === 0, `${kid}: two devices merged, nothing from either comes back next day (${next.shown} shown)`);
  // a lost save: a device that missed today's save must still not repeat what it showed before it lost track (its own copy is kept)
  const lost = await visit(kid, A.out, addDays(day, 2), 404); ok(lost.hits.length === 0, `${kid}: device that missed a save repeats nothing of its own`);
}
// the hub's sync keeps both devices' seen lists (app.js mergeAmcP), and opening a device that is behind merges instead of replacing
{ const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), a = src.indexOf("function mergeAmcP("), body = src.slice(a, src.indexOf("window.fhMergeAmcP", a));
  const mergeAmcP = new Function("evKey", body + "; return mergeAmcP;")(e => `${e.ts}|${e.q || ""}|${e.m || ""}`);
  const m = mergeAmcP({ events: [], sessions: [], qseen: { a: 1 }, qk: { k1: 1 }, qn: { n1: 1 } }, { events: [], sessions: [], qseen: { b: 1 }, qk: { k2: 1 }, qn: { n2: 1 } });
  ok(m.qseen.a && m.qseen.b && m.qk.k1 && m.qk.k2 && m.qn.n1 && m.qn.n2, "hub merge keeps both devices' seen problems (full text, first 90 characters, near copies)");
  ok(/always keep the merged copy/.test(src) && /merge, don't replace/.test(src), "hub always saves the merged copy, and merges when loading a newer save"); }
// Dec 24 (audit, Bobby "All 6"): the same numbers handed to other colors or names is the same problem
{ const full = (r, b, g) => `A bag has ${r} red, ${b} blue and ${g} green marbles. One is picked at random. What is the probability it is NOT green?`;
  const { w } = await open("eric", { eric_amc_progress: JSON.stringify({ events: [{ ts: 1, d: "2026-12-22", m: "gym", t: "probability", ok: true, q: full(4, 1, 3).slice(0, 90) }, { ts: 2, d: "2026-12-22", m: "gym", t: "factors", ok: true, q: "A very long story about a shop with 12 red shelves and 35 blue boxes on every one of its shelves, then 6 mo".slice(0, 90) }] }) }, "2026-12-24"), T = w.__amcT;
  ok(T.qSeen(full(3, 4, 1)) && T.qSeen(full(1, 3, 4)) && T.qSeen(full(4, 1, 3)), "3/4/1 marbles after 4/1/3 is refused, even when only the cut-off log knew the old one");
  ok(T.qSeen("A very long story about a shop with 35 red shelves and 12 blue boxes on every one of its shelves, then 6 more arrive. How many?"), "a long problem known only by its first 90 characters is refused with its numbers swapped");
  ok(!T.qSeen(full(2, 4, 1)) && !T.qSeen("A jar holds 9 mints and 14 gums."), "new numbers are still allowed");
  w.close(); }
// 💵 the weekly $20 exam draws AMC problems too: never one he has met, reshuffled or not, and never a practice-test problem
{ const vm = await import("node:vm"), rd = f => fs.readFileSync(path.join(ROOT, f), "utf8"), files = ["shared/day.js", "shared/qkeys.js", "physics/lessons.js", "quest/gen.js", "amc/lessons.js", "exam/banks.js", "amc/gym.js", "physics/gen.js", "mock/data.js", "amc/gym2.js", "exam/exam.js"];
  const loader = fs.readFileSync(path.join(ROOT, "app.js"), "utf8").match(/async function examBanks\(\)[^\n]*/)[0]; ok(["shared/qkeys.js", "mock/data.js", "exam/exam.js"].every(f => loader.includes(f)), "the hub loads the seen-check and the practice tests with the exam");
  const c = { console, Intl }; c.window = c; vm.createContext(c); files.forEach(f => vm.runInContext(rd(f), c)); const K = c.QKEYS;
  for (const kid of ["eric", "ellis"]) { let log = [], prev = [], amc = 0, hits = 0, small = 0; const reserved = new Set(Object.values(c.AMC_MOCK.forms).flat().flatMap(x => K.near(x.q)));
    // a boy who has met 600 generated problems, then 12 weeks of exams with a second try each week
    for (let i = 0; i < 600; i++) { const l = c.AMC_LESSONS[i % c.AMC_LESSONS.length], p = c.AMC_GYM.makeAt(l.id, 1 + i % 5); log.push({ q: p.q.slice(0, 90), t: l.id, d: c.fhDay(), ok: i % 3 > 0 }); }
    const saves = [{ app: "amc", data: { [`${kid}_amc_progress`]: { events: log } } }], met = new Set(log.flatMap(e => K.near(e.q)));
    for (let wk = 0; wk < 12; wk++) for (const n of [1, 2]) { const qs = n === 1 ? c.EXAM.buildTry1(kid, saves, { prevQs: prev }) : c.EXAM.buildTry2(kid, c.AMC_LESSONS.slice(0, 5).map(l => "amc:" + l.id), ["amc:counting"], saves, prev); if (qs.length < 8) small++;
      qs.filter(q => q.topic.startsWith("amc:")).forEach(q => { amc++; const ks = K.near(q.q); if (ks.some(k => met.has(k) || reserved.has(k))) hits++; ks.forEach(k => met.add(k)); }); prev.push(...qs.map(q => q.q)); }
    ok(amc > 100 && hits === 0 && small === 0, `${kid}: 24 exams, ${amc} AMC problems, ${hits} he had met before, ${small} exams too short`); }
  const { w } = await open("eric", { fh_examq_eric: JSON.stringify(["A crate holds 17 red and 29 green apples. How many more green?"]) }, "2026-12-24"); ok(w.__amcT.qSeen("A crate holds 29 red and 17 green apples. How many more red?"), "a problem from his $20 exam can't come back in the AMC app, even reshuffled"); w.close(); }
server.close(); console.log(bad ? `${bad} failed` : "all no-repeat checks passed"); process.exit(bad ? 1 : 0);
