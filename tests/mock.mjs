// Checks for the AMC 8 practice test and its lock (Dec 23, 2026). Run: node tests/mock.mjs  (needs the jsdom dev dependency)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { JSDOM, VirtualConsole } from "jsdom";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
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
// These checks are about the first test (Dec 23 morning), so the clock is pinned to that morning; the retake and the Monday tests are in contest.mjs.
const _realNow = Date.now, _shift = _realNow() - Date.parse("2026-12-23T16:00:00Z"); Date.now = () => _realNow() - _shift;
let bad = 0;
const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
async function open(rel, seed = {}) {
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/${rel}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.Date.now = () => Date.now(); for (const [k, v] of Object.entries(seed)) w.localStorage.setItem(k, JSON.stringify(v)); } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r));
  await sleep(300); return { w: dom.window, errors };
}
// data: both forms, 25 questions, five choices, a key that is one of A-E, no repeated choices
{ const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, "mock/data.js"), "utf8"), ctx); const M = ctx.window.AMC_MOCK;
  for (const f of "ABCDEFGHIJKL") { const F = M.forms[f]; ok(F.length === 25 && F.every(x => x.c.length === 5 && new Set(x.c).size === 5 && "ABCDE".includes(x.a) && x.q && x.s && x.t), `form ${f}: 25 well-formed questions`); }
  const base = M.schedule[0]; ok(base.id === "base" && base.eric === "A" && base.ellis === "B" && M.minutes === 40, "Dec 23: Eric form A, Ellis form B, 40 minutes");
  ok(M.schedule.map(x => x.eric + x.ellis).join() === "AB,IJ,KL,CD,EF,GH" && M.schedule.slice(1).every(x => x.fix), "Dec 23 retake (I/J), Dec 27 (K/L), then Jan 4, 11, 18 (C-H), each with fix-your-mistakes");
  const norm = q => q.replace(/\s+/g, " ").trim().toLowerCase();
  for (const kid of ["eric", "ellis"]) { const qs = M.schedule.flatMap(x => M.forms[x[kid]].map(y => norm(y.q))); ok(new Set(qs).size === qs.length, `${kid}: no question repeats across all his tests`); }
  ok("CDEFGHIJKL".split("").every(f => M.forms[f].every(x => x.h && x.h.length > 10)), "every Monday question has a hint (checked by the reviewers not to give the answer)"); }
// fresh: intro, start, choices locked for the first 20 s
{ const { w, errors } = await open("mock/index.html?k=eric");
  ok(w.document.getElementById("mStart"), "intro shows a start button");
  w.document.getElementById("mStart").click(); await sleep(400);
  const P = JSON.parse(w.localStorage.getItem("eric_mock")); ok(P.tests.base && P.tests.base.startedAt && !P.tests.base.done, "starting saves the start time");
  ok([...w.document.querySelectorAll(".opt")].every(b => b.disabled) && w.document.getElementById("mWait"), "choices stay locked for the first 20 seconds");
  ok(w.document.getElementById("mFinish").disabled, "can't hand in before every question has had 20 seconds");
  ok(!errors.length, "no errors: " + errors.join(" | ")); w.close(); }
// mid-test: all questions viewed, answer, hand in, score
{ const now = Date.now(), view = {}; for (let i = 0; i < 25; i++) view[i] = 21000;
  const { w, errors } = await open("mock/index.html?k=ellis", { ellis_mock: { v: 1, tests: { base: { form: "B", startedAt: now - 10 * 60000, ans: {}, view, first: {}, chg: {}, done: false } } } });
  const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, "mock/data.js"), "utf8"), ctx); const key = ctx.window.AMC_MOCK.forms.B[0].a;
  const b = [...w.document.querySelectorAll(".opt")].find(x => x.dataset.l === key); ok(b && !b.disabled, "choices open after 20 seconds"); b.click(); await sleep(100);
  ok(!w.document.getElementById("mFinish").disabled, "hand-in opens once every question had 20 seconds");
  w.document.getElementById("mFinish").click(); await sleep(50); w.document.getElementById("mYes").click(); await sleep(50);
  const t = JSON.parse(w.localStorage.getItem("ellis_mock")).tests.base;
  ok(t.done && t.score === 1 && t.total === 25 && t.reason === "handed-in" && t.byTopic && t.used >= 10 * 60000, "handing in scores 1 point per right answer and records time");
  ok(/1 \/ 25/.test(w.document.body.textContent), "result screen shows the score");
  ok(!errors.length, "no errors: " + errors.join(" | ")); w.close(); }
// time runs out while away: hands itself in
{ const { w } = await open("mock/index.html?k=eric", { eric_mock: { v: 1, tests: { base: { form: "A", startedAt: Date.now() - 41 * 60000, ans: { 0: "A" }, view: {}, first: {}, chg: {}, done: false } } } });
  const t = JSON.parse(w.localStorage.getItem("eric_mock")).tests.base; ok(t.done && t.reason === "time" && t.used === 40 * 60000 && t.score === 1, "after 40 minutes the test hands itself in"); w.close(); }
// parent view shows time per question
{ const { w } = await open("mock/index.html?k=eric&p=1", { eric_mock: { v: 1, tests: { base: { form: "A", startedAt: Date.now() - 41 * 60000, ans: {}, view: { 0: 30000 }, first: {}, chg: {}, done: false } } } });
  ok(/Time on it/.test(w.document.body.textContent), "parent view shows time on each question"); w.close(); }
// hub: the test gate runs first in openApp0, and the test skips the other gates
{ const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), a = src.indexOf("async function openApp0("), body = src.slice(a, a + 600);
  ok(body.indexOf("mockGateOk") > 0 && body.indexOf("mockGateOk") < body.indexOf("journalGateOk"), "hub: practice-test gate comes before every other gate");
  ok(/\{ id: "base", start: "2026-12-23T11:00:00Z", fix: false \}, \{ id: "retake", start: "2026-12-23T[0-9:]+Z", fix: true \}, \{ id: "dec27", start: "2026-12-27T11:00:00Z", fix: true, plan: true, void: true \}, \{ id: "jan4", start: "2027-01-04T11:00:00Z", fix: true \}/.test(src), "hub: locks start 3:00 AM Pacific on Dec 23, Dec 27 and Jan 4 (then Jan 11, 18)");
  ok(/"mock\/": \{ id: "mock", prefix: kid => `\$\{kid\}_mock`/.test(src), "hub: mock app syncs its save"); }
server.close();
console.log(bad ? `${bad} failed` : "all mock checks passed"); process.exit(bad ? 1 : 0);
