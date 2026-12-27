// Honest grading (Bobby, Dec 26 2026 "Tighten the grading"). Run: node tests/grading.mjs (needs the jsdom dev dependency)
// 1. Reading: the +5 needs an answer that addresses the question; otherwise he is told what's missing and can fix it or finish without it.
// 2. Journal: thinking counts only when something specific follows; filler, copied entries and length earn nothing.
// All sample writing here is invented (this repo is public). Good answers are kept only for pieces the boys have already done.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { JSDOM, VirtualConsole } from "jsdom";
import { fhDay } from "./hubday.mjs";
import { journalThink, thinkScore, JT_FROM } from "../shared/jthink.js";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
let bad = 0, n = 0; const ok = (c, m) => { n++; if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };

// ---------- reading: the checker ----------
const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(read("reading/data.js"), ctx); vm.runInContext(read("reading/answers.js"), ctx);
const { READ, READ_ANSWER: RA } = ctx.window, pieces = Object.values(READ).flatMap(b => b.pieces), wr = pieces.filter(p => p.write), S = JSON.parse(read("tests/reading-answers.json"));
{ const no = wr.filter(p => !RA.RUBRIC[p.id]).map(p => p.id); ok(!no.length, `every piece with a written question says what an answer must cover${no.length ? ": missing " + no.join(", ") : ""}`); }
{ const f = []; let c = 0; for (const p of wr) for (const t of S[p.id].good) { c++; if (!RA.check(p, t).ok) f.push(p.id); } ok(c >= 40 && !f.length, `${c} fair answers pass${f.length ? ", but not " + f.join(", ") : ""}`); }
{ const f = []; let c = 0; for (const p of wr) for (const t of S[p.id].bad) { c++; if (RA.check(p, t).ok) f.push(p.id); } ok(c >= 100 && !f.length, `${c} answers that skip, wander off or do half of it don't pass${f.length ? ", but " + f.join(", ") : ""}`); }
ok(wr.every(p => !RA.check(p, p.write.prompt).ok), "copying the question is not an answer");
ok(wr.every(p => !RA.check(p, "word ".repeat(40)).ok), "one word over and over is not an answer");
ok(wr.every(p => RA.check(p, "I had pancakes and then I rode my bike to the park with a friend until it started to rain and we both ran home laughing the whole way").missing.every(m => m[0] && m[1])), "what's missing is named in English and Chinese");
{ const x = RA.check({ id: "new-piece", title: "Volcano islands", paras: ["Magma rises through cracks in the seafloor and hardens into basalt. Eruptions pile up lava until an island breaks the surface."], write: { prompt: "How did the island form?", min_words: 15 } }, "Magma came up through cracks in the seafloor and the lava hardened into basalt until the island was above the water"); ok(x.ok, "a new piece with no list yet still gets a fair check"); }

// ---------- reading: what he sees, and what he earns ----------
const server = http.createServer((q, res) => { const u = new URL(q.url, "http://x"); let p = path.join(ROOT, decodeURIComponent(u.pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": p.endsWith(".html") ? "text/html" : "text/javascript" }); let b = fs.readFileSync(p); if (p.endsWith("read.js")) b = String(b).replace('import("../shared/jcheck.js")', "Promise.resolve()"); res.end(b); }); // the spelling checker is stood in for below
await new Promise(r => server.listen(0, r)); const sleep = ms => new Promise(r => setTimeout(r, ms));
async function atWriting(id, kid) { const errs = [], vc = new VirtualConsole(), awards = []; vc.on("jsdomError", e => { if (!/not implemented|Could not load/i.test(e.message)) errs.push(e.message); });
  const dom = await JSDOM.fromURL(`http://127.0.0.1:${server.address().port}/reading/index.html?k=${kid}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.scrollTo = () => {}; w.JCHECK = { check: async t => ({ mistakes: /\bzzz\b/.test(t) ? 1 : 0, issues: [] }) };
    w.localStorage.setItem(`${kid}_reading`, JSON.stringify({ days: { [fhDay()]: { id, type: "x", stage: "write", t0: Date.now(), rs: Date.now(), qi: 5, ans: {}, first: 5, again: [], write: "" } }, read: {} })); } });
  await new Promise(r => dom.window.document.readyState === "complete" ? r() : dom.window.addEventListener("load", r)); await sleep(100);
  const w = dom.window, $ = i => w.document.getElementById(i); Object.defineProperty(w, "__dummy", { value: 1 });
  const day = () => JSON.parse(w.localStorage.getItem(`${kid}_reading`)).days[fhDay()];
  const type = async t => { $("w").value = t; $("w").oninput(); await sleep(20); };
  return { w, $, day, type, errs, awards, text: () => w.document.body.textContent, close: () => w.close() }; }
const GOOD = "At practice I pushed off the wall and held a tight streamline with my arms straight, so there was less drag.", OFF = "I do not want to do this one so I am just writing down some words until there are enough.";
{ const t = await atWriting("ellis-fence-04", "ellis"); await t.type(OFF); ok(t.$("nob").hidden && !t.$("sub").disabled, "long enough: he can hand it in"); t.$("sub").click(); await sleep(50);
  ok(t.day().stage === "write" && !!t.$("fitMsg") && /doesn't answer the question/.test(t.text()), "an answer that skips the question comes back to him"); ok(t.$("sub").disabled && !t.$("nob").hidden, "he can fix it, or finish without the +5");
  await t.type(GOOD); ok(!t.$("fitMsg") && !t.$("sub").disabled, "the note goes away when he edits"); t.$("sub").click(); await sleep(80);
  ok(t.day().stage === "done" && t.day().wok === true && t.day().strong === true && t.day().wtry === 1, "fixed: done, with the +5, and one retry noted"); ok(!t.errs.length, "no errors " + t.errs.join("|")); t.close(); }
{ const t = await atWriting("ellis-fence-04", "ellis"); await t.type(OFF); t.$("sub").click(); await sleep(50); t.$("nob").click(); await sleep(80); ok(t.day().stage === "done" && t.day().wok === false && !t.day().strong, "finishing without fixing: the reading counts, the +5 doesn't"); t.close(); }
{ const t = await atWriting("ellis-fence-04", "ellis"); await t.type("I pushed off the wall and I went really fast and it was a good day at the big pool."); t.$("sub").click(); await sleep(50); ok(/part of the question/.test(t.text()) && /less drag/.test(t.$("fitMsg").textContent) && !/streamline/i.test(t.$("fitMsg").textContent), "half an answer: he hears which part is missing, not what to write"); t.close(); }
{ const t = await atWriting("ellis-fence-04", "ellis"); await t.type(GOOD + " zzz"); t.$("sub").click(); await sleep(80); ok(t.day().stage === "done" && t.day().wok === true && !t.day().strong, "a spelling mistake still costs only the +5, as before"); t.close(); }
server.close();
{ const src = read("reading/read.js"); ok(/award\(`day:\$\{today\}`, most \? 10 : 5,/.test(src) && /award\(`write:\$\{today\}`, 5,/.test(src), "the points themselves are the same: +10 or +5 for the piece, +5 for the answer"); }

// ---------- journal: thinking and filler ----------
const REAL = "My robot kept tipping over on the ramp. I moved the battery lower because the weight was all at the top. I felt proud when it finally climbed the ramp without falling. I learned that a low center of weight matters more than strong motors. Next time I will test the ramp before I add the arm.";
const FILL = "In today's journal I am going to talk about my day. So yeah it was a day. I woke up and ate breakfast and then I ate lunch. Now I am going to talk about the next part. Yeah it was good because yeah. I will practice more. Good night because I have to go to sleep.";
{ const a = journalThink(REAL), b = journalThink(FILL); ok(a.think >= 4 && !a.padded && !a.signs.length, `real thinking scores ${a.think} of 5 with nothing flagged`); ok(b.think <= 1 && b.padded, `filler scores ${b.think} of 5 and is named`); 
  const c = journalThink((FILL + " ").repeat(3)); ok(c.think === b.think, "three times the length adds nothing"); ok(b.tips.length && b.tips.length === b.tips_zh.length && b.signs.length === b.signs_zh.length, "he is told what would raise it, in both languages"); }
ok(journalThink("I was late because I had to go. I left because I had to go. We stopped because I had to go.").think === 0, "\"because I had to go\" is no reason, however often");
ok(journalThink("I missed the parry because my hand dropped too low. Then again I missed the parry because my hand dropped too low.").parts.why === 1, "the same reason twice counts once");
{ const plain = "We played tag. ", r = "I got better at a lot of things.", s = "I bent my knees more because my coach saw my lunge was too tall."; ok(journalThink(plain, [r, r, r]).think === 0 && journalThink(plain, [s]).think >= 1, "reflection answers count when they say something specific"); }
{ const same = journalThink(REAL + " " + REAL.replace(/robot/g, "machine"), [], { earlier: [REAL + " " + REAL.replace(/robot/g, "machine")] }); ok(same.copied && same.padded, "yesterday's entry handed in again is filler");
  const one = "The ramp was steep and the wheels slipped on it.", rev = journalThink(one + " " + REAL, [], { earlier: [one + " We went home after that and had soup."] }); ok(!rev.copied, "a revision day that copies one part and rewrites it is fine"); }
{ const runon = "I built the bridge with my brother and we used the long sticks because the short ones kept snapping whenever we put the truck on top of the middle part and it bent down almost to the floor. "; const x = journalThink(runon + runon.replace("bridge", "tower") + REAL); ok(!x.padded, "long sentences alone don't turn a thoughtful entry into filler"); }
ok(thinkScore(95, 0) === 60 && thinkScore(95, 1) === 70 && thinkScore(95, 2) === 80 && thinkScore(95, 3) === 95 && thinkScore(65, 1) === 65, "the writing score stops at 60, 70 or 80 until Thinking reaches 3, and is never raised");

// the hub uses it for new entries only, and the database rules didn't move
{ const src = read("app.js"), a = src.indexOf("const JP_WORDS ="), code = src.slice(a, src.indexOf("function jMyWritingHtml", a)), i = src.indexOf("const JREFLECT_MIN"), split = src.slice(i, src.indexOf("function jProcGet", i));
  const make = new Function("journalThink", "JT_FROM", "S", "today", "jEditing", `${split}\n${code}\nreturn jPad;`), run = (day, ed, list = []) => make(journalThink, JT_FROM, { journal: list }, () => day, () => ed)(FILL, { id: "eric" }, 50);
  ok(run("2026-12-28", null).v === 2, "entries from Dec 27 on use the new grading"); ok(run("2026-12-28", { id: "a", date: "2026-12-26" }).v === undefined, "fixing an entry from before keeps its old grading, so past points don't drop");
  const e = { id: "b", kid: "eric", date: "2026-12-28", body: FILL }; ok(!run("2026-12-28", e, [e]).copied, "editing today's entry isn't compared with itself");
  ok(/row\.traits\.craft = row\.quality; row\.quality = thinkScore\(row\.quality, P\.think\)/.test(src) && /5 \+ Math\.round\(row\.quality \* 0\.15\)/.test(src), "the saved score has the limit, the points formula is the same"); }
console.log(bad ? `\n${bad} of ${n} grading checks failed` : `\nAll ${n} grading checks passed`); process.exit(bad ? 1 : 0);
