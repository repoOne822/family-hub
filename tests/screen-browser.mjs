// Screen history in a real Chromium: install by dropping the zip, type the code, browse, and see it reach the (stand-in) hub.
// Every address goes to a pretend web server on this machine, so nothing real is opened. SHOTS=<folder> saves pictures.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import https from "node:https"; import { execFileSync } from "node:child_process";
import { chromium } from "playwright"; import { standIn, CODE } from "./screen-server.mjs";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sh-")), SHOTS = process.env.SHOTS, LONG = +process.env.LONG || 0;
let bad = 0; const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) bad++; }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > end) return null; await sleep(250); } };
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", `${tmp}/k.pem`, "-out", `${tmp}/c.pem`, "-days", "2", "-subj", "/CN=test"], { stdio: "ignore" });
const db = standIn();
const srv = https.createServer({ key: fs.readFileSync(`${tmp}/k.pem`), cert: fs.readFileSync(`${tmp}/c.pem`) }, async (req, res) => {
  const h = req.headers.host.split(":")[0];
  if (h.endsWith("supabase.co")) { const body = await new Promise((r) => { const c = []; req.on("data", (d) => c.push(d)); req.on("end", () => r(Buffer.concat(c))); });
    const out = await db.handle(new Request(`https://${h}${req.url}`, { method: req.method, headers: { "Content-Type": "application/json" }, body: req.method === "POST" ? body : undefined }));
    res.writeHead(out.status, Object.fromEntries(out.headers)); return res.end(await out.text()); }
  if (h === "hub.test") { const f = path.join(ROOT, path.normalize(new URL(req.url, "https://x").pathname)); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html" : "application/octet-stream" }); return res.end(fs.readFileSync(f)); }
  const t = h.includes("youtube") ? "(2) Parry riposte drill - YouTube" : h.includes("google") ? "epee rules - Google Search" : h;
  res.writeHead(200, { "Content-Type": "text/html" }); res.end(`<title>${t}</title><h1>${h}</h1>`);
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const net = [`--host-resolver-rules=MAP * 127.0.0.1:${srv.address().port}`, "--ignore-certificate-errors"];
const launch = (dir, args = [], o = {}) => chromium.launchPersistentContext(path.join(tmp, dir), { channel: "chromium", args: [...net, ...args], viewport: { width: 1280, height: 800 }, ignoreDefaultArgs: ["--disable-extensions"], ...o });
const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + ".png") }); } };

// 1) the steps on the setup page: Developer mode, drop the zip, the code page opens
const ctx = await launch("a"); const ext = await ctx.newPage(); await ext.goto("chrome://extensions");
await ext.evaluate(() => new Promise((r) => chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }, r)));
const zip = path.join(tmp, "Family Hub Screen History.zip"); fs.copyFileSync(path.join(ROOT, "screen-extension.zip"), zip);
const cdp = await ctx.newCDPSession(ext), data = { items: [], files: [zip], dragOperationsMask: 1 };
for (const type of ["dragEnter", "dragOver", "drop"]) { await cdp.send("Input.dispatchDragEvent", { type, x: 640, y: 420, data }); await sleep(300); }
const info = () => ext.evaluate(() => new Promise((r) => chrome.developerPrivate.getExtensionsInfo({}, r)));
const item = await until(async () => (await info()).find((e) => e.name === "Family Hub Screen History"));
ok(!!item, "dropping the zip on the extensions page adds it"); 
if (item) { ok(item.state === "ENABLED" && !item.manifestErrors.length && !item.runtimeErrors.length, `it's on, with no errors (${JSON.stringify([...item.manifestErrors, ...item.runtimeErrors].map((e) => e.message))})`); console.log("  kept at:", item.path || item.prettifiedPath); }
await shot(ext, "extensions-page");
fs.rmSync(zip);
const page = item && await until(() => ctx.pages().find((p) => p.url().endsWith("/options.html")));
ok(!!page, "the code page opens by itself");
if (page) {
  await page.bringToFront(); await shot(page, "code-page");
  await page.fill("#code", ""); await page.type("#code", CODE.replace(/-/g, "").toLowerCase()); ok(await page.inputValue("#code") === CODE, "he can type the code without dashes or capitals");
  await page.click("#save"); await page.waitForSelector("#on:not([hidden])", { timeout: 15000 }); ok(/Connected for Eric/.test(await page.textContent("#who")), "it connects and says for whom"); await shot(page, "connected");
  const pop = await ctx.newPage(); await pop.setViewportSize({ width: 300, height: 190 }); await pop.goto(page.url().replace("options.html", "popup.html")); ok(/is on/.test(await pop.textContent("#t")), "the toolbar button says it's on"); await shot(pop, "popup"); await pop.close();
  const web = await ctx.newPage(); await web.goto("https://www.youtube.com/watch?v=abcdefghijk&list=PRIVATE"); await sleep(3500);
  await web.goto("https://www.google.com/search?q=epee+rules&sxsrf=PRIVATE"); await sleep(3500); await web.goto("https://www.khanacademy.org/math"); await sleep(3500);
  if (LONG) { console.log(`  waiting ${LONG} min for its own clock`); await sleep(LONG * 60e3); console.log("  posts:", db.posts.length, JSON.stringify(db.rows.map((r) => [r.kind, r.domain, r.title, r.query, r.seconds]))); console.log("  waiting minutes:", JSON.stringify(await page.evaluate(() => chrome.storage.local.get(["time", "q", "lastError"])))); }
  else { const [sw] = ctx.serviceWorkers(); await sw.evaluate(() => inLine(sync)); }
  const has = (f) => db.rows.some(f);
  ok(has((r) => r.kind === "video" && r.title === "Parry riposte drill") && has((r) => r.kind === "search" && r.query === "epee rules") && has((r) => r.domain === "khanacademy.org"), "the video, the search and the site reach the hub");
  ok(!JSON.stringify(db.posts).includes("PRIVATE"), "the private parts of the addresses don't");
  await page.bringToFront(); await page.click("#clear"); await page.waitForSelector("#off:not([hidden])", { timeout: 15000 }); ok(has((r) => r.kind === "paused"), "stopping tells the hub");
}
await ctx.close();
// 2) it's still there after the browser restarts, with the downloaded zip gone
const again = await launch("a"); const p2 = await again.newPage(); await p2.goto("chrome://extensions");
ok(await until(async () => (await p2.evaluate(() => new Promise((r) => chrome.developerPrivate.getExtensionsInfo({}, r)))).some((e) => e.name === "Family Hub Screen History" && e.state === "ENABLED")), "it's still on after a restart, even with the download deleted"); await again.close();
// 3) the setup page shows the right steps for each laptop
const UA = { "mac-chrome": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36", "windows-edge": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0",
  "windows-chrome": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36", "mac-safari": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15" };
for (const [n, userAgent] of Object.entries(UA)) { const c = await launch(n, [], { userAgent, viewport: { width: 820, height: 1180 } }), p = await c.newPage(); await p.goto("https://hub.test/screen-extension/setup.html"); const t = await p.innerText("body");
  ok(n === "mac-safari" ? /doesn't work in Safari/.test(t) && !/Developer mode \(/.test(t) : /4 steps in/.test(t) && t.includes(n.includes("edge") ? "edge://extensions" : "chrome://extensions"), `setup page: ${n}`);
  if (n === "mac-chrome") { const [d] = await Promise.all([p.waitForEvent("download"), p.click("a.big[download]")]); ok(d.suggestedFilename() === "Family Hub Screen History.zip" && fs.readFileSync(await d.path()).equals(fs.readFileSync(path.join(ROOT, "screen-extension.zip"))), "its button downloads the right file"); }
  await shot(p, "setup-" + n); await c.close(); }
srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `\n${bad} problem(s)` : "\nAll real-browser screen history checks passed"); process.exit(bad ? 1 : 0);
