// One page, one account (Bobby, Dec 26 2026 "All four"). Run: node tests/account.mjs  (needs the playwright dev dependency)
// Two real tabs of one browser share a sign-in. A stand-in database (below) allows only what the real one allows: a boy saves and earns on his own account.
// 1. A normal pass: saved first, then paid once, to him. 2. The account changes in another tab: his app closes, nothing more is sent, his work stays.
// 3. The change isn't noticed until he passes a checkpoint: his brother is paid nothing, and he gets the points after he signs in again.
// 4. A win of random letters says why it isn't saved.
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { chromium } from "playwright";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const server = http.createServer((req, res) => { let p = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname)); if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html"); if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res); });
await new Promise(r => server.listen(0, r)); const base = `http://127.0.0.1:${server.address().port}`, sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) bad++; }, until = async (f, ms = 12000) => { const t = Date.now(); for (;;) { let v = false; try { v = await f(); } catch (e) {} if (v || Date.now() - t > ms) return v; await sleep(150); } };
const DAY = "2026-12-28", SHIFT = Date.parse(DAY + "T20:00:00Z") - Date.now(), IDS = ["factors", "parity", "bases", "sequences", "ratios", "equations", "venn", "triangles", "polygons", "circles", "volumes", "stats", "counting", "probability"];

// ---------- the stand-in database ----------
const amc = () => ({ cp: Object.fromEntries(IDS.map(id => [id, { passed: "2026-12-10", score: 8, of: 10, tries: [] }])), lessons: Object.fromEntries(IDS.map(id => [id, { read: 3 }])), method: { sumdiff: { done: "2026-12-25", tries: [] } }, events: [],
  sprint: { [DAY]: { start: 1, items: [], ans: {}, view: {}, done: true, fixDone: true, score: 0, of: 0, used: 0 } }, plan: { [DAY]: { kind: "topic", topics: [], ladDone: true, revDone: true, fixDone: true, lad: { items: [], top: 3 }, rev: { items: [] }, fix: {} } } });
const fresh = () => ({ calls: [], ledger: [], saves: Object.fromEntries(["eric", "ellis"].flatMap(k => [[k + "/amc", { data: { [k + "_amc_progress"]: amc() }, updated_at: "2026-12-28T10:00:00Z" }], [k + "/mock", { data: { [k + "_mock"]: { tests: { dec27: { done: true, fixDone: true } } } }, updated_at: "2026-12-28T10:00:00Z" }]])) });
let db = fresh();
function handle(me, op) { // me = the boy signed in
  db.calls.push({ me, ...op });
  if (op.rpc === "award_app_points_to") { const a = op.args; if (a.p_kid !== me) return { data: -2 }; if (db.ledger.some(r => r.kid === me && r.ref === a.p_ref)) return { data: 0 };
    const m = /^cp(10)?:r2:(\w+)$/.exec(a.p_ref), P = (db.saves[me + "/amc"] || {}).data; if (m && !(((P || {})[me + "_amc_progress"] || {}).cp2 || {})[m[2]]?.passed) return { data: -1 };
    db.ledger.push({ kid: me, ref: a.p_ref, points: a.p_points, late: a.p_late }); return { data: a.p_points }; }
  if (op.rpc) return { data: op.rpc === "kid_moods" ? [] : null };
  if (op.table === "app_saves") { if (op.write) { if (op.row.kid !== me) return { error: { message: "row-level security" } }; db.saves[me + "/" + op.row.app] = JSON.parse(JSON.stringify(op.row)); return { data: null }; }
    const rows = Object.entries(db.saves).map(([k, v]) => ({ kid: k.split("/")[0], app: k.split("/")[1], ...v })).filter(r => r.kid === me && Object.entries(op.eq).every(([k, v]) => r[k] === v)); return { data: op.single ? rows[0] || null : rows }; }
  if (op.table === "entries" && op.write) return { error: { message: "Tell it in a sentence with real words.", hint: "win_words" } };
  const rows = { allowed_users: [{ role: "kid", kid_id: me, display_name: me }], kids: [{ id: me, name: me === "eric" ? "Eric" : "Ellis", age: me === "eric" ? "12" : "10", weekly_goal: 500, journal_min_words: 250, theme: "pixel" }],
    journal: [{ id: "j1", kid: me, date: DAY, body: "word ".repeat(300), words: 300, mistakes: 0, created_at: DAY + "T18:00:00Z" }], point_ledger: [{ id: "l1", kid: me, date: DAY, points: 12, source: "journal", ref: "journal:j1", created_at: DAY + "T18:00:00Z" }] }[op.table] || [];
  return op.write ? { data: null } : { data: op.single ? rows[0] || null : rows };
}
// ---------- the page's side of it: one sign-in per browser, kept in localStorage and announced to every tab, like the real library ----------
const initPage = ({ SHIFT }) => {
  const RD = Date, off = () => { try { return +(localStorage.getItem("__off") || 0); } catch (e) { return 0; } }, now = () => RD.now() + SHIFT + off(); window.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } };
  window.__PRWAIT = 0; window.__FIXWAIT = 0; window.__awardLog = []; window.confirm = () => true; window.alert = () => {}; if (window.top !== window) return;
  const KEY = "sb-test-auth-token", me = () => { try { return JSON.parse(localStorage.getItem(KEY)).user.id; } catch (e) { return null; } }, sess = () => me() ? { user: { id: me(), email: me() + "@x" } } : null, cbs = [], bc = new BroadcastChannel("auth");
  bc.onmessage = () => cbs.forEach(f => f("SIGNED_IN", sess()));
  window.__signIn = (id, quiet) => { localStorage.setItem(KEY, JSON.stringify({ user: { id } })); if (!quiet) { cbs.forEach(f => f("SIGNED_IN", sess())); bc.postMessage(1); } };
  const send = op => window.__db(me(), JSON.stringify(op)).then(x => { const r = JSON.parse(x); return { data: r.data === undefined ? null : r.data, error: r.error || null }; });
  const q = table => { const op = { table, eq: {} }, o = new Proxy({}, { get: (_, k) => k === "then" ? (f, g) => send(op).then(f, g) : (...a) => { if (k === "eq") op.eq[a[0]] = a[1]; if (["insert", "upsert", "update", "delete"].includes(k)) { op.write = k; op.row = a[0]; } if (k === "single" || k === "maybeSingle") op.single = true; return o; } }); return o; };
  window.__SB_MOCK = { auth: { storageKey: KEY, getSession: async () => ({ data: { session: sess() } }), onAuthStateChange: f => { cbs.push(f); return { data: { subscription: { unsubscribe() {} } } }; }, signOut: async () => { localStorage.removeItem(KEY); cbs.forEach(f => f("SIGNED_OUT", null)); bc.postMessage(1); return {}; } }, from: q, rpc: (rpc, args) => send({ rpc, args }), functions: { invoke: async () => ({ data: null, error: null }) } };
};
const browser = await chromium.launch(), errors = [];
async function start(who) { const ctx = await browser.newContext(); await ctx.exposeFunction("__db", (me, op) => JSON.stringify(me ? handle(me, JSON.parse(op)) : { error: { message: "not signed in" } }));
  await ctx.route(/supabase-js/, r => r.fulfill({ contentType: "text/javascript", body: "export const createClient=()=>window.__SB_MOCK;" })); await ctx.addInitScript(initPage, { SHIFT });
  const tab = async () => { const p = await ctx.newPage(); p.on("pageerror", e => { if (!/Failed to fetch|NetworkError|AudioContext/i.test(e.message)) errors.push(e.message); }); await p.goto(base + "/index.html"); return p; };
  const a = await tab(); await a.evaluate(w => window.__signIn(w), who); await a.waitForSelector(".kw-layout"); return { ctx, a, tab }; }
async function openAmc(p, kid) { await p.evaluate(k => window.fhOpenApp("amc/", k), kid); const f = await until(() => p.frames().find(x => /\/amc\//.test(x.url()))); await until(() => f.evaluate(() => !!window.__amcT)); return f; }
const pass = f => f.evaluate(async () => { const T = window.__amcT; T.r2Start(T.R2.find(id => !T.cp2Passed(id))); document.getElementById("cpGo").click(); const L = window.__cpList;
  for (let n = 0; n < 10; n++) { localStorage.setItem("__off", +(localStorage.getItem("__off") || 0) + 12000); document.querySelectorAll("[data-j]")[L[n].a].click(); } return document.getElementById("app").textContent.slice(0, 60); });
const paid = (kid, ref) => db.ledger.filter(r => r.kid === kid && r.ref === ref).length, awards = () => db.calls.filter(c => c.rpc === "award_app_points_to");

// ---------- 1. a normal pass ----------
{ const { ctx, a } = await start("eric"); const f = await openAmc(a, "eric"); ok(/10\/10/.test(await pass(f)), "Eric passes round 2 factors");
  await until(() => paid("eric", "cp10:r2:factors")); ok(paid("eric", "cp:r2:factors") === 1 && paid("eric", "cp10:r2:factors") === 1 && db.ledger.every(r => r.kid === "eric"), "paid once, to Eric: " + JSON.stringify(db.ledger));
  const w = db.calls.findIndex(c => c.table === "app_saves" && c.write && c.row.data.eric_amc_progress.cp2?.factors?.passed), p = db.calls.findIndex(c => c.rpc === "award_app_points_to" && c.args.p_ref === "cp:r2:factors"); ok(w >= 0 && w < p, "the pass is saved before it is paid"); ok(!(await a.evaluate(() => localStorage.getItem("fh_award_pend"))), "nothing left waiting");
  // ---------- 2. his brother signs in in another tab ----------
  const b = await ctx.newPage(); await b.goto(base + "/index.html"); await b.waitForSelector(".kw-layout"); ok(await a.locator("#appFs").count() === 1, "the same boy in a second tab changes nothing");
  await b.evaluate(() => window.__signIn("ellis")); await a.waitForSelector(".acctgate"); ok(await a.locator("#appFs").count() === 0, "Eric's app closes when Ellis signs in"); await sleep(300); const n = db.calls.length; await a.bringToFront(); await a.evaluate(() => { window.dispatchEvent(new Event("focus")); document.dispatchEvent(new Event("visibilitychange")); window.fhAward("amc", "day:2026-12-28", 10, "x"); }); await sleep(2500);
  ok(!db.calls.slice(n).some(c => c.me === "ellis" && (c.rpc === "award_app_points_to" || c.rpc === "log_app_spans" || c.rpc === "log_idle" || (c.write && c.table === "app_saves"))), "after that his page sends nothing to Ellis's account");
  ok(!db.calls.some(c => c.me === "ellis" && c.args && JSON.stringify(c.args).includes("factors")) && !db.ledger.some(r => r.kid === "ellis"), "Ellis got none of it");
  ok(await a.evaluate(() => !!JSON.parse(localStorage.getItem("eric_amc_progress")).cp2.factors.passed), "Eric's work is still on the laptop"); const t = await a.locator(".acctgate").innerText(); ok(/This page was Eric's/.test(t) && /saves the next time Eric signs in/.test(t), "it says what happened: " + t.replace(/\s+/g, " ").slice(0, 170));
  if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await a.screenshot({ path: process.env.SHOTS + "/acct.png" }); }
  await a.locator(".acctgate [data-x]").click(); await a.waitForSelector(".kw-layout"); ok(await a.locator(".acctgate").count() === 0 && /Ellis/.test(await a.locator("#root").innerText()), "one tap opens Ellis's page"); await ctx.close(); }

// ---------- 3. a change nobody noticed ----------
db = fresh(); { const { ctx, a, tab } = await start("eric"); const f = await openAmc(a, "eric"); await a.evaluate(() => window.__signIn("ellis", true)); const got = () => JSON.stringify(db.ledger.filter(r => /^cp/.test(r.ref))); await pass(f).catch(() => {}); /* the app closes under it */ await a.waitForSelector(".acctgate"); await sleep(1500);
  ok(!awards().some(c => c.me === "ellis") && got() === "[]", "a pass after an unnoticed change pays nobody"); ok(!db.calls.some(c => c.me === "ellis" && c.write && c.table === "app_saves"), "and saves nothing under Ellis");
  ok(await a.evaluate(() => JSON.parse(localStorage.getItem("fh_award_pend")).filter(r => r.kid === "eric" && /^cp/.test(r.ref)).length === 2), "his 40 and 10 wait on the laptop");
  await a.close(); const e = await tab(); await e.evaluate(() => { localStorage.setItem("__off", +(localStorage.getItem("__off") || 0) + 120000); window.__signIn("ellis"); }); await e.waitForSelector(".kw-layout"); const fe = await openAmc(e, "ellis"); await fe.evaluate(() => window.__amcT.save()); await sleep(4000); ok(got() === "[]", "Ellis working on the same laptop doesn't get them"); await e.close();
  const c = await ctx.newPage(); await c.goto(base + "/index.html"); await c.evaluate(() => window.__signIn("eric", true)); await c.reload(); await c.waitForSelector(".kw-layout"); const fc = await openAmc(c, "eric"); await fc.evaluate(() => { window.__amcT.P.mixed.push({ date: "2026-12-28", score: 1, of: 1, secs: 1 }); window.__amcT.save(); });
  await until(() => paid("eric", "cp10:r2:factors")); ok(paid("eric", "cp:r2:factors") === 1 && paid("eric", "cp10:r2:factors") === 1 && db.ledger.filter(r => /factors/.test(r.ref)).every(r => r.kid === "eric" && r.late), "Eric signs in again: his pass is saved and he is paid, once: " + JSON.stringify(db.ledger)); ok(!!db.saves["eric/amc"].data.eric_amc_progress.cp2.factors.passed, "and his save holds the pass"); await ctx.close(); }

// ---------- 4. a win of random letters ----------
db = fresh(); { const { ctx, a } = await start("ellis"); await a.fill("#winIn", "vbhj nmjk hgfv bnmj kjhg nmkj"); await a.evaluate(() => { const f = document.getElementById("winForm"); f.requestSubmit(); f.requestSubmit(); }); await until(async () => /real words/.test(await a.locator("#status").innerText()));
  ok(/at least 5 words about what you did/.test(await a.locator("#status").innerText()), "he is told to use real words"); ok(db.calls.filter(c => c.table === "entries" && c.write).length === 1, "a double tap sends it once"); await ctx.close(); }
ok(!errors.length, "no page errors " + [...new Set(errors)].slice(0, 3).join(" | "));
await browser.close(); server.close(); console.log(bad ? `\n${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
