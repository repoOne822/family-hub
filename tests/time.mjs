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

// 2. the tracker on a page with an app frame, with a clock we move by hand
const dom = new JSDOM(`<div id="fs"><iframe></iframe></div>`, { url: "https://hub.test/", pretendToBeVisual: true }), W = dom.window;
let now = Date.parse("2026-12-28T18:00:00Z"), hidden = false, fail = false; const calls = [], timers = [];
class FakeDate extends Date { static now() { return now; } }
let focus = true, mine = true; W.document.hasFocus = () => focus;
Object.defineProperty(W.document, "hidden", { get: () => hidden, configurable: true });
const sb = { rpc: (n, p) => { calls.push({ n, p }); return Promise.resolve(fail ? { error: { message: "offline" } } : {}); } };
const make = new Function("window", "document", "localStorage", "Date", "sb", "S", "isKid", "preview", "idlePoke", "idleSetApp", "errHook", "setInterval", "clearInterval", "setTimeout", "BroadcastChannel", "IDLE", "stillMe", code + "; return { appTimeTrack, spanPend, spanRetry };");
const chans = []; class BC { constructor() { chans.push(this); } postMessage(d) { chans.filter(c => c !== this && !c.off).forEach(c => c.onmessage({ data: d })); } close() { this.off = true; } }
const T = make(W, W.document, W.localStorage, FakeDate, sb, { kids: [{ id: "kidx" }] }, () => true, false, () => {}, () => {}, () => {}, (f, ms) => { const t = { f, ms, next: now + ms }; timers.push(t); return t; }, t => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); }, () => {}, BC, { app: "hub" }, () => mine);
const go = async secs => { for (const end = now + secs * 1000; now < end;) { now += 1000; for (const t of [...timers]) if (now >= t.next) { t.next += t.ms; t.f(); } await null; } await new Promise(r => setTimeout(r, 0)); };
const fs1 = W.document.getElementById("fs"), fr = fs1.querySelector("iframe").contentWindow, tap = w => w.dispatchEvent(new w.Event("click"));
const sent = app => total(calls.filter(c => c.n === "log_app_spans" && c.p.p_app === app).flatMap(c => c.p.p_spans)), flush = async () => { await W.fhFlushTime(); };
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
{ const o = W.document.createElement("div"); W.document.body.append(o); o.innerHTML = "<iframe></iframe>"; const f2 = o.querySelector("iframe").contentWindow; tap(fr); await flush(); const s1 = sent("amc"); const keep = W.fhFlushTime, stop2 = T.appTimeTrack("kidx", { id: "reading" }, o);
  for (let i = 0; i < 5; i++) { await go(60); f2.dispatchEvent(new f2.Event("click")); } await flush(); ok(sent("reading") === 300 && sent("amc") - s1 === 0, `working in the second window: 300 s there (${sent("reading")}), 0 in the first (${sent("amc") - s1})`); stop2(); W.fhFlushTime = keep; }
{ const s1 = sent("amc"), o = W.document.createElement("div"); W.document.body.append(o); o.innerHTML = "<iframe></iframe>"; const keep = W.fhFlushTime; tap(fr); await flush(); const s2 = sent("amc"), b2 = sent("reading"); await go(130); await flush(); const stop3 = T.appTimeTrack("kidx", { id: "reading" }, o); await go(130); tap(fr); await keep(); const s3 = sent("amc"); focus = false; // a second window is only uncovered and covered again, never touched
  for (let i = 0; i < 5; i++) { await go(60); hidden = true; W.document.dispatchEvent(new W.Event("visibilitychange")); hidden = false; W.document.dispatchEvent(new W.Event("visibilitychange")); tap(fr); } await flush(); await keep(); focus = true; ok(sent("amc") - s3 === 300 && sent("reading") === b2, `a window that is only uncovered counts nothing and doesn't cut the work (${sent("amc") - s3} of 300 s, ${sent("reading") - b2} there)`); stop3(); W.fhFlushTime = keep; }
{ let free; const real = sb.rpc; sb.rpc = () => new Promise(r => { free = r; }); await go(30); tap(fr); const a1 = W.fhFlushTime(); await go(1); let done = false; tap(fr); const a2 = W.fhFlushTime().then(() => { done = true; }); await new Promise(r => setTimeout(r, 5)); ok(!done, "asking again while a save is on its way waits for it"); sb.rpc = real; free({}); await a1; await a2; ok(done, "and then carries on"); }
{ await flush(); const c0 = calls.length, w0 = T.spanPend().length; mine = false; await go(20); tap(fr); await go(20); tap(fr); await flush(); ok(calls.length === c0 && T.spanPend().length > w0, "another account signed in: his time isn't sent under that name, it waits"); mine = true; await flush(); ok(calls.length === c0 + 1 && !T.spanPend().length, "and goes in when he is back"); }
stop(); await new Promise(r => setTimeout(r, 0)); ok(!timers.length && W.fhFlushTime === null, "closing the app stops everything");

// 3. the database side of the same rule is in the repo, and nothing writes the old way
{ const m = fs.readdirSync(path.join(ROOT, "supabase/migrations")).filter(f => /accurate_time/.test(f)).map(f => fs.readFileSync(path.join(ROOT, "supabase/migrations", f), "utf8")).join("\n");
  ok(/function private\.work_time/.test(m) && /function private\.answer_spans/.test(m) && /function public\.log_app_spans/.test(m), "migration file holds the counting functions"); ok(!/rpc\("log_app_time"/.test(src), "app.js no longer sends bare seconds"); }
console.log(bad ? `\n${bad} failed` : "\nAll time checks passed"); process.exit(bad ? 1 : 0);
