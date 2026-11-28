// Family Hub Screen History — background worker (Chrome, Edge, Brave, Arc, Opera, Firefox).
// Sends to the parents' Family Hub: pages opened (with titles, so YouTube video names and search words come through),
// active minutes per site (only while the window is focused and the computer isn't idle), history deletions, and pauses.
// Nothing is sent until a parent enters this laptop's pairing code in Options.
const API = "https://iiplawparuxicjyflhzu.supabase.co/functions/v1/screen-log";
const B = typeof browser !== "undefined" ? browser : chrome;
const st = { get: (k) => B.storage.local.get(k), set: (o) => B.storage.local.set(o) };
const BROWSER = (() => { const u = navigator.userAgent; return /Firefox\//.test(u) ? "Firefox" : /Edg\//.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : /Brave/.test(u) || navigator.brave ? "Brave" : "Chrome"; })();

const isWeb = (u) => /^https?:\/\//.test(u || "") && !/^https:\/\/iiplawparuxicjyflhzu\.supabase\.co/.test(u);
const host = (u) => { try { return new URL(u).hostname.replace(/^www\.|^m\./, ""); } catch { return null; } };
// key decides what counts as "the same thing": every video / search is its own item; other sites once per 10 minutes per domain
const keyOf = (u) => { try { const x = new URL(u), h = x.hostname; if (/youtube\.com$/.test(h) && /^\/(watch|shorts\/)/.test(x.pathname)) return "v:" + (x.searchParams.get("v") || x.pathname); if (/\/(search|results)$/.test(x.pathname) || x.searchParams.get("q")) return "s:" + h + ":" + (x.searchParams.get("q") || x.searchParams.get("search_query") || x.searchParams.get("p")); return "d:" + host(u); } catch { return null; } };

async function queue(ev) {
  const { q = [] } = await st.get("q");
  q.push(ev);
  await st.set({ q: q.slice(-2000) });
}

// pages + titles
const pending = new Map(); // tabId → timer, so we wait for the real title (YouTube changes it after load)
B.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (!tab || !isWeb(tab.url) || !(info.title || info.status === "complete" || info.url)) return;
  clearTimeout(pending.get(tabId));
  pending.set(tabId, setTimeout(() => record(tab.url, tab.title, tab.incognito), 2500));
});
async function record(url, title, incog) {
  const { code } = await st.get("code"); if (!code) return;
  const k = keyOf(url); if (!k) return;
  const { seen = {} } = await st.get("seen"), now = Date.now(), gap = k.startsWith("d:") ? 10 * 60e3 : 30 * 60e3;
  if (seen[k] && now - seen[k] < gap) return;
  seen[k] = now;
  for (const s in seen) if (now - seen[s] > 3600e3) delete seen[s];
  await st.set({ seen });
  await queue({ kind: "site", ts: new Date().toISOString(), url, title: (incog ? "[private window] " : "") + (title || "") });
}

// history deleted (whole history or single items) — parents see that it happened
B.history.onVisitRemoved.addListener(async (r) => {
  const { code } = await st.get("code"); if (!code) return;
  await queue({ kind: "deleted", ts: new Date().toISOString(), title: r.allHistory ? "All history cleared" : `${(r.urls || []).length} item(s) removed`, url: r.allHistory ? null : (r.urls || [])[0] || null });
});

// active time: once a minute, if a browser window is focused and the person is active, add 60 s to that site
async function tick() {
  const { code } = await st.get("code"); if (!code) return;
  const idle = await new Promise((res) => B.idle.queryState(90, res));
  if (idle !== "active") return;
  let win; try { win = await B.windows.getLastFocused({ populate: true }); } catch { return; }
  if (!win || !win.focused) return;
  const tab = (win.tabs || []).find((t) => t.active); if (!tab || !isWeb(tab.url)) return;
  const d = host(tab.url), slot = new Date(Math.floor(Date.now() / 900e3) * 900e3).toISOString(); // 15-minute slots
  const { time = {} } = await st.get("time"), k = slot + "|" + d;
  time[k] = (time[k] || 0) + 60;
  await st.set({ time });
}

async function sync() {
  const { code, q = [], time = {} } = await st.get(["code", "q", "time"]); if (!code) return;
  const nowSlot = new Date(Math.floor(Date.now() / 900e3) * 900e3).toISOString();
  const tEv = Object.entries(time).filter(([k]) => k.split("|")[0] < nowSlot).map(([k, s]) => ({ kind: "time", ts: k.split("|")[0], domain: k.split("|")[1], seconds: s }));
  const events = q.concat(tEv).slice(0, 300);
  try {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(events.length ? { code, browser: BROWSER, events } : { code, browser: BROWSER, ping: true }) });
    if (!r.ok) { await st.set({ lastError: `${r.status}`, lastTry: Date.now() }); return; }
    const sentQ = Math.min(q.length, 300);
    const left = (await st.get("q")).q || [];
    const keepT = {}; for (const [k, s] of Object.entries((await st.get("time")).time || {})) if (!(k.split("|")[0] < nowSlot) || tEv.length + sentQ > 300) keepT[k] = s;
    await st.set({ q: left.slice(sentQ), time: keepT, lastSync: Date.now(), lastError: null });
  } catch (e) { await st.set({ lastError: "offline", lastTry: Date.now() }); }
}

B.alarms.create("tick", { periodInMinutes: 1 });
B.alarms.create("sync", { periodInMinutes: 5 });
B.alarms.onAlarm.addListener((a) => { if (a.name === "tick") tick(); if (a.name === "sync") sync(); });
B.runtime.onInstalled.addListener((d) => { if (d.reason === "install") B.runtime.openOptionsPage(); });
B.runtime.onStartup && B.runtime.onStartup.addListener(() => sync());
B.runtime.onMessage.addListener((m, _s, reply) => {
  if (m && m.type === "syncNow") { sync().then(() => st.get(["lastSync", "lastError"]).then(reply)); return true; }
  if (m && m.type === "paused") { queue({ kind: "paused", ts: new Date().toISOString(), title: "Pairing code removed" }).then(() => sync()).then(() => reply({ ok: true })); return true; }
});
