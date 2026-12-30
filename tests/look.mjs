import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { chromium } from "playwright";
const ROOT = process.cwd(); fs.mkdirSync("look", { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript" };
const srv = http.createServer((q, r) => { const u = new URL(q.url, "http://x").pathname;
  if (u === "/w.html") { r.writeHead(200, { "content-type": "text/html" }); return r.end('<body style="margin:0"><iframe id=f src="/physics/index.html?k=eric" style="border:0;width:100vw;height:100vh"></iframe>'); }
  const p = path.join(ROOT, u); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "text/plain" }); fs.createReadStream(p).pipe(r); });
await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), errs = [];
for (const [nm, vw, vh] of [["phone", 390, 1500], ["wide", 1100, 1000]]) {
  const c = await b.newContext({ viewport: { width: vw, height: vh } }), p = await c.newPage(); p.on("pageerror", e => errs.push(String(e)));
  await p.clock.install({ time: new Date("2027-01-02T10:00:00-08:00") }); await p.addInitScript(() => { window.__PRWAIT = 0; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/w.html`); await p.waitForTimeout(800);
  const f = p.frames()[1], shot = async n => { await p.clock.runFor(700); await p.screenshot({ path: `look/${nm}-${n}.png` }); }, ev = s => f.evaluate(s);
  await shot("1home"); await f.click("#hourBtn"); await shot("2warm");
  const go = async (id, s, k, n) => { await ev(`(() => { const X = __phy.HOUR._, d = X.D(); d.part = "climb"; d.idea = "${id}"; d.step = ${s}; d.teach = null; for (let i = 0; i < 60; i++) { d.cur = null; X.screen(); if ((d.lk || {})["${id}.${s}"] === ${k}) break; } })()`); await shot(n); };
  await go("disp", 1, 1, "3line"); await go("dtg", 2, 1, "4graph"); await go("net", 1, 0, "5forces"); await go("wparts", 0, 0, "6wave"); await go("vtg", 2, 0, "7vt"); await go("fma", 3, 0, "8calc"); await go("dtg", 2, 0, "8two"); await go("disp", 2, 0, "8nl3");
  await ev(`(() => { const X = __phy.HOUR._, d = X.D(); d.cur = null; d.part = "learn"; d.teach = { id: "dtg", s: 1, why: "first", big: 1 }; X.screen(); })()`); await shot("9idea");
  await f.click("#hNext"); await f.click("#hNext"); await f.click("#hNext"); await shot("10example");
  await ev(`(() => { const X = __phy.HOUR._, d = X.D(); d.teach = null; d.part = "say"; X.screen(); })()`); await shot("11say");
  const bars = await ev("document.documentElement.scrollWidth - innerWidth"); if (bars > 1) errs.push(nm + " scrolls sideways " + bars); await c.close(); }
await b.close(); srv.close(); console.log(errs.join("\n") || "no errors"); process.exit(errs.length ? 1 : 0);
