// Screen history extension: what it sends, what it leaves out, and that nothing gets lost. Runs the real background.js against a
// pretend browser with its own clock, and the real server code on a database in memory (tests/screen-server.mjs).
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import zlib from "node:zlib";
import { standIn, CODE, CODE2 } from "./screen-server.mjs";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), EXT = path.join(ROOT, "screen-extension");
let bad = 0; const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) bad++; };

function browser(db) {
  const b = { now: Date.UTC(2026, 11, 28, 20, 0, 5), store: {}, session: {}, alarms: {}, idle_: "active", since: 0, get idle() { return this.idle_; }, set idle(v) { this.idle_ = v; this.since = this.now - 100e3; }, all: {}, win: null, online: true, timers: [], opened: 0 };
  db.now = () => b.now;
  let busy = 0; const turns = async () => { for (let i = 0; i < 40; i++) { await new Promise((r) => setImmediate(r)); if (busy) i = 0; } };
  const L = {}, on = (n) => ({ addListener: (f) => { L[n] = f; } }), copy = (v) => JSON.parse(JSON.stringify(v));
  class D extends Date { constructor(...a) { super(...(a.length ? a : [b.now])); } static now() { return b.now; } }
  const chrome = {
    storage: { local: { get: async (k) => { const o = {}; for (const x of [].concat(k)) if (x in b.store) o[x] = copy(b.store[x]); await null; return o; }, set: async (o) => { await null; Object.assign(b.store, copy(o)); }, clear: async () => { b.store = {}; } }, session: { get: async () => copy(b.session), set: async (o) => { Object.assign(b.session, copy(o)); } } },
    tabs: { onUpdated: on("tab"), onActivated: on("front"), get: async (id) => b.all[id] }, history: { onVisitRemoved: on("removed") }, idle: { queryState: async (s) => (b.idle !== "idle" ? b.idle : b.now - b.since >= s * 1000 ? "idle" : "active") }, windows: { getLastFocused: async () => b.win },
    alarms: { get: async (n) => b.alarms[n], create: async (n, o) => { b.alarms[n] = { every: o.periodInMinutes * 60e3, at: b.now + o.periodInMinutes * 60e3 }; }, onAlarm: on("alarm") },
    runtime: { onInstalled: on("installed"), onStartup: on("startup"), onMessage: on("msg"), openOptionsPage: async () => { if (b.noWindow) { b.noWindow--; throw new Error("no window"); } b.opened++; } } };
  // the browser stops the worker between alarms and runs the file again: do that before every event here
  b.start = async () => { vm.runInNewContext(fs.readFileSync(path.join(EXT, "background.js"), "utf8"), { chrome, navigator: { userAgent: "Mozilla/5.0 Chrome/143.0" }, URL, AbortSignal, Date: D, Math, JSON, Map, Object, Promise, Error, String, Number, encodeURIComponent, console,
    setTimeout: (f, ms) => { const t = { f, at: b.now + ms }; b.timers.push(t); return t; }, clearTimeout: (t) => { b.timers = b.timers.filter((x) => x !== t); },
    fetch: async (u, o) => { if (!b.online) throw new Error("offline"); busy++; try { return await db.handle(new Request(u, o)); } finally { busy--; } } }); await turns(); };
  b.go = async (ms) => { const end = b.now + ms; for (;;) { const next = [...b.timers.map((t) => ({ at: t.at, t })), ...Object.entries(b.alarms).map(([n, a]) => ({ at: a.at, n }))].sort((x, y) => x.at - y.at)[0];
    if (!next || next.at > end) break; b.now = next.at; if (next.t) { b.timers = b.timers.filter((x) => x !== next.t); next.t.f(); } else { b.alarms[next.n].at += b.alarms[next.n].every; await b.start(); L.alarm({ name: next.n }); } await turns(); } b.now = end; };
  b.open = async (url, title, o = {}) => { const tab = { url, title, status: "complete", active: true, audible: false, incognito: false, ...o }; b.all[o.id || 1] = tab; if (tab.active) b.win = { focused: true, tabs: [tab] }; L.tab(o.id || 1, { url }, tab); if (!o.slow) L.tab(o.id || 1, { title }, tab); if (!o.together) await b.go(o.stay || 3000); return tab; };
  b.title = async (id, title) => { b.all[id].title = title; L.tab(id, { title }, b.all[id]); await turns(); };
  b.front = async (id) => { b.all[id].active = true; b.win = { focused: true, tabs: [b.all[id]] }; L.front({ tabId: id }); await b.go(3000); };
  b.removed = async (r) => { L.removed(r); await turns(); };
  b.ask = async (m) => { let out; L.msg(m, {}, (r) => { out = r; }); await turns(); return out; };
  b.installed = async () => { L.installed({ reason: "install" }); await turns(); };
  return b;
}
const find = (db, f) => db.rows.filter(f), sent = (db) => JSON.stringify(db.posts);

{ // before and at connecting
  const db = standIn(), b = browser(db); await b.start(); await b.installed(); ok(b.opened === 1, "the code page opens by itself after installing");
  const late = browser(standIn()); late.noWindow = 3; await late.start(); await late.installed(); await late.go(5000); ok(late.opened === 1, "even when the browser's window comes up late, and only once");
  await b.open("https://www.youtube.com/watch?v=aaaaaaaaaaa", "Before - YouTube"); await b.go(20 * 60e3);
  ok(db.posts.length === 0 && !b.store.q && !b.store.time, "nothing is kept or sent before a code is typed");
  ok((await b.ask({ type: "connect", code: "FFFF-FFFF-FFFF" })).error === "code" && !b.store.code, "a wrong code is refused and not kept");
  b.online = false; ok((await b.ask({ type: "connect", code: CODE })).error === "offline", "no internet is said as no internet"); b.online = true;
  ok((await b.ask({ type: "connect", code: CODE })).kid === "eric" && find(db, (r) => r.kind === "installed").length === 1, "the right code connects, and the hub hears it at once");
}
{ // a day of use, with the worker put to sleep between alarms
  const db = standIn(), b = browser(db); await b.start(); await b.ask({ type: "connect", code: CODE });
  await b.open("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s&pp=private", "(3) Fencing lesson - YouTube", { audible: true }); b.idle = "idle";
  await b.go(31 * 60e3);
  const v = find(db, (r) => r.kind === "video"), secs = () => find(db, (r) => r.kind === "time" && r.domain === "youtube.com").reduce((a, r) => a + r.seconds, 0);
  ok(v.length === 1 && v[0].title === "Fencing lesson" && v[0].url === "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "a video comes through once, with its name");
  ok(db.posts.length >= 6, `it sends about every 5 minutes even though the browser keeps putting it to sleep (${db.posts.length} sends in 31 min)`);
  ok(secs() >= 28 * 60 && secs() <= 31 * 60, `a video watched without touching the mouse counts (${secs() / 60} of 31 min so far)`);
  await b.open("https://www.wikipedia.org/wiki/Fencing", "Fencing"); b.idle = "idle"; await b.go(30 * 60e3);
  ok(!find(db, (r) => r.kind === "time" && r.domain === "wikipedia.org").length, "a silent page with nobody there doesn't count");
  b.idle = "locked"; b.win.tabs[0].audible = true; await b.go(20 * 60e3); ok(!find(db, (r) => r.kind === "time" && r.domain === "wikipedia.org").length, "a locked laptop doesn't count");
  b.idle = "active"; b.win.focused = false; await b.go(20 * 60e3); ok(!find(db, (r) => r.kind === "time" && r.domain === "wikipedia.org").length, "another app in front doesn't count");
}
{ // what it leaves out
  const db = standIn(), b = browser(db); await b.start(); await b.ask({ type: "connect", code: CODE });
  await b.open("https://www.google.com/search?q=how+do+volcanoes+work&sxsrf=SECRETa&ei=SECRETb", "how do volcanoes work - Google Search");
  await b.open("https://site.example/reset/SECRETc0123456789abcdef?token=SECRETd#SECRETe", "Reset for kid@example.com");
  await b.open("https://docs.google.com/document/d/1SECRETfabcdefghijklmnopqrstu0123/edit", "My essay - Google Docs");
  await b.open("https://mail.google.com/mail/u/0/#inbox/SECRETg", "SECRETh about Dad - me@example.com - Gmail");
  await b.open("https://discord.com/channels/1/2", "SECRETi | friends"); await b.open("https://www.instagram.com/direct/t/1/", "SECRETj");
  await b.open("https://site2.example/user/name%40example.com/x", "Hi"); await b.open("https://site3.example/cb?code=SECRETm", "site3.example/cb?code=SECRETm"); await b.open("https://www.site4.example/x#SECRETn", "https://www.site4.example/x#SECRETn"); await b.open("https://web.whatsapp.com/", "(2) SECRETo"); await b.open("https://www.messenger.com/t/9", "SECRETp"); await b.open("https://web.telegram.org/k/", "SECRETq"); await b.open("https://chatgpt.com/c/68aSECRETr", "SECRETs");
  await b.open("https://share.example/s/3f2b8c1e-9a4d-4e6f-8b7a-0c1d2e3f4a5b", "Shared file"); await b.open("https://drive.example/file/AbCdEfGhIjKlMnOpQrStUv/view", "Shared file 2"); await b.open("https://meet.google.com/abc-defg-hij", "Meet"); await b.open("chrome://settings/passwords", "SECRETk"); await b.open("file:///Users/x/SECRETl.pdf", "SECRETl");
  await b.open("https://news.example/2026/how-to-build-a-minecraft-house-in-10-steps", "Minecraft house"); await b.go(6 * 60e3);
  ok(!/SECRET/.test(sent(db)) && !/example\.com["\/]|@example|%40|3f2b8c1e|0c1d2e|AbCdEf|abc-defg/.test(sent(db)), "no sign-in links, tokens, document keys, email addresses, mail or chat titles, local files or settings pages are sent");
  ok(find(db, (r) => r.kind === "search" && r.query === "how do volcanoes work").length === 1, "search words still come through");
  ok(find(db, (r) => r.title === "My essay - Google Docs").length === 1 && find(db, (r) => /mail\.google/.test(r.domain) && !r.title).length === 1 && find(db, (r) => /10-steps$/.test(r.url || "")).length === 1, "ordinary titles and paths still come through; mail shows as a site only");
}
{ // nothing lost: many pages at once, offline, sent twice
  const db = standIn(), b = browser(db); await b.start(); await b.ask({ type: "connect", code: CODE }); b.online = false;
  await Promise.all(Array.from({ length: 40 }, (_, i) => b.open(`https://s${i}.example/`, `Site ${i}`, { id: i + 1, together: true }))); await b.go(3000);
  const kept = b.store.q.length; await b.go(40 * 60e3); ok(kept === 40 && b.store.q.length === 40, `40 pages opened together are all kept while offline (${kept})`);
  b.online = true; await b.go(6 * 60e3); ok(find(db, (r) => r.kind === "site").length === 40 && b.store.q.length === 0, "and all arrive once it's back online");
  for (let i = 0; i < 500; i++) b.store.q.push({ kind: "site", ts: new Date(b.now - i * 1000).toISOString(), url: `https://q${i}.example/`, title: "x" });
  await b.go(16 * 60e3); ok(find(db, (r) => /^q\d/.test(r.domain)).length === 500, "a long list goes out in parts, with none missing");
  const t = db.posts.flatMap((p) => p.events || []).filter((e) => e.kind === "time"), k = new Set(t.map((e) => e.ts + e.domain)); ok(t.length > 1 && k.size === t.length, "minutes are sent once, never twice");
  await b.open("https://down.example/", "Down"); db.full = true; await b.go(12 * 60e3); db.full = false; db.down = true; await b.go(12 * 60e3); ok(b.store.code && b.store.q.some((e) => /down/.test(e.url)) && b.store.lastError === "503", "a database problem loses nothing and isn't mistaken for a code that was turned off");
  db.down = false; await b.go(6 * 60e3); ok(find(db, (r) => r.domain === "down.example" && r.kind === "site").length === 1, "and it arrives afterwards");
}
{ // deletions and stopping
  const db = standIn(), b = browser(db); await b.start(); await b.ask({ type: "connect", code: CODE }); await b.open("https://a.example/one", "One");
  await b.removed({ allHistory: false, urls: ["https://old.example/from-before"] }); await b.go(6 * 60e3);
  ok(!find(db, (r) => r.kind === "deleted").length, "the browser dropping its own old history isn't reported as him deleting it");
  await b.removed({ allHistory: false, urls: ["https://a.example/one"] }); await b.go(6 * 60e3);
  const d = find(db, (r) => r.kind === "deleted"); ok(d.length === 1 && !d[0].url && d[0].title === "1 page removed", "deleting a page he opened is reported, without the page");
  await b.go(1000); await b.removed({ allHistory: true, urls: [] }); await b.go(6 * 60e3); ok(find(db, (r) => r.title === "All history cleared").length === 1, "clearing everything is reported");
  b.online = false; ok((await b.ask({ type: "stop" })).error === "offline" && b.store.code && !b.store.q.some((e) => e.kind === "paused"), "stopping while offline doesn't stop silently: it stays on and says why"); b.online = true;
  ok((await b.ask({ type: "stop" })).ok && !b.store.code && find(db, (r) => r.kind === "paused").length === 1, "stopping tells the parents, then forgets the code");
  const n = db.posts.length; await b.open("https://after.example/", "After"); await b.go(20 * 60e3); ok(db.posts.length === n, "after stopping, nothing is sent");
  await b.ask({ type: "connect", code: CODE }); db.devices[0].revoked = true; await b.open("https://b.example/", "B"); await b.go(6 * 60e3); const m = db.posts.length; await b.open("https://c.example/", "C"); await b.go(12 * 60e3);
  ok(b.store.lastError === "code" && !b.store.code && !b.store.q && !b.store.time && db.posts.length === m, "once a parent turns the code off, nothing more is kept or sent");
  ok((await b.ask({ type: "connect", code: CODE2 })).kid === "eric" && !b.store.lastError, "and a new code can be typed");
}
{ // stopping with a lot still waiting
  const db = standIn(), b = browser(db); await b.start(); await b.ask({ type: "connect", code: CODE }); await b.open("https://w.example/", "W"); await b.go(4 * 60e3);
  for (let i = 0; i < 450; i++) b.store.q.push({ kind: "site", ts: new Date(b.now - i * 1000).toISOString(), url: `https://q${i}.example/`, title: "x" });
  ok((await b.ask({ type: "stop" })).ok && find(db, (r) => /^q\d/.test(r.domain)).length === 450 && find(db, (r) => r.kind === "time" && r.domain === "w.example").length === 1 && find(db, (r) => r.kind === "paused").length === 1, "stopping sends everything that was waiting first");
}
{ // what counts as one visit
  const db = standIn(), b = browser(db); await b.start(); await b.ask({ type: "connect", code: CODE }); const V = "https://www.youtube.com/watch?v=", vids = () => find(db, (r) => r.kind === "video");
  await b.open("https://www.google.com/search?q=fast+click", "fast click - Google Search", { stay: 800 }); await b.open("https://answer.example/", "Answer", { stay: 1200 }); await b.open("https://next.example/", "Next"); await b.go(6 * 60e3);
  ok(find(db, (r) => r.query === "fast click").length === 1 && find(db, (r) => r.domain === "answer.example").length === 1, "a search or page he leaves within a second or two still counts");
  await b.open(V + "aaaaaaaaaaa", "First - YouTube", { id: 2 }); for (let i = 1; i < 6; i++) { await b.go(31 * 60e3); await b.title(2, `(${i}) First - YouTube`); } await b.go(6 * 60e3);
  ok(vids().length === 1, "a video left open is one video, however often its tab title changes");
  await b.open(V + "bbbbbbbbbbb", "Never looked at - YouTube", { id: 3, active: false }); await b.go(6 * 60e3); ok(vids().length === 1, "a tab he never looked at isn't counted");
  await b.front(3); await b.go(6 * 60e3); ok(vids().length === 2, "it counts once he looks at it");
  await b.open(V + "ccccccccccc", "First - YouTube", { id: 2, slow: true }); b.all[2].title = "(5) First - YouTube"; b.title(2, "(5) First - YouTube"); await b.go(4000); await b.title(2, "Second - YouTube"); await b.go(9 * 60e3);
  ok(vids().length === 3 && vids()[2].title === "Second", "a video never gets the name of the one before it");
  await b.open("https://www.youtube.com/shorts/s1s1s1s1s1s", "Short one - YouTube", { id: 2 }); await b.open("https://www.youtube.com/shorts/s2s2s2s2s2s", "Short two - YouTube", { id: 2 }); await b.go(6 * 60e3); ok(vids().filter((v) => /Short/.test(v.title)).length === 2, "each Short counts by itself");
  await b.open("https://secretplan.example/", "Plan", { incognito: true }); await b.go(6 * 60e3); ok(find(db, (r) => r.title === "[private window] Plan").length === 1, "a private window is marked as one");
  b.win.tabs[0].audible = true; b.idle = "idle"; const at = db.rows.length; await b.go(9 * 3600e3); const night = db.rows.slice(at).filter((r) => r.kind === "time").reduce((a, r) => a + r.seconds, 0); ok(night > 100 * 60 && night <= 130 * 60, `sound left on overnight stops counting after 2 hours (${night / 60} min of 9 h)`);
}
{ // he opens a page every 40 seconds, and each one wakes the worker again
  const db = standIn(), b = browser(db); await b.start(); await b.ask({ type: "connect", code: CODE }); const n = db.posts.length;
  for (let i = 0; i < 24; i++) { await b.start(); await b.open(`https://busy${i}.example/`, "Busy"); await b.go(37e3); }
  ok(db.posts.length - n >= 3 && find(db, (r) => /busy/.test(r.domain)).length >= 15, `browsing without a break doesn't hold up the sending (${db.posts.length - n} sends in 16 min)`);
}
{ // two browsers on the same site at the same time
  const db = standIn(), a = browser(db), b = browser(db); await a.start(); await b.start(); await a.ask({ type: "connect", code: CODE }); await b.ask({ type: "connect", code: CODE2 });
  db.now = () => a.now; await a.open("https://www.youtube.com/", "YouTube"); await a.go(7 * 60e3); a.win.focused = false; await a.go(20 * 60e3); db.now = () => b.now; await b.open("https://www.youtube.com/", "YouTube"); await b.go(7 * 60e3); b.win.focused = false; await b.go(20 * 60e3);
  ok(find(db, (r) => r.kind === "time").reduce((n, r) => n + r.seconds, 0) === 14 * 60, "minutes from two browsers in the same quarter hour both count");
}
{ // package
  const m = JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json"), "utf8")), z = fs.readFileSync(path.join(ROOT, "screen-extension.zip")), inZip = {};
  let p = z.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), n = z.readUInt16LE(p + 10); p = z.readUInt32LE(p + 16);
  while (n--) { const nl = z.readUInt16LE(p + 28), name = z.toString("utf8", p + 46, p + 46 + nl), lo = z.readUInt32LE(p + 42), size = z.readUInt32LE(p + 20), start = lo + 30 + z.readUInt16LE(lo + 26) + z.readUInt16LE(lo + 28), raw = z.subarray(start, start + size);
    inZip[name] = z.readUInt16LE(p + 10) ? zlib.inflateRawSync(raw) : raw; p += 46 + nl + z.readUInt16LE(p + 30) + z.readUInt16LE(p + 32); }
  const want = ["manifest.json", "background.js", "options.html", "options.js", "popup.html", "popup.js", "icon16.png", "icon32.png", "icon48.png", "icon128.png"].sort();
  ok(JSON.stringify(Object.keys(inZip).sort()) === JSON.stringify(want) && want.every((f) => inZip[f].equals(fs.readFileSync(path.join(EXT, f)))), "screen-extension.zip holds exactly today's files, nothing else");
  ok(JSON.stringify(m.permissions.slice().sort()) === '["alarms","history","idle","storage","tabs"]' && !m.host_permissions && !m.content_scripts && !m.update_url, "it asks for no page access: it can't read pages, passwords or typing");
  const all = fs.readdirSync(EXT).filter((f) => /\.(js|html|json)$/.test(f)).map((f) => fs.readFileSync(path.join(EXT, f), "utf8")).join("\n");
  ok(!/\b[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}\b/.test(all) && !/sb_|eyJ/.test(all), "no code or key is in the extension or its pages");
}
{ // the parents' card and his own note, both languages
  const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), a = src.indexOf("const SH_CAT = "), code = src.slice(a, src.indexOf("\nfunction shBind()", a)) + src.slice(src.indexOf("\nfunction shKidNote(", a), src.indexOf("\n// At a glance refreshes", a));
  const day = "2026-12-28", card = (lang, S) => new Function("lang", "S", "today", "addDays", "hm", "esc", code + "; return [shParentHtml({ id: 'eric' }), shKidNote({ screen_history: true }), shKidNote({ screen_history: false })];")(lang, S, () => day,
    (d, n) => new Date(Date.parse(d + "T12:00Z") + n * 864e5).toISOString().slice(0, 10), (s) => (s ? Math.round(s / 60) + "m" : ""), (s) => String(s).replace(/</g, "&lt;"));
  const S = { app_time: [], screen_activity: [{ id: 1, kid: "eric", ts: day + "T20:00:00Z", date: day, kind: "video", title: "<Drill>", domain: "youtube.com", category: "learning" }, { id: 2, kid: "eric", ts: day + "T20:00:00Z", date: day, kind: "time", domain: "youtube.com", category: "learning", seconds: 900 }], screen_devices: [{ id: 7, kid: "eric", label: "MacBook", browser: "Chrome", last_seen: new Date().toISOString(), revoked: false }] };
  for (const l of ["en", "zh"]) { const [p, k, off] = card(l, S), [none] = card(l, { app_time: [], screen_activity: [], screen_devices: [] });
    ok(p.includes('data-shoff="7"') && p.includes("&lt;Drill") && !/undefined|NaN/.test(p) && none.includes("screen-extension/setup.html") && none.includes("data-shcode") && !none.includes("Load unpacked") && k.includes("screen-extension/setup.html") && !off, `parents' card and his note (${l}): new steps, a way to turn a code off, a link to the setup page`); }
  const links = [...new Set([...card("en", S)[0].matchAll(/href="([^"]+)"/g)].map((m) => m[1]))]; ok(links.length && links.every((f) => fs.existsSync(path.join(ROOT, f))), "every link on the card leads to a page that exists");
}
console.log(bad ? `\n${bad} problem(s)` : "\nAll screen history checks passed"); process.exit(bad ? 1 : 0);
