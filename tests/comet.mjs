// Comet the Code Pup (Jonah, Jan 2027): every puzzle can be solved, needs the idea it teaches, and the blocks given at the start don't solve it. Run: node tests/comet.mjs
import fs from "node:fs";
import path from "node:path";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
await import("../comet/engine.js"); await import("../comet/art.js");
const C = globalThis.COMET, ART = globalThis.ART; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log(`✗ ${m}`); } return c; }, say = m => console.log(`✓ ${m}`);
const ALL = C.WORLDS.flatMap(w => w.levels.map((L, i) => [`${w.id}-${i + 1}`, L, w])), flat = l => l.flatMap(b => [b, ...flat(b.body || [])]);

for (const [id, L] of ALL) {
  const x = C.runLevel(L, L.sol), n = C.count(L.sol.flag), m = C.count(L.sol.bark || []), all = flat([...L.sol.flag, ...(L.sol.bark || [])]);
  ok(x.win, `${id}: the solution works (${x.end})`); ok(n <= L.max && m <= (L.boltMax || L.max), `${id}: the solution fits in the blocks he gets`);
  ok(all.every(b => L.pal.includes(b.t) || (L.lock && (L.sol.bark || []).includes(b))), `${id}: he has every block he needs`); ok(all.every(b => b.t !== "repeat" || (b.n >= 2 && b.n <= 9)), `${id}: he can pick every number`);
  ok(new Set(L.maps.map(r => r.map(q => q.length)).flat()).size >= 1 && L.maps.every(r => r.every(q => q.length === r[0].length)), `${id}: the map is a rectangle`); ok(L.pal.every(t => C.BLOCKS[t] && ART.ic(t).length > 60), `${id}: every block has a picture`);
  if (L.start) ok(!C.runLevel(L, Object.assign({ flag: [], bark: [] }, C.clone(L.start))).win, `${id}: the plan it starts with still needs work`);
  ok(L.say && L.say.length < 130 && !/\p{Extended_Pictographic}/u.test(L.say), `${id}: short enough to hear`);
}
say(`${ALL.length} puzzles can be solved with the blocks given`);

// "bugs" points at the blocks that are really wrong: running the plan stops at the first of them, or leaves him short
for (const [id, L] of ALL.filter(x => x[1].bugs)) { const x = C.runLevel(L, C.clone(L.start)), at = C.clone(L.start).flag.length, p = C.clone(L.start), y = C.runLevel(L, p); ok(p.flag.indexOf(y.runs[0].bad) === L.bugs[0] && at, `${id}: Go stops at the first bug (${x.end})`); }
say("fix-the-bug puzzles stop at the bug");

// Worlds 3, 4 and 6 (after its first puzzle): without loops and ifs there is no plan short enough. The shortest plain plan, found by trying every move from every state.
function plain(L, rows) { const M = C.parse(rows, L.at), mv = L.pal.filter(t => !C.HOLDS[t]), seen = new Set(), key = q => q.join("|"); let now = [[[], 0]], n = 0; while (now.length && n <= L.max) { const nx = []; for (const [p] of now) { const x = C.play(rows, { flag: p }, L.at); if (x.end === "win") return n; if (p.length && !["short", "bones", "unpainted", "empty"].includes(x.end)) continue; const k = key([x.pos, Object.keys(x.got).sort(), Object.keys(x.dug).sort(), Object.entries(x.paint).sort()]); if (seen.has(k)) continue; seen.add(k); for (const t of mv) nx.push([p.concat({ t })]); } now = nx; n++; } void M; return Infinity; }
for (const [id, L, w] of ALL) if (w.id === 3 || w.id === 4 || (w.id === 6 && id !== "6-1")) { const need = Math.max(...L.maps.map(m => plain(L, m))); let one = need > L.max; if (!one && L.maps.length > 1) { const P = []; (function grow(p) { if (p.length) P.push(p); if (p.length < L.max) L.pal.filter(t => !C.HOLDS[t]).forEach(t => grow(p.concat({ t }))); })([]); one = !P.some(p => C.runLevel(L, { flag: p }).win); } ok(one, `${id}: can't be done without the new block`); }
say("loop, pattern and if puzzles need loops and ifs");

// what goes wrong is named correctly
const why = (rows, s, at) => C.play(rows, { flag: s.split(" ").filter(Boolean).map(t => ({ t })) }, at).end;
ok(why(["S.H"], "") === "empty" && why(["S.H"], "right") === "short" && why(["S.H"], "right right") === "win" && why(["S.H"], "right right right") === "edge" && why(["SH."], "right right") === "short", "home means stopping there");
ok(why(["S#H"], "right") === "rock" && why(["S#H"], "hop") === "win" && why(["SbH"], "right right") === "win" && why(["b..", "S.H"], "right right") === "bones" && why(["SgH"], "right") === "gate", "rocks, hops, bones and gates");
ok(why(["yy."], "gold right gold", [0, 0]) === "win" && why(["yy."], "gold right blue", [0, 0]) === "color" && why(["yy."], "gold right gold right gold", [0, 0]) === "extra" && why(["yy."], "gold", [0, 0]) === "unpainted" && why(["SdH"], "dig") === "hole", "paint and digging");
ok(C.play(["S..H"], { flag: [{ t: "until", body: [] }] }).end === "hollow" && C.play(["S..H"], { flag: [{ t: "until", body: [{ t: "ifrock", body: [{ t: "hop" }] }] }] }).end === "stuck", "a loop that goes nowhere stops after one turn");
{ const x = C.play(["S.R.H"], { flag: [{ t: "bark" }], bark: [{ t: "bark" }] }); ok(x.end === "short" && x.steps.length === 1, "Bolt can't set himself off"); }
ok(C.passed(["S.H."], C.play(["S.H."], { flag: [1, 2, 3].map(() => ({ t: "right" })) })) && !C.passed(["S.Hb"], C.play(["S.Hb"], { flag: [1, 2, 3].map(() => ({ t: "right" })) })), "past home is only said when he had every bone");
say("mistakes are named correctly");

// the help button: from nothing, and from his own half-right plans, it leads to a working plan without giving the last block, and never removes one of his
for (const [id, L] of ALL) { const P = C.clone(L.start || {}), prog = Array.isArray(P) ? { flag: [], bark: [] } : Object.assign({ flag: [], bark: [] }, P); if (L.bugs) { ok(!!L.tip, `${id}: a tip for the bug`); continue; } let n = 0, h; while ((h = C.help(L, prog)) && n++ < 40) { if (h.k === "add") h.list.push(Object.assign({ t: h.want.t }, h.want.body ? { body: [] } : {}, h.want.n ? { n: 2 } : {})); else if (h.k === "num") h.b.n = h.want.n; else { ok(false, `${id}: help went wrong (${h.k})`); break; } } ok(C.runLevel(L, prog).win, `${id}: following the help works`); }
{ const L = C.WORLDS[0].levels[2], h = C.help(L, { flag: ["up", "right"].map(t => ({ t })) }); ok(h.k === "diff" && h.want.t === "up" && h.b.t === "right" && C.help(L, { flag: C.clone(L.sol.flag).concat({ t: "up" }) }).k === "extra", "help names the first block that differs"); }
say("help is right and keeps his blocks");

// the hub: his page and the parents' page know it, nothing about points or the database
const app = read("app.js"), page = read("comet/index.html"), code = ["engine", "art", "blocks", "studio", "game"].map(f => read(`comet/${f}.js`)).join("\n");
ok(+(/COMET_ALL = (\d+)/.exec(app) || [])[1] === ALL.length, "the hub shows the right number of puzzles"); ok(/"comet\/": \{ id: "comet"/.test(app) && /COMET_KIDS = \["jonah"\]/.test(app), "the card is on Jonah's page only");
ok(!/fhAward|award_app_points|supabase/.test(code), "no points, no database calls"); ok(/shared\/day\.js/.test(page) && !/https?:\/\//.test(code), "time counts as in his other games, and nothing is loaded from elsewhere");
ok(!/lives|hurry|faster!|time's up/i.test(ALL.map(x => x[1].say).join(" ")), "no pressure in what it says"); say("hub wiring");
console.log(bad ? `\n${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
