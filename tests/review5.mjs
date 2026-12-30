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
const say = (m, x) => console.log(`FACT ${m}: ${typeof x === "string" ? x : JSON.stringify(x)}`);
const brief = f => f && { done: f.done, open: f.open, miss: (f.miss || []).map(t => ({ void: t.void, ok: t.ok, sg: t.sg })), twin: f.twin && { void: f.twin.void, you: f.twin.you, ok: f.twin.ok, sg: f.twin.sg, at: !!f.twin.at } };
const fresh = async (kid, n = 1, d = D) => { const x = await open(kid, await missedSet(kid, n, d), d), items = asItems(x.S().sprint[d]), fix = fixOf(x, d), c = await toNew(x, items, fix); return { x, items, fix, c }; };
const vis = x => x.w.document.dispatchEvent(new x.w.Event("visibilitychange", { bubbles: true }));
async function sec(n, f) { try { await f(); } catch (e) { bad++; console.log(`✗ ${n} threw ${e.stack}`); } }


await sec("T18", async () => { const { x: x0 } = await fresh("eric"), S = x0.S(); x0.w.close(); const x = await open("eric", S, D, { pre: w => { w.__late = 1; } }), fix = fixOf(x); x.w.__blur = 1; await x.blur(20); say("T18 reload then another window 0.3 s later", brief(fix()["0"])); x.w.close(); });
await sec("T21", async () => { const { x, fix } = await fresh("eric"); x.w.__blur = 1; await sleep(620); x.w.__shift += 300; x.w.__hide = 1; vis(x); await sleep(20); x.w.__shift += 500; x.w.__hide = 0; x.w.__blur = 0; vis(x); await sleep(700); say("T21 window + hidden, about 1.4 s in all", brief(fix()["0"])); ok(!fix()["0"].miss, "T21 still free"); x.w.close(); });
await sec("T22", async () => { const { x, fix } = await fresh("eric"); x.w.__shift += 5000; x.w.__blur = 1; await sleep(620); x.w.__shift += 20000; x.w.__hide = 1; vis(x); await sleep(20); x.w.__shift += 30000; x.w.__hide = 0; x.w.__blur = 0; vis(x); await sleep(400); say("T22 20 s window + 30 s hidden", [brief(fix()["0"]).miss, globalThis.AMCDAY.dayOf(x.S(), D).lost]); ok(Math.abs(globalThis.AMCDAY.dayOf(x.S(), D).lost - 50) <= 2, "T22 lost time about 50 s, once"); x.w.close(); });
await sec("T23", async () => { const { x: x0 } = await fresh("eric"), S = x0.S(); x0.w.close(); const x = await open("eric", S, D, { pre: w => { w.__blur = 1; } }), fix = fixOf(x); await sleep(600); x.w.__shift += 20000; x.w.__blur = 0; await sleep(800); say("T23 the page never had focus since loading, 20 s", brief(fix()["0"])); x.w.close(); });
server.close(); console.log(bad ? `${bad} failed` : "all passed"); process.exit(bad ? 1 : 0);
