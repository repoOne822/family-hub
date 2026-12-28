// Checks for the parents' 📊 Daily tracker (Dec 23, 2026). Run: node tests/daily.mjs  (needs the jsdom dev dependency)
// The view's code is taken from app.js and run in jsdom with a small copy of real Dec 23 data (Ellis and Eric).
import fs from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
import { fhDay } from "./hubday.mjs"; // 🌅 the hub's day starts at 5 AM Pacific

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
const line = start => { const a = src.indexOf(start); if (a < 0) throw new Error("missing " + start); return src.slice(a, src.indexOf("\n", a)); };
const block = (start, end) => { const a = src.indexOf(start), b = src.indexOf(end, a); if (a < 0 || b < 0) throw new Error("missing " + start); return src.slice(a, b); };
const code = [
  fs.readFileSync(path.join(ROOT, "shared/day.js"), "utf8"),
  "let lang = 'en'; let S = window.S;",
  line("const $ = s =>"), line("const esc = s =>"), line("const today = () =>"), line("const addDays = (s, n) =>"), line("const daysAgo = n =>"),
  line("const KC = ["), line("const kidName = id =>"), line("const AMC_T = {"), line("const amcTopic = id =>"), line("const median = a =>"),
  block("function amcRep(events) {", "\nfunction amcStats"), line("const MOCK_KIDS = "), line("const sealedOf = "), block("let sealedPick = ", "\nfunction sealedBind"),
  line("const fmtDate = s =>"), line("const hm = s =>"), "const isKid = () => false; let preview = null; const T = () => ({ del: 'Delete', confirm: 'Sure?' });", block("const FC_KIDS = ", '["input", "change"].forEach'),
  block("let dtKid = null", "\nfunction viewFeedback"),
  "window.viewDaily = viewDaily; window.setLang = l => { lang = l; }; window.dtSet = (k, n) => { dtKid = k; if (n) dtDays = n; };"
].join("\n");

const dom = new JSDOM(`<div id="view"></div>`, { runScripts: "outside-only", pretendToBeVisual: true });
const w = dom.window;
const td = fhDay();
const day = n => { const d = new Date(td + "T12:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
// AMC answers: [days ago, problems, right first try, seconds each]
const ev = (rows, topic) => rows.flatMap(([ago, n, r, s], j) => [...Array(n)].map((_, i) => ({ d: day(-ago), m: "gym", t: topic(i), q: `q${ago}-${i}-${j}`, s, ok: i < r, tr: 1, h: 0 })));
const topics = ["factors", "parity", "stats", "probability"];
const ellisEv = [{ d: day(-14), m: "gym", t: "factors", q: "old", s: 9, ok: true }, ...ev([[10, 232, 213, 9], [7, 110, 101, 10], [3, 42, 22, 39], [2, 247, 166, 12], [1, 57, 46, 8]], i => topics[i % 4]),
  { d: day(-1), m: "gym", t: "factors", q: "q1-0-4", s: 3, ok: true }, // a repeat of a problem he just got right: left out
  { d: day(-1), m: "ask", q: "what is a prime" }];
const W = window => window;
w.S = {
  kids: [{ id: "eric", name: "Eric" }, { id: "ellis", name: "Ellis" }, { id: "jonah", name: "Jonah" }],
  app_saves: [{ kid: "ellis", app: "amc", data: { ellis_amc_progress: { events: ellisEv, sprint: { [td]: { done: true, score: 6, of: 10, used: 12 * 60000, away: 4000 } } } } },
    { kid: "eric", app: "amc", data: { eric_amc_progress: { events: ev([[1, 300, 115, 6]], i => topics[i % 4]) } } }],
  learn_days: [{ kid: "ellis", app: "amc", date: day(-14), attempts: 129, correct: 95, median_secs: 8 }, { kid: "ellis", app: "amc", date: day(-2), attempts: 189, correct: 125, median_secs: 13.5 }],
  mock: [{ kid: "ellis", data: { ellis_mock: { tests: { base: { done: true, score: 9, total: 25, used: 2400000, reason: "time", ans: Object.fromEntries([...Array(20)].map((_, i) => [i, "A"])), startedAt: 1, byTopic: { factors: { n: 2, r: 1 }, stats: { n: 2, r: 0 } } },
      retake: { done: true, score: 9, total: 25, used: 1449481, reason: "handed-in", ans: Object.fromEntries([...Array(25)].map((_, i) => [i, "A"])), startedAt: 2, byTopic: { factors: { n: 4, r: 0 }, logic: { n: 1, r: 0 } } } } } } },
    { kid: "eric", data: { eric_mock: { tests: { base: { done: true, score: 7, total: 25, used: 2400000, ans: { 0: "A" }, startedAt: 1, byTopic: {} }, retake: { done: true, score: 15, total: 25, used: 2400000, ans: {}, startedAt: 2, byTopic: {} } } } } }],
  app_time: [{ kid: "ellis", date: day(-1), app: "amc", secs: 10281 }, { kid: "ellis", date: day(-1), app: "fencing", secs: 1105 }, { kid: "ellis", date: day(-1), app: "brain", secs: 55 }, { kid: "ellis", date: td, app: "mock", secs: 180 }],
  grammar: [{ kid: "ellis", data: { ellis_grammar: { days: { [day(-1)]: { done: true, first: 9, secs: 541, fast: 3 } } } } }, { kid: "eric", data: { eric_grammar: { days: { [day(-1)]: { done: true, first: 7, secs: 17854 } } } } }],
  reading: [{ kid: "ellis", data: { ellis_reading: { days: { [day(-1)]: { stage: "done", first: 3, readSecs: 860 } } } } }],
  journal: [{ kid: "ellis", date: day(-1), body: "x", words: 265, quality: 95, created_at: "a" }, { kid: "ellis", date: td, body: "x", words: 200, quality: 60, created_at: "a" }, { kid: "ellis", date: td, body: "x", words: 289, quality: 95, created_at: "b" }],
  point_ledger: [{ kid: "ellis", date: day(-1), points: 61, source: "app" }, { kid: "ellis", date: day(-1), points: -15, source: "penalty" }, { kid: "ellis", date: day(-1), points: -500, source: "spend" }],
  fencing_classes: [{ id: "c1", kid: "ellis", date: day(-1), kind: "group", minutes: 90 }, { id: "c2", kid: "ellis", date: day(-1), kind: "private", minutes: 30 }],
  app_idle: [{ kid: "ellis", date: day(-1), kind: "idle", secs: 8303 }, { kid: "ellis", date: day(-1), kind: "away", secs: 25883 }],
  integrity_flags: [{ kid: "ellis", date: day(-1), severity: "high", status: "cleared" }, { kid: "ellis", date: day(-1), severity: "low", status: "cleared" }]
};
w.eval(code);
const $ = s => w.document.querySelector(s), html = () => $("#view").innerHTML, txt = () => $("#view").textContent;
w.viewDaily();
ok($("#dtTabs .on") && $("#dtTabs .on").textContent === "Ellis", "opens on Ellis");
ok(/AMC 8 practice tests/.test(txt()) && [...w.document.querySelectorAll(".dttest b")].slice(0, 2).every(b => b.textContent === "9/25"), "both Dec 23 practice tests show 9/25");
{ const starts = [...fs.readFileSync(path.join(ROOT, "app.js"), "utf8").match(/MOCK_TESTS = \[.*?\];/)[0].matchAll(/start: "([^"]+)"/g)].map(m => Date.parse(m[1])).filter(t => t > Date.now()).length;
  ok(starts > 0 && w.document.querySelectorAll(".dttest.fut").length === starts + 1, `the ${starts} tests still ahead and the Jan 23 contest show as coming`); }
ok(/20\/25 answered · 40 min/.test(txt()) && /25\/25 answered · 24 min/.test(txt()), "answered count and minutes used per test");
const titlesNow = () => [...w.document.querySelectorAll("title")].map(t => t.textContent).join("\n");
const titles = [...w.document.querySelectorAll("title")].map(t => t.textContent);
ok(titles.includes(`${day(-2)} · Problems: 247`) && titles.includes(`${day(-2)} · Right first try: 67%`), "a full day comes from his answer log (247 problems, 166 right = 67%), not the 7:35 PM nightly copy (189)");
ok(titles.includes(`${day(-1)} · Problems: 57`), "the repeat and the Buddy question are left out (57, not 59)");
ok(titles.includes(`${day(-14)} · Problems: 129`) || dtDaysCheck(), "the log's first, partly kept day uses the nightly copy");
function dtDaysCheck() { w.dtSet("ellis", 30); w.viewDaily(); const t = [...w.document.querySelectorAll("title")].map(t => t.textContent); w.dtSet("ellis", 14); w.viewDaily(); return t.includes(`${day(-14)} · Problems: 129`); }
ok(titles.includes(`${td} · Score: 6`) && /Latest: 6\/10 in 12 min, screen away 4 s/.test(txt()), "today's contest set 6/10");
ok(/Factors &amp; Primes/.test(html()) && w.document.querySelectorAll(".dtheat tr").length >= 5, "topic heat map has his topics");
ok(titles.includes(`${day(-1)} · AMC: 171m`) && titles.includes(`${day(-1)} · Fencing app: 18m`) && titles.includes(`${day(-1)} · Other: 1m`), "minutes per app (AMC 171, fencing 18, other 1)");
ok(titles.includes(`${day(-1)} · Right first try: 9`) && /9 min, ⚡3 too-fast taps/.test(txt()) && /14 min reading/.test(txt()), "grammar and reading each have a chart (9/10, 3/5)");
ok(titles.includes(`${day(-1)} · Fencing app: 18m`) && /15-min Piste Duel limit/.test(html()), "fencing has its own chart with the 15-minute line");
ok(titles.filter(x => x === `${day(-1)} · Fencing class: 120m`).length === 2 && /Work minutes: apps and fencing class/.test(txt()), "his real classes (90 + 30 min) are in the work-minutes chart and the fencing chart");
ok(titles.includes(`${day(-1)} · High: 1`) && titles.includes(`${day(-1)} · Low: 1`), "flags have their own chart by severity");
ok(w.document.querySelectorAll("#view svg").length >= 11, "a chart per category (" + w.document.querySelectorAll("#view svg").length + ")");
ok(titles.includes(`${td} · Words: 289`) && titles.includes(`${td} · Journal score: 95`), "journal chart uses the latest entry of the day");
ok(titles.includes(`${day(-1)} · Earned: 61`) && titles.includes(`${day(-1)} · Taken off: −15`), "points earned and taken off; spending left out");
ok(titles.includes(`${day(-1)} · Idle minutes: 138m`), "idle minutes only (hidden time left out)");
ok(!/onclick|<button[^>]*data-(?!dk|dn)/.test(html()), "read-only: no buttons other than the boy and range switches");
w.dtSet("eric"); w.viewDaily();
ok($("#dtTabs .on").textContent === "Eric" && [...w.document.querySelectorAll(".dttest b")].slice(0, 2).map(b => b.textContent).join() === "7/25,15/25", "Eric: 7/25 then 15/25");
ok(/time not reliable/.test(txt()), "Eric's Dec 22 grammar time (old timer, ~5 hours) is marked not reliable");
ok(!/ass: \d+m/.test(titlesNow()) && /Active minutes per app/.test(txt()), "Eric's page is unchanged: no class minutes, same chart name");
ok(/No contest sets yet/.test(txt()), "no contest set yet shows a note, not an empty chart");
w.dtSet("jonah"); w.viewDaily(); ok(/No AMC answers/.test(txt()), "a boy with no data shows notes, no errors");
w.setLang("zh"); w.dtSet("ellis"); w.viewDaily(); ok(/每日追踪/.test(txt()) && /模拟考/.test(txt()), "Chinese labels");
console.log(bad ? `\n${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
