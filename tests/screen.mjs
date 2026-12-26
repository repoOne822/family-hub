// Screen history extension: what it sends, what it leaves out, and that nothing gets lost. Runs the real background.js against a
// pretend browser with its own clock, and the real server code on a database in memory (tests/screen-server.mjs).
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import zlib from "node:zlib";
import { standIn, CODE } from "./screen-server.mjs";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), EXT = path.join(ROOT, "screen-extension");
let bad = 0; const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) bad++; };

function browser(db) {
  const b = { now: Date.UTC(2026, 11, 28, 20, 0, 5), store: {}, alarms: {}, idle: "active", win: null, online: true, timers: [], opened: 0 };
  db.now = () => b.now;
  const turns = async () => { for (let i = 0; i < 60; i++) await new Promise((r) => setImmediate(r)); };
  const L = {}, on = (n) => ({ addListener: (f) => { L[n] = f; } }), copy = (v) => JSON.parse(JSON.stringify(v));
  class D extends Date { constructor(...a) { super(...(a.length ? a : [b.now])); } static now() { return b.now; } }
  const chrome = {
    storage: { local: { get: async (k) => { const o = {}; for (const x of [].concat(k)) if (x in b.store) o[x] = copy(b.store[x]); await null; return o; }, set: async (o) => { await null; Object.assign(b.store, copy(o)); }, clear: async () => { b.store = {}; } } },
    tabs: { onUpdated: on("tab") }, history: { onVisitRemoved: on("removed") }, idle: { queryState: async () => b.idle }, windows: { getLastFocused: async () => b.win },
    alarms: { get: async (n) => b.alarms[n], create: async (n, o) => { b.alarms[n] = { every: o.periodInMinutes * 60e3, at: b.now + o.periodInMinutes * 60e3 }; }, onAlarm: on("alarm") },
    runtime: { onInstalled: on("installed"), onStartup: on("startup"), onMessage: on("msg"), openOptionsPage: () => { b.opened++; } } };
  // the browser stops the worker between alarms and runs the file again: do that before every event here
  b.start = async () => { vm.runInNewContext(fs.readFileSync(path.join(EXT, "background.js"), "utf8"), { chrome, navigator: { userAgent: "Mozilla/5.0 Chrome/143.0" }, URL, Date: D, Math, JSON, Map, Object, Promise, Error, String, Number, encodeURIComponent, console,
    setTimeout: (f, ms) => { const t = { f, at: b.now + ms }; b.timers.push(t); return t; }, clearTimeout: (t) => { b.timers = b.timers.filter((x) => x !== t); },
    fetch: async (u, o) => { if (!b.online) throw new Error("offline"); return db.handle(new Request(u, o)); } }); await turns(); };
  b.go = async (ms) => { const end = b.now + ms; for (;;) { const next = [...b.timers.map((t) => ({ at: t.at, t })), ...Object.entries(b.alarms).map(([n, a]) => ({ at: a.at, n }))].sort((x, y) => x.at - y.at)[0];
    if (!next || next.at > end) break; b.now = next.at; if (next.t) { b.timers = b.timers.filter((x) => x !== next.t); next.t.f(); } else { b.alarms[next.n].at += b.alarms[next.n].every; await b.start(); L.alarm({ name: next.n }); } await turns(); } b.now = end; };
  b.open = async (url, title, o = {}) => { const tab = { url, title, active: true, audible: false, incognito: false, ...o }; b.win = { focused: true, tabs: [tab] }; L.tab(o.id || 1, { url }, tab); L.tab(o.id || 1, { title }, tab); if (!o.together) await b.go(3000); return tab; };
  b.removed = async (r) => { L.removed(r); await turns(); };
  b.ask = async (m) => { let out; L.msg(m, {}, (r) => { out = r; }); await turns(); return out; };
  b.installed = () => L.installed({ reason: "install" });
  return b;
}
const find = (db, f) => db.rows.filter(f), sent = (db) => JSON.stringify(db.posts);

{ // before and at connecting
  const db = standIn(), b = browser(db); await b.start(); b.installed();
  ok(b.opened === 1, "the code page opens by itself after installing");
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
  await b.open("https://site2.example/user/name%40example.com/x", "Hi"); await b.open("chrome://settings/passwords", "SECRETk"); await b.open("file:///Users/x/SECRETl.pdf", "SECRETl");
  await b.open("https://news.example/2026/how-to-build-a-minecraft-house-in-10-steps", "Minecraft house"); await b.go(6 * 60e3);
  ok(!/SECRET/.test(sent(db)) && !/example\.com["\/]|@example|%40/.test(sent(db)), "no sign-in links, tokens, document keys, email addresses, mail or chat titles, local files or settings pages are sent");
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
  const t = find(db, (r) => r.kind === "time"), k = new Set(t.map((r) => r.ts + r.domain)); ok(k.size === t.length, "minutes are never counted twice");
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
  await b.ask({ type: "connect", code: CODE }); db.devices[0].revoked = true; await b.go(6 * 60e3); ok(b.store.lastError === "code", "a code a parent turned off stops working");
  ok((await b.ask({ type: "stop" })).ok && !b.store.code, "and can then be cleared to type a new one");
}
{ // package
  const m = JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json"), "utf8")), z = fs.readFileSync(path.join(ROOT, "screen-extension.zip")), inZip = {};
  let p = z.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), n = z.readUInt16LE(p + 10); p = z.readUInt32LE(p + 16);
  while (n--) { const nl = z.readUInt16LE(p + 28), name = z.toString("utf8", p + 46, p + 46 + nl), lo = z.readUInt32LE(p + 42), size = z.readUInt32LE(p + 20), start = lo + 30 + z.readUInt16LE(lo + 26) + z.readUInt16LE(lo + 28), raw = z.subarray(start, start + size);
    inZip[name] = z.readUInt16LE(p + 10) ? zlib.inflateRawSync(raw) : raw; p += 46 + nl + z.readUInt16LE(p + 30) + z.readUInt16LE(p + 32); }
  const want = ["manifest.json", "background.js", "options.html", "options.js", "popup.html", "popup.js", "icon16.png", "icon32.png", "icon48.png", "icon128.png"].sort();
  ok(JSON.stringify(Object.keys(inZip).sort()) === JSON.stringify(want) && want.every((f) => inZip[f].equals(fs.readFileSync(path.join(EXT, f)))), "screen-extension.zip holds exactly today's files, nothing else");
  ok(JSON.stringify(m.permissions.slice().sort()) === '["alarms","history","idle","storage","tabs"]' && m.host_permissions.length === 1 && !m.content_scripts && !m.update_url, "it asks for no page access: it can't read pages, passwords or typing");
  const all = fs.readdirSync(EXT).filter((f) => /\.(js|html|json)$/.test(f)).map((f) => fs.readFileSync(path.join(EXT, f), "utf8")).join("\n");
  ok(!/\b[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}\b/.test(all) && !/sb_|eyJ/.test(all), "no code or key is in the extension or its pages");
}
console.log(bad ? `\n${bad} problem(s)` : "\nAll screen history checks passed"); process.exit(bad ? 1 : 0);
