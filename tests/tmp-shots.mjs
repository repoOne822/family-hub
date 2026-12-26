import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { chromium } from "playwright";
const ROOT = process.cwd(), OUT = "shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json" };
import { data } from "./tmp-data.mjs"; fs.mkdirSync(OUT, { recursive: true });
const server = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname)); const f = fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.join(p, "index.html") : p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
await new Promise(r => server.listen(0, r)); const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
export async function open({ lang = "en", w = 1280, h = 900, scheme = "light", hash = "glance", now, patch, role = "parent", home } = {}) {
  const D = structuredClone(data); if (patch) patch(D);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, timezoneId: "America/Los_Angeles", deviceScaleFactor: w < 600 ? 2 : 1 });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => { const u = rt.request().url(); if (u.includes("supabase-js")) return rt.fulfill({ contentType: "text/javascript", body: "export const createClient=()=>window.__SB_MOCK;" }); if (u.includes("marked")) return rt.fulfill({ contentType: "text/javascript", body: "window.marked={parse:x=>x}" }); if (u.includes("purify")) return rt.fulfill({ contentType: "text/javascript", body: "window.DOMPurify={sanitize:x=>x}" }); if (u.includes("css2")) return rt.fulfill({ contentType: "text/css", body: "" }); return rt.abort(); });
  if (now) await page.clock.install({ time: new Date(now) });
  await page.addInitScript(({ D, lang, role, home }) => { try { localStorage.setItem("fh_lang", lang); if (home) localStorage.setItem("fh_parent_home", home); } catch (e) {}
    window.__calls = [];
    const q = t => { let rows = (D[t] || []).slice(); const o = { select: () => o, eq: (k, v) => { rows = rows.filter(r => r[k] === v); return o; }, neq: () => o, in: () => o, is: () => o, limit: n => { rows = rows.slice(0, n); return o; }, gte: (k, v) => { rows = rows.filter(r => String(r[k]) >= v); return o; }, lte: () => o, order: (k, x) => { const a = x && x.ascending === false ? -1 : 1; rows.sort((p, s) => String(p[k]) < String(s[k]) ? -a : a); return o; }, range: (a, b) => { rows = rows.slice(a, b + 1); return o; },
      maybeSingle: () => Promise.resolve({ data: t === "allowed_users" ? { role, kid_id: role === "kid" ? "eric" : null, display_name: "Dad" } : rows[0] || null, error: null }), single: () => o.maybeSingle(), then: (a, b) => Promise.resolve({ data: rows, error: null }).then(a, b) };
      ["insert", "upsert", "update", "delete"].forEach(m => o[m] = (...a) => { window.__calls.push([t, m, ...a]); return o; }); return o; };
    window.__SB_MOCK = { auth: { getSession: async () => ({ data: { session: { user: { email: "dad@test" } } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signOut: async () => ({}) }, from: q, rpc: async (n, p) => { window.__calls.push(["rpc", n, p]); return { data: n === "make_screen_code" ? "TEST-CODE" : null, error: null }; }, functions: { invoke: async () => ({ data: null }) }, channel: () => ({ on() { return this; }, subscribe() { return this; } }) };
  }, { D, lang, role, home });
  await page.goto(`${base}/index.html${hash ? "#" + hash : ""}`); await page.waitForTimeout(1200);
  return { page, errors, ctx };
}
export const shot = (page, n, full = true) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: full });
export const done = async () => { await browser.close(); server.close(); };

const N = "2026-12-28T15:20:00-08:00";
for (const [n, o, f] of [["desk", {}], ["phone", { w: 390, h: 844 }], ["phone-zh", { w: 390, h: 844, lang: "zh" }], ["dark", { scheme: "dark" }], ["today", { hash: "", home: "today" }], ["open", {}, async p => { for (const s of await p.$$(".glk:first-child summary")) await s.evaluate(x => { x.parentElement.open = true; }); await p.waitForTimeout(300); }], ["trend", { w: 1000 }, async p => { await p.click("#glTrend summary"); await p.waitForTimeout(500); }]]) {
  const { page, errors } = await open({ ...o, now: N }); if (f) await f(page); await shot(page, n); console.log(n, errors, await page.evaluate(() => [document.documentElement.scrollHeight, document.documentElement.scrollWidth, innerWidth, location.hash, !!document.querySelector(".glp")])); }
await done();
