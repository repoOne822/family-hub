// 🐶 Comet the Code Pup: the rules of the puzzles, with no screen in them, so tests/comet.mjs can play every level.
// A program is { flag: [blocks], bark: [blocks] }: Comet runs "flag" when the flag is tapped; Bolt the robot runs "bark" each time Comet barks.
// A block is { t, n?, body? }: t = its kind, n = how many times (repeat), body = the blocks inside it.
(function (g) {
  const MOVE = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };
  const HOLDS = { repeat: 1, until: 1, ifrock: 1, ifbone: 1 }; // blocks with room for other blocks inside
  // what each block is called: word on the block, and what the voice says
  const BLOCKS = {
    right: ["right", "right"], left: ["left", "left"], up: ["up", "up"], down: ["down", "down"],
    hop: ["hop", "hop over"], dig: ["dig", "dig"], bark: ["bark", "bark"],
    gold: ["gold", "paint gold"], blue: ["blue", "paint blue"],
    repeat: ["again", "do it again and again"], until: ["until home", "keep going until home"],
    ifrock: ["if rock", "if there is a rock"], ifbone: ["if bone", "if there is a bone"]
  };
  // Maps: . floor, # rock, S Comet, H home, b bone he must pick up, d bone in the ground he must dig up, R Bolt, g gate, o button that opens it,
  //       y / u tiles to paint gold / blue
  const ARROWS = ["right", "left", "up", "down"];
  const r = (n, ...body) => ({ t: "repeat", n, body }), until = (...body) => ({ t: "until", body }), rock = (...body) => ({ t: "ifrock", body }), bone = (...body) => ({ t: "ifbone", body });
  const p = s => s.split(" ").filter(Boolean).map(t => ({ t }));
  const WORLDS = [
    { id: 1, ic: "🦴", n: "Bone Moon", idea: "Order", teach: "Blocks run from top to bottom, one at a time.", say: "Snap blocks under the flag. Comet does them from top to bottom.", color: "#8b7cf6", gift: "cat", levels: [
      { say: "Help Comet get to his rocket! Tap the right block three times. Then press Go.", maps: [["S..H"]], pal: ["right"], max: 3, sol: { flag: p("right right right") } },
      { say: "Rocks are in the way! Help Comet go around them.", maps: [["..H", ".#.", "S#."]], pal: ["right", "up"], max: 4, sol: { flag: p("up up right right") } },
      { say: "Get the bone first. Then go home.", maps: [["b..", ".#.", "S.H"]], pal: ARROWS, max: 6, sol: { flag: p("up up right right down down") } },
      { say: "Two bones! Plan the whole path before you press Go.", maps: [["S.b.", "##..", "b..H"]], pal: ARROWS, max: 11, sol: { flag: p("right right down down left left right right right") } },
      { say: "This moon is a maze. Go slow and plan it.", maps: [["S#.b.", "..#..", "#...#", "..#.H"]], pal: ARROWS, max: 12, sol: { flag: p("down right down right right up up down down down right") } }
    ] },
    { id: 2, ic: "🐞", n: "Bug Bay", idea: "Fix the bug", teach: "Run it, find the step that goes wrong, change only that step.", say: "Oh no, these plans have bugs. Press Go, watch where it goes wrong, and fix it.", color: "#2fbf71", gift: "robot", levels: [
      { say: "One block is wrong. Press Go and watch. Then drag it out and put a new one in.", maps: [["S..", "##.", "H.."]], pal: ARROWS, max: 6, start: { flag: p("right right down right left left") }, sol: { flag: p("right right down down left left") }, bugs: [3], tip: "What should the red block be?" },
      { say: "One block is missing. Press Go and watch. Then drag one in.", maps: [["..b.", ".##.", "S#.H"]], pal: ARROWS, max: 7, start: { flag: p("up up right right down down") }, sol: { flag: p("up up right right right down down") }, bugs: [4], tip: "One block is missing, just before the red block." },
      { say: "There is one block too many. Drag it away.", maps: [["H.#", "#..", "S.#"]], pal: ARROWS, max: 6, start: { flag: p("right up up up left") }, sol: { flag: p("right up up left") }, bugs: [3], tip: "Is the red block one too many?" },
      { say: "Two blocks are mixed up. Swap them.", maps: [["S#..H", ".#.#.", "...#."]], pal: ARROWS, max: 8, start: { flag: p("down down right right up right up right") }, sol: { flag: p("down down right right up up right right") }, bugs: [5, 6], tip: "Swap the red block with the one under it." },
      { say: "This one has two bugs. Find them one at a time.", maps: [["b.#H", ".#..", "..#.", "S..."]], pal: ARROWS, max: 12, start: { flag: p("up up up down right down right right down up up up") }, sol: { flag: p("up up up down down down right right right up up up") }, bugs: [4, 8], tip: "What should the red block be?" }
    ] },
    { id: 3, ic: "🔁", n: "Loop Planet", idea: "Loops", teach: "A repeat block does the blocks inside it again and again.", say: "The again block does things over and over!", color: "#f59e0b", gift: "dino", levels: [
      { say: "It's far, but two blocks can do it! Put right inside the again block. Then tap the number.", maps: [["S.....H"]], pal: ["right", "repeat"], max: 2, sol: { flag: [r(6, ...p("right"))] } },
      { say: "Go all the way up. Then go all the way right. Use two again blocks.", maps: [["....H", ".####", ".####", ".####", "S####"]], pal: ["right", "up", "repeat"], max: 4, sol: { flag: [r(4, ...p("up")), r(4, ...p("right"))] } },
      { say: "Stairs! What does Comet do on every step?", maps: [["####H", "###..", "##..#", "#..##", "S.###"]], pal: ["right", "up", "repeat"], max: 3, sol: { flag: [r(4, ...p("right up"))] } },
      { say: "Long stairs with bones. Find the part that happens again.", maps: [["######H", "####b..", "##b..##", "S..####"]], pal: ["right", "up", "repeat"], max: 4, sol: { flag: [r(3, ...p("right right up"))] } },
      { say: "Down, a long way right, then up. To go on after the again block, tap its bottom.", maps: [["S#####H", "......."]], pal: ARROWS.concat("repeat"), max: 4, sol: { flag: [...p("down"), r(6, ...p("right")), ...p("up")] } },
      { say: "Up, over, down, over. Comet does it again and again!", maps: [["b.b.b..", "Sb.b.bH"]], pal: ARROWS.concat("repeat"), max: 5, sol: { flag: [r(3, ...p("up right down right"))] } }
    ] },
    { id: 4, ic: "🎨", n: "Star Painter", idea: "Patterns", teach: "A picture or pattern can be one small piece, repeated.", say: "Comet can paint the floor. Paint every star tile, and no others.", color: "#ec4899", gift: "unicorn", levels: [
      { say: "Paint all five tiles gold. Paint, then move, again and again.", maps: [["yyyyy."]], at: [0, 0], pal: ["gold", "right", "repeat"], max: 3, sol: { flag: [r(5, ...p("gold right"))] } },
      { say: "Look, every other tile. What happens again?", maps: [["y.y.y.y.."]], at: [0, 0], pal: ["gold", "right", "repeat"], max: 4, sol: { flag: [r(4, ...p("gold right right"))] } },
      { say: "Gold, blue, gold, blue. Make the pattern!", maps: [["yuyuyu."]], at: [0, 0], pal: ["gold", "blue", "right", "repeat"], max: 5, sol: { flag: [r(3, ...p("gold right blue right"))] } },
      { say: "Paint a slide of stars.", maps: [["y....", ".y...", "..y..", "...y.", "....."]], at: [0, 0], pal: ["gold", "blue", "right", "down", "repeat"], max: 4, sol: { flag: [r(4, ...p("gold right down"))] } },
      { say: "Paint three towers. Make one tower, then do it again.", maps: [["y.y.y..", "y.y.y.."]], at: [0, 1], pal: ["gold", "up", "right", "down", "repeat"], max: 7, sol: { flag: [r(3, ...p("gold up gold down right right"))] } },
      { say: "Draw a big square! Each side is one again block. Leave the corner for the next side.", maps: [["yyyy", "y..y", "y..y", "yyyy"]], at: [0, 0], pal: ["gold"].concat(ARROWS, "repeat"), max: 12, sol: { flag: [r(3, ...p("gold right")), r(3, ...p("gold down")), r(3, ...p("gold left")), r(3, ...p("gold up"))] } }
    ] },
    { id: 5, ic: "📣", n: "Signal Station", idea: "Signals", teach: "One thing can start another: when Comet barks, Bolt runs his own blocks.", say: "Bolt the robot has his own blocks.", color: "#06b6d4", gift: "alien", levels: [
      { say: "Bolt is in the way! He goes up when he hears a bark. Make Comet bark, then go home.", maps: [["##.##", "S.R.H"]], pal: ["right", "bark"], max: 5, start: { bark: p("up") }, lock: 1, sol: { flag: p("bark right right right right"), bark: p("up") } },
      { say: "Now you tell Bolt what to do when he hears the bark.", maps: [["S..R..H", "###.###"]], pal: ["right", "down", "bark", "repeat"], max: 3, boltMax: 2, sol: { flag: [...p("bark"), r(6, ...p("right"))], bark: p("down") } },
      { say: "The gate is shut. Bolt can open it. Send him to the button!", maps: [["R..o", "####", "S.gH"]], pal: ["right", "down", "bark", "repeat"], max: 4, boltMax: 3, sol: { flag: p("bark right right right"), bark: [r(3, ...p("right"))] } },
      { say: "Bolt only gets one block this time. How can you make him move more?", maps: [["R.o##", "#####", "S.g.H"]], pal: ["right", "bark", "repeat"], max: 6, boltMax: 1, sol: { flag: p("bark bark right right right right"), bark: p("right") } },
      { say: "A bone behind a gate! Plan for Comet and for Bolt.", maps: [["R.#..bH", "#.#g###", "#o#.###", "S...###"]], pal: ARROWS.concat("bark", "repeat"), max: 7, boltMax: 4, sol: { flag: [...p("bark"), r(3, ...p("right")), r(3, ...p("up")), r(3, ...p("right"))], bark: p("right down down") } }
    ] },
    { id: 6, ic: "🤔", n: "Crater Run", idea: "If", teach: "An if block looks first, then decides. The same code works on every moon.", say: "Here, one plan must work on every moon. Comet has to look and decide.", color: "#ef4444", gift: "rocket", levels: [
      { say: "New block! Hop jumps over one rock.", maps: [["S.#..#.H"]], pal: ["right", "hop"], max: 5, sol: { flag: p("right hop right hop right") } },
      { say: "Three moons, one plan! Keep going until home works for all of them.", maps: [["S..H"], ["S.....H"], ["S...H"]], pal: ["right", "repeat", "until"], max: 2, sol: { flag: [until(...p("right"))] } },
      { say: "The rock keeps moving! If there is a rock, hop. Then go right.", maps: [["S.#..H"], ["S..#.H"]], pal: ["right", "hop", "until", "ifrock"], max: 4, sol: { flag: [until(rock(...p("hop")), ...p("right"))] } },
      { say: "Bones are in the ground. If there is a bone, dig!", maps: [["S.d..dH"], ["Sd..d.H"]], pal: ["right", "dig", "until", "ifbone"], max: 4, sol: { flag: [until(bone(...p("dig")), ...p("right"))] } },
      { say: "The last moon! Look for rocks and look for bones.", maps: [["S.d.#..H"], ["Sd..#.dH"], ["S.#..d.H"]], pal: ["right", "hop", "dig", "until", "ifrock", "ifbone"], max: 6, sol: { flag: [until(bone(...p("dig")), rock(...p("hop")), ...p("right"))] } }
    ] }
  ];

  const count = list => (list || []).reduce((a, b) => a + 1 + count(b.body), 0);
  const clone = x => JSON.parse(JSON.stringify(x || []));

  function parse(rows, at) {
    const M = { w: rows[0].length, h: rows.length, rock: {}, bone: {}, dig: {}, gate: {}, button: {}, want: {}, s: null, home: null, bolt: null };
    rows.forEach((row, y) => [...row].forEach((c, x) => { const k = x + "," + y;
      if (c === "#") M.rock[k] = 1; else if (c === "S") M.s = [x, y]; else if (c === "H") M.home = [x, y]; else if (c === "b") M.bone[k] = 1; else if (c === "d") M.dig[k] = 1;
      else if (c === "R") M.bolt = [x, y]; else if (c === "g") M.gate[k] = 1; else if (c === "o") M.button[k] = 1; else if (c === "y") M.want[k] = "gold"; else if (c === "u") M.want[k] = "blue"; }));
    if (at) M.s = at.slice(); return M;
  }

  // Plays one map. steps: what happened, in order, for the screen to show. end: "win" or why not.
  function play(rows, prog, at) {
    const M = parse(rows, at), steps = [], got = {}, dug = {}, paint = {}; let pos = M.s.slice(), bolt = M.bolt && M.bolt.slice(), open = false, end = "", bad = null, ticks = 0;
    const key = q => q[0] + "," + q[1], isHome = () => M.home && pos[0] === M.home[0] && pos[1] === M.home[1];
    const out = q => q[0] < 0 || q[1] < 0 || q[0] >= M.w || q[1] >= M.h, shut = q => M.gate[key(q)] && !open;
    const stop = (why, b) => { end = why; bad = b || null; return false; };
    const now = () => [pos, bolt, Object.keys(got).length, Object.keys(dug).length, Object.entries(paint), open].join("|");
    const ahead = () => { const q = [pos[0] + 1, pos[1]]; return !out(q) && !!M.rock[key(q)]; };
    function run(list, who, depth) {
      for (const b of list || []) {
        if (++ticks > 600) return stop("long", b);
        if (b.t === "repeat") { steps.push({ k: "look", b, who }); for (let i = 0; i < (b.n || 2); i++) { steps.push({ k: "turn", b, who, i: i + 1 }); if (!run(b.body, who, depth + 1)) return false; } continue; }
        if (b.t === "until") { let i = 0; steps.push({ k: "look", b, who }); while (!isHome()) { if (!count(b.body)) return stop("hollow", b); if (++i > 40) return stop("long", b); const was = now(); steps.push({ k: "turn", b, who, i }); const ok = run(b.body, who, depth + 1); if (!ok) { if (end === "home") { end = ""; break; } return false; } if (now() === was) return stop("stuck", b); } continue; }
        if (b.t === "ifrock" || b.t === "ifbone") { const yes = b.t === "ifrock" ? ahead() : !!(M.dig[key(pos)] && !dug[key(pos)]); steps.push({ k: "if", b, who, yes }); if (yes && !run(b.body, who, depth + 1)) return false; continue; }
        if (b.t === "bark") { if (who === "bolt") continue; /* only Comet barks */ steps.push({ k: "bark", b, who }); if (!bolt) continue; if (!run(prog.bark, "bolt", depth + 1)) return false; continue; }
        if (b.t === "gold" || b.t === "blue") { paint[key(pos)] = b.t; steps.push({ k: "paint", b, who, at: pos.slice(), c: b.t }); continue; }
        if (b.t === "dig") { const k = key(pos), hit = !!M.dig[k] && !dug[k]; if (hit) dug[k] = 1; steps.push({ k: "dig", b, who, at: pos.slice(), hit }); if (!hit) return stop("hole", b); continue; }
        const me = who === "bolt" ? bolt : pos, d = b.t === "hop" ? [2, 0] : MOVE[b.t]; if (!d) continue;
        const to = [me[0] + d[0], me[1] + d[1]], other = who === "bolt" ? pos : bolt;
        const why = out(to) ? "edge" : M.rock[key(to)] ? "rock" : shut(to) ? "gate" : other && other[0] === to[0] && other[1] === to[1] ? "bump" : "";
        if (why) { steps.push({ k: "bonk", b, who, to, why }); return stop(why, b); }
        me[0] = to[0]; me[1] = to[1]; const st = { k: b.t === "hop" ? "hop" : "move", b, who, at: to, d: d.slice() }, k = key(to);
        if (who !== "bolt" && M.bone[k] && !got[k]) { got[k] = 1; st.got = k; }
        if (who === "bolt" && M.button[k] && !open) { open = true; st.open = 1; }
        steps.push(st);
        if (who !== "bolt" && isHome() && inUntil(b)) { end = "home"; return false; } // "until home" stops the moment he is home
      }
      return true;
    }
    const untilKids = new Set(); (function walk(l, inside) { (l || []).forEach(b => { if (inside) untilKids.add(b); walk(b.body, inside || b.t === "until"); }); })(prog.flag, false);
    const inUntil = b => untilKids.has(b);
    run(prog.flag, "comet", 0);
    if (!end) {
      const left = Object.keys(M.bone).length - Object.keys(got).length + Object.keys(M.dig).length - Object.keys(dug).length, want = Object.keys(M.want);
      if (!count(prog.flag)) end = "empty";
      else if (want.length) { const extra = Object.keys(paint).filter(k => !M.want[k]), miss = want.filter(k => !paint[k]), wrong = want.filter(k => paint[k] && paint[k] !== M.want[k]); end = wrong.length ? "color" : extra.length ? "extra" : miss.length ? "unpainted" : "win"; }
      else end = !isHome() ? "short" : left ? "bones" : "win";
    }
    return { end, bad, steps, pos, bolt, got, dug, paint, open };
  }
  // Plays every map of a level in order and stops at the first one that doesn't work.
  function runLevel(L, prog) { const runs = []; for (const m of L.maps) { const x = play(m, prog, L.at); runs.push(x); if (x.end !== "win") break; } const last = runs[runs.length - 1]; return { runs, end: last.end, win: last.end === "win" && runs.length === L.maps.length }; }

  // Help that never takes his work away: compares his plan with one that works and says what the next step would be.
  // add = the block that comes next, diff = a block where the plans part, num = how many times, extra = a block too many, null = the same plan
  function next(sol, cur) { for (let i = 0; i < sol.length; i++) { const a = sol[i], b = cur[i]; if (!b) return { k: "add", list: cur, want: a }; if (a.t !== b.t) return { k: "diff", b, want: a }; if (a.body) { const r = next(a.body, b.body || []); if (r) return r; } if (a.n && a.n !== b.n) return { k: "num", b, want: a }; } return cur.length > sol.length ? { k: "extra", b: cur[sol.length] } : null; }
  const help = (L, prog) => next(L.sol.flag, prog.flag || []) || (L.sol.bark && !L.lock ? next(L.sol.bark, prog.bark || []) : null);
  // did he walk over home with every bone in hand, and go on?
  function passed(rows, run, at) { const M = parse(rows, at), all = Object.keys(M.bone).length; let n = 0; return !!M.home && run.steps.some(s => { if (s.who !== "comet" || !s.at || !s.d) return false; if (s.got) n++; return n >= all && s.at[0] === M.home[0] && s.at[1] === M.home[1]; }); }

  g.COMET = { help, passed, MOVE, HOLDS, BLOCKS, WORLDS, count, clone, parse, play, runLevel };
})(typeof window !== "undefined" ? window : globalThis);
