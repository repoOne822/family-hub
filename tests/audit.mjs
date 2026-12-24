// Checks for the five learning-audit fixes (Dec 23, 2026). Run: node tests/audit.mjs  (needs the jsdom dev dependency)
// 1. AMC checkpoints use only problems he hasn't met today (numbers ignored).
// 2. A kind of AMC problem pauses after 3 first-try misses in a day and comes back after 10 other problems.
// 3. "How was today?" no longer calls hvLoad before it exists; two copies of the AMC app no longer wipe each other's answers.
// 4. Grammar Gym ignores taps that come before he could have read the question.
// 5. The Daily Reading clock stops while the screen sits idle.
import http from "node:http";
import { fhDay } from "./hubday.mjs"; // 🌅 the hub's day starts at 5 AM Pacific
import fs from "node:fs";
import path from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"); let p = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
  if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0, n = 0;
const ok = (cond, msg) => { n++; if (cond) console.log(`✓ ${msg}`); else { bad++; console.log(`✗ ${msg}`); } };
const today = fhDay();

async function open(rel, seed = {}) {
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch|speechSynthesis|AudioContext/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/${rel}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { for (const [k, v] of Object.entries(seed)) w.localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); w.scrollTo = () => {}; } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r));
  await sleep(300);
  return { w: dom.window, errors, close: () => dom.window.close() };
}

// ---------- 3a. hub: hvLoad is defined before kidTapIn calls it ----------
{ const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), a = src.indexOf("function kidTapIn()"), b = src.indexOf("\n}\n", a), body = src.slice(a, b);
  ok(body.indexOf("const hvLoad =") >= 0 && body.indexOf("const hvLoad =") < body.indexOf("hvLoad()"), "How was today?: hvLoad is defined before it is called"); }

// ---------- AMC ----------
{ const { w, errors, close } = await open("amc/index.html?k=eric");
  const A = w.__amcAudit, C = w.__amcCP, P = A.getP();
  ok(A && C, "AMC app loads with the audit hooks");
  const li = C.LES.findIndex(l => l.id === "probability") >= 0 ? C.LES.findIndex(l => l.id === "probability") : 0, L = C.LES[li];

  // 1. checkpoint: practise 40 generated problems of this chapter today, then build a checkpoint
  const GYM = w.AMC_GYM; let ts = Date.now() - 3600e3;
  for (let i = 0; i < 40; i++) { const p = GYM.makeAt ? GYM.makeAt(L.id, 2 + (i % 3)) : GYM.make(L.id); if (p) P.events.push({ ts: ts++, d: today, m: "gym", t: L.id, ok: i % 2 === 0, tr: 1, q: String(p.q).slice(0, 90) }); }
  const seen = A.kindsSeenToday(), asked0 = (P.cpAsked || []).length, list = C.cpBuild(L);
  ok(list.every(p => !seen.has(A.kindOf(p.q))), `checkpoint has no kind he met today (${list.length} problems, ${seen.size} kinds seen today)`);
  ok(new Set(list.map(p => A.kindOf(p.q))).size === list.length, "checkpoint problems are all different kinds");
  ok(list.length === 10 || (P.cpAsked || []).length === asked0, "a short checkpoint uses nothing up (it opens tomorrow instead)");
  // heavy day: 400 problems of this chapter
  for (let i = 0; i < 400; i++) { const p = GYM.makeAt ? GYM.makeAt(L.id, 1 + (i % 5)) : GYM.make(L.id); if (p) P.events.push({ ts: ts++, d: today, m: "gym", t: L.id, ok: true, tr: 1, q: String(p.q).slice(0, 90) }); }
  const list2 = C.cpBuild(L), seen2 = A.kindsSeenToday();
  ok(list2.every(p => !seen2.has(A.kindOf(p.q))), `after a 400-problem day the checkpoint still avoids today's kinds (${list2.length} found)`);
  console.log(`    (after 40 problems: ${list.length}/10 fresh; after 440: ${list2.length}/10 fresh)`);

  // 2. pause after 3 misses
  P.events = P.events.filter(e => e.d !== today); w.localStorage.removeItem("eric_amc_progress"); // also in the saved copy: the gym reads it before each pick
  const p0 = A.gymNext(L); ok(!!p0, "gym gives a problem");
  for (let i = 0; i < 2; i++) P.events.push({ ts: ts++, d: today, m: "gym", t: L.id, ok: false, tr: 2, q: String(p0.q).slice(0, 90) });
  ok(!A.pauseAfterMiss(p0) && !A.pausedKind(p0.q), "2 misses: not paused");
  P.events.push({ ts: ts++, d: today, m: "gym", t: L.id, ok: false, tr: 2, q: String(p0.q).slice(0, 90) });
  ok(A.pauseAfterMiss(p0) && A.pausedKind(p0.q), "3rd miss today: that kind pauses");
  let leak = 0; for (let i = 0; i < 40; i++) { const g = A.gymNext(L); if (g && A.kindOf(g.q) === A.kindOf(p0.q)) leak++; }
  ok(leak === 0, "a paused kind doesn't come back in the gym");
  for (let i = 0; i < A.PAUSE_GAP; i++) P.events.push({ ts: ts++, d: today, m: "gym", t: L.id, ok: true, tr: 1, q: "other problem " + i });
  ok(!A.pausedKind(p0.q), `it comes back after ${A.PAUSE_GAP} other problems`);
  P.events.push({ ts: ts++, d: today, m: "gym", t: L.id, ok: false, tr: 2, q: String(p0.q).slice(0, 90) });
  ok(!A.pauseAfterMiss(p0), "one more miss after it returns doesn't re-pause at once (needs 3 new misses)");

  // 3b. two copies: the other copy's answers survive this copy's save
  const LS = "eric_amc_progress", other = JSON.parse(w.localStorage.getItem(LS) || "{}");
  A.save(); const mine = JSON.parse(w.localStorage.getItem(LS));
  mine.events.push({ ts: Date.now() + 5, d: today, m: "gym", t: L.id, ok: false, tr: 2, q: "copy B answer" });
  mine.sessions = (mine.sessions || []).concat([{ id: 42, date: today, start: new Date().toISOString(), end: new Date().toISOString(), active: 99 }]);
  w.localStorage.setItem(LS, JSON.stringify(mine)); // the other copy saved
  P.events.push({ ts: Date.now() + 9, d: today, m: "gym", t: L.id, ok: false, tr: 2, q: "copy A answer" });
  A.save(); const after = JSON.parse(w.localStorage.getItem(LS));
  ok(after.events.some(e => e.q === "copy B answer") && after.events.some(e => e.q === "copy A answer"), "two copies: both copies' wrong answers are kept");
  ok(after.sessions.some(s => s.id === 42), "two copies: the other copy's session is kept");
  void other;
  ok(!errors.length, `AMC page threw no errors${errors.length ? ": " + errors.slice(0, 3).join(" | ") : ""}`);
  close(); }

// ---------- 4. Grammar Gym pace check ----------
{ const { w, errors, close } = await open("grammar/index.html?k=ellis");
  const G = w.__gramAudit, doc = w.document;
  doc.getElementById("go").click(); await sleep(2200);
  const d = G.D(), step = d.q[d.i], it = G.ITEMS[step.id], need = G.paceSecs(it);
  const first = doc.querySelector(".opt:not([disabled]), .wd:not([disabled])"); first.click();
  ok(!!doc.getElementById("gFast") && G.D().i === 0 && !(G.D().tried || {})[step.id], `a tap at 2 s is ignored with "Read it again" (needs ${need} s)`);
  await sleep(need * 1000 + 300 - 2200 + 2100);
  const btn = doc.querySelector(".opt:not([disabled]), .wd:not([disabled])"); btn.click();
  ok(!!(G.D().tried || {})[step.id] || !!doc.querySelector("#fb .opt"), "after reading time the answer counts");
  ok(G.D().fast >= 1, "the stopped tap is counted for parents");
  ok(need >= 4 && need <= 10, "pace needed stays between 4 and 10 seconds");
  ok(!errors.length, `Grammar page threw no errors${errors.length ? ": " + errors.slice(0, 3).join(" | ") : ""}`);
  close(); }

// ---------- 5. Daily Reading idle clock ----------
{ const { w, errors, close } = await open("reading/index.html?k=eric");
  const R = w.__readAudit, doc = w.document;
  doc.querySelector(".type:not([disabled])").click(); await sleep(50);
  doc.dispatchEvent(new w.Event("pointerdown")); w.dispatchEvent(new w.Event("pointerdown")); await sleep(3200);
  const a1 = R.D().ract || 0; ok(a1 >= 2, `active reading counts while he's using it (${a1} s in ~3 s)`);
  const real = w.Date.now.bind(w.Date); w.Date.now = () => real() + 100000; // 100 s with no touch
  await sleep(3200); const a2 = R.D().ract || 0;
  ok(a2 - a1 <= 1, `no seconds counted while idle (${a2 - a1} s added in ~3 s of idle)`);
  w.dispatchEvent(new w.Event("pointerdown")); await sleep(2200); const a3 = R.D().ract || 0;
  ok(a3 > a2, "the clock starts again when he touches the screen");
  ok(!errors.length, `Reading page threw no errors${errors.length ? ": " + errors.slice(0, 3).join(" | ") : ""}`);
  close(); }

server.close();
console.log(bad ? `\n${bad} of ${n} audit checks failed` : `\nAll ${n} audit checks passed`);
process.exit(bad ? 1 : 0);
