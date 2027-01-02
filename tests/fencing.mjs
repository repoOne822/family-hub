// Real fencing classes count as work (Bobby, Dec 24 2026 "Count fencing as work"). Run: node tests/fencing.mjs (needs jsdom)
// The code is taken from app.js and run in jsdom with a stand-in for the database.
import fs from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
import { fhDay } from "./hubday.mjs";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), sql = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261225_fencing_classes.sql"), "utf8");
let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
const line = start => { const a = src.indexOf(start); if (a < 0) throw new Error("missing " + start); return src.slice(a, src.indexOf("\n", a)); };
const block = (start, end) => { const a = src.indexOf(start), b = src.indexOf(end, a); if (a < 0 || b < 0) throw new Error("missing " + start); return src.slice(a, b); };
const td = fhDay(), day = n => { const d = new Date(td + "T12:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const w = new JSDOM(`<div id="status"></div><div id="view"></div>`, { runScripts: "outside-only", pretendToBeVisual: true }).window;
w.S = { kids: [{ id: "eric", name: "Eric", weekly_goal: 600 }, { id: "ellis", name: "Ellis", weekly_goal: 500 }, { id: "jonah", name: "Jonah" }],
  app_time: [{ kid: "ellis", date: td, app: "amc", secs: 3000 }, { kid: "ellis", date: td, app: "fencing", secs: 900 }, { kid: "eric", date: td, app: "amc", secs: 6000 }], fencing_classes: [] };
w.calls = [];
w.eval([fs.readFileSync(path.join(ROOT, "shared/day.js"), "utf8"), fs.readFileSync(path.join(ROOT, "shared/amcday.js"), "utf8"), fs.readFileSync(path.join(ROOT, "shared/physday.js"), "utf8"), "const physWeek = () => '', lostWeek = () => '', cometParentHtml = () => '', physToday = () => null, amcWork = () => null, readingOut = () => false;", "window.fhDouble = () => false;", // this test runs on the real date, which can be a double day (tests/double.mjs checks those)
 
  "let lang = 'en', preview = null, kidRole = false; let S = window.S; let lockedRole = false; const isKid = () => kidRole, isLocked = () => lockedRole; const T = () => ({ del: 'Delete', confirm: 'Sure?' });",
  line("const $ = s =>"), line("const esc = s =>"), line("const today = () =>"), line("const addDays = (s, n) =>"), line("const daysAgo = n =>"), line("const fmtDate = s =>"), line("function setStatus("), line("const hm = s =>"), line("const kidName = id =>"), line("const mondayOf = "),
  // stand-ins for parts of the card this test isn't about
  "const KCOL = {}, FACES = [], GRAMMAR_KIDS = [], READING_KIDS = [], MOCK_KIDS = [], CT_KIDS = []; const sealedOf = () => null, sealedTest = () => null, sealedParentHtml = () => '', sealedBind = () => {}; const jToday = () => null, jBad = () => false, weekStars = () => 0, avatarHtml = () => '', appSubjName = (k, a) => a, kwParentHtml = () => '', dealParentHtml = () => '', choreParentHtml = () => '', shParentHtml = () => '', idlePanel = () => ''; const amcRep = l => l, sprintDay = () => null, planDay = () => null, mockSave = () => null, MOCK_TESTS = [];",
  "async function upsert(t, row, c) { calls.push(['upsert', t, row, c]); const o = S.fencing_classes.find(x => x.kid === row.kid && x.date === row.date && x.kind === row.kind); if (o) Object.assign(o, row); else S.fencing_classes.push({ id: 'n' + calls.length, ...row }); }",
  "async function del(t, m) { calls.push(['del', t, m]); S.fencing_classes = S.fencing_classes.filter(x => x.id !== m.id); }",
  "async function refresh() { render(); } function render() { document.querySelector('#view').innerHTML = S.kids.map(k => `<div id=\"g-${k.id}\">${glanceKid(k)}</div><div id=\"t-${k.id}\">${timePanel(k.id)}</div><div id=\"k-${k.id}\">${fcKidHtml(k)}</div>`).join(''); }",
  block("const FC_KIDS = ", "/* ---------------- 👀 AT A GLANCE"), block("const GL_AMC = ", "\nfunction viewGlance"), block("function timePanel(kid) {", "/* ---- 🔀 Game mix"),
  "window.render = render; window.setRole = (k, p) => { kidRole = k; preview = p || null; }; window.setLocked = v => { lockedRole = v; }; window.setLang = l => { lang = l; };"].join("\n"));
const q = s => w.document.querySelector(s), t = s => q(s).textContent.replace(/\s+/g, " "), sleep = () => new Promise(r => setTimeout(r, 20));
const pick = (name, v, ev) => { const el = q("#g-ellis .fcform").elements[name]; el.value = v; el.dispatchEvent(new w.Event(ev || "change", { bubbles: true })); return el; };
const add = async (kind, minutes, date = td) => { const f = q("#g-ellis .fcform"); f.elements.kind.value = kind; f.elements.kind.dispatchEvent(new w.Event("change", { bubbles: true })); const pre = f.elements.minutes.value; f.elements.minutes.value = minutes; f.elements.date.value = date; f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await sleep(); return pre; };
w.render();
const before = { eric: q("#g-eric").innerHTML + q("#t-eric").innerHTML, jonah: q("#g-jonah").innerHTML + q("#t-jonah").innerHTML };
ok(/1h 05m\s*worked\s*50 \/ 60 min\s*AMC/.test(t("#g-ellis")), "no class: his work today is app time only");
ok(q("#g-ellis .fcform") && !q("#g-eric .fcform") && !q("#g-jonah .fcform"), "only Ellis's card has the class form");
ok(!q("#k-ellis").innerHTML, "nothing on his own page before a class is added");
await add("group", 90);
ok(w.calls.length === 1 && JSON.stringify(w.calls[0]) === JSON.stringify(["upsert", "fencing_classes", { kid: "ellis", date: td, kind: "group", minutes: 90 }, "kid,date,kind"]), "a parent adds a 90-minute group class");
await add("private", 30);
ok(/3h 05m\s*worked\s*50 \/ 60 min\s*AMC/.test(t("#g-ellis")) && /Fencing class\s*2h 00m/.test(t("#g-ellis")), "both classes join his work today; AMC minutes don't change");
ok(/🤺 Fencing class.*2h 00m/.test(t("#t-ellis")) && /Total.*3h 05m/.test(t("#t-ellis")), "Time by subject has a class row and the total includes it");
ok(/Fencing counted as work today: 2h 00m/.test(t("#k-ellis")) && /Group class 1h 30m · Private lesson 30m/.test(t("#k-ellis")), "his own page says it counted");
ok(before.eric === q("#g-eric").innerHTML + q("#t-eric").innerHTML && before.jonah === q("#g-jonah").innerHTML + q("#t-jonah").innerHTML, "Eric's and Jonah's cards are the same as before");
const pre = await add("group", 120);
ok(pre === "90" && w.S.fencing_classes.filter(x => x.kind === "group").length === 1 && /2h 00m \(it said 1h 30m before\)/.test(t("#status")), "same type, same day: remembers 90, replaces it, says what it was, never counts twice");
const n = w.calls.length;
await add("group", 5); await add("group", 300); await add("group", 60, day(1)); await add("group", 60, day(-8));
ok(w.calls.length === n && /last 7 days/.test(t("#status")), "too short, too long, tomorrow and 8 days ago are refused");
await add("group", 60, day(-7)); ok(w.calls.length === n + 1, "7 days ago is allowed");
w.setRole(true); await add("group", 60); w.setRole(false, { kid: "ellis" }); await add("group", 60); w.setRole(false);
ok(w.calls.length === n + 1, "a kid sign-in and a parent's preview of his page can't add one");
w.setLocked(true); await add("group", 60); w.setLocked(false); ok(w.calls.length === n + 1, "nor can Kids mode on a parent's device");
{ pick("minutes", "75", "input"); pick("kind", "private"); pick("date", day(-1)); w.render(); const el = q("#g-ellis .fcform").elements;
  ok(el.minutes.value === "75" && el.kind.value === "private" && el.date.value === day(-1), "typed minutes stay when the type changes, and the whole form survives a redraw"); }
ok(!/opacity:0[;"]/.test(q("#g-ellis [data-fcdel]").getAttribute("style")) && /opacity:\.75/.test(q("#g-ellis [data-fcdel]").getAttribute("style")), "the × is visible (the shared style hides it)");
const x = () => q("#g-ellis [data-fcdel]"); const rows = w.S.fencing_classes.length; x().click(); await sleep(); ok(w.S.fencing_classes.length === rows, "removing asks first"); x().click(); await sleep(); ok(w.S.fencing_classes.length === rows - 1, "second tap removes it");
w.setLang("zh"); w.render(); ok(/击剑课/.test(t("#g-ellis")) && /家长添加/.test(t("#t-ellis")), "Chinese labels");
// the database has the same limits, and only parents can write
ok(/minutes between 15 and 240/.test(sql) && /unique \(kid, date, kind\)/.test(sql) && /la_today\(\) - 7/.test(sql) && /new\.date > private\.la_today\(\)/.test(sql), "database: 15 to 240 minutes, once per type and day, today or the last 7 days");
ok(/for all to authenticated\s+using \(private\.is_family\(\) and private\.my_kid\(\) is null\)/.test(sql) && /for select to authenticated using \(kid = private\.my_kid\(\)\)/.test(sql), "database: parents write, he can only read his own");
ok(/enable row level security/.test(sql) && /^create trigger fencing_classes_guard before insert or update/m.test(sql) && /new\.author := coalesce\(auth\.jwt\(\)/.test(sql), "database: row security and the date check are switched on, and it records who entered a class");
ok((src.match(/sb\.from\("fencing_classes"\)\.select/g) || []).length === 2 && /S\.fencing_classes = r\.data/.test(src) && src.includes("${fcKidHtml(k)}"), "both the parents' and his own page load the classes, and his page shows them");
{ w.setLang("en"); w.S.app_time[0].secs = 600; w.S.fencing_classes.splice(0, 99, { id: "z", kid: "ellis", date: td, kind: "group", minutes: 120 }); w.render(); ok(/In progress/.test(t("#g-ellis")) && /10 \/ 60 min\s*AMC/.test(t("#g-ellis")) && !q("#g-ellis .glweek .met"), "a 2-hour class doesn't meet the AMC goal, today or in the 7 days"); }
// class minutes stay out of everything that gives points or opens games
const gates = block("const AMC_GATE = ", "\n// lets a game (e.g. the fencing app");
ok(!/fcSecs|fcRows|fencing_classes/.test(gates) && /eric: \{ apps: \["quest"\], min: 90 \}/.test(gates) && /ellis: \{ fencing: 60 \}/.test(gates), "game locks don't look at class minutes, and their limits are unchanged");
console.log(bad ? `\n${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
