// How work time is counted (Bobby, Dec 25 2026). Run: node tests/time.mjs (needs jsdom)
import fs from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
let bad = 0; const ok = (c, m) => { if (c) console.log(`✓ ${m}`); else { bad++; console.log(`✗ ${m}`); } };
const a = src.indexOf("/*SPANCLOCK*/"), b = src.indexOf("const APP_NAMES"), code = src.slice(a, b);
ok(a > 0 && b > a, "found the clock in app.js");
const total = l => l.reduce((n, [s, e]) => n + (e - s) / 1000, 0);

// 1. the stretch rule
const spanClock = new Function(code.slice(0, code.indexOf("/*/SPANCLOCK*/")) + "; return spanClock;")();
{ const c = spanClock(); [0, 60e3, 170e3].forEach(t => c.touch(t)); ok(total(c.take()) === 170, "touches up to 2 minutes apart count in full"); c.touch(200e3); ok(total(c.take()) === 30, "and carry on after a save, nothing twice"); }
{ const c = spanClock(); c.touch(0); c.touch(30e3); c.touch(30e3 + 121e3); c.touch(161e3); ok(total(c.take()) === 40, "a longer untouched gap doesn't count"); }
{ const c = spanClock(); c.touch(0); c.touch(10e3); c.end(50e3); ok(total(c.take()) === 50, "leaving the page ends the stretch then"); c.touch(500e3); c.end(900e3); ok(total(c.take()) === 0, "but not after a long untouched wait"); }
{ const c = spanClock(); c.touch(0); c.touch(20e3); c.cut(); c.touch(60e3); c.touch(70e3); ok(total(c.take()) === 30, "work in another window ends this window's stretch"); }

// 1b. where the page is (Bobby, Dec 29: "Yes, fix the clock")
const frontClock = new Function(code.slice(0, code.indexOf("/*/SPANCLOCK*/")) + "; return frontClock;")(), str = l => l.map(([s, e, k]) => `${k}${(e - s) / 1000}`).join(" ");
{ const c = frontClock(), run = (k, from, to) => { for (let t = from; t <= to; t += 500) c.at(k, t); };
  run("f", 0, 30e3); run("w", 30500, 40e3); run("f", 40500, 50e3); const x = c.take(50e3); ok(str(x) === "f30.5 w10 f9.5", "10 s in another window is noted as time off the page: " + str(x));
  run("f", 50500, 60e3); run("h", 60500, 61500); run("f", 62e3, 70e3); const y = c.take(70e3); ok(str(y) === "f20", "a slip of under 2 s isn't: " + str(y));
  run("h", 70500, 200e3); const z = c.take(200e3); run("h", 200500, 300e3); const z1 = c.take(300e3); run("f", 300500, 310e3); const z2 = c.take(310e3); ok(str(z) === "f0.5" && !z1.length && str(z2) === "h230 f9.5", "a long time away is sent once, when he's back: " + [z, z1, z2].map(str).join(" | "));
  run("f", 310500, 320e3); run("f", 620e3, 630e3); const v = c.take(630e3); ok(str(v) === "f10 h300 f10", "a computer that slept 5 minutes counts as away: " + str(v));
  const c2 = frontClock(), at = (k, t) => c2.at(k, t); at("f", 0); at("w", 5000); at("h", 6500); at("f", 8000); ok(str(c2.take(9000)) === "f5 w1.5 h1.5 f1", "3 s away through two windows is one trip, not two slips");
  c2.at("h", 10000); ok(!c2.take(20000).length || str(c2.take(20000)) === "", "still away: nothing sent twice"); ok(str(c2.take(20000, true)) === "h10", "closing the app sends the trip he's on");
  const all = [...x, ...y, ...z, ...z2, ...v]; ok(all.every((q, i) => !i || q[0] === all[i - 1][1]), "nothing missing or twice between saves"); }

// 2. the tracker on a page with an app frame, with a clock we move by hand
const dom = new JSDOM(`<div id="fs"><iframe></iframe></div>`, { url: "https://hub.test/", pretendToBeVisual: true }), W = dom.window;
let now = Date.parse("2026-12-28T18:00:00Z"), hidden = false, fail = false; const calls = [], timers = [];
class FakeDate extends Date { static now() { return now; } }
let focus = true, focus2 = false, mine = true; W.document.hasFocus = () => focus;
Object.defineProperty(W.document, "hidden", { get: () => hidden, configurable: true });
const sb = { rpc: (n, p) => { calls.push({ n, p }); return Promise.resolve(fail ? { error: { message: "offline" } } : {}); } };
const make = new Function("window", "document", "localStorage", "Date", "sb", "S", "isKid", "preview", "idlePoke", "idleSetApp", "errHook", "setInterval", "clearInterval", "setTimeout", "BroadcastChannel", "IDLE", "stillMe", code + "; return { appTimeTrack, spanPend, spanRetry };");
const chans = []; class BC { constructor() { chans.push(this); } postMessage(d) { chans.filter(c => c !== this && !c.off).forEach(c => c.onmessage({ data: d })); } close() { this.off = true; } }
const doc2 = { get hidden() { return hidden; }, hasFocus: () => focus2, addEventListener: (...a) => W.document.addEventListener(...a), removeEventListener: (...a) => W.document.removeEventListener(...a) }; // a second window: same page, its own focus
const mk = d => make(W, d, W.localStorage, FakeDate, sb, { kids: [{ id: "kidx" }] }, () => true, false, () => {}, () => {}, () => {}, (f, ms) => { const t = { f, ms, next: now + ms }; timers.push(t); return t; }, t => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); }, () => {}, BC, { app: "hub" }, () => mine), T = mk(W.document), T2 = mk(doc2);
const go = async secs => { for (const end = now + secs * 1000; now < end;) { now += 1000; for (const t of [...timers]) if (now >= t.next) { t.next += t.ms; t.f(); } await null; } await new Promise(r => setTimeout(r, 0)); };
const fs1 = W.document.getElementById("fs"), fr = fs1.querySelector("iframe").contentWindow, tap = w => w.dispatchEvent(new w.Event("click"));
const sent = app => total(calls.filter(c => c.n === "log_app_spans" && c.p.p_app === app).flatMap(c => c.p.p_spans.filter(x => x.length === 2))), fronts = app => calls.filter(c => c.n === "log_app_spans" && c.p.p_app === app).flatMap(c => c.p.p_spans.filter(x => x.length === 3)), flush = async () => { await W.fhFlushTime(); };
const stop = T.appTimeTrack("kidx", { id: "amc" }, fs1);
for (let i = 0; i < 10; i++) { await go(100); tap(fr); } await flush();
ok(sent("amc") === 1000, `ten problems of 100 s, tapped only inside the app page: ${sent("amc")} of 1000 s counted`);
ok(calls.every(c => c.p.p_now && c.p.p_spans.every(([s, e]) => e > s)), "every stretch has a real start and end");
ok(calls.reduce((n, c) => n + c.p.p_secs, 0) >= 840, "the old clock still runs beside it for the points check");
fr.dispatchEvent(new fr.Event("scroll")); await go(300); const s0 = sent("amc"); fr.dispatchEvent(new fr.Event("scroll")); await flush(); ok(sent("amc") === s0, "a page that scrolls by itself adds nothing");
{ // the frame's listeners go missing: put back within 5 s, and reported
  const doc = fr.document, h0 = calls.reduce((n, c) => n + (c.p.p_healed || 0), 0); const real = fr.dispatchEvent; let drop = true; fr.dispatchEvent = function (e) { if (e.type === "fhprobe" && drop) { drop = false; return true; } return real.call(fr, e); };
  tap(fr); await go(60); tap(fr); await flush(); ok(calls.reduce((n, c) => n + (c.p.p_healed || 0), 0) === h0 + 1 && doc, "a frame that stops answering is hooked again and counted"); fr.dispatchEvent = real; }
{ const s1 = sent("amc"); tap(fr); await go(30); hidden = true; W.document.dispatchEvent(new W.Event("visibilitychange")); await go(400); hidden = false; W.document.dispatchEvent(new W.Event("visibilitychange")); await go(20); tap(fr); await flush(); ok(sent("amc") - s1 === 50, `page hidden for 400 s: only the 30 s before and 20 s after count (${sent("amc") - s1})`); }
{ const s1 = sent("amc"); fail = true; await go(40); tap(fr); await flush(); await flush(); ok(T.spanPend().length >= 1, "a save that fails is kept"); const c0 = calls.length; await go(5400); ok(calls.length - c0 <= 92, `an hour and a half offline sends one call a minute, not a pile (${calls.length - c0})`); fail = false; await go(65); await flush(); await go(1); ok(T.spanPend().length === 0 && sent("amc") > s1, "and goes again with the next save"); }
{ const o = W.document.createElement("div"); W.document.body.append(o); o.innerHTML = "<iframe></iframe>"; const f2 = o.querySelector("iframe").contentWindow; tap(fr); await flush(); const s1 = sent("amc"); const keep = W.fhFlushTime, stop2 = T2.appTimeTrack("kidx", { id: "reading" }, o);
  focus = false; focus2 = true; for (let i = 0; i < 5; i++) { await go(60); f2.dispatchEvent(new f2.Event("click")); } await flush(); ok(sent("reading") === 300 && sent("amc") - s1 === 0, `working in the second window: 300 s there (${sent("reading")}), 0 in the first (${sent("amc") - s1})`); stop2(); W.fhFlushTime = keep; focus = true; focus2 = false; await go(1); }
{ const s1 = sent("amc"), o = W.document.createElement("div"); W.document.body.append(o); o.innerHTML = "<iframe></iframe>"; const keep = W.fhFlushTime; tap(fr); await flush(); const s2 = sent("amc"), b2 = sent("reading"); await go(130); await flush(); const stop3 = T2.appTimeTrack("kidx", { id: "reading" }, o); await go(130); tap(fr); await keep(); const s3 = sent("amc"), b3 = sent("reading"); // a second window is only uncovered and covered again, never touched
  for (let i = 0; i < 5; i++) { await go(60); hidden = true; W.document.dispatchEvent(new W.Event("visibilitychange")); hidden = false; W.document.dispatchEvent(new W.Event("visibilitychange")); tap(fr); } await flush(); await keep(); ok(sent("amc") - s3 === 300 && sent("reading") === b3 && b3 - b2 <= 3, `a window that is only uncovered counts nothing and doesn't cut the work (${sent("amc") - s3} of 300 s, ${sent("reading") - b3} there)`); stop3(); W.fhFlushTime = keep; }
{ // he goes to another window for 40 s in the middle of a problem, then to a search tab for 25 s
  tap(fr); await flush(); const s1 = sent("amc"), n0 = fronts("amc").length; await go(20); focus = false; W.dispatchEvent(new W.Event("blur")); await go(40); focus = true; W.dispatchEvent(new W.Event("focus")); await go(30); hidden = true; W.document.dispatchEvent(new W.Event("visibilitychange")); await go(25); hidden = false; W.document.dispatchEvent(new W.Event("visibilitychange")); await go(10); tap(fr); await flush();
  const f = fronts("amc").slice(n0), off = k => total(f.filter(x => x[2] === k)); ok(sent("amc") - s1 === 60, `40 s in another window and 25 s on another tab stop the clock (${sent("amc") - s1} of 125 s counted)`); ok(off("w") === 40 && off("h") === 25 && off("f") === 60, `and both trips are sent for the chart (${off("w")} s and ${off("h")} s)`); }
{ // he leaves right after a click, 20 times (Alt+Tab, copy)
  tap(fr); await flush(); const s1 = sent("amc"), n0 = fronts("amc").length; for (let i = 0; i < 20; i++) { await go(20); tap(fr); focus = false; W.dispatchEvent(new W.Event("blur")); await go(5); focus = true; W.dispatchEvent(new W.Event("focus")); } tap(fr); await flush();
  ok(sent("amc") - s1 === 400 && total(fronts("amc").slice(n0).filter(x => x[2] === "w")) === 100, `twenty 5 s trips right after a click all come off (${sent("amc") - s1} of 500 s counted)`);
  const s2 = sent("amc"); focus = false; W.dispatchEvent(new W.Event("blur")); for (let i = 0; i < 6; i++) { await go(10); fr.dispatchEvent(new fr.Event("wheel")); } focus = true; W.dispatchEvent(new W.Event("focus")); await flush(); ok(sent("amc") === s2, "scrolling it from behind another window adds nothing"); }
{ // the computer sleeps 10 minutes, then he reads for a minute before the first tap
  tap(fr); await go(10); await flush(); const s1 = sent("amc"); now += 600e3; timers.forEach(t => { t.next = now + t.ms; }); await go(60); tap(fr); await flush(); ok(sent("amc") - s1 >= 68 && sent("amc") - s1 <= 71, `the 10 s before a sleep and the minute he reads after it count, the sleep doesn't (${sent("amc") - s1} s)`); }
{ // nobody touches the page for an hour: nothing is sent
  await flush(); await go(300); await flush(); const c0 = calls.length, p0 = T.spanPend().length; await go(3600); ok(calls.length === c0 && T.spanPend().length === p0, `an untouched page sends nothing (${calls.length - c0} calls in an hour)`); }
{ // break cover
  const o = W.document.createElement("div"); o.className = "coachov on"; tap(fr); await flush(); const n0 = fronts("amc").length; fs1.append(o); await go(60); o.classList.remove("on"); await go(5); tap(fr); await flush(); const w = total(fronts("amc").slice(n0).filter(x => x[2] === "w")); ok(w >= 58 && w <= 60, `the break cover isn't work (${w} s off)`); o.remove(); }
{ // a browser that never says it has focus
  const o = W.document.createElement("div"); W.document.body.append(o); o.innerHTML = "<iframe></iframe>"; const f3 = o.querySelector("iframe").contentWindow, keep = W.fhFlushTime, kt = W.fhTouch, st = T2.appTimeTrack("kidx", { id: "chem" }, o); for (let i = 0; i < 10; i++) { await go(20); f3.dispatchEvent(new f3.Event("click")); } await flush(); ok(sent("chem") === 200, `then his taps still count (${sent("chem")} of 200 s)`); hidden = true; W.document.dispatchEvent(new W.Event("visibilitychange")); await go(30); st(); hidden = false; W.document.dispatchEvent(new W.Event("visibilitychange")); await go(1); ok(total(fronts("chem").filter(x => x[2] === "h")) === 30, "and an app closed while it's hidden still sends that trip"); W.fhFlushTime = keep; W.fhTouch = kt; }
{ // a page that never finishes loading, and one that only reports its own taps
  const o = W.document.createElement("div"); W.document.body.append(o); o.innerHTML = "<iframe></iframe>"; const el = o.querySelector("iframe"), blank = el.contentWindow, o2 = W.document.createElement("iframe"); W.document.body.append(o2); const f2 = o2.contentWindow; Object.defineProperty(f2.document, "readyState", { get: () => "interactive" });
  let cur = blank; Object.defineProperty(el, "contentWindow", { get: () => cur }); await flush(); const keep = W.fhFlushTime, kt = W.fhTouch, st = T.appTimeTrack("kidx", { id: "grammar" }, o); cur = f2; await go(6); // the empty frame turned into the app page, but its "load" never comes
  for (let i = 0; i < 3; i++) { await go(60); f2.dispatchEvent(new f2.Event("click")); } await flush(); const g1 = sent("grammar"); ok(g1 === 186, `clicks are heard on a page that never says it finished loading (${g1} of 186 s)`);
  for (let i = 0; i < 3; i++) { await go(100); W.fhTouch(); } await flush(); ok(sent("grammar") - g1 === 300, "a page's own report of a tap counts too"); st(); ok(W.fhTouch === null, "and stops with the app"); W.fhFlushTime = keep; W.fhTouch = kt; }
{ let free; const real = sb.rpc; sb.rpc = () => new Promise(r => { free = r; }); await go(30); tap(fr); const a1 = W.fhFlushTime(); await go(1); let done = false; tap(fr); const a2 = W.fhFlushTime().then(() => { done = true; }); await new Promise(r => setTimeout(r, 5)); ok(!done, "asking again while a save is on its way waits for it"); sb.rpc = real; free({}); await a1; await a2; ok(done, "and then carries on"); }
{ await flush(); const c0 = calls.length, w0 = T.spanPend().length; mine = false; await go(20); tap(fr); await go(20); tap(fr); await flush(); ok(calls.length === c0 && T.spanPend().length > w0, "another account signed in: his time isn't sent under that name, it waits"); mine = true; await flush(); ok(calls.length === c0 + 1 && !T.spanPend().length, "and goes in when he is back"); }
stop(); await new Promise(r => setTimeout(r, 0)); ok(!timers.length && W.fhFlushTime === null, "closing the app stops everything");

{ // every app page has the tap reporter, and it reaches the hub page around it
  const d = new JSDOM("<iframe></iframe>", { runScripts: "outside-only" }), f = d.window.document.querySelector("iframe").contentWindow; let n = 0; d.window.fhTouch = () => n++;
  const code2 = fs.readFileSync(path.join(ROOT, "shared/day.js"), "utf8"); new Function("window", "localStorage", "document", code2.slice(code2.lastIndexOf("(function (w)")))(f); f.dispatchEvent(new f.Event("click")); f.dispatchEvent(new f.Event("keydown")); f.dispatchEvent(new f.Event("scroll")); ok(n === 2, `an app page tells the hub about a click and a key, not about scrolling by itself (${n})`); d.window.fhTouch = null; f.dispatchEvent(new f.Event("click")); ok(n === 2, "and is quiet when the hub isn't listening"); }

// 3. the database side of the same rule is in the repo, and nothing writes the old way
{ const m = fs.readdirSync(path.join(ROOT, "supabase/migrations")).filter(f => /accurate_time|clock_stops/.test(f)).map(f => fs.readFileSync(path.join(ROOT, "supabase/migrations", f), "utf8")).join("\n");
  ok(/function private\.work_time/.test(m) && /function private\.answer_spans/.test(m) && /function public\.log_app_spans/.test(m), "migration file holds the counting functions"); ok(!/rpc\("log_app_time"/.test(src), "app.js no longer sends bare seconds"); }
console.log(bad ? `\n${bad} failed` : "\nAll time checks passed"); process.exit(bad ? 1 : 0);
