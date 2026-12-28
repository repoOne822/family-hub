// Realm of Forces after Bobby's Dec 28, 2026 ask ("completed and too easy ... better logics and more difficult questions"). Run: node tests/realm.mjs  (needs playwright)
// 1. Every new problem kind: right by its own checker, no repeated choices, clean numbers, no answer in its clues.
// 2. In a real browser with a made-up finished save: nothing of the old game is lost; bosses need N right answers whatever the gear and end at the 3rd miss;
//    a miss shows a clue and never the answer; nothing is asked twice; missed ideas have to be mended; new regions pay no points, the old checkpoints still do.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
const rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");

// ---------- 1. the problems ----------
{ const w = { Math, Date }; w.window = w; vm.createContext(w); for (const f of ["physics/lessons.js", "quest/gen.js", "quest/deep.js"]) vm.runInContext(rd(f), w);
  const X = w.QDEEP, { check } = w.QGEN, junk = /NaN|undefined|Infinity|\d\.\d{5,}|null/, wrong = [], few = []; let kinds = 0, draws = 0;
  const say = (t, why, q) => wrong.push(`${t}: ${why} | ${String(q.q).slice(0, 90)}`);
  for (const sk of X.skills) for (const k of X.SK[sk].kinds) { kinds++; const met = new Set();
    for (let i = 0; i < 500; i++) { draws++; const q = X.make(sk, 1 + i % 3, k.t); met.add(q.sig); const all = [q.q, q.why, String(q.fig || "").replace(/(\d\.\d\d)\d+/g, "$1"), ...(q.c || []), ...(q.steps || []), ...(q.plan || [])].join(" ");
      if (junk.test(all)) say(q.t, "junk", q); if (!q.plan || !q.plan.length) say(q.t, "no clue", q);
      if (q.type === "mc") { if (new Set(q.c).size !== q.c.length || !(q.a >= 0 && q.a < q.c.length) || !q.why) say(q.t, "choices", q); }
      else { if (!check(q, String(q.ans), q.unit).ok) say(q.t, "its own answer is refused", q); if (check(q, String(q.ans * 2 + 1), q.unit).ok) say(q.t, "a wrong answer is taken", q); if (q.units && !q.units.includes(q.unit)) say(q.t, "unit missing", q);
        const a = String(q.ans); if (!q.q.includes(a) && a.length > 1 && !["100", "1000", "3600", "60", "10"].includes(a) && q.plan.some(p => new RegExp(`(^|[^\\d.])${a.replace(".", "\\.")}([^\\d.]|$)`).test(p.replace(/,/g, "")))) say(q.t, "the clue holds the answer", q);
        for (const v of [q.ans * 2, q.ans / 2, q.ans * 1000]) { const h = X.why(q, v, true) || ""; if (a.length > 1 && !["100", "1000", "3600", "60", "10"].includes(a) && !q.q.includes(a) && new RegExp(`(^|[^\\d.])${a.replace(".", "\\.")}([^\\d.]|$)`).test(h)) say(q.t, "the hint holds the answer", q); } } }
    if (met.size < 9) few.push(`${sk}:${k.t} ${met.size}`); }
  ok(!wrong.length, `${kinds} kinds, ${draws} problems: all pass${wrong.length ? "\n   " + [...new Set(wrong)].slice(0, 12).join("\n   ") : ""}`); ok(kinds >= 90, "at least 90 kinds"); ok(!few.length, "every kind has at least 9 different problems " + few.join(", "));
  // 6 m/s = 21.6 km/h counts, unless the question names the unit it wants
  const u = (q, v, unit) => X.same(Object.assign({ type: "num", q: "How fast?" }, q), v, unit); ok(u({ ans: 6, unit: "m/s" }, 21.6, "km/h") && u({ ans: 90, unit: "s" }, 1.5, "min") && !u({ ans: 6, unit: "m/s" }, 6, "km/h") && !u({ ans: 6, unit: "m/s" }, 6, "m") && !u({ q: "How many METERS?", ans: 1500, unit: "m" }, 1.5, "km"), "an equal answer in another unit counts, unless one unit is asked for");
  ok(X.make("weigh", 1, "bag").q && !/\b[Aa] (8|11|18)\b/.test(Array.from({ length: 400 }, () => X.make("fric", 2, "byweight").q + X.make("cons", 2, "bottom").q).join(" ")), "an 8 kg, an 18 kg");
  const S = new Set(w.PHY_LESSONS.map(l => l.id)); ok(X.skills.every(s => S.has(X.SK[s].lesson)), "every new skill belongs to a Physics lesson");
  // the weekly exam reads the same log: a new entry has to name a real lesson
  const src = rd("exam/exam.js"); ok(/"phy:" \+ \(x\.l \|\| x\.k\)/.test(src), "the weekly exam counts a new problem for its lesson"); }

// ---------- 2. the game ----------
const { chromium } = await import("playwright");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => { const u = new URL(req.url, "http://x");
  if (u.pathname === "/__hub") { res.writeHead(200, { "content-type": "text/html" }); return res.end(`<!doctype html><script>window.paid=[];window.fhAward=(a,r,p)=>paid.push([a,r,p])</script><iframe id="f" src="/quest/index.html?${u.searchParams.get("q")}" style="width:1180px;height:1500px;border:0"></iframe>`); }
  const p = path.join(ROOT, decodeURIComponent(u.pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res); });
await new Promise(r => server.listen(0, r)); const base = `http://127.0.0.1:${server.address().port}`;
const SHOTS = process.env.REALM_SHOTS; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const item = (slot, stats) => ({ id: slot + "1", slot, name: "Test " + slot, base: "Test", rarity: 3, ilvl: 24, stats });
const T0 = Date.parse("2026-12-28T22:00:00Z");
const oldSave = () => ({ v: 1, hero: { cls: "vanguard", name: "Tester", lvl: 9, xp: 50, gold: 10000, sp: 0, skills: { might: 4, vit: 2, focus: 2, insight: 0, mastery: 0 }, equip: { weapon: item("weapon", { dmg: 60, crit: 12 }), helm: item("helm", { hp: 70 }), armor: item("armor", { arm: 90 }), boots: item("boots", { arm: 60 }), amulet: item("amulet", { mp: 40 }), ring: item("ring", { crit: 20 }) }, bag: [], potions: 5 },
  acts: Object.fromEntries(["a1", "a2", "a3", "a4", "a5"].map(a => [a, { floor: 5, max: 5, cleared: true, bossBest: 100, bossWins: 1 }])), mastery: { forces: [1, 1, 0, 0], "g:wave": [1, 0, 1] }, lvl: { forces: 2, "g:wave": 3 }, cp: { a1: { passed: "2026-12-23", pct: 100 } },
  log: Array.from({ length: 40 }, (_, i) => ({ ts: T0 - 864e5 * 5 + i * 6e4, d: "2026-12-23", k: i % 2 ? "g:wave" : "forces", ok: i % 4 !== 0, secs: 14, q: "Old question " + i, a: "1", r: "2" })), baseline: { date: "2026-11-23", skills: {}, items: [], pct: 70, score: 50, secs: 900 }, daily: { date: "2026-12-23", secs: 700 }, settings: { limit: 0, sound: false }, stats: { q: 177, ok: 127, kills: 66, deaths: 0 } });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
async function open(save, q = "k=eric") {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 1520 }, timezoneId: "America/Los_Angeles", reducedMotion: SHOTS ? "no-preference" : "reduce" }), page = await ctx.newPage(), errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.clock.install({ time: new Date(T0) });
  await page.addInitScript(s => { window.__QTEST = 1; if (s && !localStorage.getItem("eric_quest_save")) localStorage.setItem("eric_quest_save", s); }, save ? JSON.stringify(save) : null);
  await page.goto(`${base}/__hub?q=${encodeURIComponent(q)}`); const f = page.frame({ url: /quest\/index/ }); await f.waitForFunction(() => window.__quest);
  const run = ms => page.clock.runFor(ms), ev = (fn, a) => f.evaluate(fn, a), text = () => ev(() => document.getElementById("app").innerText), click = s => ev(x => { const b = document.querySelector(x); if (!b) throw new Error("no " + x); if (b.disabled) throw new Error("disabled " + x); b.click(); }, s), has = s => ev(x => !!document.querySelector(x), s);
  const shot = async n => { if (SHOTS) { await run(400); await page.screenshot({ path: path.join(SHOTS, n + ".jpg"), type: "jpeg", quality: 45 }); } };
  const paid = () => page.evaluate(() => window.paid), saved = () => ev(() => JSON.parse(localStorage.getItem("eric_quest_save")));
  // get to an open question: strike, read the scroll if there is one, wait
  const strike = async (x = "strike") => { await click(`[data-x=${x}]`); if (await has("#rd")) { await run(8600); await click("#rd"); } await run(10600); return ev(() => { const q = __quest.q(); return JSON.parse(JSON.stringify(q)); }); };
  // give a right or wrong answer to the open question (never by reading the page: the test holds the key)
  const give = async right => { await ev(r => { const q = __quest.q(); if (q.type === "mc") { const b = [...document.querySelectorAll("[data-c]")].find(b => !b.disabled && (+b.dataset.c === q.a) === r); return b.click(); }
      const v = document.querySelector("#ans"); v.value = r ? (q.kind === "frac" ? `${q.ans.n}/${q.ans.d}` : String(q.ans)) : (q.kind === "frac" ? "7/1" : String(q.ans * 2 + 1)); const u = document.querySelector("#unit"); if (u) u.value = q.unit; document.querySelector("#sub").click(); }, right); await run(300); };
  const next = async () => { await run(4200); await click("#cont"); await run(2600); };
  return { page, ctx, f, run, ev, text, click, has, shot, paid, saved, strike, give, next, errors, close: async () => { ok(!errors.length, "no page errors " + errors.slice(0, 3).join(" | ")); await ctx.close(); } };
}
const keyIn = (t, q) => { if (q.type === "mc") return false; const a = String(q.ans); return a.length > 1 && !(q.q || "").includes(a) && new RegExp(`(^|[^\\d.])${a.replace(".", "\\.")}([^\\d.]|$)`).test(t.replace(/,/g, "")); };
const parts = [], part = f => parts.push(f().catch(e => ok(false, "stopped: " + (e.stack || e)))); // the parts don't share anything, so they run side by side

// the old save
part(async () => { const o = oldSave(), x = await open(o); ok(/Seal Breaks/.test(await x.text()), "a finished game opens the new story once"); await x.shot("1-seal"); await x.click("#go"); await x.run(500);
  const s = await x.saved(); ok(JSON.stringify(s.hero) === JSON.stringify(o.hero) && JSON.stringify(s.log) === JSON.stringify(o.log) && JSON.stringify(s.cp) === JSON.stringify(o.cp) && ["a1", "a2", "a3", "a4", "a5"].every(a => JSON.stringify(s.acts[a]) === JSON.stringify(o.acts[a])) && s.stats.q === 177, "hero, gear, gold, log, bosses and checkpoints are all still there");
  await x.ev(() => __quest.waypoints()); const t = await x.text(); ok(await x.ev(() => !document.querySelector("[data-a=a6]").disabled && document.querySelector("[data-a=a7]").disabled && document.querySelector("#rift").disabled), "the first new region is open; the next one and the Rift wait"); ok(/Beyond the Seal/.test(t), "waypoints show the new part first"); await x.shot("2-waypoints");
  await x.ev(() => __quest.town()); ok(!/Seal Breaks/.test(await x.text()), "the story shows only once"); await x.shot("3-town"); await x.ev(() => __quest.codex()); await x.shot("4-codex"); await x.close(); });

// a brand-new hero still starts with the Sage's Trial, and an unfinished game doesn't get the new regions
part(async () => { const x = await open(null); ok(/Choose your hero/.test(await x.text()), "a new game starts at hero choice"); await x.click("[data-c=ranger]"); ok(/Sage's Trial/.test(await x.text()), "then the Trial"); await x.click("#go");
  for (let i = 0; i < 40 && !/Trial complete/.test(await x.text()); i++) await x.click("#skip"); ok(/Trial complete/.test(await x.text()), "the Trial can be finished"); await x.click("#go"); ok(!/Seal Breaks/.test(await x.text()), "no Seal story yet"); await x.close(); });

// a normal fight: wait, miss, clue without the answer, second try, block
part(async () => { const x = await open(Object.assign(oldSave(), { deep: { intro: true, since: "2026-12-28" } })); await x.ev(() => __quest.startRun(__quest.D.acts[5], 3)); await x.run(300); ok(await x.ev(() => __quest.RUN().map.need === 3), "deep floors 3 and 4 need 3 monsters"); await x.shot("5-dungeon");
  await x.ev(() => __quest.fight("fight")); await x.click("[data-x=strike]"); ok(await x.has("#rd") && await x.ev(() => document.querySelector("#rd").disabled), "a new skill starts with its scroll"); await x.run(8600); await x.shot("6-scroll"); await x.click("#rd"); await x.run(5000);
  ok(await x.ev(() => [...document.querySelectorAll("[data-c], #sub")].every(b => b.disabled)), "answers are shut while he reads"); await x.run(5600); ok(await x.ev(() => [...document.querySelectorAll("[data-c], #sub")].some(b => !b.disabled)), "and open after 10 s"); await x.shot("7-question");
  let q = await x.ev(() => JSON.parse(JSON.stringify(__quest.q()))), hp = await x.ev(() => __quest.F().hp); await x.give(false); let t = await x.text(); ok(/Not yet/.test(t) && !keyIn(t, q) && !(q.type === "mc" && t.includes(q.c[q.a]) && q.c[q.a].length > 6), "a miss shows a clue, not the answer"); await x.shot("8-clue");
  let s = await x.saved(); ok(s.log.at(-1).ok === false && s.log.at(-1).k.startsWith("x:") && s.log.at(-1).l && s.log.at(-1).t, "the miss is logged with its kind and lesson"); await x.next(); ok(/Second try/.test(await x.text()), "then a second try"); await x.give(true); await x.shot("9-fixed"); await x.next(); s = await x.saved();
  ok(s.log.at(-1).ok === false && s.log.at(-1).f2 === 1 && s.log.length === 41, "a fixed miss stays a miss in the log, with the fix beside it"); const hp2 = await x.ev(() => __quest.F() && __quest.F().hp); ok(Math.abs(hp - hp2 - hp / 3 / 2) < 1, "a second try lands half a blow");
  ok(!(s.deep.cracks || []).length, "no crack when he fixes it himself"); await x.close(); });

// miss both tries → a crack; the boss waits until it is mended
part(async () => { const x = await open(Object.assign(oldSave(), { deep: { intro: true, since: "2026-12-28" } })); await x.ev(() => { __quest.P.acts.a6 = { floor: 5, max: 5, cleared: false, bossBest: null, bossWins: 0 }; __quest.startRun(__quest.D.acts[5], 4); __quest.fight("fight"); }); await x.run(300);
  await x.strike(); await x.give(false); await x.next(); await x.give(false); const t = await x.text(), q = await x.ev(() => JSON.parse(JSON.stringify(__quest.q()))); ok(/Not this time/.test(t) && !keyIn(t, q), "a second miss doesn't show the answer either"); await x.next(); ok((await x.saved()).deep.cracks.length === 1, "and leaves one crack");
  await x.ev(() => { __quest.RUN().floor = 5; __quest.RUN().map = null; }); await x.ev(() => __quest.startRun(__quest.D.acts[5], 5)); await x.run(200); await x.ev(() => __quest.RUN().map && (__quest.RUN().map = null)); await x.ev(() => __quest.startMend("a6")); await x.run(300); ok(/Mending cracks/.test(await x.text()), "mending starts"); await x.shot("10-mend");
  const m = await x.strike(); ok(m.t === q.t && m.sig !== q.sig, "with a new problem of the same kind"); await x.give(true); await x.next(); ok((await x.saved()).deep.cracks.length === 0 && /All cracks are closed/.test(await x.text()), "one right answer closes it"); await x.close(); });

// bosses: number of right answers never depends on gear; third miss ends it; points only where they were
const bossRun = async (x, act, plan) => { await x.ev(i => { const a = __quest.D.acts[i]; __quest.P.acts[a.id] = __quest.P.acts[a.id] || { floor: 5, max: 5, cleared: false, bossBest: null, bossWins: 0 }; __quest.startRun(a, 5); __quest.fight("boss"); __quest.RUN().hp = 1e6; }, act); await x.run(300);
  let right = 0, miss = 0, qs = []; for (const r of plan) { if (!(await x.has("[data-x=strike]"))) break; const q = await x.strike(qs.length % 3 === 1 && await x.ev(() => !document.querySelector("[data-x=skill]").disabled) ? "skill" : "strike"); qs.push(q); await x.give(r); r ? right++ : miss++; if (!r) { const t = await x.text(); if (keyIn(t, q)) ok(false, "boss miss shows the answer: " + q.t); } await x.next(); await x.ev(() => { if (__quest.RUN()) __quest.RUN().hp = 1e6; }); }
  return { right, miss, qs, t: await x.text() }; };
part(async () => { const all = n => Array(n).fill(true), x = await open(Object.assign(oldSave(), { deep: { intro: true, since: "2026-12-28" } }));
  let r = await bossRun(x, 5, all(14)); ok(r.right === 10 && /is defeated/.test(r.t), `the first new boss takes 10 right answers, legendary gear and all (${r.right})`); await x.shot("11-bosswin"); ok(new Set(r.qs.map(q => q.key)).size >= 4, "and asks about every skill of its region"); ok((await x.paid()).length === 0, "a new region pays no points");
  ok(await x.ev(() => __quest.actOpen(__quest.D.acts[6])), "the next region opens"); await x.ev(() => __quest.waypoints()); ok(await x.ev(() => !document.querySelector("#rift").disabled), "and so does the Rift");
  r = await bossRun(x, 6, [true, false, true, false, true, false, true]); ok(r.miss === 3 && r.qs.length === 6 && /throws you out/.test(r.t), "the third miss ends a boss fight at once"); await x.shot("12-bosslost"); let s = await x.saved(); ok(!s.acts.a7.cleared && s.deep.cracks.length >= 1 && s.deep.cracks.every(c => c.act === "a7"), "the boss still stands and the missed ideas are cracks");
  await x.ev(() => __quest.startRun(__quest.D.acts[6], 5)); await x.ev(() => { __quest.RUN().map = null; }); 
  r = await bossRun(x, 10, all(16)); ok(r.right === 12, `the last boss takes 12 (${r.right})`); ok((await x.paid()).length === 0, "still no points");
  r = await bossRun(x, 2, all(12)); ok(r.right === 8, `an old boss takes 8 now (${r.right})`); const p = await x.paid(); ok(JSON.stringify(p) === JSON.stringify([["quest", "cp:a3", 30], ["quest", "cp10:a3", 5]]), "an old checkpoint he had not passed still pays 30 and 5, once " + JSON.stringify(p));
  r = await bossRun(x, 2, all(12)); ok((await x.paid()).length === 2, "never twice"); r = await bossRun(x, 0, all(12)); ok((await x.paid()).length === 2, "nor for the one he had passed before"); await x.close(); });

// closing the page on an open problem doesn't make it go away; time running out keeps the gold
part(async () => { const s0 = Object.assign(oldSave(), { deep: { intro: true, since: "2026-12-28" } }), x = await open(s0);
  await x.ev(() => { __quest.P.acts.a6 = { floor: 5, max: 5, cleared: false, bossBest: null, bossWins: 0 }; __quest.startRun(__quest.D.acts[5], 5); __quest.fight("boss"); }); await x.run(300); await x.strike(); let s = await x.saved(); ok(s.deep.open && s.deep.open.boss && !s.deep.cracks.length, "an open boss problem is remembered"); await x.close();
  const y = await open(s); s = await y.saved(); ok(s.deep.cracks.length === 1 && !s.deep.open && s.log.length === 40, "a reload in a boss fight leaves a crack, and invents no answer");
  await y.ev(() => { __quest.startRun(__quest.D.acts[5], 1); __quest.fight("fight"); }); await y.run(300); await y.strike(); s = await y.saved(); await y.close(); const z = await open(s); s = await z.saved(); ok(s.deep.left === 1 && s.deep.cracks.length === 1, "in a normal fight it is only counted for parents");
  await z.ev(() => { __quest.startRun(__quest.D.acts[5], 1); __quest.RUN().gold = 77; __quest.P.settings.limit = 1; __quest.P.daily = { date: "2026-12-28", secs: 999 }; __quest.startMend("a6"); }); s = await z.saved(); ok(s.hero.gold === 10077, "when time is up he keeps the gold he found " + s.hero.gold); await z.close(); });

// nothing is asked twice, over many draws and a reload
part(async () => { const x = await open(Object.assign(oldSave(), { deep: { intro: true, since: "2026-12-28" } })); const r = await x.ev(() => { const seen = new Set(); let twice = 0, none = 0, n = 0; for (const a of __quest.D.acts) for (const p of ["normal", "hard"]) for (let i = 0; i < 60; i++) { const q = __quest.makeQ(a, 1, p); if (!q) { none++; continue; } n++; const k = q.deep ? q.sig : q.q; if (seen.has(k)) twice++; seen.add(k); } return { twice, none, n, seen: __quest.P.deep.seen.length }; });
  ok(r.twice === 0 && r.none === 0 && r.n === 1320, `1,320 questions in all regions, none twice ${JSON.stringify(r)}`); await x.close(); });

// the Rift, a rune-locked chest, and the parents' corner
part(async () => { const s0 = oldSave(); s0.acts.a6 = { floor: 5, max: 5, cleared: true, bossBest: 100, bossWins: 1 }; s0.deep = { intro: true, since: "2026-12-28" }; const x = await open(s0); await x.ev(() => { __quest.startRift(); __quest.RUN().hp = 1e6; }); await x.run(300); ok(/Depth 1/i.test(await x.text()), "the Rift starts at depth 1"); await x.shot("13-rift");
  for (let i = 0; i < 12 && !/Depth 2/i.test(await x.text()); i++) { if (await x.has("#on")) { ok(!(await x.has("#boss")), "a won depth goes on"); await x.click("#on"); await x.run(300); break; } await x.strike(); await x.give(true); await x.next(); } ok(/depth 2/i.test(await x.text()), "then depth 2"); ok((await x.saved()).deep.rift.best === 1 && (await x.paid()).length === 0, "best depth is kept, no points");
  await x.ev(() => __quest.startRun(__quest.D.acts[5], 1)); await x.run(300); await x.ev(() => __quest.runeChest()); await x.run(10800); ok(await x.has("[data-c]"), "a chest shows a worked solution"); await x.shot("14-chest"); const n = (await x.saved()).log.length;
  await x.ev(() => { const b = [...document.querySelectorAll(".mc [data-c]")]; b[0].click(); }); await x.run(500); ok((await x.saved()).log.length === n + 1 && await x.has("#pc"), "one try, logged"); await x.close();
  const y = await open(await x_saved(s0), "k=eric&p=1"); ok(/Beyond the Seal/.test(await y.text()) && /pay no points/.test(await y.text()), "parents see the new part and that it pays nothing"); await y.shot("15-parent"); await y.close(); });
async function x_saved(s) { return Object.assign({}, s, { log: s.log.concat({ ts: T0, d: "2026-12-28", k: "x:graph", t: "graph:x", lv: 1, l: "kinematics", ok: true, secs: 60, q: "q", a: "1", r: "1" }), mastery: Object.assign({ "x:graph": [1] }, s.mastery) }); }

await Promise.all(parts);
await browser.close(); server.close(); console.log(bad ? `${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
