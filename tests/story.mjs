// Jonah's story star (Bobby, Dec 26 2026 "Build all three"): one tap a day, a streak he can see, no new points. Run: node tests/story.mjs
// The whole app.js runs here with a stand-in for the browser and made-up data, 7:45 PM (after his apps have gone to sleep).
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
process.env.TZ = "America/Los_Angeles";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), read0 = f => fs.readFileSync(path.join(ROOT, f), "utf8");
let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
const at = (d, t) => Date.parse(`${d}T${t}:00-08:00`), D = "2026-12-28", NOW = at(D, "19:45");
class Fixed extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const any = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : k === "length" ? 0 : k === Symbol.iterator ? function* () {} : k === "contains" ? () => false : any(), set: () => true, apply: () => any() });
const root = { innerHTML: "" }, status = { textContent: "", classList: { toggle() {}, add() {}, remove() {} }, style: {} }, tap = {};
const view = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] }, others = {}, other = s => others[s] || (others[s] = { innerHTML: "", style: {}, querySelectorAll: () => [] }), store = {};
const ctx = { console, Intl, URL, TextEncoder, crypto, Date: Fixed, setTimeout: () => 0, setInterval: () => 0, clearTimeout() {}, clearInterval() {}, addEventListener() {}, removeEventListener() {}, scrollTo() {}, matchMedia: () => ({ matches: false, addEventListener() {} }),
  BroadcastChannel: class { postMessage() {} close() {} }, fetch: async () => any(), navigator: { language: "en", userAgent: "" }, history: { replaceState() {} }, location: { hash: "", search: "", pathname: "/", href: "http://x/" },
  localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
  document: { querySelector: s => s === "#view" ? view : s === "#root" ? root : s === "#storyTap" ? (/id="storyTap"/.test(root.innerHTML) ? tap : null) : s === "#status" ? status : s.startsWith("#gl") ? other(s) : any(), querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, createElement: any, body: any(), documentElement: any(), hidden: false, visibilityState: "visible" } };
ctx.window = ctx.self = ctx.globalThis = ctx; ctx.any = any; vm.createContext(ctx);
vm.runInContext(read0("shared/day.js"), ctx); vm.runInContext(read0("shared/amcday.js"), ctx); vm.runInContext(read0("shared/physday.js"), ctx); vm.runInContext(read0("i18n.js").replace(/^export /gm, "").replace(/^const STR/m, "var STR"), ctx);
vm.runInContext(`(function () { const any = window.any; const createClient = () => ({ auth: { getSession: async () => ({ data: {} }), onAuthStateChange() {} }, from: t => window.table(t), rpc: (...a) => window.rpc(...a) }), Pix = new Proxy({}, { get: (_, k) => k === "parse" ? () => null : k === "random" || k === "defaultSpec" ? () => ({}) : typeof k === "string" && k === k.toUpperCase() ? any() : () => "" });\n${read0("app.js").replace(/^import .*$/gm, "")}\n;window.X = { S, viewGlance, kidRender, storyRun, setPreview: p => { preview = p; }, lang: l => { lang = l; } }; })()`, ctx, { filename: "app.js" });
const { X } = ctx, S = X.S, text = h => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), tick = () => new Promise(r => setTimeout(r, 20));
const METRICS = ["focus", "play", "readaloud"].map(x => ({ id: "jonah-" + x, kid: "jonah", type: "rate", per_week: 5, kid_max: 1, name: x, kid_label: x })), JONAH = { id: "jonah", name: "Jonah", age: "5", weekly_goal: 300 };
let days = []; const read = () => days.map(date => ({ metric: "jonah-readaloud", kid: "jonah", date, value: 1 })), calls = []; let fail = false;
const fill = (kids = [JONAH]) => Object.assign(S, { user: { email: "x@example.com" }, me: { role: "kid", kid_id: "jonah" }, kids, metrics: METRICS, readings: read() });
ctx.window.rpc = async (name, args) => { calls.push([name, args]); if (name !== "kid_story_tap") return { data: [], error: null }; if (fail) return { data: null, error: { message: "no connection" } }; if (!days.includes(D)) days.push(D); return { data: D, error: null }; };
ctx.window.table = t => { const rows = { kids: [JONAH], metrics: METRICS, readings: read() }[t] || [], q = new Proxy({}, { get: (_, k) => k === "then" ? (f, g) => Promise.resolve({ data: rows, error: null }).then(f, g) : () => q }); return q; };
const card = () => { const h = root.innerHTML, a = h.indexOf('id="storyCard"'); return a < 0 ? "" : h.slice(a, h.indexOf('id="ks-money"', a)); }, stars = () => (card().match(/data-star="1"/g) || []).length;
const show = (list, kids) => { days = [...list]; fill(kids); X.kidRender(); };

show([]); ok(/We read a story!/.test(text(card())) && /light your first star/.test(text(card())) && stars() === 0, "nothing yet: one big button, no scolding");
ok(root.innerHTML.indexOf('id="storyCard"') < root.innerHTML.indexOf("Daily Reading"), "it is the first thing on his page");
show(["2026-12-20", "2026-12-26", "2026-12-27"]); ok(/2 days in a row/.test(text(card())) && /make it 3/.test(text(card())) && stars() === 2, "the run holds until tonight's story");
show(["2026-12-23", "2026-12-24", "2026-12-25"]); ok(!/in a row/.test(text(card())) && /Best: 3 days/.test(text(card())), "a missed day starts over, his best stays");
show(["2026-12-26", "2026-12-27"]); tap.disabled = false; calls.length = 0; tap.onclick({ currentTarget: tap }); tap.onclick({ currentTarget: tap }); await tick();
ok(calls.filter(c => c[0] === "kid_story_tap").length === 1 && !calls.some(c => c[0] === "kid_tapin"), "one tap saves once, and never touches his mood check-in");
ok(/Story done today!/.test(text(card())) && /3 days in a row/.test(text(card())) && stars() === 3 && /id="storyTap" disabled/.test(card()), "then today's star is lit and the button rests until tomorrow");
show(["2026-12-27"]); tap.disabled = false; fail = true; tap.onclick({ currentTarget: tap }); await tick(); fail = false; ok(tap.disabled === false && !/Story done/.test(text(card())), "no connection: not shown as done, and he can tap again");
show([]); X.setPreview({ kid: "jonah", full: { kids: [JONAH] } }); calls.length = 0; tap.disabled = false; tap.onclick({ currentTarget: tap }); await tick(); ok(!calls.length && !days.length, "a parent looking at his page saves nothing"); X.setPreview(null);
X.lang("zh"); show(["2026-12-27", D]); ok(/连续 2 天/.test(text(card())) && !/in a row/.test(text(card())), "Chinese"); X.lang("en");
show([], [{ id: "ellis", name: "Ellis", age: "10", weekly_goal: 500 }]); ok(!card(), "his brothers don't get it");
days = ["2026-12-27", D]; fill([{ id: "eric", name: "Eric", weekly_goal: 600 }, JONAH]); S.me = { role: "parent" }; X.viewGlance(); { const t = text(view.innerHTML), j = t.slice(t.indexOf("Jonah")); ok(/Story together 2 days in a row ✓ Done/.test(j) && !/Story together/.test(t.slice(0, t.indexOf("Jonah"))), "parents see it on Jonah's card, with the streak"); }
const sql = read0("supabase/migrations/20261227_story_tap.sql"); ok(/revoke all on function public\.kid_story_tap\(\) from public, anon/.test(sql) && !/insert into public\.(checkins|point_ledger)|private\.award/.test(sql), "the database function writes his habit only, never points");
console.log(bad ? `\n${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
