// A double day (Bobby, Dec 27 2026: "Double Ellis's work for today"): Ellis gets two rounds of the AMC set, topic, grammar and reading and twice the AMC
// minutes on Dec 27 only. Nothing repeats, the day's points are paid once, and Eric and every other day stay at one round. Run: node tests/double.mjs (needs jsdom)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { JSDOM, VirtualConsole } from "jsdom";
process.env.TZ = "America/Los_Angeles";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => { const u = new URL(req.url, "http://x"); let p = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); } if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
  if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res); });
await new Promise(r => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`, sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
const D = "2026-12-27", D2 = D + "#2", N = "2026-12-28";
async function open(rel, seed, day) {
  const errors = [], vc = new VirtualConsole(); vc.on("jsdomError", e => { if (!/Could not load|not implemented|Failed to fetch|speechSynthesis|AudioContext/i.test(String(e.message))) errors.push(String(e.message)); });
  const dom = await JSDOM.fromURL(`${base}/${rel}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.__FIXWAIT = 0; w.__PLWAIT = 0; w.__awardLog = []; w.scrollTo = () => {}; w.confirm = () => true;
      const RD = w.Date, d0 = RD.now(), t0 = RD.parse(day + "T23:00:00Z"), now = () => t0 + (RD.now() - d0) + (w.__skip || 0); class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } } w.Date = FD;
      for (const [k, v] of Object.entries(seed || {})) w.localStorage.setItem(k, JSON.stringify(v));
      if (/k=eric/.test(rel)) { const k = "eric_amc_progress", o = JSON.parse(w.localStorage.getItem(k) || "{}"); o.method = { sumdiff: { done: "2026-12-25", tries: [] } }; w.localStorage.setItem(k, JSON.stringify(o)); } } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r)); await sleep(400); return { w: dom.window, errors };
}
const text = w => w.document.getElementById("app").textContent, get = (w, k) => JSON.parse(w.localStorage.getItem(k)), click = (w, s) => { const e = w.document.querySelector(s); if (!e) throw new Error("missing " + s); e.click(); };
const set = { start: 1, items: [], ans: {}, view: {}, done: true, fixDone: true, score: 0, of: 0, used: 0 }, plan = { kind: "topic", topics: ["circles"], ladDone: true, revDone: true, fixDone: true, doneAt: 1, lad: { items: [], top: 3 }, rev: { items: [] }, fix: {} };

// ---------- AMC ----------
let r1 = null, r2 = null;
{ const { w, errors } = await open("amc/index.html?k=ellis", {}, D); ok(/contest set · round 1 of 2/.test(text(w)) && /\/ 120 min/.test(w.document.getElementById("goalChip").textContent), "Ellis Dec 27: round 1 of 2, goal 120 minutes");
  click(w, "#ctGo"); await sleep(50); let P = get(w, "ellis_amc_progress"); ok(P.sprint[D].items.length === 10 && !P.sprint[D2], "round 1 is saved under the date itself"); r1 = P;
  ok(!errors.length, "no errors: " + errors.join(" | ")); w.close(); }
{ const P0 = JSON.parse(JSON.stringify(r1)); P0.sprint[D].ans = { 0: 1, 1: 2, 2: 0, 3: 1, 4: 1 }; P0.sprint[D].start = Date.parse(D + "T23:00:00Z") - 300000;
  const { w } = await open("amc/index.html?k=ellis", { ellis_amc_progress: P0 }, D); ok(/5 of 10 answered/.test(text(w)), "a set he is in the middle of keeps its answers after a reload"); w.close(); }
{ const { w } = await open("amc/index.html?k=ellis", { ellis_amc_progress: { ...r1, sprint: { [D]: { ...r1.sprint[D], ...set, items: r1.sprint[D].items, ans: Object.fromEntries(r1.sprint[D].items.map((p, i) => [i, p.a])) } } } }, D);
  ok(/contest training · round 1 of 2/.test(text(w)) && /Circle/.test(text(w)), "after set 1: today's own topic (circles)"); w.close(); }
{ const seed = { ...r1, sprint: { [D]: { ...set, items: r1.sprint[D].items, ans: Object.fromEntries(r1.sprint[D].items.map((p, i) => [i, p.a])) } }, plan: { [D]: plan } };
  const { w, errors } = await open("amc/index.html?k=ellis", { ellis_amc_progress: seed }, D);
  ok(/contest set · round 2 of 2/.test(text(w)) && !w.document.querySelector("[data-l]"), "round 1 done: round 2 opens with a new contest set"); ok(!w.__awardLog.some(a => a.ref.startsWith("day:")), "the day's 10 points wait for both rounds");
  click(w, "#ctGo"); await sleep(50); let P = get(w, "ellis_amc_progress"); r2 = P.sprint[D2];
  ok(r2 && r2.items.length === 10 && r2.hard === 1 && P.sprint[D].done, "round 2 is saved beside round 1"); const q1 = new Set(P.sprint[D].items.map(p => p.q)); ok(r2.items.every(p => !q1.has(p.q)) && new Set(r2.items.map(p => p.q)).size === 10, "10 new problems, none from round 1");
  const T = w.__amcT.P.sprint[D2]; T.items.forEach((p, i) => { T.ans[i] = p.a; T.view[i] = 50000; }); w.__skip = 60000; click(w, "#ctSub"); await sleep(50);
  ok(/Contest set done/.test(text(w)), "handed in"); P = get(w, "ellis_amc_progress"); const ev = P.events.filter(e => e.m === "sprint"); ok(ev.length === 10 && ev.every(e => e.r === 2 && e.d === D), "its answers carry the plain date and r: 2"); ok(P.sprint[D2].finishedAt > P.sprint[D2].start, "its own finish time");
  click(w, "#ctHome"); await sleep(50); ok(/contest training · round 2 of 2/.test(text(w)) && /Counting/i.test(text(w)), "second topic: counting"); await sleep(600); click(w, "#plRead"); await sleep(30);
  for (let i = 0; i < 17; i++) { const s = get(w, "ellis_amc_progress").plan[D2], st = s.ladDone ? s.rev : s.lad, p = st.items[st.items.length - 1]; [...w.document.querySelectorAll("[data-j]")].find(b => +b.dataset.j === p.a).click(); await sleep(25); }
  P = get(w, "ellis_amc_progress"); const L = P.plan[D2]; ok(L.lad.items.length === 12 && L.rev.items.length === 5 && L.lad.items.every(p => p.topic === "counting") && L.fixDone, "12 counting problems and 5 review");
  ok(/Plan done for today/.test(text(w)) && w.__awardLog.filter(a => a.ref === "day:" + D && a.pts === 10).length >= 1, "both rounds done: the same single day award"); click(w, "#plHome"); await sleep(50); ok(w.document.querySelector("[data-l]"), "then his AMC lessons open");
  ok(!errors.length, "no errors: " + errors.join(" | ")); const M = w.__amcT.mergeP(JSON.parse(JSON.stringify(seed)), P); ok(M.sprint[D2].done && M.plan[D2].fixDone && M.sprint[D].done, "a second copy of the page keeps both rounds"); w.close();
  const n = await open("amc/index.html?k=ellis", { ellis_amc_progress: P }, N); ok(/Today's contest set/.test(text(n.w)) && !/round/.test(text(n.w)) && /\/ 60 min/.test(n.w.document.getElementById("goalChip").textContent), "Dec 28: one round, 60 minutes"); click(n.w, "#ctGo"); await sleep(50);
  const all = new Set([...P.sprint[D].items, ...P.sprint[D2].items, ...L.lad.items, ...L.rev.items].map(p => p.q)); ok(get(n.w, "ellis_amc_progress").sprint[N].items.every(p => !all.has(p.q)), "Dec 28's set repeats nothing from either round"); ok(!n.errors.length, "no errors: " + n.errors.join(" | ")); n.w.close();
  const p = await open("amc/index.html?k=ellis&p=1", { ellis_amc_progress: P }, D); ok(/2026-12-27 · round 2/.test(text(p.w)) && !/Invalid Date|undefined/.test(text(p.w)), "the parents' table names round 2"); p.w.close(); }
for (let k = 0, short = 0; k < 6; k++) { const { w } = await open("amc/index.html?k=ellis", { ellis_amc_progress: { ...r1, sprint: { [D]: { ...r1.sprint[D], ...set, items: r1.sprint[D].items } }, plan: { [D]: plan } } }, D); click(w, "#ctGo"); await sleep(30); if (get(w, "ellis_amc_progress").sprint[D2].items.length !== 10) short++; w.close(); if (k === 5) ok(!short, "round 2 always finds 10 new problems (6 tries)"); }
{ const { w } = await open("amc/index.html?k=eric", { eric_amc_progress: { sprint: { [D]: set }, plan: { [D]: { ...plan, topics: ["parity"] } } } }, D); ok(w.document.querySelector("[data-l]") && !/round 2/.test(text(w)) && w.__awardLog.some(a => a.ref === "day:" + D), "Eric Dec 27: one round, as always"); w.close(); }

// ---------- grammar ----------
const gSeen = ids => Object.fromEntries(ids.map(id => [id, { n: 1, ok: 1, streak: 1, last: "2026-12-25" }])), gPass = { n: 12, ok: 12, last: Array(10).fill(1), passed: true };
{ const seen = gSeen([...Array(14)].map((_, i) => "past:" + i).concat([...Array(16)].map((_, i) => "irr:" + i), [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12].map(i => "one:" + i))), sk = { past: gPass, irr: gPass, one: gPass };
  const { w, errors } = await open("grammar/index.html?k=ellis", { ellis_grammar: { sk, seen, days: { "2026-12-26": { done: true, first: 10, q: Array(10).fill({ id: "one:1" }), right: {}, skill: "one" } } } }, D);
  ok(/round 1 of 2/.test(text(w)), "grammar: round 1 of 2"); click(w, "#go"); await sleep(30); const A = w.__gramAudit, d1 = A.D(), P = get(w, "ellis_grammar"); d1.q.forEach(s => { d1.right[s.id] = 1; }); d1.first = 9; A.finish(); await sleep(30);
  ok(/Round 1 of 2 is done/.test(text(w)), "round 1 done, round 2 offered"); const L = get(w, "ellis_grammar"); L.days[D].q.forEach(s => { L.seen[s.id] = { n: 1, ok: 1, streak: 1, last: D }; }); ok(!P.days[D2], "nothing of round 2 before he opens it"); w.close();
  const b = await open("grammar/index.html?k=ellis", { ellis_grammar: L }, D); ok(/round 2 of 2/.test(text(b.w)), "a reload after round 1 opens round 2"); click(b.w, "#go"); await sleep(30); const d2 = b.w.__gramAudit.D(); ok(d2.q.length === 10 && new Set(d2.q.map(s => s.id)).size === 10 && d2.q.every(s => !L.seen[s.id] && b.w.__gramAudit.ITEMS[s.id]), "10 questions he has never had"); ok(d2.q.filter(s => s.mode === "find").length === 2 && d2.q.filter(s => s.mode === "find").every(s => b.w.__gramAudit.ITEMS[s.id].blank), "2 of them find-the-mistake");
  b.w.__gramAudit.finish(); await sleep(30); const G = get(b.w, "ellis_grammar"); ok(/Today's grammar is done/.test(text(b.w)) && !b.w.document.getElementById("r2") && !/bonus/.test(text(b.w)) && G.days[D].done && G.days[D2].done, "both rounds saved, no third"); ok(!errors.length && !b.errors.length, "no errors"); b.w.close();
  const n = await open("grammar/index.html?k=ellis", { ellis_grammar: G }, N); ok(!/round|Invalid/.test(text(n.w)) && /Your last days/.test(text(n.w)), "Dec 28: one round, the week strip reads fine"); n.w.close(); }
{ const { w } = await open("grammar/index.html?k=eric", { eric_grammar: { days: { [D]: { done: true, first: 9, q: Array(10).fill({ id: "x" }), right: {}, skill: "none", misses: 0 } } } }, D).catch(() => ({ w: null })); if (w) { ok(!w.document.getElementById("r2"), "Eric's grammar: one round"); w.close(); } }

// ---------- reading ----------
{ const days = { "2026-12-24": { id: "ellis-fence-02", type: "fence", stage: "done", first: 5, ans: {} }, "2026-12-25": { id: "ellis-fence-03", type: "fence", stage: "done", first: 5, ans: {} }, "2026-12-26": { id: "ellis-fence-04", type: "fence", stage: "done", first: 5, ans: {} } };
  const { w, errors } = await open("reading/index.html?k=ellis", { ellis_reading: { days, read: { "ellis-fence-02": "a", "ellis-fence-03": "a", "ellis-fence-04": "a" } } }, D); click(w, '.type[data-t="space"]'); await sleep(30); const a = w.__readAudit.D().id; w.__readAudit.D().write = "x"; w.__readAudit.finish(); await sleep(30);
  ok(/Round 1 of 2 is done/.test(text(w)), "reading: round 1 done"); click(w, "#r2"); await sleep(30); ok(/second piece/.test(text(w)) && !/\+10|\+5/.test(text(w)), "round 2 asks for a second piece and promises no points"); ok(w.document.querySelector('.type[data-t="fence"]').disabled, "a resting type still rests in round 2");
  click(w, '.type[data-t="space"]'); await sleep(30); ok(w.__readAudit.D().id !== a, "a different piece"); w.__readAudit.finish(); await sleep(30); const R = get(w, "ellis_reading"); ok(R.days[D].id === a && R.days[D2].stage === "done" && /Today's reading is done/.test(text(w)) && !w.document.getElementById("r2"), "both pieces saved"); ok(!errors.length, "no errors: " + errors.join(" | ")); w.close();
  const n = await open("reading/index.html?k=ellis", { ellis_reading: R }, N); ok(/What do you want to read today/.test(text(n.w)) && !/Invalid/.test(text(n.w)), "Dec 28: one piece"); n.w.close(); }
server.close();

// ---------- the hub: his page, his game locks and the parents' page ----------
{ const NOW = Date.parse(D + "T15:30:00-08:00"); class Fixed extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const any = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : k === "length" ? 0 : k === Symbol.iterator ? function* () {} : k === "contains" ? () => false : any(), set: () => true, apply: () => any() });
  const view = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] }, store = {}, others = {}, other = s => others[s] || (others[s] = { innerHTML: "", style: {}, querySelectorAll: () => [] });
  const ctx = { console, Intl, URL, TextEncoder, crypto, Date: Fixed, setTimeout: () => 0, setInterval: () => 0, clearTimeout() {}, clearInterval() {}, addEventListener() {}, removeEventListener() {}, scrollTo() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), BroadcastChannel: class { postMessage() {} close() {} }, fetch: async () => any(), navigator: { language: "en", userAgent: "" }, history: { replaceState() {} }, location: { hash: "", search: "", pathname: "/", href: "http://x/" },
    localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } }, document: { querySelector: s => s === "#view" ? view : s.startsWith("#gl") ? other(s) : any(), querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, createElement: any, body: any(), documentElement: any(), hidden: false, visibilityState: "visible" } };
  ctx.window = ctx.self = ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(read("shared/day.js"), ctx); vm.runInContext(read("shared/amcday.js"), ctx); vm.runInContext(read("shared/physday.js"), ctx); vm.runInContext(read("i18n.js").replace(/^export /gm, "").replace(/^const STR/m, "var STR"), ctx);
  vm.runInContext(`(function () { const createClient = () => ({ auth: { getSession: async () => ({ data: {} }), onAuthStateChange() {} }, from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }) }), rpc: async () => ({ data: [] }) }), Pix = { parse: () => null, svg: () => "" };\n${read("app.js").replace(/^import .*$/gm, "")}\n;window.X = { S, viewGlance, glWork, sprintCardHtml, grammarCardHtml, readingCardHtml, grammarGateOk, amcGateOk }; })()`, ctx, { filename: "app.js" });
  const { X } = ctx, S = X.S, t = h => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), K = { id: "ellis" }, T0 = NOW - 7200e3;
  const g = (first, at) => ({ done: true, first, q: Array(10).fill({}), right: {}, t0: at, at: new Date(at + 300e3).toISOString(), secs: 300 }), rd = at => ({ id: "a", type: "space", stage: "done", first: 5, ans: {}, t0: at, at: new Date(at + 400e3).toISOString(), secs: 400 });
  const put = (amc, gram, rdg) => Object.assign(S, { user: { email: "p@example.com" }, me: { role: "parent" }, kids: [{ id: "eric", name: "Eric", weekly_goal: 600 }, { id: "ellis", name: "Ellis", weekly_goal: 500 }], app_time: [["ellis", D, "amc", 3000], ["ellis", D, "grammar", 600], ["ellis", D, "reading", 800]].map(([kid, date, app, secs]) => ({ kid, date, app, secs })), app_saves: [{ kid: "ellis", app: "amc", data: { ellis_amc_progress: amc } }], grammar: [{ kid: "ellis", data: { ellis_grammar: { days: gram } } }], reading: [{ kid: "ellis", data: { ellis_reading: { days: rdg } } }], mock: [] });
  const s1 = { ...set, start: T0, used: 600e3, score: 9, of: 10 };
  put({ events: [], sprint: { [D]: s1 }, plan: {} }, { [D]: g(9, T0) }, {}); ok(/AMC topic, round 1 of 2/.test(t(X.sprintCardHtml(K))) && /Grammar Gym, round 2 of 2/.test(t(X.grammarCardHtml(K))) && !/\+10/.test(t(X.grammarCardHtml(K))) && /Daily Reading, round 1 of 2/.test(t(X.readingCardHtml(K))), "his page: each card names the round he is on");
  put({ events: [], sprint: { [D]: s1 }, plan: { [D]: plan } }, { [D]: g(9, T0) }, { [D]: rd(T0) }); ok(/contest set, round 2 of 2/.test(t(X.sprintCardHtml(K))) && /Daily Reading, round 2 of 2/.test(t(X.readingCardHtml(K))) && !/\+10/.test(t(X.readingCardHtml(K))), "round 1 done: the cards ask for round 2");
  X.viewGlance(); let e = t(view.innerHTML); e = e.slice(e.indexOf("Ellis")); ok(/50 \/ 120 min AMC/.test(e) && /AMC contest set, round 1 9 of 10/.test(e) && /AMC contest set, round 2 Not yet/.test(e) && /Grammar, round 2 Not yet/.test(e), "parents see both rounds and 120 minutes");
  put({ events: [], sprint: { [D]: s1, [D2]: { ...s1, start: T0 + 3600e3, score: 7 } }, plan: { [D]: plan, [D2]: plan } }, { [D]: g(9, T0), [D2]: g(8, T0 + 4000e3) }, { [D]: rd(T0), [D2]: rd(T0 + 5000e3) }); X.viewGlance(); e = t(view.innerHTML); e = e.slice(e.indexOf("Ellis"));
  ok(/round 2 7 of 10/.test(e) && /Grammar, round 2 8 of 10/.test(e) && !/undefined|NaN|Invalid/.test(e), "both rounds done"); const W = X.glWork("ellis", D); ok(["Contest set", "Contest set 2"].every(l => W.amc.some(r => r.label === l)) && ["Grammar", "Grammar 2", "Reading", "Reading 2"].every(l => W.other.some(r => r.label === l)), "the timeline draws both");
  ok(/done!/.test(X.sprintCardHtml(K)) && /done!/.test(X.grammarCardHtml(K)) && /done!/.test(X.readingCardHtml(K)), "his page: all done"); ok(!/round \d of/.test(X.sprintCardHtml({ id: "eric" }) + X.grammarCardHtml({ id: "eric" }) + X.readingCardHtml({ id: "eric" })), "Eric's page is unchanged");
  await X.amcGateOk({ id: "fencing" }, "ellis"); ok(JSON.parse(store.fh_amc_today).need === 7200 && /PD_AMC_MIN=60\*\(fhDouble\('ellis'\)\?2:1\)/.test(read("fencing/index.html")), "Piste Duel opens after 120 AMC minutes today");
  ok(ctx.fhDouble("ellis", D) && !ctx.fhDouble("ellis", N) && !ctx.fhDouble("ellis", "2026-12-26") && !ctx.fhDouble("eric", D) && !ctx.fhDouble("jonah", D), "only Ellis, only Dec 27"); }
console.log(bad ? `\n${bad} failed` : "\nall double-day checks passed"); process.exit(bad ? 1 : 0);
