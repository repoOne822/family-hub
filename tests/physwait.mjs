// Eric's 10 seconds in Physics (Bobby, Dec 29 2026 "All three"). Run: node tests/physwait.mjs (needs the jsdom dev dependency)
// Every part with choices starts shut and opens after 10 s on screen. A second try has no new wait. Parents and other kids have none. Typed worksheets are as before.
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
const until = async (f, ms = 4000) => { const e = Date.now() + ms; while (Date.now() < e) { if (f()) return true; await sleep(20); } return !!f(); };
async function open(q, scale) { // scale: null = the real 10 s
  const errors = [], vc = new VirtualConsole(), kid = /k=(\w+)/.exec(q)[1]; vc.on("jsdomError", e => { if (!/Could not load|not implemented|getContext/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/physics/index.html?${q}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    if (scale != null) w.__PRWAIT = scale; w.scrollTo = () => {}; w.confirm = () => true; w.alert = () => {}; Object.defineProperty(w.document, "hidden", { configurable: true, get: () => !!w.__hide });
    w.localStorage.setItem(`${kid}_physics_progress`, JSON.stringify({ lessons: { kinematics: { read: 4, pBest: 5 } } })); } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r)); await sleep(150);
  const w = dom.window, i = w.__phy.LES.findIndex(l => l.id === "kinematics"), $ = s => w.document.querySelector(s), $$ = s => [...w.document.querySelectorAll(s)];
  return { w, errors, $, $$, go: m => w.__phy.lesson(i, 4, m), shut: () => $$("[data-c]").length >= 3 && $$("[data-c]").every(b => b.disabled) && !!$("[data-wait]"), free: () => $$("[data-c]").length >= 3 && $$("[data-c]").every(b => !b.disabled) && !$("[data-wait]"),
    force: () => { const b = $$("[data-c]")[0]; b.disabled = false; b.click(); b.disabled = true; }, log: () => (JSON.parse(w.localStorage.getItem(`${kid}_physics_progress`)).events || []).filter(e => "ok" in e) }; }
const start = { endless: x => x.go("endless"), practice: x => x.go("practice"), challenge: x => x.go("challenge"), checkpoint: x => { x.go("checkpoint"); x.$("#cpGo").click(); }, "unit test": x => x.go("test"), "quick quiz": x => x.$("#quizBtn").click() };

{ // the real 10 seconds, every part at once
  const all = []; for (const m of Object.keys(start)) { const x = await open("k=eric", null); start[m](x); x.at = Date.now(); all.push([m, x]); }
  for (const [m, x] of all) ok(x.shut() && /open in \d+ s/.test(x.$("[data-wait]").textContent), `${m}: the choices start shut`);
  for (const [, x] of all) x.force(); ok(all.every(([, x]) => !x.log().length && !x.$(".dots .ans") && !x.$("#fb .fb")), "a forced early tap is not taken as an answer");
  for (const [m, x] of all) { const early = Date.now() - x.at < 9000; await sleep(Math.max(0, x.at + 9000 - Date.now())); ok(!early || x.shut(), `${m}: still shut after 9 s`); ok(await until(x.free, 5000) && Date.now() - x.at >= 9900, `${m}: open after 10 s`); }
  for (const [m, x] of all) { ok(!x.errors.length, `${m}: no page errors ${x.errors[0] || ""}`); x.w.close(); } }

{ // endless: hint, second try, next problem; a hidden page doesn't count
  const x = await open("k=eric", 0.1); x.go("endless"); x.w.__hide = 1; await sleep(1600); ok(x.shut(), "a hidden page doesn't run the wait down"); x.w.__hide = 0; ok(await until(x.free), "it goes on when he is back");
  let hint = 0, second = 0; for (let n = 0; n < 12 && hint < 3; n++) { await until(x.free); x.$$("[data-c]")[0].click(); if (!x.$("#nq")) { hint++; const rest = x.$$("[data-c]").filter(b => !b.disabled); if (rest.length === x.$$("[data-c]").length - 1) second++; rest[0].click(); ok(!!x.$("#nq"), "the second try works at once"); } x.$("#nq").click(); if (!x.shut()) { ok(false, "the next problem starts shut"); break; } }
  ok(hint > 0 && hint === second, "after a first miss only that choice is shut, and every next problem starts shut"); const L = x.log(); ok(L.length >= 3 && L.every(e => e.m === "endless" && e.secs >= 1), `${L.length} answers logged, none under the wait`); ok(!x.errors.length, "no page errors " + (x.errors[0] || "")); x.w.close(); }

{ // practice to the end, and a timed test: skip, come back, answer, hand in
  const x = await open("k=eric", 0.05); x.go("practice"); for (let n = 0; n < 6; n++) { ok(await until(x.free), `practice question ${n + 1} opens`); x.$$("[data-c]")[0].click(); if (!x.$("#nq")) x.$$("[data-c]").find(b => !b.disabled).click(); x.$("#nq").click(); } ok(/on the first try/.test(x.$("#play").textContent) && x.log().length === 6, "a whole practice round works");
  const t = await open("k=eric", 0.3); t.go("test"); await sleep(1500); t.$("#fwd").click(); ok(t.shut() && /in 3 s/.test(t.$("[data-wait]").textContent), "unit test: he can skip ahead, and the next one starts shut too"); t.$("#prev").click(); ok(t.shut() && +t.$("[data-wait] b").textContent <= 2, "what he has waited is kept when he comes back"); ok(await until(t.free), "and it opens");
  t.$$("[data-c]")[1].click(); ok(t.$$(".dots .ans").length === 1 && t.shut(), "his answer counts, and the next one has its own wait"); t.$("#prev").click(); ok(t.free(), "a question that opened stays open"); t.$("#sub").click(); ok(/Review/.test(t.$("#play").textContent) && t.log().length === 10, "he can hand it in"); ok(!x.errors.length && !t.errors.length, "no page errors"); x.w.close(); t.w.close(); }

{ const x = await open("k=eric", null); x.go("worksheet"); ok(!x.$("[data-wait]") && x.$("#wsAns") && !x.$("#wsCheck").disabled, "typed worksheets have no wait"); x.w.close(); }
for (const q of ["k=ellis", "k=eric&p=1"]) { const x = await open(q, null); for (const m of ["endless", "practice", "unit test"]) { start[m](x); ok(x.free(), `${q}: no wait in ${m}`); } x.w.close(); }
server.close(); console.log(bad ? `${bad} failed` : "all physics wait checks passed"); process.exit(bad ? 1 : 0);
