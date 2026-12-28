// The Dec 27, 2026 audit fixes (Bobby, Dec 28: "All four"). Run: node tests/audit27.mjs (needs the jsdom dev dependency)
// 1. Eric's fix-your-mistakes sentence needs real words: the same rule as his wins (private.win_ok). Ellis's page is as before.
// 2. Reading's written answer records how it went in (typed or in big pieces). Numbers only, and nothing depends on them.
// All sample writing here is invented (this repo is public).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";
import { fhDay } from "./hubday.mjs";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), read = f => fs.readFileSync(path.join(ROOT, f), "utf8"), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0, n = 0; const ok = (c, m) => { n++; if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };

// ---------- the rule itself ----------
const dom = new JSDOM(`<div id="x"></div>`, { runScripts: "outside-only", pretendToBeVisual: true }), w = dom.window; w.__FIXWAIT = 0; w.eval(read("shared/fixit.js"));
const { realWords } = w.FixIt, good = ["I will read the question two times first", "i shuold chekc my work befor i anser", "Next time I will draw a picture and label it", "I forgot to divide by 2 at the end", "下次我会先看清楚题目再算"],
  junk = ["d d d d d d d d", "sdf dsf sd fsd sdf ds sdf", "asdf qwer zxcv asdf qwer zxcv", "i i i i i i i", "jkl; fdjk sldkf jsdlkf jdsk fjd", "word word word word word word", "题题题题题题题题", ""];
ok(good.every(realWords), "real sentences pass, typos and Chinese included"); ok(!junk.some(realWords), "random letters, one word over and over and empty notes don't");
{ const sql = read("supabase/migrations/20261227_wins_real_words.sql").match(/string_to_array\('((?:[^']|'')*)', ' '\)/)[1].replace(/''/g, "'"), js = read("shared/fixit.js").match(/COMMON = new Set\("([^"]*)"/)[1]; ok(sql.length > 1000 && sql === js, "the everyday words are the same list as in the database"); }

// ---------- fix-your-mistakes ----------
const item = { key: "0", q: "2 + 2?", c: ["1", "2", "3", "4", "5"], you: 0, a: 3, hint: "Count up." };
async function toNote(real) { const el = w.document.createElement("div"), store = {}; let done = 0, saves = 0; w.FixIt.run(el, [item], store, { real, save: () => { saves++; }, done: () => { done++; } });
  el.querySelector("[data-r=slip]").click(); await sleep(350); el.querySelector('[data-j="3"]').click();
  return { store, el, isDone: () => done, saves: () => saves, write: t => { const ta = el.querySelector(".fixnote"); ta.value = t; ta.oninput(); el.querySelector("#fixNext").click(); } }; }
{ const f = await toNote(true); f.write("d d d d d d d d"); ok(!f.isDone() && !f.store[0].note && /real words/.test(f.el.querySelector("#fixNeed").textContent), "Eric: random letters come back, and he is told what to write");
  f.write("sdf sdf ds fsd fds dsf"); ok(f.store[0].nbad === 2 && f.store[0].nlast === "sdf sdf ds fsd fds dsf" && !f.isDone(), "each one that came back is counted, for the audit");
  f.write("I will count on my fingers next time"); ok(f.isDone() === 1 && f.store[0].done && f.store[0].note === "I will count on my fingers next time", "a real sentence goes through at once"); }
{ const f = await toNote(false); f.write("d d d d d d d d"); ok(f.isDone() === 1 && f.store[0].note === "d d d d d d d d" && f.store[0].nbad === undefined, "without the rule (Ellis) nothing changed"); }
{ const a = read("amc/index.html"), m = read("mock/mock.js"), s = read("sealed/sealed.js"); ok((a.match(/FixIt\.run\(/g) || []).length === 3 && (a.match(/real: KID === "eric"/g) || []).length === 3, "on in all three places of Eric's AMC app"); ok(/real: KID === "eric"/.test(m) && /=== "eric" && X\.realWords/.test(s), "and in his practice tests and watched checks"); }

// ---------- reading: how the answer went in ----------
const server = http.createServer((q, res) => { const u = new URL(q.url, "http://x"), p = path.join(ROOT, decodeURIComponent(u.pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": p.endsWith(".html") ? "text/html" : "text/javascript" }); let b = fs.readFileSync(p); if (p.endsWith("read.js")) b = String(b).replace('import("../shared/jcheck.js")', "Promise.resolve()"); res.end(b); });
await new Promise(r => server.listen(0, r));
async function atWriting(q = "") { const errs = [], vc = new VirtualConsole(), awards = []; vc.on("jsdomError", e => { if (!/not implemented|Could not load/i.test(e.message)) errs.push(e.message); });
  const d = await JSDOM.fromURL(`http://127.0.0.1:${server.address().port}/reading/index.html?k=ellis${q}`, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc, beforeParse(x) { x.scrollTo = () => {}; x.JCHECK = { check: async () => ({ mistakes: 0, issues: [] }) };
    if (!x.localStorage.getItem("ellis_reading")) x.localStorage.setItem("ellis_reading", JSON.stringify({ days: { [fhDay()]: { id: "ellis-fence-04", type: "x", stage: "write", t0: Date.now(), rs: Date.now(), qi: 5, ans: {}, first: 5, again: [], write: "" } }, read: {} })); } });
  await new Promise(r => d.window.document.readyState === "complete" ? r() : d.window.addEventListener("load", r)); await sleep(100); const x = d.window, $ = i => x.document.getElementById(i), ta = $("w");
  const put = (text, inputType, data) => { ta.value += text; ta.dispatchEvent(new x.InputEvent("input", { inputType, data: data === undefined ? text : data, bubbles: true })); };
  return { x, $, errs, put, keys: t => { for (const c of t) put(c, "insertText"); }, back: () => { ta.value = ta.value.slice(0, -1); ta.dispatchEvent(new x.InputEvent("input", { inputType: "deleteContentBackward", bubbles: true })); },
    paste: t => { const e = new x.Event("paste", { bubbles: true }); e.clipboardData = { getData: () => t }; ta.dispatchEvent(e); put(t, "insertFromPaste", null); }, hand: async () => { $("sub").click(); await sleep(80); }, day: () => JSON.parse(x.localStorage.getItem("ellis_reading")).days[fhDay()] }; }
const GOOD = "At practice I pushed off the wall and held a tight streamline with my arms straight, so there was less drag.";
{ const t = await atWriting(); t.keys(GOOD + "x"); t.back(); await t.hand(); const p = t.day().wproc;
  ok(t.day().stage === "done" && t.day().strong === true && p.typed_ratio === 1 && p.big_inserts === 0 && p.pastes === 0 && p.deletes === 1 && p.events === GOOD.length + 2, "typed key by key: all of it counted as typed, no big piece"); ok(!("wlog" in t.day()) && !t.errs.length, "only the summary is kept " + t.errs.join("|")); t.x.close(); }
{ const t = await atWriting(); t.keys("At practice "); t.paste(GOOD.slice(12)); await t.hand(); const p = t.day().wproc;
  ok(p.pastes === 1 && p.paste_chars === GOOD.length - 12 && p.big_inserts === 1 && p.max_insert === GOOD.length - 12 && p.typed_ratio < 0.2 && p.kinds.insertFromPaste === 1, "pasted: one paste, its length, and little typing"); ok(!JSON.stringify(p).includes("streamline"), "the pasted words themselves are not in the record");
  ok(t.day().strong === true && t.day().stage === "done", "record only: the pasted answer still earns the same +5 and nothing is locked"); t.x.close(); }
{ const t = await atWriting(); t.$("w").value = GOOD; t.$("w").oninput(); await t.hand(); ok(t.day().wproc.none === 1, "text that appears with no typing at all is marked as not seen, not as typed"); t.x.close(); }
{ const src = read("reading/read.js"); ok(/award\(`day:\$\{today\}`, most \? 10 : 5,/.test(src) && /award\(`write:\$\{today\}`, 5,/.test(src) && (src.match(/wproc/g) || []).length === 1, "points don't read the record"); }
server.close(); console.log(bad ? `\n${bad} of ${n} Dec 27 audit checks failed` : `\nAll ${n} Dec 27 audit checks passed`); process.exit(bad ? 1 : 0);
