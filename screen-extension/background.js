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
// Keep the site and the page's path. Of everything after "?" or "#", keep only a search word or a YouTube video's id:
// the rest can hold sign-in links, email addresses or private document keys. Long random pieces of a path go too.
const secretish = (s) => s.length >= 20 && /\d/.test(s) && /[a-z]/i.test(s) && (s.match(/-/g) || []).length < 2;
function cleanUrl(x) {
  const k = searchParam(x) || (isYT(x.hostname) && x.pathname === "/watch" && x.searchParams.get("v") ? "v" : null);
  const path = x.pathname.split("/").map((s) => (secretish(s) || /@|%40/.test(s) ? "..." : s)).join("/");
  return x.origin + path + (k ? `?${k}=${encodeURIComponent(x.searchParams.get(k).slice(0, 150))}` : "");
}
// mail and chat apps put people's messages or names in the tab title, so only the site is shared for those
const PRIVATE = /(^|\.)(mail\.[a-z0-9.-]+|gmail\.com|outlook\.[a-z0-9.-]+|proton\.me|messages\.google\.com|chat\.google\.com|voice\.google\.com|whatsapp\.com|telegram\.org|messenger\.com|discord\.com|slack\.com|teams\.[a-z0-9.-]+|signal\.org|snapchat\.com|icloud\.com)$/;
const cleanTitle = (x, t) => PRIVATE.test(x.hostname) || (/(^|\.)(instagram|facebook|x|twitter)\.com$/.test(x.hostname) && /^\/(direct|messages|i\/chat)/.test(x.pathname)) ? ""
  : (t || "").replace(/^\(\d+\+?\)\s*/, "").replace(/[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}/gi, "[email]").slice(0, 300);
// "the same thing again": every video and every search counts by itself; any other site once per 10 minutes
const keyOf = (x) => { const k = searchParam(x); if (k) return `s:${x.hostname}:${x.searchParams.get(k)}`; if (isYT(x.hostname) && /^\/(watch|shorts\/)/.test(x.pathname)) return "v:" + (x.searchParams.get("v") || x.pathname); return "d:" + host(x); };
// a short fingerprint, so the list of pages opened here (used below for deletions) doesn't hold any addresses
const mark = (s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };

async function push(ev) { const { q = [] } = await st.get("q"); q.push(ev); await st.set({ q: q.slice(-2000) }); }

// pages and titles
const pending = new Map(); // tabId → timer: wait a moment for the real title (YouTube sets it after the page opens)
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (!tab || !parse(tab.url) || !(info.title || info.status === "complete" || info.url)) return;
  clearTimeout(pending.get(tabId));
  pending.set(tabId, setTimeout(() => { pending.delete(tabId); inLine(() => record(tab.url, tab.title, tab.incognito)); }, 2500));
});
async function record(url, title, priv) {
  const { code, seen = {}, opened = {} } = await st.get(["code", "seen", "opened"]); if (!code) return;
  const x = parse(url), now = Date.now(), day = Math.floor(now / 864e5), k = mark(keyOf(x)), gap = keyOf(x).startsWith("d:") ? 10 * 60e3 : 30 * 60e3;
  if (!priv) { opened[mark(url)] = day; const all = Object.entries(opened).filter(([, d]) => day - d < 80); await st.set({ opened: Object.fromEntries(all.slice(-6000)) }); }
  if (seen[k] && now - seen[k] < gap) return;
  seen[k] = now;
  for (const s in seen) if (now - seen[s] > 3600e3) delete seen[s];
  await st.set({ seen });
  await push({ kind: "site", ts: new Date(now).toISOString(), url: cleanUrl(x), title: (priv ? "[private window] " : "") + cleanTitle(x, title) });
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
async function tick() {
  const { code } = await st.get("code"); if (!code) return;
  const idle = await chrome.idle.queryState(90);
  if (idle === "locked") return;
  let win; try { win = await chrome.windows.getLastFocused({ populate: true }); } catch { return; }
  if (!win || !win.focused) return;
  const tab = (win.tabs || []).find((t) => t.active), x = tab && parse(tab.url); if (!x) return;
  if (idle !== "active" && !tab.audible) return;
  const slot = new Date(Math.floor(Date.now() / 900e3) * 900e3).toISOString(), k = slot + "|" + host(x); // 15-minute slots
  const { time = {} } = await st.get("time");
  time[k] = Math.min(900, (time[k] || 0) + 60);
  await st.set({ time });
}

// Send up to 300 entries. Only what was really sent is taken off the list; if the send fails, everything waits for the next try.
async function sync() {
  const { code, q = [], time = {} } = await st.get(["code", "q", "time"]); if (!code) return false;
  const nowSlot = new Date(Math.floor(Date.now() / 900e3) * 900e3).toISOString(), page = q.slice(0, 200);
  const slots = Object.keys(time).filter((k) => k.split("|")[0] < nowSlot).slice(0, 300 - page.length);
  await st.set({ lastTry: Date.now() });
  const events = page.concat(slots.map((k) => ({ kind: "time", ts: k.split("|")[0], domain: k.split("|")[1], seconds: time[k] })));
  try {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(events.length ? { code, browser: BROWSER, events } : { code, browser: BROWSER, ping: true }) });
    if (!r.ok) { await st.set({ lastError: r.status === 401 ? "code" : String(r.status) }); return false; }
    for (const k of slots) delete time[k];
    await st.set({ q: q.slice(page.length), time, lastSync: Date.now(), lastError: null });
    return true;
  } catch { await st.set({ lastError: "offline" }); return false; }
}

// One alarm a minute; every fifth minute it also sends. The browser puts this worker to sleep between alarms and runs the file again
// each time, so the alarm is made only when it's missing: making it again would start its wait over (the old 5-minute send never came).
const wake = async () => { if (!(await chrome.alarms.get("tick"))) await chrome.alarms.create("tick", { periodInMinutes: 1 }); };
wake();
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "tick") inLine(async () => { await tick(); const { lastTry = 0 } = await st.get("lastTry"); if (Math.abs(Date.now() - lastTry) >= 285e3) await sync(); }); });
chrome.runtime.onInstalled.addListener((d) => { if (d.reason === "install") chrome.runtime.openOptionsPage(); });
chrome.runtime.onStartup.addListener(() => inLine(sync));

// from the settings page
async function connect(code) {
  try {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, browser: BROWSER, ping: true }) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) return { error: "code" };
    if (!r.ok || !j.kid) return { error: "server" };
    await st.set({ code, kid: j.kid, q: [], time: {}, seen: {}, opened: {}, lastError: null });
    await push({ kind: "installed", ts: new Date().toISOString(), title: "Screen history connected" });
    await sync();
    return { kid: j.kid };
  } catch { return { error: "offline" }; }
}
async function stop() { // parents are told first; if that can't be sent, sharing stays on and the page says why
  const { q = [], code } = await st.get(["q", "code"]); if (!code) return { ok: true };
  await st.set({ q: [{ kind: "paused", ts: new Date().toISOString(), title: "Sharing was stopped on this browser" }, ...q] });
  if (await sync()) { await chrome.storage.local.clear(); return { ok: true }; }
  const { lastError } = await st.get("lastError");
  if (lastError === "code") { await chrome.storage.local.clear(); return { ok: true }; } // a parent already turned this code off
  await st.set({ q });
  return { error: lastError };
}
chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (m && m.type === "connect") { inLine(() => connect(m.code)).then(reply); return true; }
  if (m && m.type === "stop") { inLine(stop).then(reply); return true; }
});
