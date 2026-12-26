// A stand-in for the hub's server: the real screen-log code (supabase/functions/screen-log/index.ts) on a database kept in memory.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { stripTypeScriptTypes } from "node:module";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
export const CODE = "0A1B-2C3D-4E5F", CODE2 = "1111-2222-3333"; // made up: they open nothing
export function standIn() {
  const db = { now: null, devices: [{ id: 1, kid: "eric", revoked: false, token_hash: crypto.createHash("sha256").update(CODE).digest("hex") }, { id: 2, kid: "eric", revoked: false, token_hash: crypto.createHash("sha256").update(CODE2).digest("hex") }], rows: [], posts: [], down: false, full: false }; // now: a test can set its own clock
  class D extends Date { constructor(...a) { super(...(a.length ? a : [db.now ? db.now() : Date.now()])); } static now() { return db.now ? db.now() : Date.now(); } }
  const key = (r) => [r.kid, r.device_id, r.kind, r.ts, r.url || "", r.domain || ""].join("|"); // same as the screen_activity_dedupe_device index
  const from = (t) => t === "screen_devices" ? {
    select: () => ({ eq: (_c, h) => ({ maybeSingle: async () => (db.down ? { data: null, error: { message: "down" } } : { data: db.devices.find((d) => d.token_hash === h) || null }) }) }),
    update: (v) => ({ eq: async (_c, id) => { Object.assign(db.devices.find((d) => d.id === id), v); return {}; } }) }
    : { insert: async (rs) => { if (db.full) return { error: { code: "57014" } }; rs = [].concat(rs); const have = new Set(db.rows.map(key)); for (const r of rs) { if (have.has(key(r))) return { error: { code: "23505" } }; have.add(key(r)); } db.rows.push(...rs); return {}; } };
  let handler; const src = stripTypeScriptTypes(fs.readFileSync(path.join(ROOT, "supabase/functions/screen-log/index.ts"), "utf8")).replace(/^import .*$/m, "");
  new Function("Deno", "createClient", "Date", src)({ env: { get: () => "x" }, serve: (h) => { handler = h; } }, () => ({ from }), D);
  db.handle = async (req) => { if (req.method === "POST") db.posts.push(await req.clone().json()); return handler(req); };
  return db;
}
