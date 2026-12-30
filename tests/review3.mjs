// adversarial review, trial only
import "../shared/amcday.js";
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

const D = "2026-12-30", LESSONS = { eric: { sumdiff: { done: "2026-12-25", tries: [] } }, ellis: { primes: { done: "2026-12-30", tries: [] } } };
async function open(kid, P, day, o = {}) {
  const errors = [], vc = new VirtualConsole(); vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch|speechSynthesis|AudioContext/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/amc/${o.page || "index.html"}?k=${kid}${o.extra || ""}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    w.__FIXWAIT = o.wait || 0; w.__PLWAIT = 0; w.__PRWAIT = 0; w.__MWAIT = 0; w.__PWAIT = 0; w.__awardLog = []; w.scrollTo = () => {}; w.confirm = () => true; w.__shift = 0; if (o.pre) o.pre(w); w.document.hasFocus = () => !w.__blur; Object.defineProperty(w.document, "hidden", { configurable: true, get: () => !!w.__hide });
    const RD = w.Date, d0 = RD.now(), t0 = RD.parse(o.at || day + "T20:00:00Z"), now = () => t0 + (RD.now() - d0) + w.__shift; class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } } w.Date = FD;
    w.localStorage.setItem(`${kid}_amc_progress`, JSON.stringify(P || {})); } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r)); await sleep(300);
  const w = dom.window, box = () => w.document.getElementById("app"), vis = () => w.document.dispatchEvent(new w.Event("visibilitychange", { bubbles: true }));
  const x = { w, errors, T: w.__amcT, S: () => JSON.parse(w.localStorage.getItem(`${kid}_amc_progress`)), txt: () => box().textContent, q: s => w.document.querySelector(s), opt: j => [...w.document.querySelectorAll(".fixopt")].find(b => +b.dataset.j === j),
    hide: async secs => { w.__hide = 1; vis(); await sleep(30); w.__shift += secs * 1000 - 30; w.__hide = 0; vis(); await sleep(320); }, // another tab or app for that long, then back
    blur: async secs => { w.__blur = 1; await sleep(620); w.__shift += secs * 1000 - 620; w.__blur = 0; await sleep(820); }, // another window in front, this page still in sight
    copy: async () => { w.document.dispatchEvent(new w.Event("copy", { bubbles: true })); await sleep(320); } };
  return x; }
const until = async (f, ms = 4000) => { const e = Date.now() + ms; for (;;) { const v = f(); if (v) return v; if (Date.now() > e) return null; await sleep(20); } };
// a daily set handed in with n misses, made by the app's own basics
async function missedSet(kid, n, day = D) {
  const a = await open(kid, { method: LESSONS[kid] }, day), kinds = ["factors:b1", "factors:b2", "parity:b1", "counting:b1", "volumes:b1", "triangles:b1", "ratios:b1", "equations:b1", "sequences:b1", "stats:b1"], items = [], seen = new Set();
  for (const k of kinds) { let p; do p = a.w.AMC_GYM.basics.make(k); while (!p || seen.has(p.q)); seen.add(p.q); a.w.__amcSeen.qMark(p.q); items.push({ q: p.q, c: p.c, a: p.a, steps: p.steps, trap: p.trap, topic: p.topic, lv: p.lv, tid: k }); }
  a.T.save(); const P = a.S(); a.w.close(); const ans = {}, view = {}; items.forEach((x, i) => { ans[i] = i < n ? (x.a + 1) % 5 : x.a; view[i] = 40000; });
  return { ...P, sprint: { [day]: { start: 1, base: 1, items, ans, view, first: {}, capped: {}, away: 0, done: true, score: 10 - n, of: 10, used: 1000, reason: "handed-in", fix: {} } } }; }
const fixOf = (x, d = D) => () => x.S().sprint[d].fix || {}, asItems = s => s.items.map((p, i) => ({ key: String(i), q: p.q, a: p.a, tid: p.tid })).filter((x, i) => s.ans[i] !== s.items[i].a);
const cur = (items, fix) => { const k = items.map(x => x.key).find(k => !(fix()[k] || {}).done); return k == null ? null : { key: k, it: items.find(x => x.key === k), st: fix()[k] || {} }; };
async function pickOpt(x, j) { await until(() => x.opt(j) && !x.opt(j).disabled); x.opt(j).click(); await sleep(10); }
// everything up to the next new problem, finding the old one at the first try. Gives { key, st } at the new problem, or null when the list is done
async function toNew(x, items, fix, log = []) { for (let i = 0; i < 60; i++) { const c = cur(items, fix); if (!c) return null; const { st, it } = c;
    if (x.q("[data-r]")) x.q("[data-r=method]").click(); else if (x.q(".fixnote")) { const ta = x.q(".fixnote"); ta.value = "I will list the pairs in order next time"; ta.dispatchEvent(new x.w.Event("input")); x.q("#fixNext").click(); }
    else if (x.q("#fixNext")) { log.push([x.q(".fixex") ? "example" : "result", x.txt()]); (await until(() => !x.q("#fixNext").disabled && x.q("#fixNext"))).click(); }
    else if (st.learn && st.twin && st.twin.you == null && !st.twin.void) return c; else await pickOpt(x, it.a); await sleep(10); } return null; }
const plain = t => !/cheat|caught|suspicio|dishonest|作弊/i.test(t);
// random clicking over three days, both boys: contest set list, then the topic list
const KINDS = ["factors:b1", "factors:b2", "parity:b1", "counting:b1", "volumes:b1", "triangles:b1", "ratios:b1", "equations:b1", "sequences:b1", "stats:b1"];
let seed = +(process.env.SEED || 777); const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, T0 = Date.now(), tot = { twins: 0, void: 0, clean: 0, miss: 0, reload: 0, short: 0 };
async function day(kid, P, d, n, m, allLeave) {
  const a = await open(kid, { method: LESSONS[kid], ...(P || {}) }, d), mk = () => KINDS.map(k => { let p; do p = a.w.AMC_GYM.basics.make(k); while (!p || a.w.__amcSeen.qSeen(p.q)); a.w.__amcSeen.qMark(p.q); return { q: p.q, c: p.c, a: p.a, steps: p.steps, trap: p.trap, topic: p.topic, lv: p.lv, tid: k }; }); const A = mk(), B = mk(); a.T.save(); P = a.S(); a.w.close(); const ans = {}, view = {}; A.forEach((x, i) => { ans[i] = i < n ? (x.a + 1) % 5 : x.a; view[i] = 40000; });
  P.sprint = { ...(P.sprint || {}), [d]: { start: 1, base: 1, items: A, ans, view, first: {}, capped: {}, away: 0, done: true, score: 10 - n, of: 10, used: 1000, reason: "handed-in", fix: {} } };
  P.plan = { ...(P.plan || {}), [d]: { kind: "topic", topics: ["factors"], start: 1, read: 1, base: 1, ladDone: true, revDone: true, fix: {}, lad: { items: B.map((x, i) => ({ ...x, you: i < m ? (x.a + 2) % 5 : x.a })), lv: 1, top: 1 }, rev: { items: [], topics: [] } } };
  let x = await open(kid, P, d), off = 0; const dirty = new Map(), clean = new Set(), shown = new Map(); let ev = 0;
  const S = () => x.S(), cur = () => { const s = S(), p = s.sprint[d].fixDone ? s.plan[d] : s.sprint[d]; return p; };
  const reopen = async () => { const Z = x.S(), at = new Date(x.w.Date.now() + 500).toISOString(); ok(!x.errors.length || (console.log(x.errors), false), "no page errors") || 0; x.w.close(); x = await open(kid, Z, d, { at }); await sleep(620); };
  let hist = []; for (let i = 0; i < 900; i++) { x.w.__shift += 2600; if (S().plan[d].fixDone) break; if (x.q("#ctHome")) { x.q("#ctHome").click(); await sleep(10); continue; }
    const list = cur(), e = Object.entries(list.fix || {}).find(([k, f]) => !f.done), st = e && e[1], tw = st && st.learn && st.twin && st.twin.you == null && !st.twin.void && !st.ex ? st.twin : null; if (!tw && /cheat|caught/i.test(x.txt())) ok(false, "wording");
    if (tw) { const nth = (st.miss || []).length + 1; if (!shown.has(tw.q)) { shown.set(tw.q, 1); } if (nth > 3) ok(false, "more than 3 for a mistake");
      const r = allLeave ? 0.1 : rnd(), was = tw.q, _ = hist.push(+r.toFixed(2)), chk = why => { const f = (cur().fix || {})[e[0]] || {}, l = (f.miss || []).concat(f.twin || []).find(t => t.q === was); if (!l || !l.void || l.you != null) ok(false, `${why}: not set aside ${JSON.stringify(l)} last ${hist.slice(-6)} now ${x.w.Date.now()}`); dirty.set(was, why); ev++; tot.void++; };
      if (r < 0.14) { await x.hide(3 + Math.floor(rnd() * 90)); chk("hide"); } else if (r < 0.2) { await x.blur(4); chk("blur"); } else if (r < 0.28) { await x.copy(); chk("copy"); } else if (r < 0.34) { await reopen(); tot.reload++; chk("reload"); } else if (r < 0.4) { await x.hide(1.3); tot.short++; const f = (cur().fix || {})[e[0]]; if (!f.twin || f.twin.q !== was || f.twin.void) ok(false, "a short switch cost a problem"); }
      else if (r < 0.44) { x.T.home(); await sleep(20); } // drawn again
      else { const right = rnd() < 0.55, j = right ? tw.a : (tw.a + 1 + Math.floor(rnd() * 4)) % 5; await until(() => x.opt(j) && !x.opt(j).disabled); x.opt(j).click(); clean.add(was); await sleep(5); right ? tot.clean++ : tot.miss++; } tot.twins++; continue; }
    if (rnd() < 0.04 && !allLeave) { await reopen(); tot.reload++; continue; } if (rnd() < 0.04) { await x.hide(5); continue; }
    if (x.q("[data-r]")) { const b = [...x.w.document.querySelectorAll("[data-r]")]; b[Math.floor(rnd() * b.length)].click(); } else if (x.q(".fixnote")) { const ta = x.q(".fixnote"); ta.value = "I will list the pairs in order next time"; ta.dispatchEvent(new x.w.Event("input")); x.q("#fixNext").click(); }
    else if (x.q("#fixNext")) { await until(() => x.q("#fixNext") && !x.q("#fixNext").disabled); x.q("#fixNext").click(); } else { const b = [...x.w.document.querySelectorAll(".fixopt")].filter(z => !z.disabled); if (b.length) b[Math.floor(rnd() * b.length)].click(); } await sleep(5); }
  const s = S(); ok(s.sprint[d].fixDone && s.plan[d].fixDone, `${kid} ${d}: both lists end`); const all = [];
  for (const [nm, l] of [["set", s.sprint[d]], ["topic", s.plan[d]]]) { const F = Object.values(l.fix); let used = 0; const cnt = []; for (const f of F) { const t = (f.miss || []).concat(f.twin || []); cnt.push(t.length); if (t.length > 3) ok(false, "over 3"); if (used >= 6 && t.length > 1) ok(false, `${nm}: ${t.length} after ${used} used`); used += t.filter(z => z.void || z.ok === false).length; all.push(...t.map(z => z.q), ...(f.exq || []));
      for (const z of t) { if (z.void && z.you != null) ok(false, "void and answered"); if (!z.void && z.ok == null && f.done) ok(false, "a done one without a result"); if (z.ok && dirty.has(z.q)) ok(false, "right although left"); if (clean.has(z.q) && z.void) ok(false, "answered in place but set aside"); if (z.you != null && (!z.at || ((z.sg || {}).h || 0) >= 2 || (z.sg || {}).c)) ok(false, `answer with signs ${JSON.stringify(z)}`); }
      const last = f.twin; if (f.done && !!f.open !== (last ? kid === "ellis" ? !last.ok : !!last.void : kid === "ellis")) ok(false, `open flag ${JSON.stringify(f)}`); } console.log(`  ${kid} ${d} ${nm}: ${cnt.join(" ")}`); }
  const dup = all.filter((q, i) => all.indexOf(q) !== i), its = new Set(A.concat(B).map(p => p.q)); const exOnly = q => false; ok(!all.some(q => its.has(q)) && !Object.values(s.sprint[d].fix).concat(Object.values(s.plan[d].fix)).flatMap(f => (f.miss || []).concat(f.twin || []).map(t => t.q)).some((q, i, a) => a.indexOf(q) !== i), `${kid} ${d}: never the same new problem twice`); 
  if (!x.w.__mark) { /* time */ const y = globalThis.AMCDAY.dayOf(s, d), sum = Object.values(s.sprint[d].fix).concat(Object.values(s.plan[d].fix)).flatMap(f => (f.miss || []).concat(f.twin || [])).reduce((n, t) => n + ((t.sg || {}).h || 0) + ((t.sg || {}).w || 0), 0); ok(y.lost === sum, `${kid} ${d}: lost time = the seconds of the trips (${y.lost})`); }
  ok(!x.errors.length, `${kid} ${d}: no errors ${x.errors.join(" | ")}`); x.w.close(); return { P: s, all }; }
for (const kid of ["eric", "ellis"]) { let P = null; const seen = new Set(); let i = 0; for (const [d, n, m, z] of [["2026-12-30", 5, 3], ["2026-12-31", 7, 4], ["2027-01-01", 4, 9, true]]) { const r = await day(kid, P, d, n, m, z); P = r.P; const tw = Object.values(P.sprint[d].fix).concat(Object.values(P.plan[d].fix)).flatMap(f => (f.miss || []).concat(f.twin || []).map(t => t.q)); ok(!tw.some(q => seen.has(q)), `${kid} ${d}: nothing from an earlier day`); tw.forEach(q => seen.add(q)); } }
console.log(JSON.stringify(tot), Math.round((Date.now() - T0) / 1000) + " s");
server.close(); console.log(bad ? `${bad} failed` : "all passed"); process.exit(bad ? 1 : 0);
