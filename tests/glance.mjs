// The parents' page, At a glance (Bobby, Dec 26 2026 "a bit too flashy. have the most information I inquire the most"). Run: node tests/glance.mjs
// The whole app.js runs here with a stand-in for the browser and made-up data.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
process.env.TZ = "America/Los_Angeles";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
const at = (d, t) => Date.parse(`${d}T${t}:00-08:00`), D = "2026-12-28", NOW = at(D, "15:00");
class Fixed extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const any = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : k === "length" ? 0 : k === Symbol.iterator ? function* () {} : k === "contains" ? () => false : any(), set: () => true, apply: () => any() });
const view = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] }, others = {}, other = s => others[s] || (others[s] = { innerHTML: "", style: {}, querySelectorAll: () => [] }), store = {};
const ctx = { console, Intl, URL, TextEncoder, crypto, Date: Fixed, setTimeout: () => 0, setInterval: () => 0, clearTimeout() {}, clearInterval() {}, addEventListener() {}, removeEventListener() {}, scrollTo() {}, matchMedia: () => ({ matches: false, addEventListener() {} }),
  BroadcastChannel: class { postMessage() {} close() {} }, fetch: async () => any(), navigator: { language: "en", userAgent: "" }, history: { replaceState() {} }, location: { hash: "", search: "", pathname: "/", href: "http://x/" },
  localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
  document: { querySelector: s => s === "#view" ? view : s.startsWith("#gl") ? other(s) : any(), querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, createElement: any, body: any(), documentElement: any(), hidden: false, visibilityState: "visible" } };
ctx.window = ctx.self = ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(read("shared/day.js"), ctx); vm.runInContext(read("shared/amcday.js"), ctx); vm.runInContext(read("shared/physday.js"), ctx); vm.runInContext(read("i18n.js").replace(/^export /gm, "").replace(/^const STR/m, "var STR"), ctx);
vm.runInContext(`(function () { const createClient = () => ({ auth: { getSession: async () => ({ data: {} }), onAuthStateChange() {} }, from: t => window.table(t), rpc: async () => ({ data: [] }) }), Pix = { parse: () => null, svg: () => "" };\n${read("app.js").replace(/^import .*$/gm, "")}\n;window.X = { S, viewGlance, glWork, parentHome, loadAll, lang: l => { lang = l; }, GL_FULL, AMC_GATE, AMC_FOR_APP }; })()`, ctx, { filename: "app.js" });
const { X } = ctx, S = X.S, SECRET = "my private journal words";
const answers = (from, n, m, right) => Array.from({ length: n }, (_, i) => ({ ts: from + (i + 1) * 60e3, s: 60, ok: i < right, m, t: "logic", id: `${m}${from}${i}` }));
const fill = () => Object.assign(S, { user: { email: "parent@example.com" }, kids: [{ id: "eric", name: "Eric", weekly_goal: 600, journal_required: true, journal_min_words: 200 }, { id: "ellis", name: "Ellis", weekly_goal: 500, journal_required: true, journal_min_words: 200 }, { id: "jonah", name: "Jonah", weekly_goal: 300 }],
  app_time: [["eric", D, "amc", 3000], ["eric", D, "grammar", 300], ["eric", "2026-12-27", "amc", 5400], ["eric", "2026-12-22", "amc", 21000], ["ellis", D, "amc", 600]].map(([kid, date, app, secs]) => ({ kid, date, app, secs })),
  app_saves: [{ kid: "eric", app: "amc", data: { eric_amc_progress: { events: [...answers(at(D, "10:00"), 10, "daily", 7), ...answers(at(D, "13:00"), 5, "gym", 2)] } } }],
  journal: [{ id: "j", kid: "eric", date: D, words: 230, body: SECRET, created_at: new Date(at(D, "09:30")).toISOString(), process: { active_min: 12 } }],
  grammar: [], reading: [], mock: [], checkins: [], point_ledger: [], redemptions: [], integrity_flags: [], fencing_classes: [], app_idle: [["10:02", 480], ["11:00", 600]].map(([t, secs]) => ({ kid: "eric", date: D, app: "amc", kind: "idle", started_at: new Date(at(D, t)).toISOString(), secs })), screen_devices: [], chore_cards: [{ id: "c", kid: "eric", title: "🧺 Laundry", lines: [{ en: "Folded" }], active: true, sort: 1 }],
  behavior_rules: [{ kid: "eric", code: "chore_pass", kind: "reward", label: "Chore passed", points: 10, active: true, sort: 1 }] });
const text = h => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), clock = ms => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
fill(); X.viewGlance(); const html = view.innerHTML, t = text(html), eric = t.slice(t.indexOf("Eric"), t.indexOf("Ellis")), ellis = t.slice(t.indexOf("Ellis"), t.indexOf("Jonah"));
const order = ["Time today", "Today's work", "AMC 8 contest", "AMC minutes, last 7 days", "Tonight", "Log a behavior or chore", "Screen history"].map(x => eric.indexOf(x));
ok(order.every((x, i) => x >= 0 && (!i || x > order[i - 1])), "time first, then today's work, AMC 8, the 7 days; the rest below");
ok(/55m worked/.test(eric) && /50 \/ 90 min AMC/.test(eric) && /40 min to go, points goal met/.test(eric), "Eric's time comes from app_time, against his own goals");
ok(/Open but not used, not counted 10m/.test(eric), "waiting time leaves out the minutes in which he answered");
ok(/Journal writing, not in the total 12m/.test(eric), "journal minutes show, and don't change the total");
ok(/10m worked/.test(ellis) && /10 \/ 60 min AMC/.test(ellis) && !/Eric/.test(ellis), "Ellis's card has his numbers only");
const W = X.glWork("eric", D), row = l => [...W.amc, ...W.other].find(r => r.label === l), span = r => r.spans.map(s => `${clock(s[0])}-${clock(s[1])}`).join(",");
ok(span(row("Daily exam")) === "10:00 AM-10:10 AM" && row("Daily exam").res === "7 of 10" && span(row("Practice")) === "1:00 PM-1:05 PM" && span(row("Journal")) === "9:18 AM-9:30 AM", "the timeline shows when he worked and how each part went");
ok(/First work 9:18 AM, last 1:05 PM/.test(eric), "first and last work time");
ok(/Journal 230 words, 12 min ✓ Done/.test(eric) && /Grammar Not yet/.test(eric) && /Chores you checked None yet/.test(eric), "today's work: done, not yet, chores checked");
ok(!html.includes(SECRET), "the journal's text never shows");
ok(!/\p{Extended_Pictographic}/u.test(html), "no emoji");
ok(/class="old"/.test(html) && /class="met"/.test(html), "days on the old clock are gray, days that met the goal are darker");
ok(X.GL_FULL.eric === X.AMC_GATE.eric.min && X.GL_FULL.ellis === X.AMC_FOR_APP.ellis.fencing, "the full AMC goals are the ones that open their games");
ok(X.parentHome() === "glance", "the hub opens on this page for parents");
ok([...html.matchAll(/<button[^>]*id="(gl\w+)"/g)].map(m => m[1]).every(id => typeof other("#" + id).onclick === "function"), "the page's own buttons all do something");
X.lang("zh"); X.viewGlance(); { const z = text(view.innerHTML); ok(/今天的时间/.test(z) && /50 \/ 90 分钟/.test(z) && !/Time today|worked|Not yet/.test(z), "Chinese"); } X.lang("en");
for (const k of Object.keys(S)) if (Array.isArray(S[k]) && k !== "kids") S[k] = []; X.viewGlance(); ok(/Nothing logged yet today/.test(text(view.innerHTML)) && !/undefined|NaN|Invalid Date/.test(view.innerHTML), "a day with nothing in it");
{ // the database gives 1,000 rows at most per request
  ctx.window.table = t => { let rows = t === "point_ledger" ? Array.from({ length: 1132 }, (_, i) => ({ id: i, kid: "eric", date: D, points: 1, source: "app" })) : t === "app_idle" ? Array.from({ length: 1040 }, (_, i) => ({ id: i })) : [], a = 0, b = 999;
    const q = new Proxy({}, { get: (_, k) => k === "then" ? (f, g) => Promise.resolve({ data: rows.slice(a, Math.min(b + 1, a + 1000)), error: null }).then(f, g) : k === "range" ? (x, y) => { a = x; b = y; return q; } : () => q }); return q; };
  const base = ctx.window.table; let seen = null; ctx.window.table = t => { if (t === "journal_replies") seen = [S.kids.map(k => k.id).join(), S.point_ledger.length].join("/"); return t === "kids" ? { select: async () => ({ data: [{ id: "jonah", sort: 2 }, { id: "eric", sort: 0 }, { id: "ellis", sort: 1 }] }) } : base(t); };
  await X.loadAll(); ok(seen === "eric,ellis,jonah/1132", "a page opened while the data loads sees the boys in order and all the points");
  ok(S.point_ledger.length === 1132 && new Set(S.point_ledger.map(r => r.id)).size === 1132 && S.app_idle.length === 1040, "all point records load, past the first 1,000"); }
// 👀 weekly watched checks (Dec 27, "Both"): the card opens the next one, shows the finished ones, and a check is never shown as a practice test
{ const c = (test, day, state, x = {}) => ({ test, day, minutes: 20, topics: ["factors", "counting"], state, score: null, total: null, by_topic: null, away_n: null, away_s: 0, ...x }), res = { score: 7, total: 10, by_topic: { factors: { n: 5, r: 4 }, counting: { n: 5, r: 3 } }, away_n: 1, away_s: 90 };
  const show = row => { fill(); S.sealed = row ? [{ kid: "ellis", passed: [], ...row }] : []; X.viewGlance(); const h = view.innerHTML, a = h.indexOf("Next watched check"); return { h, t: text(h) }; };
  let v = show({ open: false, checks: [c("c1", "2026-12-31", "closed"), c("c2", "2027-01-07", "closed")] });
  ok(/Next watched check Dec 31: Factors[^:]*Counting/i.test(v.t) && /I'm beside Ellis: open it/.test(v.t) && /data-sealopen="ellis" data-sealtest="c1"/.test(v.h) && !/Jan 7: Fact/.test(v.t), "the next check shows its day and topics, with one button to open it"); ok(!/New practice test|Open it for Ellis/.test(v.t), "the Dec 27 test taken on paper is no longer offered");
  v = show({ open: true, kind: "check", test: "c1", started_at: new Date(at(D, "14:00")).toISOString(), done: true, fix_done: false, ...res, checks: [c("c1", "2026-12-31", "fix", res), c("c2", "2027-01-07", "closed")] });
  ok(/Watched check Dec 31: Factors[^,]*4\/5, Counting[^,]*3\/5/i.test(v.t) && /7 \/ 10, fixing mistakes/.test(v.t) && /left the page 1 time, 2 min/.test(v.t) && /finish fixing the last one first/.test(v.t) && !/data-sealopen/.test(v.h), "a finished check shows its score by topic; the next one waits for his fixes"); ok(/data-app="sealed\/" data-appkid="ellis" data-appt="c1"/.test(v.h), "every answer is one tap away");
  v = show({ open: true, kind: "check", test: "c2", checks: [c("c1", "2026-12-31", "done", res), c("c2", "2027-01-07", "open")] }); ok(/open, not started/.test(v.t) && /data-sealclose="ellis" data-sealtest="c2"/.test(v.h), "opened but not started: it can be taken back"); show(null); }
console.log(bad ? `\n${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
