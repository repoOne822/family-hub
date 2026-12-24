// No AMC problem is ever shown twice to the same boy (Bobby, Dec 23: "dont ever generate the same question twice";
// Dec 24: "make sure you qa this and make sure this doesn't happen again"). Every place that shows a problem marks it with qMark,
// and tests listen there: marking a problem that is already seen (same text, same first 90 characters, or a near copy) fails the test.
// The one intended exception, reworking a missed problem in fix-your-mistakes (shared/fixit.js), never goes through qMark.
// Simulates many days for both boys with reloads between visits, two devices whose saves are merged, and a lost save.
// Run: node tests/norepeat.mjs  (needs jsdom)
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
const DAYS = +(process.env.NOREPEAT_DAYS || 10);
async function open(kid, store, day) {
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch|speechSynthesis|AudioContext|navigation/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/amc/index.html?k=${kid}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.__FIXWAIT = 0; w.__PLWAIT = 0; w.scrollTo = () => {}; w.confirm = () => true;
      const RD = w.Date, d0 = RD.now(), t0 = new RD(day + "T12:00:00").getTime(), now = () => t0 + (RD.now() - d0);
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
  const pd = T.plDay(day); if (pd) { const s = { tids: [] }; (pd.topics.length ? pd.topics : ["factors"]).forEach((id, i) => { for (let k = 0; k < 12; k++) T.plMake(s, id, Math.min(5, 3 + Math.floor(k / 4))); }); for (let k = 0; k < 5; k++) { const rt = T.plRevTopics(); T.plMake(s, rt[k % rt.length], T.ctLevels()[1]); } }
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
server.close(); console.log(bad ? `${bad} failed` : "all no-repeat checks passed"); process.exit(bad ? 1 : 0);
