// Family Hub Screen History: background worker (Chrome, Edge, Brave, Arc, Opera).
// Sends to the parents' Family Hub: sites opened (with page titles, so YouTube video names come through), search words,
// active minutes per site, and the fact that history was deleted or sharing was stopped.
// It never reads what's on a page, what is typed into it, passwords or messages (it has no access to pages at all), and it
// drops what an address or a title can give away: see cleanUrl and cleanTitle.
// Nothing is kept or sent until this laptop's code is typed on the settings page.
const API = "https://iiplawparuxicjyflhzu.supabase.co/functions/v1/screen-log";
const st = { get: (k) => chrome.storage.local.get(k), set: (o) => chrome.storage.local.set(o) };
const BROWSER = (() => { const u = navigator.userAgent; return /Edg\//.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : navigator.brave ? "Brave" : "Chrome"; })();

// One change to the saved data at a time. Two pages opening together, or a send during a write, used to be able to lose entries.
let line = Promise.resolve();
const inLine = (fn) => { const p = line.then(fn); line = p.catch(() => {}); return p; };

const parse = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname !== "iiplawparuxicjyflhzu.supabase.co" ? x : null; } catch { return null; } };
const host = (x) => x.hostname.replace(/^www\.|^m\./, "");
const isYT = (h) => /(^|\.)youtube\.com$/.test(h);

// the search word of a results page: same search engines as the server
function searchParam(x) {
  const h = x.hostname, p = x.pathname;
  const k = /(^|\.)google\.[a-z.]+$/.test(h) && p === "/search" ? "q" : /(^|\.)bing\.com$/.test(h) && p === "/search" ? "q" : /(^|\.)duckduckgo\.com$/.test(h) ? "q"
    : /search\.yahoo\.com$/.test(h) ? "p" : isYT(h) && p === "/results" ? "search_query" : null;
  return k && x.searchParams.get(k) ? k : null;
}
// mail, chat and AI-chat pages put people's messages or names in the title and the address, so only the site is shared for those
const PRIVATE = /(^|\.)(mail\.[a-z0-9.-]+|gmail\.com|outlook\.[a-z0-9.-]+|proton\.me|messages\.google\.com|chat\.google\.com|voice\.google\.com|meet\.google\.com|zoom\.us|whatsapp\.com|wechat\.com|wx\.qq\.com|telegram\.org|messenger\.com|discord\.com|slack\.com|teams\.[a-z0-9.-]+|signal\.org|snapchat\.com|icloud\.com|chatgpt\.com|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com|character\.ai)$/;
const isPrivate = (x) => PRIVATE.test(x.hostname) || /^\/(direct|messages?|messaging|chat|i\/chat)(\/|$)/.test(x.pathname);
// Keep the site and the page's path. Of everything after "?" or "#", keep only a search word or a YouTube video's id:
// the rest can hold sign-in links, email addresses or private document keys. Random-looking pieces of a path go too.
const mixed = (s) => (/\d/.test(s) && /[a-z]/i.test(s)) || (s.length >= 16 && /[a-z]/.test(s) && /[A-Z]/.test(s));
const secretish = (s) => (s.length >= 20 && mixed(s) && (s.match(/-/g) || []).length < 2) || s.split(/[-_.~%]/).some((w) => w.length >= 6 && mixed(w));
function cleanUrl(x) {
  if (isPrivate(x)) return x.origin + "/";
  const yt = isYT(x.hostname), k = searchParam(x) || (yt && x.pathname === "/watch" && x.searchParams.get("v") ? "v" : null);
  const path = yt ? x.pathname : x.pathname.split("/").map((s) => (secretish(s) || /@|%40/.test(s) ? "..." : s)).join("/");
  return x.origin + path + (k ? `?${k}=${encodeURIComponent([...x.searchParams.get(k)].slice(0, 150).join(""))}` : "");
}
// a page without a title of its own shows its address as the title, so that isn't a title
const isAddress = (x, t) => /:\/\//.test(t) || t.replace(/^www\./, "").toLowerCase().startsWith(host(x).toLowerCase()) && !/^[\s|–-]/.test(t.replace(/^www\./, "").slice(host(x).length)) ;
const cleanTitle = (x, t0) => { const t = (t0 || "").replace(/^\(\d+\+?\)\s*/, ""); return isPrivate(x) || isAddress(x, t) ? "" : t.replace(/[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}/gi, "[email]").slice(0, 300); };
// "the same thing again": every video and every search counts by itself; any other site once per 10 minutes
const keyOf = (x) => { const k = searchParam(x); if (k) return `s:${x.hostname}:${x.searchParams.get(k)}`; if (isYT(x.hostname) && /^\/(watch|shorts\/)/.test(x.pathname)) return "v:" + (x.searchParams.get("v") || x.pathname); return "d:" + host(x); };
// a short fingerprint, so the list of pages opened here (used below for deletions) doesn't hold any addresses
const mark = (s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };

async function push(ev) { const { q = [] } = await st.get("q"); q.push(ev); await st.set({ q: q.slice(-2000) }); }

// Pages and titles. A search counts at once. Any other page waits a moment for its real title, and is noted only once per visit to it:
// a title that changes later (YouTube's "(3)") isn't a new visit. A tab he hasn't looked at yet, like one opened again at startup, isn't a visit.
const pending = new Map(); // tabId → { url, title, priv, at, ready, timer }
const last = async (tabId, v) => { const { tabs = {} } = await chrome.storage.session.get("tabs"); if (!v) return tabs[tabId] || {}; tabs[tabId] = v; await chrome.storage.session.set({ tabs: Object.fromEntries(Object.entries(tabs).slice(-300)) }); };
const isVideo = (x) => isYT(x.hostname) && /^\/(watch|shorts\/)/.test(x.pathname);
function page(tabId, tab, ready) {
  const x = tab && parse(tab.url), p = pending.get(tabId);
  if (p && (!x || p.url !== tab.url)) { clearTimeout(p.timer); pending.delete(tabId); if (p.ready) inLine(() => settle(tabId, p, true)); } // he moved on: keep what was open
  if (!x || !tab.active) return;
  if (searchParam(x)) return void inLine(() => record(tab.url, "", tab.incognito));
  const q = pending.get(tabId) || { url: tab.url, at: Date.now(), ready: false };
  clearTimeout(q.timer); q.title = tab.title; q.priv = tab.incognito; q.ready ||= ready;
  q.timer = setTimeout(() => { if (pending.get(tabId) === q) inLine(() => settle(tabId, q)); }, 2500);
  pending.set(tabId, q);
}
async function settle(tabId, p, now) {
  const x = parse(p.url), was = await last(tabId), u = mark(cleanUrl(x)), t = cleanTitle(x, p.title), stale = isVideo(x) && t && was.t === mark(t) && was.u !== u;
  if (stale && !now && Date.now() - p.at < 10e3) { p.timer = setTimeout(() => { if (pending.get(tabId) === p) inLine(() => settle(tabId, p)); }, 2500); return; } // still the last video's title
  if (pending.get(tabId) === p) pending.delete(tabId);
  if (was.u === u) return;
  await record(p.url, stale ? "" : t, p.priv);
  await last(tabId, { u, t: stale ? was.t : mark(t) });
}
chrome.tabs.onUpdated.addListener((tabId, info, tab) => { if (info.title || info.status === "complete" || info.url) page(tabId, tab, !!(info.title || info.status === "complete")); });
chrome.tabs.onActivated.addListener(async ({ tabId }) => { try { const tab = await chrome.tabs.get(tabId); page(tabId, tab, tab.status !== "loading"); } catch { /* closed already */ } });
async function record(url, title, priv) {
  const { code, seen = {}, opened = {} } = await st.get(["code", "seen", "opened"]); if (!code) return;
  const x = parse(url), now = Date.now(), day = Math.floor(now / 864e5), k = mark(keyOf(x)), gap = keyOf(x).startsWith("d:") ? 10 * 60e3 : 30 * 60e3;
  if (!priv) { opened[mark(url)] = day; const all = Object.entries(opened).filter(([, d]) => day - d < 80); await st.set({ opened: Object.fromEntries(all.slice(-6000)) }); }
  if (seen[k] && now - seen[k] < gap) return;
  seen[k] = now;
  for (const s in seen) if (now - seen[s] > 3600e3) delete seen[s];
  await st.set({ seen });
  await push({ kind: "site", ts: new Date(now).toISOString(), url: cleanUrl(x), title: (priv ? "[private window] " : "") + title });
}

// History deleted: parents see that it happened, not what it was. The browser also drops history by itself when it's about
// 90 days old and says so in the same way, so single items count only if they were opened here in the last 80 days.
chrome.history.onVisitRemoved.addListener((r) => inLine(async () => {
  const { code, opened = {} } = await st.get(["code", "opened"]); if (!code) return;
  const day = Math.floor(Date.now() / 864e5), n = r.allHistory ? 0 : (r.urls || []).filter((u) => day - opened[mark(u)] < 80).length;
  if (!r.allHistory && !n) return;
  await push({ kind: "deleted", ts: new Date().toISOString(), title: r.allHistory ? "All history cleared" : `${n} page${n > 1 ? "s" : ""} removed` });
}));

// Active time: once a minute, if this browser is the window in front and he's there, add a minute to that site.
// "There" means the mouse or keyboard moved in the last 90 seconds, or the page is playing sound: a video needs no mouse.
// Sound alone counts for 2 hours after the last touch, so a playlist left on overnight doesn't.
async function tick() {
  const { code } = await st.get("code"); if (!code) return;
  const idle = await chrome.idle.queryState(90);
  if (idle === "locked") return;
  let win; try { win = await chrome.windows.getLastFocused({ populate: true }); } catch { return; }
  if (!win || !win.focused) return;
  const tab = (win.tabs || []).find((t) => t.active), x = tab && parse(tab.url); if (!x) return;
  if (idle !== "active" && !(tab.audible && (await chrome.idle.queryState(7200)) === "active")) return;
  const slot = new Date(Math.floor(Date.now() / 900e3) * 900e3).toISOString(), k = slot + "|" + host(x); // 15-minute slots
  const { time = {} } = await st.get("time");
  time[k] = Math.min(900, (time[k] || 0) + 60);
  await st.set({ time });
}

const post = (body) => fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20e3) });
// Send up to 300 entries. Only what was really sent is taken off the list; if the send fails, everything waits for the next try.
// all: also the quarter hour that isn't over yet (when sharing stops).
async function sync(all) {
  const { code, q = [], time = {} } = await st.get(["code", "q", "time"]); if (!code) return false;
  const nowSlot = new Date(Math.floor(Date.now() / 900e3) * 900e3).toISOString(), part = q.slice(0, 200);
  const slots = Object.keys(time).filter((k) => all === true || k.split("|")[0] < nowSlot).slice(0, 300 - part.length);
  await st.set({ lastTry: Date.now() });
  const events = part.concat(slots.map((k) => ({ kind: "time", ts: k.split("|")[0], domain: k.split("|")[1], seconds: time[k] })));
  try {
    const r = await post(events.length ? { code, browser: BROWSER, events } : { code, browser: BROWSER, ping: true });
    if (r.status === 401) { await chrome.storage.local.clear(); await st.set({ lastError: "code" }); return false; } // a parent turned this code off: stop keeping anything
    if (!r.ok) { await st.set({ lastError: String(r.status) }); return false; }
    for (const k of slots) delete time[k];
    await st.set({ q: q.slice(part.length), time, lastSync: Date.now(), lastError: null });
    return true;
  } catch { await st.set({ lastError: "offline" }); return false; }
}

// One alarm a minute; every fifth minute it also sends. The browser puts this worker to sleep between alarms and runs the file again
// each time, so the alarm is made only when it's missing: making it again would start its wait over (the old 5-minute send never came).
const wake = async () => { if (!(await chrome.alarms.get("tick"))) await chrome.alarms.create("tick", { periodInMinutes: 1 }); };
wake();
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "tick") inLine(async () => { await tick(); const { lastTry = 0 } = await st.get("lastTry"); if (Math.abs(Date.now() - lastTry) >= 285e3) await sync(); }); });
// The code page opens by itself after installing. That fails while the browser has no window ready yet, so try for a few seconds.
chrome.runtime.onInstalled.addListener(async (d) => { if (d.reason === "install") for (let i = 0; i < 8; i++) { try { return await chrome.runtime.openOptionsPage(); } catch { await new Promise((r) => setTimeout(r, 1000)); } } });
chrome.runtime.onStartup.addListener(() => inLine(() => sync()));

// from the settings page
async function connect(code) {
  try {
    const r = await post({ code, browser: BROWSER, ping: true });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) return { error: "code" };
    if (!r.ok || !j.kid) return { error: "server" };
    await st.set({ code, kid: j.kid, q: [], time: {}, seen: {}, opened: {}, lastError: null });
    await push({ kind: "installed", ts: new Date().toISOString(), title: "Screen history connected" });
    await sync();
    return { kid: j.kid };
  } catch { return { error: "offline" }; }
}
async function stop() { // everything waiting is sent and parents are told first; if that fails, sharing stays on and the page says why
  const note = { kind: "paused", ts: new Date().toISOString(), title: "Sharing was stopped on this browser" }, { q = [] } = await st.get("q");
  await st.set({ q: [...q, note] });
  for (let i = 0; i < 12; i++) {
    if (!(await sync(true))) { const { q: left = [], lastError, code } = await st.get(["q", "lastError", "code"]); if (!code) return { error: "code" }; await st.set({ q: left.filter((e) => e.kind !== "paused") }); return { error: lastError }; }
    const { q: left, time } = await st.get(["q", "time"]); if (!left.length && !Object.keys(time).length) break;
  }
  await chrome.storage.local.clear(); return { ok: true };
}
chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (m && m.type === "connect") { inLine(() => connect(m.code)).then(reply); return true; }
  if (m && m.type === "stop") { inLine(stop).then(reply); return true; }
});
