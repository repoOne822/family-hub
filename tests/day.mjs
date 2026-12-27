// The hub's day starts at 5 AM Pacific (Bobby, Dec 23 2026 "All 6"). Run: node tests/day.mjs (needs jsdom for the page checks)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { JSDOM, VirtualConsole } from "jsdom";
import { fhDay, fhNow } from "./hubday.mjs";
const HERE = path.dirname(new URL(import.meta.url).pathname), ROOT = path.resolve(HERE, "..");
let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };

// 1. the rule itself; the same table was run against private.hub_day in the database on Dec 24, 2026
const TABLE = { "2026-12-23T08:30:00Z": "2026-12-23", "2026-12-24T08:30:00Z": "2026-12-24", "2026-12-24T12:59:00Z": "2026-12-24", "2026-12-24T13:00:00Z": "2026-12-24", "2026-12-25T08:00:00Z": "2026-12-24", "2026-12-25T12:59:59Z": "2026-12-24", "2026-12-25T13:00:00Z": "2026-12-25",
  "2027-03-14T11:59:00Z": "2027-03-13", "2027-03-14T12:00:00Z": "2027-03-14", "2027-11-07T12:59:00Z": "2027-11-06", "2027-11-07T13:00:00Z": "2027-11-07", "2027-01-04T11:00:00Z": "2027-01-03" };
for (const [t, d] of Object.entries(TABLE)) ok(fhDay(Date.parse(t)) === d, `${t} counts toward ${d}`);
{ let prev = "", back = 0, n = 0; for (let t = Date.parse("2026-12-20T09:00:00Z"); t < Date.parse("2027-01-10T00:00:00Z"); t += 600e3) { const d = fhDay(t); if (d < prev) back++; if (d !== prev) n++; prev = d; } ok(back === 0 && n === 21, "the day never goes backward, and no day is skipped, Dec 20 to Jan 9"); }
ok(fhNow(Date.parse("2026-12-28T09:00:00Z")).getDay() === 0, "1 AM Monday is still Sunday (weekly goals roll over at 5 AM Monday)");
{ const js = `import("${path.join(HERE, "hubday.mjs")}").then(m => console.log(m.fhDay(Date.parse("2026-12-25T12:30:00Z")), m.fhDay(Date.parse("2026-12-25T13:30:00Z"))))`;
  const out = ["America/Denver", "America/Los_Angeles", "Asia/Shanghai", "UTC"].map(TZ => execFileSync(process.execPath, ["-e", js], { env: { ...process.env, TZ } }).toString().trim());
  ok(out.every(x => x === "2026-12-24 2026-12-25"), "same answer whatever time zone the device is in (the Dec 26 to Jan 3 trip is an hour ahead)"); }
{ const src = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261224_day_starts_5am.sql"), "utf8"); ok(src.includes("timestamptz '2026-12-24 13:00:00+00'") && src.includes("interval '5 hours'"), "the database rule has the same start and the same 5 hours"); }

// 2. nothing works out "today" by itself any more (Abby's English has its own calendar and isn't part of the boys' day)
{ const files = []; const walk = d => { for (const f of fs.readdirSync(path.join(ROOT, d))) { const p = path.join(d, f); if (/node_modules|\.git|^tests|^supabase|^abby|^screen-extension/.test(p)) continue; if (fs.statSync(path.join(ROOT, p)).isDirectory()) walk(p); else if (/\.(js|html)$/.test(f) && !/kokoro\.web|hanzi-writer|shared\/(day|jcheck)\.js/.test(p)) files.push(p); } }; walk("");
  const own = files.filter(f => /new Date\((Date\.now\(\)[^()]*)?\)\.toLocaleDateString\(["']en-CA|new Date\(\); ?\w+\.set(Date|Minutes)|new Date\(\)\.get(Day|Date|Hours)\(\)/.test(fs.readFileSync(path.join(ROOT, f), "utf8")) && f !== "space/index.html");
  ok(files.length > 40 && !own.length, "every app asks shared/day.js for the day" + (own.length ? ": " + own.join(", ") : ""));
  const pages = files.filter(f => /index\.html$/.test(f) && !/^(mock|sealed)\//.test(f)), missing = pages.filter(f => { const t = fs.readFileSync(path.join(ROOT, f), "utf8"), a = t.indexOf("shared/day.js"), first = t.search(/fhDay\(|fhNow\(|(study|read|review|gym|app|adapt)\.js\?v=/); return a < 0 || (first >= 0 && first < a); });
  ok(pages.length >= 18 && !missing.length, "every page loads it before anything that uses it" + (missing.length ? ": " + missing.join(", ") : "")); }

// 3. in the AMC app: half past midnight still belongs to the day before, 5 AM opens the new day, nothing is paid or wiped twice
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => { const u = new URL(req.url, "http://x"); let p = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); } if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
  if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res); });
await new Promise(r => server.listen(0, r)); const base = `http://127.0.0.1:${server.address().port}`, sleep = ms => new Promise(r => setTimeout(r, ms));
async function open(rel, seed, at, init) { const errors = [], vc = new VirtualConsole(); vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch|speechSynthesis|AudioContext|navigation/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/${rel}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.__FIXWAIT = 0; w.__PLWAIT = 0; w.__PRWAIT = 0; w.scrollTo = () => {}; w.confirm = () => true; w.__awardLog = [];
    const RD = w.Date, d0 = RD.now(), t0 = RD.parse(at), now = () => t0 + (RD.now() - d0) + (w.__shift || 0); class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } } w.Date = FD;
    for (const [k, v] of Object.entries(seed || {})) w.localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); if (init) init(w);
      if (/amc\/index\.html\?k=eric/.test(rel)) { const k = "eric_amc_progress", o = JSON.parse(w.localStorage.getItem(k) || "{}"); if (!o.method) { o.method = { sumdiff: { done: "2026-12-25", tries: [] } }; w.localStorage.setItem(k, JSON.stringify(o)); } } // the one-time method lesson is behind him (tests/all7.mjs checks it)
    } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r)); await sleep(200); return { w: dom.window, errors }; }
const dayDone = d => ({ sprint: { [d]: { start: 1, items: [], ans: {}, view: {}, done: true, fixDone: true, score: 0, of: 0, used: 0 } }, plan: { [d]: { kind: "topic", topics: [], ladDone: true, revDone: true, fixDone: true, lad: { items: [], top: 3 }, rev: { items: [] }, fix: {} } } });
{ const { w, errors } = await open("amc/index.html?k=eric", { eric_amc_progress: dayDone("2026-12-24") }, "2026-12-25T08:30:00Z"); // 12:30 AM Dec 25
  ok(w.fhDay() === "2026-12-24" && w.__awardLog.some(a => a.ref === "day:2026-12-24") && !w.__awardLog.some(a => a.ref === "day:2026-12-25"), "12:30 AM: still Dec 24, and the finished day pays under Dec 24's own ref (the ledger takes each ref once)");
  ok(!errors.length, "no page errors " + errors.slice(0, 2).join(" | ")); w.close(); }
{ const { w } = await open("amc/index.html?k=eric", { eric_amc_progress: dayDone("2026-12-24") }, "2026-12-25T13:05:00Z"); // 5:05 AM Dec 25
  const P = w.__amcT.P; ok(w.fhDay() === "2026-12-25" && P.sprint["2026-12-24"].done && !w.__awardLog.some(a => a.ref.startsWith("day:")), "5:05 AM: the new day starts, yesterday's work is kept and isn't paid again"); w.close(); }
{ const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"); ok(["2027-01-04T11:00:00Z", "2027-01-11T11:00:00Z", "2027-01-18T11:00:00Z"].every(t => src.includes(`start: "${t}"`)), "practice tests still start at 3 AM on Jan 4, 11 and 18"); }

// 4. Ellis: no hints on his first 10 gym problems of the day, then hints as before; Eric is unchanged
const gymEv = (n, d) => Array.from({ length: n }, (_, i) => ({ ts: Date.parse(d + "T20:00:00Z") + i, d, m: "gym", t: "counting", ok: true, tr: 1, h: 0, q: `Earlier gym problem ${i} about ${i * 13 + 7} coins` }));
const openGym = async (kid, n, evDay) => { const d = "2026-12-24", { w } = await open(`amc/index.html?k=${kid}`, { [`${kid}_amc_progress`]: { ...dayDone(d), events: gymEv(n, evDay || d) } }, d + "T21:00:00Z"); const T = w.__amcT, l = T.LES.find(x => x.id === "counting");
  w.document.body.insertAdjacentHTML("beforeend", ""); T.practice([{ ...T.gymNext(l), from: l }], T.LES.indexOf(l), "gym"); await sleep(50); const h = w.document.getElementById("hint"), note = w.document.getElementById("noHint"); return { w, T, h, note, shown: !!h && h.style.display !== "none", open: !!h && h.style.display !== "none" && !h.disabled, miss: () => { const p = w.__lastGym, b = [...w.document.querySelectorAll("[data-j]")]; b.find((x, j) => j !== p.a).click(); } }; };
{ const a = await openGym("ellis", 0); ok(!a.shown && /first 10 gym problems.*Hints open after 10 more/.test(a.note.textContent), "Ellis, first gym problem: no hint button, and a line says hints open after 10 more");
  a.h.click(); ok(!a.w.document.querySelector("#fb").textContent, "tapping where the button was does nothing");
  const p = a.w.__lastGym; const btns = [...a.w.document.querySelectorAll("[data-j]")], wrong = btns.find((b, j) => j !== p.a); wrong.click(); ok(!/💡/.test(a.w.document.querySelector("#fb").textContent), "after a wrong try he isn't told to tap for a hint"); a.w.close(); }
{ const a = await openGym("ellis", 9); ok(!a.shown && /Hints open after this one/.test(a.note.textContent), "10th problem: still none, hints open after this one"); a.w.close(); }
{ const a = await openGym("ellis", 10); ok(a.shown && !a.open && !a.note && /Try an answer first/.test(a.h.textContent), "11th problem: the hint button is there but shut until he tries"); a.h.click(); ok(!a.w.document.querySelector("#fb").textContent, "tapping it does nothing yet"); a.miss(); ok(!a.h.disabled && /💡 Hint/.test(a.h.textContent), "after his first answer it opens"); a.h.click(); ok(/What to notice/.test(a.w.document.querySelector("#fb").textContent), "and the hint works as before"); a.w.close(); }
{ const a = await openGym("ellis", 30, "2026-12-23"); ok(!a.shown, "yesterday's problems don't count toward today's 10"); a.w.close(); }
{ const a = await openGym("eric", 0); ok(a.open && !a.note, "Eric's hints are unchanged"); a.w.close(); }

{ const a = await openGym("ellis", 0); ok(a.w.AMC_CTX.test === true, "Ask Buddy rests on those 10 too"); a.w.close(); const b = await openGym("ellis", 10); ok(b.w.AMC_CTX.test === true, "and on the 11th until he tries"); b.miss(); ok(b.w.AMC_CTX.test === false, "then it is back"); b.w.close(); }
// 4b. a page left open past 5 AM: gym answers, minutes and the hint count move to the new day, and yesterday's score is saved first
{ const a = await openGym("ellis", 12), { w, T } = a, n0 = ((T.P.lessons.counting || {}).gym || {}).done || 0; const p = w.__lastGym; [...w.document.querySelectorAll("[data-j]")][p.a].click(); w.__shift = 18 * 3600e3; // 1 PM Dec 24 -> 7 AM Dec 25
  w.document.getElementById("nx").click(); await sleep(50);
  ok(T.P.lessons.counting.gym.done === n0 + 1 && w.AMC_CTX.screen === "contest set", "left open overnight: the gym score is saved and Next goes to the new day's contest set");
  T.practice([{ ...T.gymNext(T.LES[2]), from: T.LES[2] }], 2, "gym"); await sleep(20); ok(/Hints open after 10 more/.test(w.document.getElementById("noHint").textContent), "his 10 start over for the new day");
  const q = w.__lastGym; [...w.document.querySelectorAll("[data-j]")][q.a].click(); ok(T.P.events[T.P.events.length - 1].d === "2026-12-25", "and the answers are logged on the new day"); w.close(); }
{ const d = "2026-12-24", x = dayDone(d); x.plan = {}; const { w } = await open("amc/index.html?k=ellis", { ellis_amc_progress: x }, d + "T21:00:00Z"); await sleep(700); const b = w.document.getElementById("plRead"); ok(!!b, "Dec 24's plan waits, not begun"); w.__shift = 18 * 3600e3; if (b) b.click(); await sleep(50);
  ok(!(w.__amcT.P.plan[d] || {}).read && w.AMC_CTX.screen === "contest set", "a plan left unopened overnight doesn't start for the old day"); w.close(); }
// 4c. two tabs on one device, taking turns in the same gym: never the same problem
{ const A = await openGym("eric", 0), B = await openGym("eric", 0), LSK = "eric_amc_progress", seen = new Set(); let rep = 0, none = 0;
  for (let k = 0; k < 160; k++) { const [x, y] = k % 2 ? [B, A] : [A, B]; x.w.localStorage.setItem(LSK, y.w.localStorage.getItem(LSK)); const g = x.T.gymNext(x.T.LES[(k >> 1) % 4]); if (!g) { none++; continue; } const t = g.q.toLowerCase(), key = t.replace(/\d+/g, "#") + (t.match(/\d+/g) || []).sort(); if (seen.has(key)) rep++; seen.add(key); }
  ok(rep === 0 && none < 5, `two tabs taking turns, 160 gym problems: ${rep} repeats`); A.w.close(); B.w.close(); }

// 5. an AMC page left open takes a new version between problems
{ const { w } = await open("amc/index.html?k=eric", { eric_amc_progress: dayDone("2026-12-24") }, "2026-12-24T21:00:00Z"); ok(!w.__amcT.takeNewVersion(), "no new version: nothing happens"); w.close();
  const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), a = src.indexOf("const FH_V ="), b = src.indexOf("setInterval(fhCheckNew", a), body = src.slice(a, b).replace("location.reload()", "__reloads.push(1)");
  const v = (fs.readFileSync(path.join(ROOT, "index.html"), "utf8").match(/app\.js\?v=(\w+)/) || [])[1];
  const dom = new JSDOM(`<div id="root"></div><script type="text/x" src="app.js?v=old1"></script>`, { url: base + "/", runScripts: "outside-only" }), W = dom.window; W.__reloads = [];
  W.fetch = async () => ({ ok: true, text: async () => fs.readFileSync(path.join(ROOT, "index.html"), "utf8") }); Object.defineProperty(W.document, "hidden", { value: false });
  W.eval(`var S = { user: {} }, preview = null, appOpen = null, awardQ = Promise.resolve(), isKid = () => true; ${body}; window.check = fhCheckNew;`);
  await W.check(); ok(v && W.fhStale === true, "an old page notices the published version"); await W.fhUpdateNow("amc/", "eric"); ok(W.__reloads.length === 1 && JSON.parse(W.sessionStorage.getItem("fh_reopen")).url === "amc/", "it reloads once and comes back to the AMC app");
  await W.check(); ok(W.fhStale === false, "the same version is never tried twice, so it can't loop");
  W.sessionStorage.clear(); await W.check(); W.document.getElementById("root").innerHTML = "<textarea></textarea>"; W.document.querySelector("textarea").value = "my journal"; const said = await W.fhUpdateNow("amc/", "eric"); ok(said === false && W.__reloads.length === 1, "never over unsaved writing"); W.close(); }
// 5b. a mixed review runs to its end and saves its score
{ const { w } = await open("amc/index.html?k=eric", { eric_amc_progress: dayDone("2026-12-24") }, "2026-12-24T21:00:00Z"); const T = w.__amcT; const n = T.P.mixed.length;
  T.mixed(); for (let k = 0; k < 10; k++) { const p = w.__lastGym; [...w.document.querySelectorAll("[data-j]")][p.a].click(); w.document.getElementById("nx").click(); } ok(T.P.mixed.length === n + 1 && T.P.mixed[n].score === 10, "a 10-problem mixed review ends with its score saved"); w.close(); }
server.close(); console.log(bad ? `${bad} failed` : "all day, hint and update checks passed"); process.exit(bad ? 1 : 0);
