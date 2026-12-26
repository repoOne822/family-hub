// Screen history in a real Chromium: load the unzipped download, type the code, browse, and see it reach the (stand-in) hub.
// Every address goes to a pretend web server on this machine, so nothing real is opened. SHOTS=<folder> saves pictures.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import https from "node:https"; import { execFileSync } from "node:child_process";
import { chromium } from "playwright"; import { standIn, CODE } from "./screen-server.mjs";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sh-")), SHOTS = process.env.SHOTS;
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

// 1) the downloaded zip, unzipped, loads as an extension and the code page opens
const folder = path.join(tmp, "Family Hub Screen History"); execFileSync("unzip", ["-q", path.join(ROOT, "screen-extension.zip"), "-d", folder]);
const load = [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`];
// The browser may open the code page in the empty first tab, so look for it before opening anything else. Five fresh installs, to catch a page that opens only sometimes.
const codePage = (c) => until(() => c.pages().find((p) => p.url().endsWith("/options.html")), 20000); let opened = 0;
for (let i = 0; i < 4; i++) { const c = await launch("fresh" + i, load); if (await codePage(c)) opened++; else console.log("  no code page; tabs:", c.pages().map((p) => p.url())); await c.close(); }
const ctx = await launch("a", load), page = await codePage(ctx); if (page) opened++;
ok(opened === 5, `the code page opens by itself (${opened} of 5 fresh installs)`);
const ext = await ctx.newPage(); await ext.goto("chrome://extensions");
const info = (p) => p.evaluate(() => new Promise((r) => chrome.developerPrivate.getExtensionsInfo({}, r)));
const item = await until(async () => (await info(ext)).find((e) => e.name === "Family Hub Screen History"));
ok(item && item.state === "ENABLED" && !item.manifestErrors.length && !item.runtimeErrors.length, `it loads with no errors (${JSON.stringify([...(item?.manifestErrors || []), ...(item?.runtimeErrors || [])].map((e) => e.message))})`);
if (item) console.log("  what the browser says it can do:", JSON.stringify(item.permissions?.simplePermissions?.map((x) => x.message)));
await shot(ext, "extensions-page");
if (page) {
  await page.bringToFront(); await shot(page, "code-page");
  await page.fill("#code", ""); await page.type("#code", CODE.replace(/-/g, "").toLowerCase()); ok(await page.inputValue("#code") === CODE, "he can type the code without dashes or capitals");
  await page.click("#save"); await page.waitForSelector("#on:not([hidden])", { timeout: 15000 }); ok(/Connected for Eric/.test(await page.textContent("#who")), "it connects and says for whom"); await shot(page, "connected");
  const pop = await ctx.newPage(); await pop.setViewportSize({ width: 300, height: 190 }); await pop.goto(page.url().replace("options.html", "popup.html")); ok(/is on/.test(await pop.textContent("#t")), "the toolbar button says it's on"); await shot(pop, "popup"); await pop.close();
  const web = await ctx.newPage(); await web.goto("https://www.youtube.com/watch?v=abcdefghijk&list=PRIVATE"); await sleep(3500);
  await web.goto("https://www.google.com/search?q=epee+rules&sxsrf=PRIVATE"); await sleep(3500); await web.goto("https://www.khanacademy.org/math"); await sleep(3500);
  const [sw] = ctx.serviceWorkers(); await sw.evaluate(() => inLine(() => sync()));
  const has = (f) => db.rows.some(f);
  ok(has((r) => r.kind === "video" && r.title === "Parry riposte drill") && has((r) => r.kind === "search" && r.query === "epee rules") && has((r) => r.domain === "khanacademy.org"), "the video, the search and the site reach the hub");
  ok(!JSON.stringify(db.posts).includes("PRIVATE"), "the private parts of the addresses don't");
  await page.bringToFront(); await page.click("#clear"); await page.waitForSelector("#off:not([hidden])", { timeout: 15000 }); ok(has((r) => r.kind === "paused"), "stopping tells the hub");
  const after = (await info(ext)).find((e) => e.name === "Family Hub Screen History"); ok(!after.runtimeErrors.length, `no errors after all that (${JSON.stringify(after.runtimeErrors.map((e) => e.message))})`);
}
await ctx.close();
// 2) the setup page shows the right steps for each laptop
const UA = { "mac-chrome": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36", "windows-edge": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0",
  "windows-chrome": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36", "mac-safari": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15" };
for (const [n, userAgent] of Object.entries(UA)) { const c = await launch(n, [], { userAgent, viewport: { width: 820, height: 1180 } }), p = await c.newPage(); await p.goto("https://hub.test/screen-extension/setup.html"); const t = await p.innerText("body");
  ok(n === "mac-safari" ? /doesn't work in Safari/.test(t) && !/Developer mode \(/.test(t) : /5 steps in/.test(t) && t.includes(n.includes("edge") ? "edge://extensions" : "chrome://extensions"), `setup page: ${n}`);
  if (n === "mac-chrome") { const [d] = await Promise.all([p.waitForEvent("download"), p.click("a.big[download]")]); ok(d.suggestedFilename() === "Family Hub Screen History.zip" && fs.readFileSync(await d.path()).equals(fs.readFileSync(path.join(ROOT, "screen-extension.zip"))), "its button downloads the right file"); }
  await shot(p, "setup-" + n); await c.close(); }
srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `\n${bad} problem(s)` : "\nAll real-browser screen history checks passed"); process.exit(bad ? 1 : 0);
