// 🛡️ screen-log (Bobby 2026-11-28): receives browsing history from the Family Hub browser extension on the boys' laptops
// (YouTube videos watched, Google/Bing/YouTube searches, sites + active minutes, history deleted, extension paused/removed)
// and stores it in public.screen_activity for parents. Auth = the laptop's pairing code (only its sha-256 is stored).
// Body: { code, browser?, events: [{ kind, ts, url?, title?, seconds?, domain? }] } → { ok, kid, n }
//       { code, ping: true } → { ok, kid }
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};
const out = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
}
// the hub's day starts at 5 AM Pacific (same rule as private.hub_day and shared/day.js), from the day of Dec 24, 2026
const pacificDate = (ts: string) => { const t = new Date(ts).getTime(), o: Record<string, number> = {};
  new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric" }).formatToParts(new Date(t)).forEach((p) => { o[p.type] = +p.value; });
  return new Date(Date.UTC(o.year, o.month - 1, o.day, o.hour % 24) - (t < Date.UTC(2026, 11, 24, 13) ? 0 : 5 * 36e5)).toISOString().slice(0, 10); };
const clip = (s: unknown, n: number) => (typeof s === "string" ? s.replace(/\u0000/g, "").slice(0, n) : null);

// what kind of site is it
const LEARN = /(^|\.)(khanacademy\.org|artofproblemsolving\.com|aops\.com|brilliant\.org|ixl\.com|desmos\.com|wikipedia\.org|britannica\.com|quizlet\.com|duolingo\.com|onshape\.com|tinkercad\.com|code\.org|scratch\.mit\.edu|replit\.com|github\.com|classroom\.google\.com|docs\.google\.com|slides\.google\.com|sheets\.google\.com|drive\.google\.com|canvas\..*|instructure\.com|schoology\.com|basisindependent\.com|quarrylane\.org|repoone822\.github\.io|wolframalpha\.com|mathcounts\.org|maa\.org|nationalgeographic\.com|nasa\.gov|ted\.com|coursera\.org|edx\.org|usafencing\.org|fencingtimelive\.com|askfred\.net)$/i;
const GAME = /(^|\.)(roblox\.com|minecraft\.net|poki\.com|crazygames\.com|coolmathgames\.com|friv\.com|miniclip\.com|y8\.com|kongregate\.com|itch\.io|steampowered\.com|steamcommunity\.com|epicgames\.com|fortnite\.com|chess\.com|lichess\.org|twitch\.tv|slither\.io|krunker\.io|1v1\.lol|now\.gg|unblocked.*)$/i;
const SOCIAL = /(^|\.)(tiktok\.com|instagram\.com|snapchat\.com|discord\.com|discord\.gg|reddit\.com|x\.com|twitter\.com|facebook\.com|threads\.net|pinterest\.com|whatsapp\.com|telegram\.org|omegle.*|character\.ai)$/i;
const FUNVID = /(^|\.)(netflix\.com|hulu\.com|disneyplus\.com|max\.com|primevideo\.com|crunchyroll\.com|bilibili\.com|vimeo\.com)$/i;
const LEARN_TITLE = /\b(math|amc|aops|algebra|geometry|physics|chemistry|biology|science|history|lesson|lecture|tutorial|how to solve|explained|khan|crash course|ted-?ed|fencing (drill|lesson|footwork)|onshape|cad|robotics|frc|vex|ftc|coding|python|programming|essay|grammar|vocabulary|latin|chinese lesson|mandarin)\b/i;

// things a parent should look at (never shown to the boy; parents decide what to do)
const FLAGS: [RegExp, string][] = [
  [/\b(kill (myself|me)|want to die|wanna die|suicid|self[- ]?harm|cut(ting)? myself|hurt myself|end my life|hate myself)\b/i, "Wellbeing: please check in with him gently and soon"],
  [/\b(porn|nsfw|nude|naked|sex|hentai|onlyfans|xxx|18\+)\b/i, "Adult content"],
  [/\b(bypass|get around|disable|turn off|remove|hack)\b.*\b(family link|parental|screen time|extension|filter|goguardian|securly|blocker)\b|\b(vpn|proxy|unblocked games?|incognito|delete (my )?(browser )?history|clear history)\b/i, "Trying to get around controls"],
  [/\b(gun|knife|weapon|bomb|shoot(ing)? (people|school)|fight video|gore)\b/i, "Violence or weapons"],
  [/\b(gambl|casino|bet(ting)?|robux generator|free robux|free v-?bucks|crypto)\b/i, "Gambling or scams"],
  [/\b(vape|vaping|weed|marijuana|alcohol|drunk|cigarette|nicotine)\b/i, "Drugs or alcohol"],
];
const flagOf = (s: string) => { for (const [re, why] of FLAGS) if (re.test(s)) return why; return null; };

function host(u: string) { try { return new URL(u).hostname.replace(/^www\.|^m\./, ""); } catch { return null; } }
function classify(domain: string | null, title = "") {
  if (!domain) return "other";
  if (/youtube\.com$|youtu\.be$/.test(domain)) return LEARN_TITLE.test(title) ? "learning" : "entertainment";
  if (LEARN.test(domain)) return "learning";
  if (GAME.test(domain)) return "gaming";
  if (SOCIAL.test(domain)) return "social";
  if (FUNVID.test(domain)) return "entertainment";
  return "other";
}
// search query from a search-results URL
function searchOf(u: string) {
  try {
    const x = new URL(u), h = x.hostname.replace(/^www\./, "");
    if (/(^|\.)google\.[a-z.]+$/.test(h) && x.pathname === "/search") return { engine: "Google", q: x.searchParams.get("q") };
    if (/bing\.com$/.test(h) && x.pathname === "/search") return { engine: "Bing", q: x.searchParams.get("q") };
    if (/duckduckgo\.com$/.test(h)) return { engine: "DuckDuckGo", q: x.searchParams.get("q") };
    if (/search\.yahoo\.com$/.test(h)) return { engine: "Yahoo", q: x.searchParams.get("p") };
    if (/youtube\.com$/.test(h) && x.pathname === "/results") return { engine: "YouTube", q: x.searchParams.get("search_query") };
  } catch { /* ignore */ }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return out({ ok: true });
  if (req.method !== "POST") return out({ ok: true, service: "screen-log" });
  let body: any; try { body = await req.json(); } catch { return out({ error: "bad json" }, 400); }
  const code = String(body?.code || "").trim().toUpperCase();
  if (!/^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/.test(code)) return out({ error: "bad code" }, 401);
  const { data: dev, error: devErr } = await sb.from("screen_devices").select("id,kid,revoked").eq("token_hash", await sha(code)).maybeSingle();
  if (devErr) return out({ error: "try again" }, 503); // a hiccup here isn't a code that was turned off
  if (!dev || dev.revoked) return out({ error: "unknown code" }, 401);
  await sb.from("screen_devices").update({ last_seen: new Date().toISOString(), browser: clip(body.browser, 40) }).eq("id", dev.id);
  if (body.ping) return out({ ok: true, kid: dev.kid });

  const evs = Array.isArray(body.events) ? body.events.slice(0, 300) : [];
  const rows: any[] = [];
  const now = Date.now();
  for (const e of evs) {
    const t = Date.parse(e?.ts); if (!isFinite(t) || t > now + 5 * 60e3 || t < now - 45 * 864e5) continue;
    const ts = new Date(t).toISOString(), url = clip(e.url, 600), title0 = clip(e.title, 300) || "";
    let kind = String(e.kind || "site"), domain = clip(e.domain, 120) || (url ? host(url) : null), title: string | null = title0 || null, query: string | null = null;
    if (!["video", "search", "site", "time", "deleted", "paused", "removed", "installed"].includes(kind)) continue;
    if (url && (kind === "site" || kind === "video" || kind === "search")) {
      const s = searchOf(url);
      if (s && s.q) { kind = "search"; query = s.q.slice(0, 300); title = s.engine; }
      else if (/youtube\.com$/.test(domain || "") && /\/(watch|shorts\/)/.test(url)) { kind = "video"; title = title0.replace(/\s*-\s*YouTube\s*$/i, "") || null; }
      else if (kind !== "site") kind = "site";
    }
    const cat = kind === "search" ? (title === "YouTube" ? "entertainment" : "other") : classify(domain, title || "");
    const flag = kind === "deleted" ? "History was deleted on this laptop" : kind === "removed" ? "The extension was removed or turned off" : kind === "paused" ? "Tracking was paused" : flagOf(`${query || ""} ${kind === "video" ? title || "" : ""} ${url || ""}`);
    rows.push({ kid: dev.kid, device_id: dev.id, ts, date: pacificDate(ts), kind, title, query, url: kind === "time" ? null : url, domain, category: kind === "search" && query && LEARN_TITLE.test(query) ? "learning" : cat, seconds: kind === "time" ? Math.max(0, Math.min(3600, Number(e.seconds) || 0)) : null, flag });
  }
  if (rows.length) {
    const { error } = await sb.from("screen_activity").insert(rows);
    // a resent batch hits the dedupe index → insert one by one: duplicates (23505) and rows the table can't take (22…, 23…) are skipped,
    // anything else means the database had a problem, so the laptop keeps its list and tries again
    if (error) for (const r of rows) { const { error: e } = await sb.from("screen_activity").insert(r); if (e && !/^2[23]/.test(e.code || "")) return out({ error: "try again" }, 503); }
  }
  return out({ ok: true, kid: dev.kid, n: rows.length });
});
