// Practice gym, part 3 (Bobby 2026-12-23 "Build round 2" / "make sure this doesn't happen again"):
// contest-level problem kinds (levels 3–5) for the chapters where practice ran out in a 30-day test (counting, probability, circles)
// and for both boys' weakest topics (factors, triangles, parity, stats, polygons). These also feed the round 2 checkpoints.
// Same shape as gym2.js: { q, a, w (smart wrong answers), s [Look, Plan, Solve, Check], trap, ok() }.
// ok() re-derives the answer a second way (brute force wherever possible); tests/gym3.mjs runs every template thousands of times.
(function () {
  const GYM = window.AMC_GYM; if (!GYM || !GYM.NEW) return;
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  const lcm = (a, b) => (a / gcd(a, b)) * b;
  const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹", sup = n => String(n).split("").map(d => SUP[+d]).join("");
  const isP = n => { if (n < 2) return false; for (let p = 2; p * p <= n; p++) if (n % p === 0) return false; return true; };
  const divs = n => { const o = []; for (let d = 1; d <= n; d++) if (n % d === 0) o.push(d); return o; };
  const fact = n => (n <= 1 ? 1 : n * fact(n - 1));
  const C = (n, r) => { if (r < 0 || r > n) return 0; let x = 1; for (let i = 1; i <= r; i++) x = x * (n - r + i) / i; return Math.round(x); };
  const dsum = n => String(n).split("").reduce((s, d) => s + +d, 0);
  const F = (n, d) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d) || 1; n /= g; d /= g; return d === 1 ? `${n}` : `${n}/${d}`; };
  const fval = s => { const [n, d] = String(s).split("/").map(Number); return d ? n / d : n; };
  const fracWrongs = (n, d, extra) => { const ans = F(n, d), v = n / d, out = []; const add = (a, b) => { if (!b || a <= 0 || a >= b) return; /* every gym3 fraction is a probability: no choice above 1 */ const s = F(a, b); if (s !== ans && Math.abs(fval(s) - v) > 1e-9 && !out.includes(s)) out.push(s); };
    (extra || []).forEach(([a, b]) => add(a, b)); add(n + 1, d); add(n, d + 1); add(d - n, d); add(n, 2 * d); add(Math.max(1, n - 1), d); add(n + 1, d + 1); for (let k = 2; out.length < 6 && k < 40; k++) add(k, k + ri(1, 9)); return out; };
  // π answers: piF(n, d) = (n/d)π written simply ("π", "3π", "3π/2")
  const show = (n, d) => (F(n, d) === `${n}/${d}` ? `${n}/${d}` : `${n}/${d} = ${F(n, d)}`);
  const piF = (n, d) => { const g = gcd(n, d) || 1; n /= g; d /= g; return `${n === 1 ? "" : n}π${d === 1 ? "" : "/" + d}`; };
  const piWrongs = (n, d, extra) => { const ans = piF(n, d), out = []; const add = (a, b) => { if (!a || !b || a < 0) return; const s = piF(a, b); if (s !== ans && Math.abs(a / b - n / d) > 1e-9 && !out.includes(s)) out.push(s); };
    (extra || []).forEach(([a, b]) => add(a, b)); add(2 * n, d); add(n, 2 * d); add(n + d, d); add(4 * n, d); add(n * 3, d * 2); for (let k = 1; out.length < 6 && k < 30; k++) add(n + k * d, d); return out; };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const NEW = GYM.NEW, start = {};
  const T = (id, lo, hi, fn) => { NEW[id] = NEW[id] || []; if (start[id] == null) start[id] = NEW[id].length; const t = { lo, hi, fn }; NEW[id].push(t); t.tid = `${id}:r${NEW[id].length - 1 - start[id]}`; };

  // ───────────── Counting ─────────────
  // 1 neither a nor b, up to N (inclusion–exclusion)
  T("counting", 3, 5, d => { let a, b; do { a = ri(2, 9); b = ri(3, 13); } while (a >= b || b % a === 0); const N = ri(d >= 3 ? 150 : 60, d >= 3 ? 999 : 300), l = lcm(a, b);
    const both = Math.floor(N / l), either = Math.floor(N / a) + Math.floor(N / b) - both, ans = N - either;
    return { q: `How many whole numbers from 1 to ${N} are divisible by neither ${a} nor ${b}?`, a: ans, w: [N - Math.floor(N / a) - Math.floor(N / b), either, N - Math.floor(N / a), ans + both, ans - 1],
      s: ["Count the ones you DON'T want, then subtract from the total.", `Divisible by ${a} or ${b} = (multiples of ${a}) + (multiples of ${b}) − (multiples of both, ${l}).`, `${Math.floor(N / a)} + ${Math.floor(N / b)} − ${both} = ${either}. Then ${N} − ${either} = ${ans}.`, `The multiples of ${l} were counted twice, so they are taken away once. ✅`],
      trap: `Forgetting that multiples of ${l} are in both lists.`, ok: () => { let c = 0; for (let i = 1; i <= N; i++) if (i % a && i % b) c++; return c === ans; } }; });
  // 2 committee with r boys and s girls
  T("counting", 3, 5, d => { const m = ri(4, d >= 3 ? 10 : 7), g = ri(4, d >= 3 ? 10 : 7), r = ri(1, 3), s = ri(2, 3); if (r >= m || s >= g) return null; const ans = C(m, r) * C(g, s);
    return { q: `A club has ${m} boys and ${g} girls. A committee needs exactly ${r} boy${r > 1 ? "s" : ""} and exactly ${s} girls. How many different committees are possible?`, a: ans, w: [C(m, r) + C(g, s), C(m + g, r + s), m * r * g * s, ans * fact(r + s) / (fact(r) * fact(s)), ans * 2],
      s: ["Two separate choices: which boys, which girls.", `Choose boys: C(${m}, ${r}). Choose girls: C(${g}, ${s}). Order inside a committee doesn't matter.`, `${C(m, r)} × ${C(g, s)} = ${ans}.`, "Every boy group can pair with every girl group, so multiply. ✅"],
      trap: "Adding the two counts instead of multiplying, or counting orders.", ok: () => { let c = 0; const bits = x => x.toString(2).split("").filter(y => y === "1").length; for (let x = 0; x < 1 << m; x++) if (bits(x) === r) for (let y = 0; y < 1 << g; y++) if (bits(y) === s) c++; return c === ans; } }; });
  // 3 grid paths, optionally through or avoiding a point
  T("counting", 3, 5, d => { const a = ri(3, d >= 3 ? 6 : 5), b = ri(3, d >= 3 ? 6 : 4), cx = ri(1, a - 1), cy = ri(1, b - 1), kind = d >= 3 ? pick(["through", "avoid"]) : "through";
    const tot = C(a + b, a), thr = C(cx + cy, cx) * C(a - cx + b - cy, a - cx), ans = kind === "through" ? thr : tot - thr;
    const brute = () => { const ways = (x0, y0, x1, y1, block) => { const W = {}; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x + "," + y; if (block && x === cx && y === cy) { W[k] = 0; continue; } W[k] = x === x0 && y === y0 ? 1 : (W[(x - 1) + "," + y] || 0) + (W[x + "," + (y - 1)] || 0); } return W[x1 + "," + y1]; };
      return kind === "through" ? ways(0, 0, cx, cy) * ways(cx, cy, a, b) : ways(0, 0, a, b, true); };
    return { q: `On a grid, you walk from (0, 0) to (${a}, ${b}), moving only 1 unit right or 1 unit up each step. How many different paths ${kind === "through" ? "pass through" : "do NOT pass through"} the point (${cx}, ${cy})?`, a: ans, w: [tot, kind === "through" ? tot - thr : thr, C(cx + cy, cx) + C(a - cx + b - cy, a - cx), (a + b) * 2, ans + C(cx + cy, cx)],
      s: [`Every path is ${a} rights and ${b} ups in some order, so there are C(${a + b}, ${a}) = ${tot} paths in all.`, `Paths through (${cx}, ${cy}) = (ways to get there) × (ways from there to the end).`, `C(${cx + cy}, ${cx}) × C(${a - cx + b - cy}, ${a - cx}) = ${C(cx + cy, cx)} × ${C(a - cx + b - cy, a - cx)} = ${thr}.${kind === "avoid" ? ` Avoiding it: ${tot} − ${thr} = ${ans}.` : ""}`, "Count the small grid by adding the number of ways to reach each corner from the left and from below. ✅"],
      trap: "Adding the two halves instead of multiplying them.", ok: () => brute() === ans }; });
  // 4 numbers in a range with a given digit sum
  T("counting", 3, 5, d => { const four = d >= 3 && Math.random() < 0.5, lo = four ? 1000 : 100, hi = four ? 9999 : 999, S = four ? ri(6, 30) : ri(4, 24); let ans = 0; for (let i = lo; i <= hi; i++) if (dsum(i) === S) ans++;
    if (!ans) return null; const kind = four ? "four-digit" : "three-digit";
    return { q: `How many ${kind} numbers have digits that add up to ${S}?`, a: ans, w: [ans + 1, ans - 1, ans + S, ans + 9, ans - S > 0 ? ans - S : ans + 2 * S], step: 1,
      s: [`Make a list, organized by the first digit.`, `For each first digit, count how many ways the other digits can make up the rest (each digit 0–9).`, `Adding up every case gives ${ans}.`, `Spot-check one case: the first digit can't be 0, and no other digit can be bigger than 9. ✅`],
      trap: "Letting a digit be 10 or more, or letting the first digit be 0.", ok: () => { let c = 0; for (let x = 1; x <= 9; x++) for (let y = 0; y <= 9; y++) for (let z = 0; z <= 9; z++) for (let v = 0; v <= (four ? 9 : 0); v++) if (x + y + z + v === S) c++; return c === ans; } }; });
  // 5 positive integer solutions of ax + by = N
  T("counting", 4, 5, () => { let a, b; do { a = ri(2, 7); b = ri(3, 11); } while (a >= b || gcd(a, b) > 1); const N = ri(40, 160); let ans = 0, first = null; for (let x = 1; a * x < N; x++) if ((N - a * x) % b === 0) { ans++; if (first == null) first = x; }
    if (ans < 2) return null;
    return { q: `How many pairs of POSITIVE whole numbers (x, y) make ${a}x + ${b}y = ${N} true?`, a: ans, w: [ans + 1, ans - 1, Math.floor(N / b), Math.floor(N / a), ans * 2],
      s: [`Find one solution, then see how solutions step.`, `If x goes up by ${b}, ${a}x goes up by ${a * b}, so y must go down by ${a}. Solutions are ${b} apart in x.`, `The smallest x that works is ${first}. Step by ${b} while y stays positive: that gives ${ans} pairs.`, `Check the last pair: both numbers are positive and the equation holds. ✅`],
      trap: "Counting y = 0 or x = 0 (they must be positive).", ok: () => { let c = 0; for (let x = 1; x < N; x++) for (let y = 1; y < N; y++) if (a * x + b * y === N) c++; return c === ans; } }; });
  // 6 rectangles (or squares) in a grid
  T("counting", 3, 5, d => { const sq = d >= 3 && Math.random() < 0.5, a = ri(3, 8), b = sq ? a : ri(2, 7); let ans = 0; if (sq) { for (let k = 1; k <= a; k++) ans += (a - k + 1) ** 2; } else ans = C(a + 1, 2) * C(b + 1, 2);
    return { q: sq ? `How many squares of ANY size are in a ${a} by ${a} grid of unit squares?` : `How many rectangles of ANY size (squares count) are in a ${a} by ${b} grid of unit squares?`, a: ans, w: sq ? [a * a, a * a + 1, ans - a * a, 2 * a * a, ans + a] : [a * b, C(a, 2) * C(b, 2), (a + 1) * (b + 1), ans - a * b, ans + a + b],
      s: sq ? ["Count by size.", `A k by k square fits (${a} − k + 1)² ways.`, `${Array.from({ length: a }, (_, i) => `${(a - i) ** 2}`).join(" + ")} = ${ans}.`, "Small grids: a 2 by 2 grid has 4 + 1 = 5 squares. ✅"]
        : ["A rectangle is fixed by choosing 2 of the vertical lines and 2 of the horizontal lines.", `There are ${a + 1} vertical lines and ${b + 1} horizontal lines.`, `C(${a + 1}, 2) × C(${b + 1}, 2) = ${C(a + 1, 2)} × ${C(b + 1, 2)} = ${ans}.`, "A 1 by 2 grid has 3 rectangles: C(3,2) × C(2,2) = 3. ✅"],
      trap: "Counting only the unit squares.", ok: () => { let c = 0; for (let x1 = 0; x1 <= a; x1++) for (let x2 = x1 + 1; x2 <= a; x2++) for (let y1 = 0; y1 <= b; y1++) for (let y2 = y1 + 1; y2 <= b; y2++) if (!sq || x2 - x1 === y2 - y1) c++; return c === ans; } }; });
  // 7 triangles from points on a circle / with collinear points
  T("counting", 3, 5, d => { const n = ri(6, d >= 3 ? 16 : 14), k = d >= 3 || Math.random() < 0.5 ? ri(3, Math.min(7, n - 3)) : 0, ans = C(n, 3) - C(k, 3);
    return { q: k ? `There are ${n} points. ${k} of them lie on one straight line, and no other 3 points are on a line. How many triangles have 3 of these points as corners?` : `${n} points are marked on a circle. How many triangles have 3 of these points as corners?`, a: ans, w: [C(n, 3), n * (n - 1) * (n - 2), C(n, 2), ans - 1, k ? C(n, 3) - k : ans + n],
      s: ["Any 3 points make a triangle unless they're on one line.", `Count the ways to choose 3 of the ${n} points (order doesn't matter)${k ? ", then take away the groups of 3 that all lie on the line" : ""}.`, `C(${n}, 3) = ${n} × ${n - 1} × ${n - 2} ÷ 6 = ${C(n, 3)}${k ? `, and C(${k}, 3) = ${C(k, 3)} of those groups lie on the line, so ${C(n, 3)} − ${C(k, 3)} = ${ans}` : ""}.`, "Order of the corners doesn't matter, so it's C, not P. ✅"],
      trap: k ? "Forgetting that 3 points on a line don't make a triangle." : "Counting each triangle 6 times by caring about order.", ok: () => { let c = 0; for (let x = 0; x < n; x++) for (let y = x + 1; y < n; y++) for (let z = y + 1; z < n; z++) if (!(z < k)) c++; return c === ans; } }; });
  // 8 round-robin games
  T("counting", 3, 3, () => { const n = ri(5, 22), g = ri(1, 3), ans = g * C(n, 2);
    return { q: `In a league of ${n} teams, every team plays every other team exactly ${g === 1 ? "once" : g === 2 ? "twice" : "3 times"}. How many games are played in all?`, a: ans, w: [g * n * (n - 1), n * g, ans + g * n, C(n, 2), ans / g * (g + 1)],
      s: ["Each game is one PAIR of teams.", `Count the pairs of teams (order doesn't matter)${g > 1 ? ", then multiply by how many times each pair plays" : ""}.`, g === 1 ? `C(${n}, 2) = ${n} × ${n - 1} ÷ 2 = ${ans}.` : `C(${n}, 2) = ${C(n, 2)}, and ${C(n, 2)} × ${g} = ${ans}.`, `Counting "each team plays ${n - 1}" counts every game twice, so halve it. ✅`],
      trap: "Forgetting to halve, so each game is counted from both teams' side.", ok: () => { let c = 0; for (let x = 0; x < n; x++) for (let y = x + 1; y < n; y++) c += g; return c === ans; } }; });

  // ───────────── Probability ─────────────
  // 1 two dice (n-sided), a condition
  T("probability", 3, 5, d => { const n = pick(d >= 3 ? [6, 8, 10, 12] : [4, 6, 8]), kind = pick(["sumAtLeast", "diff", "productMult", "sumPrime"]), S = ri(n, 2 * n - 1), D = ri(1, n - 2), M = pick([3, 4, 5, 6]);
    const test = (x, y) => kind === "sumAtLeast" ? x + y >= S : kind === "diff" ? Math.abs(x - y) === D : kind === "productMult" ? (x * y) % M === 0 : isP(x + y);
    let good = 0; for (let x = 1; x <= n; x++) for (let y = 1; y <= n; y++) if (test(x, y)) good++; if (!good || good === n * n) return null;
    const what = kind === "sumAtLeast" ? `the sum is at least ${S}` : kind === "diff" ? `the two numbers differ by exactly ${D}` : kind === "productMult" ? `the product is a multiple of ${M}` : "the sum is a prime number";
    return { q: `Two fair ${n}-sided dice, each numbered 1 to ${n}, are rolled. What is the probability that ${what}?`, a: F(good, n * n), w: fracWrongs(good, n * n, [[good, 2 * n], [good + 1, n * n], [1, n]]),
      s: [`There are ${n} × ${n} = ${n * n} equally likely outcomes.`, "List the good pairs row by row (first die 1, 2, 3, …).", `There are ${good} good pairs, so the probability is ${show(good, n * n)}.`, `(1, 2) and (2, 1) are different outcomes, so both are counted. ✅`],
      trap: "Treating (1, 2) and (2, 1) as the same outcome.", ok: () => { let g2 = 0; for (let x = 1; x <= n; x++) for (let y = 1; y <= n; y++) if (test(x, y)) g2++; return g2 === good; } }; });
  // 2 marbles, two drawn without replacement, same color
  T("probability", 3, 5, d => { const r = ri(2, 9), b = ri(2, 9), g = d >= 3 ? ri(1, 7) : 0, T0 = r + b + g, good = C(r, 2) + C(b, 2) + C(g, 2), all = C(T0, 2);
    return { q: `A bag has ${g ? `${r} red, ${b} blue and ${g} green ${g === 1 ? "marble" : "marbles"}` : `${r} red and ${b} blue marbles`}. Two marbles are taken out without putting the first one back. What is the probability that they are the SAME color?`, a: F(good, all), w: fracWrongs(good, all, [[r * r + b * b + g * g, T0 * T0], [r, T0], [all - good, all]]),
      s: [`Count pairs: C(${T0}, 2) = ${all} equally likely pairs.`, `Same color: C(${r},2) + C(${b},2)${g ? ` + C(${g},2)` : ""}.`, `${C(r, 2)} + ${C(b, 2)}${g ? ` + ${C(g, 2)}` : ""} = ${good}, so ${show(good, all)}.`, "Without putting back, the second draw has one fewer marble. ✅"],
      trap: "Using (red/total)² as if the marble were put back.", ok: () => { const bag = [...Array(r).fill(0), ...Array(b).fill(1), ...Array(g).fill(2)]; let s = 0, t = 0; for (let i = 0; i < T0; i++) for (let j = 0; j < T0; j++) if (i !== j) { t++; if (bag[i] === bag[j]) s++; } return F(s, t) === F(good, all); } }; });
  // 3 a number from 1 to N with a property
  T("probability", 3, 5, d => { const N = ri(d >= 3 ? 60 : 30, d >= 3 ? 250 : 100), kind = pick(["sqcube", "coprime", "digits"]), k = pick([6, 10, 12, 14, 15, 18]), S = ri(5, 12);
    const test = i => kind === "sqcube" ? Number.isInteger(Math.round(Math.sqrt(i))) && Math.round(Math.sqrt(i)) ** 2 === i || Math.round(Math.cbrt(i)) ** 3 === i : kind === "coprime" ? gcd(i, k) === 1 : dsum(i) === S;
    let good = 0; for (let i = 1; i <= N; i++) if (test(i)) good++; if (!good) return null;
    const what = kind === "sqcube" ? "a perfect square or a perfect cube" : kind === "coprime" ? `shares no common factor with ${k} except 1` : `has digits that add up to ${S}`;
    return { q: `A whole number from 1 to ${N} is chosen at random. What is the probability that it ${kind === "sqcube" ? "is" : ""} ${what}?`.replace("  ", " "), a: F(good, N), w: fracWrongs(good, N, [[good + 1, N], [good - 1, N], [good, N - 1]]),
      s: ["Count the good numbers carefully; the total is " + N + ".", kind === "sqcube" ? "List squares and cubes, and don't count numbers like 1 or 64 twice." : kind === "coprime" ? `Take away every number sharing a prime factor with ${k} (use inclusion–exclusion).` : "List by tens digit.", `${good} good numbers, so ${show(good, N)}.`, "Re-count the list one more time before choosing. ✅"],
      trap: kind === "sqcube" ? "Counting numbers that are both a square and a cube twice." : "Missing a few numbers in the count.", ok: () => { let g = 0; for (let i = 1; i <= N; i++) { const sq = Math.floor(Math.sqrt(i + 0.5)) ** 2 === i; let cb = false; for (let c = 1; c * c * c <= i; c++) if (c * c * c === i) cb = true; if (kind === "sqcube" ? sq || cb : kind === "coprime" ? gcd(i, k) === 1 : dsum(i) === S) g++; } return g === good; } }; });
  // 4 two different numbers from 1..n
  T("probability", 3, 5, d => { const n = ri(6, d >= 3 ? 16 : 10), kind = pick(["sumEven", "prodMult3", "diffMore"]), D = ri(2, Math.floor(n / 2));
    const test = (x, y) => kind === "sumEven" ? (x + y) % 2 === 0 : kind === "prodMult3" ? (x * y) % 3 === 0 : Math.abs(x - y) > D;
    let good = 0; for (let x = 1; x <= n; x++) for (let y = x + 1; y <= n; y++) if (test(x, y)) good++; const all = C(n, 2); if (!good || good === all) return null;
    const what = kind === "sumEven" ? "their sum is even" : kind === "prodMult3" ? "their product is a multiple of 3" : `they differ by more than ${D}`;
    return { q: `Two DIFFERENT whole numbers are chosen at random from 1 to ${n}. What is the probability that ${what}?`, a: F(good, all), w: fracWrongs(good, all, [[1, 2], [good, n * n], [good, n * (n - 1)]]),
      s: [`There are C(${n}, 2) = ${all} equally likely pairs.`, kind === "sumEven" ? "Even sum: both odd or both even." : kind === "prodMult3" ? "Use the complement: neither number is a multiple of 3." : "Count pairs by the smaller number.", `${good} good pairs, so ${show(good, all)}.`, "The two numbers are different, so a pair like (4, 4) isn't allowed. ✅"],
      trap: "Allowing the same number twice.", ok: () => { let g = 0, t = 0; for (let x = 1; x <= n; x++) for (let y = 1; y <= n; y++) if (x !== y) { t++; if (test(x, y)) g++; } return F(g, t) === F(good, all); } }; });
  // 5 coins: at least k heads, or more heads than tails
  T("probability", 3, 5, d => { const n = ri(3, d >= 3 ? 8 : 6), kind = pick(["atLeast", "more"]), k = ri(2, n - 1); let good = 0; for (let i = 0; i <= n; i++) if (kind === "atLeast" ? i >= k : i > n - i) good += C(n, i); const all = 2 ** n;
    return { q: kind === "atLeast" ? `A fair coin is flipped ${n} times. What is the probability of getting at least ${k} heads?` : `A fair coin is flipped ${n} times. What is the probability of getting MORE heads than tails?`, a: F(good, all), w: fracWrongs(good, all, [[1, 2], [C(n, k), all], [n - k + 1, n + 1]]),
      s: [`There are 2${sup(n)} = ${all} equally likely flip sequences.`, `Add C(${n}, i) for each good number of heads i.`, `That is ${good} sequences, so ${show(good, all)}.`, "The rows of Pascal's triangle add up to 2ⁿ, which checks the total. ✅"],
      trap: "Counting heads totals (0, 1, 2, …) as if they were equally likely.", ok: () => { let g = 0; for (let m = 0; m < all; m++) { const h = m.toString(2).split("").filter(c => c === "1").length; if (kind === "atLeast" ? h >= k : h > n - h) g++; } return g === good; } }; });
  // 6 committee chosen at random, exactly k girls
  T("probability", 4, 5, () => { const b = ri(3, 8), g = ri(3, 8), r = ri(3, 4), k = ri(1, r - 1); if (k > g || r - k > b) return null; const good = C(g, k) * C(b, r - k), all = C(b + g, r);
    return { q: `A team of ${r} is chosen at random from ${b} boys and ${g} girls. What is the probability that the team has exactly ${k} girl${k > 1 ? "s" : ""}?`, a: F(good, all), w: fracWrongs(good, all, [[k, r], [g, b + g], [C(g, k), all]]),
      s: [`All teams: C(${b + g}, ${r}) = ${all}.`, `Good teams: choose ${k} of ${g} girls and ${r - k} of ${b} boys.`, `C(${g},${k}) × C(${b},${r - k}) = ${good}. Probability ${show(good, all)}.`, "Both counts ignore order, so they match. ✅"],
      trap: "Mixing counts that care about order with counts that don't.", ok: () => { const T0 = b + g; let s = 0, t = 0; for (let m = 0; m < 1 << T0; m++) { let c = 0, gg = 0; for (let i = 0; i < T0; i++) if (m >> i & 1) { c++; if (i < g) gg++; } if (c === r) { t++; if (gg === k) s++; } } return F(s, t) === F(good, all); } }; });
  // 7 two separate picks: x from 1..A, y from 1..B, x > y
  T("probability", 3, 4, () => { const A = ri(4, 12), B = ri(3, 12); let good = 0; for (let x = 1; x <= A; x++) for (let y = 1; y <= B; y++) if (x > y) good++; if (!good) return null;
    return { q: `Ana picks a whole number from 1 to ${A}. Ben picks a whole number from 1 to ${B}. Each pick is random. What is the probability that Ana's number is bigger than Ben's?`, a: F(good, A * B), w: fracWrongs(good, A * B, [[1, 2], [A, A + B], [good + Math.min(A, B), A * B]]),
      s: [`There are ${A} × ${B} = ${A * B} equally likely pairs.`, "For each of Ben's numbers, count how many of Ana's numbers are bigger.", `That totals ${good}, so ${show(good, A * B)}.`, "Ties count as NOT bigger. ✅"],
      trap: "Answering 1/2 without checking that the ranges differ, or counting ties.", ok: () => { let g = 0; for (let i = 0; i < A * B; i++) if (Math.floor(i / B) + 1 > i % B + 1) g++; return g === good; } }; });

  // ───────────── Circles ─────────────
  // 1 ring between two circles
  T("circles", 3, 5, d => { const a = ri(1, 12), b = ri(a + 1, a + (d >= 3 ? 10 : 6)), k = b * b - a * a, by = d >= 3 && Math.random() < 0.5;
    return { q: by ? `Two circles share a center. The big circle has diameter ${2 * b} and the small circle has diameter ${2 * a}. What is the area of the ring between them?` : `Two circles share a center. Their radii are ${a} and ${b}. What is the area of the ring between them?`, a: piF(k, 1), w: piWrongs(k, 1, [[(b - a) ** 2, 1], [4 * k, 1], [2 * (b - a), 1], [b * b + a * a, 1]]),
      s: ["Ring = big circle − small circle.", `Area = π × ${b}² − π × ${a}²${by ? " (radius is half the diameter)" : ""}.`, `${b * b}π − ${a * a}π = ${piF(k, 1)}.`, "It's NOT π × (difference of radii)². ✅"],
      trap: by ? "Using the diameter as the radius." : "Squaring the difference of the radii.", ok: () => Math.abs(Math.PI * (b * b - a * a) - Math.PI * k) < 1e-9 && b * b - a * a === (b - a) * (b + a) } });
  // 2 arc length or sector area
  T("circles", 3, 5, d => { const r = ri(2, d >= 3 ? 24 : 12), th = pick([30, 40, 45, 60, 72, 80, 90, 120, 135, 150, 210, 240, 270, 300]), arc = Math.random() < 0.5;
    const num = arc ? th * 2 * r : th * r * r, den = 360;
    return { q: arc ? `A circle has radius ${r}. What is the length of the arc cut off by a central angle of ${th}°?` : `A circle has radius ${r}. What is the area of a sector with a central angle of ${th}°?`, a: piF(num, den), w: piWrongs(num, den, arc ? [[th * r, 360], [th * r * r, 360], [2 * r, 1]] : [[th * 2 * r, 360], [th * r * r, 180], [r * r, 1]]),
      s: [`A ${th}° slice is ${th}/360 of the whole circle.`, arc ? `Whole circumference = 2π × ${r} = ${2 * r}π.` : `Whole area = π × ${r}² = ${r * r}π.`, `${F(th, 360)} × ${arc ? 2 * r : r * r}π = ${piF(num, den)}.`, "A 90° slice is a quarter, which is a good sense check. ✅"],
      trap: arc ? "Using the area formula for an arc." : "Using 2πr (the arc) instead of πr².", ok: () => Math.abs((th / 360) * (arc ? 2 * Math.PI * r : Math.PI * r * r) - Math.PI * num / den) < 1e-9 } });
  // 3 circle inside a square / square inside a circle
  T("circles", 3, 5, d => { const kind = pick(["circInSq", "sqInCirc", "between"]), k = ri(2, d >= 3 ? 15 : 9);
    if (kind === "circInSq") { const A = 4 * k * k; return { q: `A circle fits exactly inside a square, touching all four sides. The square's area is ${A}. What is the circle's area?`, a: piF(k * k, 1), w: piWrongs(k * k, 1, [[A, 1], [2 * k * k, 1], [k, 1], [4 * k, 1]]),
      s: [`Square area ${A} means side ${2 * k}.`, `The circle's diameter equals the side, so its radius is ${k}.`, `Area = π × ${k}² = ${piF(k * k, 1)}.`, "The circle must be a bit smaller than the square: about 78.5% of it. ✅"], trap: "Using the side as the radius.", ok: () => Math.abs(Math.PI * (Math.sqrt(A) / 2) ** 2 - Math.PI * k * k) < 1e-9 }; }
    if (kind === "sqInCirc") { const ans = 2 * k * k; return { q: `A square is drawn inside a circle of radius ${k}, with all four corners on the circle. What is the area of the square?`, a: ans, w: [4 * k * k, k * k, 4 * k, ans + k, Math.round(Math.PI * k * k)],
      s: ["The square's diagonal is a diameter of the circle.", `Diagonal = ${2 * k}. A square with diagonal D has area D² ÷ 2.`, `${2 * k}² ÷ 2 = ${4 * k * k} ÷ 2 = ${ans}.`, `Side = ${2 * k}/√2, and side² = ${ans}. ✅`], trap: "Using the diameter as the side of the square.", ok: () => { const s = 2 * k / Math.SQRT2; return Math.abs(s * s - ans) < 1e-6; } }; }
    if (k < 3) return null; const s = 2 * k; return { q: `A circle fits exactly inside a square with side ${s}. What is the area inside the square but OUTSIDE the circle?`, a: `${s * s} − ${piF(k * k, 1)}`, w: [`${piF(k * k, 1)} − ${s}`, `${piF(s * s, 1)} − ${s * s}`, `${s * s} − ${piF(2 * k, 1)}`, `${s * s} − ${piF(k * k, 2)}`, `${2 * s * s} − ${piF(k * k, 1)}`, `${piF(k * k, 1)}`],
      s: ["Shaded = square − circle.", `Square = ${s}² = ${s * s}. The circle's radius is ${k}.`, `${s * s} − ${k * k}π = ${s * s} − ${piF(k * k, 1)}.`, `About ${(s * s - Math.PI * k * k).toFixed(1)}, a small positive number. ✅`], trap: "Using the side as the radius.", ok: () => s * s - Math.PI * k * k > 0 && s === 2 * k };
  });
  // 4 from area to circumference (and back)
  T("circles", 3, 3, () => { const r = ri(2, 30), back = Math.random() < 0.5;
    return back ? { q: `A circle's circumference is ${2 * r}π. What is its area?`, a: piF(r * r, 1), w: piWrongs(r * r, 1, [[4 * r * r, 1], [2 * r, 1], [r, 1]]), s: ["Find the radius first.", `2πr = ${2 * r}π, so r = ${r}.`, `Area = π × ${r}² = ${piF(r * r, 1)}.`, `Check: 2π × ${r} = ${2 * r}π. ✅`], trap: "Squaring the circumference.", ok: () => Math.abs(Math.PI * ((2 * r * Math.PI) / (2 * Math.PI)) ** 2 - Math.PI * r * r) < 1e-6 }
      : { q: `A circle's area is ${r * r}π. What is its circumference?`, a: piF(2 * r, 1), w: piWrongs(2 * r, 1, [[r, 1], [r * r, 1], [4 * r, 1]]), s: ["Find the radius first.", `πr² = ${r * r}π, so r = ${r}.`, `Circumference = 2π × ${r} = ${piF(2 * r, 1)}.`, `Check: π × ${r}² = ${r * r}π. ✅`], trap: "Forgetting the 2 in 2πr.", ok: () => Math.abs(2 * Math.PI * Math.sqrt(r * r) - 2 * r * Math.PI) < 1e-9 }; });
  // 5 semicircles on a right triangle's sides
  T("circles", 4, 5, () => { const [a0, b0, c0] = pick([[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [6, 8, 10], [9, 12, 15], [20, 21, 29]]), m = pick([1, 2, 3, 4]), a = a0 * m, b = b0 * m, c = c0 * m, num = c * c, den = 8;
    return { q: `A right triangle has legs ${a} and ${b}. A semicircle is drawn outward on each LEG, using the leg as its diameter. What is the total area of the two semicircles?`, a: piF(num, den), w: piWrongs(num, den, [[a * a + b * b, 2], [a * a + b * b, 4], [(a + b) ** 2, 8], [c, 2]]),
      s: ["A semicircle on a side of length d has area ½ × π × (d/2)² = πd²/8.", `Total = π(${a}² + ${b}²)/8.`, `${a}² + ${b}² = ${a * a + b * b} (= ${c}², the hypotenuse squared), so the area is ${piF(num, den)}.`, "It equals the semicircle on the hypotenuse, just like Pythagoras. ✅"],
      trap: "Using the full leg as the radius.", ok: () => Math.abs(Math.PI * (a / 2) ** 2 / 2 + Math.PI * (b / 2) ** 2 / 2 - Math.PI * num / den) < 1e-6 } });
  // 6 rolling wheel
  T("circles", 3, 3, () => { const dia = ri(2, 40), turns = ri(5, 60), back = Math.random() < 0.5, dist = dia * turns;
    return back ? { q: `A wheel with diameter ${dia} cm rolls in a straight line for ${dist}π cm without slipping. How many full turns does it make?`, a: turns, w: [turns * 2, Math.round(turns / 2), dist, turns + dia, turns - 1], s: ["One turn moves the wheel one circumference.", `Circumference = π × ${dia} = ${dia}π cm.`, `${dist}π ÷ ${dia}π = ${turns} turns.`, `${turns} × ${dia}π = ${dist}π. ✅`], trap: "Using 2π × diameter.", ok: () => dist / dia === turns }
      : { q: `A wheel with diameter ${dia} cm makes ${turns} full turns, rolling in a straight line without slipping. How far does it travel?`, a: piF(dist, 1), w: piWrongs(dist, 1, [[2 * dist, 1], [dist, 2], [dia * dia * turns, 4]]), s: ["One turn moves the wheel one circumference.", `Circumference = π × ${dia} = ${dia}π cm.`, `${turns} × ${dia}π = ${piF(dist, 1)} cm.`, "Diameter × π, not radius × π. ✅"], trap: "Using 2π × diameter.", ok: () => Math.abs(turns * Math.PI * dia - Math.PI * dist) < 1e-9 }; });

  // ───────────── Factors & primes ─────────────
  // 1 square factors / odd factors / factors that are multiples of k
  T("factors", 3, 5, d => { const ps = shuffle([2, 3, 5, 7]).slice(0, d >= 3 ? 3 : 2).sort((x, y) => x - y), es = ps.map(() => ri(1, d >= 3 ? 4 : 3)); const N = ps.reduce((x, p, i) => x * p ** es[i], 1); if (N > 20000) return null;
    const kind = pick(["square", "odd", "even", "cube"]); if (kind === "odd" && !ps.includes(2) || kind === "even" && !ps.includes(2)) return null;
    const D = divs(N), test = x => kind === "square" ? Math.round(Math.sqrt(x)) ** 2 === x : kind === "cube" ? Math.round(Math.cbrt(x)) ** 3 === x : kind === "odd" ? x % 2 : x % 2 === 0, ans = D.filter(test).length; if (ans < 2) return null;
    const fs = ps.map((p, i) => `${p}${es[i] > 1 ? sup(es[i]) : ""}`).join(" × ");
    return { q: `How many positive factors of ${N} are ${kind === "square" ? "perfect squares" : kind === "cube" ? "perfect cubes" : kind === "odd" ? "odd" : "even"}?`, a: ans, w: [D.length, D.length - ans, ans + 1, ans - 1, es.reduce((x, e) => x * e, 1)], step: 1,
      s: [`Factor it: ${N} = ${fs}.`, kind === "square" ? "A square factor uses an EVEN power of every prime (0, 2, 4, …)." : kind === "cube" ? "A cube factor uses powers 0, 3, 6, … of every prime." : kind === "odd" ? "An odd factor uses 2⁰, so ignore the 2s." : "Even factors = all factors − odd factors.", `Count the choices for each prime and multiply: ${ans}.`, `All factors: ${D.length}. The count must be smaller. ✅`],
      trap: "Counting every factor instead of only the special ones.", ok: () => { let c = 0; for (let x = 1; x <= N; x++) if (N % x === 0 && test(x)) c++; return c === ans; } }; });
  // 2 sum of factors
  T("factors", 3, 5, d => { const N = ri(d >= 3 ? 60 : 20, d >= 3 ? 400 : 120); const D = divs(N); if (D.length < 4) return null; const ans = D.reduce((s, x) => s + x, 0);
    return { q: `What is the sum of all the positive factors of ${N}?`, a: ans, w: [ans - N, ans - 1 - N, ans + N, D.length, ans - 1], step: 1,
      s: ["List the factors in pairs that multiply to " + N + ".", `Pairs: ${D.filter(x => x * x <= N).map(x => `${x}×${N / x}`).join(", ")}.`, `Add them all: ${ans}.`, `${N} itself and 1 are both factors, so both are in the sum. ✅`],
      trap: "Leaving out 1 or the number itself.", ok: () => { let s = 0; for (let x = 1; x <= N; x++) if (N % x === 0) s += x; return s === ans; } }; });
  // 3 trailing zeros of n!
  T("factors", 3, 5, d => { const n = ri(d >= 3 ? 25 : 10, d >= 3 ? 150 : 60); let ans = 0; for (let p = 5; p <= n; p *= 5) ans += Math.floor(n / p);
    return { q: `How many zeros are at the end of ${n}! (that is, 1 × 2 × 3 × … × ${n})?`, a: ans, w: [Math.floor(n / 5), Math.floor(n / 10), ans + 1, Math.floor(n / 2), ans - 1].filter(x => x !== ans), step: 1,
      s: ["Each end zero comes from a 2 × 5. There are always more 2s, so count the 5s.", `Multiples of 5 give one 5 each; multiples of 25 give an extra one${n >= 125 ? "; multiples of 125 another" : ""}.`, `${Math.floor(n / 5)}${n >= 25 ? ` + ${Math.floor(n / 25)}` : ""}${n >= 125 ? ` + ${Math.floor(n / 125)}` : ""} = ${ans}.`, "10! = 3,628,800 has 2 zeros: 10 ÷ 5 = 2. ✅"],
      trap: "Forgetting the extra 5 inside 25, 50, 75, …", ok: () => { let c5 = 0; for (let i = 1; i <= n; i++) { let m = i; while (m % 5 === 0) { c5++; m /= 5; } } return c5 === ans; } }; });
  // 4 GCD and LCM: find the other number
  T("factors", 3, 5, () => { const g = ri(2, 15), x = ri(2, 9), y = ri(2, 11); if (gcd(x, y) !== 1 || x === y) return null; const a = g * x, b = g * y, L = g * x * y;
    return { q: `Two whole numbers have greatest common factor ${g} and least common multiple ${L}. One of the numbers is ${a}. What is the other?`, a: b, w: [L / g, L - a, g * L / a + g, L / a, a + g].filter(v => v !== b),
      s: ["For two numbers, GCF × LCM = the product of the numbers.", `${g} × ${L} = ${g * L}.`, `${g * L} ÷ ${a} = ${b}.`, `Check: GCF(${a}, ${b}) = ${gcd(a, b)} and LCM = ${lcm(a, b)}. ✅`],
      trap: "Dividing the LCM by the number, forgetting the GCF.", ok: () => gcd(a, b) === g && lcm(a, b) === L } });
  // 5 largest prime factor
  T("factors", 3, 3, () => { const N = ri(200, 3000); let m = N, big = 1; for (let p = 2; p * p <= m; p++) while (m % p === 0) { big = p; m /= p; } if (m > 1) big = m; if (big === N || big < 7) return null;
    const small = (() => { for (let p = 2; ; p++) if (N % p === 0) return p; })();
    return { q: `What is the largest prime factor of ${N}?`, a: big, w: [small, N / big, big + 2, big - 2, N / small].filter(v => v !== big && Number.isInteger(v)),
      s: ["Divide out the small primes one at a time.", "Keep going until what's left is prime.", `What's left at the end is ${big}.`, `${big} is prime and divides ${N}. ✅`], trap: "Stopping at a number that isn't prime.", ok: () => { let best = 0; for (let p = 2; p <= N; p++) if (N % p === 0 && isP(p)) best = p; return best === big; } } });
  // 6 smallest number with exactly k factors
  T("factors", 4, 5, () => { const k = pick([6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 24]); let ans = 0; for (let n = 1; n < 2000; n++) if (divs(n).length === k) { ans = n; break; } if (!ans) return null;
    return { q: `What is the smallest positive whole number that has exactly ${k} positive factors?`, a: ans, w: [2 ** (k - 1) < 5000 ? 2 ** (k - 1) : ans * 2, ans + 6, ans * 2, ans - 6, k * k].filter((v, i, arr) => v !== ans && v > 0 && arr.indexOf(v) === i), step: 6,
      s: [`If n = p^a × q^b × …, the number of factors is (a+1)(b+1)… = ${k}.`, `Write ${k} as products, and give the BIGGEST power to the smallest prime.`, `The smallest is ${ans}.`, `${ans} has exactly ${k} factors. ✅`], trap: "Using one prime with a huge power.", ok: () => { let s = 0; for (let n = 1; n <= ans; n++) if (divs(n).length === k) { s = n; break; } return s === ans; } } });

  // ───────────── Triangles ─────────────
  // 1 third side: how many whole-number lengths
  T("triangles", 3, 5, () => { const a = ri(3, 40), b = ri(3, 40), ans = a + b - 1 - Math.abs(a - b);
    return { q: `Two sides of a triangle have lengths ${a} and ${b}. The third side is a whole number. How many different lengths are possible?`, a: ans, w: [ans + 1, ans + 2, a + b, Math.abs(a - b), ans - 1], step: 1,
      s: ["Triangle rule: each side is less than the sum of the other two.", `So ${Math.abs(a - b)} < third side < ${a + b}.`, `Whole numbers from ${Math.abs(a - b) + 1} to ${a + b - 1}: that's ${ans}.`, "The ends don't count: they'd make a flat triangle. ✅"], trap: "Including the end values.", ok: () => { let c = 0; for (let x = 1; x < 200; x++) if (a + b > x && a + x > b && b + x > a) c++; return c === ans; } } });
  // 2 area from coordinates
  T("triangles", 3, 5, d => { const R = d >= 3 ? 12 : 8, p = [[ri(-R, R), ri(-R, R)], [ri(-R, R), ri(-R, R)], [ri(-R, R), ri(-R, R)]]; const A2 = Math.abs(p[0][0] * (p[1][1] - p[2][1]) + p[1][0] * (p[2][1] - p[0][1]) + p[2][0] * (p[0][1] - p[1][1])); if (A2 < 6) return null;
    const ans = A2 / 2, fmt = x => (Number.isInteger(x) ? String(x) : x.toFixed(1));
    return { q: `A triangle has corners at ${p.map(q => `(${q.map(v => String(v).replace("-", "−")).join(", ")})`).join(", ").replace(/, (?=\([^,]*, [^,]*\)$)/, " and ")}. What is its area?`, a: ans, w: [A2, ans + 0.5, ans + 1, ans - 1, ans * 2 + 1], fmt, step: 0.5,
      s: ["Box the triangle in a rectangle, then cut off the right triangles around it (or use the shoelace formula).", "Shoelace: ½ × | x₁(y₂ − y₃) + x₂(y₃ − y₁) + x₃(y₁ − y₂) |.", `That gives ½ × ${A2} = ${fmt(ans)}.`, "Area is never negative, so take the absolute value. ✅"], trap: "Forgetting the ½.",
      ok: () => { let xs = p.map(q => q[0]), ys = p.map(q => q[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); const box = (x1 - x0) * (y1 - y0); const tri = (a, b) => Math.abs((a[0] - b[0]) * (a[1] - b[1])) / 2;
        const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); return Math.abs(Math.abs(cross(p[0], p[1], p[2])) / 2 - ans) < 1e-9 && box >= ans && tri(p[0], p[1]) >= 0; } }; });
  // 3 isosceles triangle area from its sides
  T("triangles", 3, 5, () => { const [h0, a0, c0] = pick([[3, 4, 5], [4, 3, 5], [5, 12, 13], [12, 5, 13], [8, 15, 17], [15, 8, 17], [7, 24, 25], [24, 7, 25]]), m = ri(1, 4), h = h0 * m, half = a0 * m, leg = c0 * m, ans = half * h;
    return { q: `An isosceles triangle has two sides of length ${leg} and a base of length ${2 * half}. What is its area?`, a: ans, w: [2 * ans, leg * half, leg * 2 * half / 2, ans + half, h * leg],
      s: ["Draw the height from the top to the middle of the base. It makes two right triangles.", `Each has hypotenuse ${leg} and a leg of ${half}, so the height is √(${leg}² − ${half}²) = ${h}.`, `Area = ½ × ${2 * half} × ${h} = ${ans}.`, `${half}² + ${h}² = ${leg}². ✅`], trap: "Using the slanted side as the height.", ok: () => { const s = (2 * leg + 2 * half) / 2; return Math.abs(Math.sqrt(s * (s - leg) * (s - leg) * (s - 2 * half)) - ans) < 1e-6; } } });
  // 4 angle puzzle
  T("triangles", 3, 3, () => { const k = ri(2, 5), C0 = ri(10, 40), A = 180 - C0 - k * C0; if (A <= 10) return null; const e = 180 - A;
    return { q: `In triangle ABC, angle A is ${A}°. Angle B is ${k} times angle C. What is angle C?`, a: C0, w: [k * C0, e / k, e - C0, C0 + 10, 180 - A - C0].filter(v => v !== C0 && Number.isInteger(v)), fmt: x => `${x}°`,
      s: ["The three angles add up to 180°.", `B + C = 180° − ${A}° = ${e}°, and B = ${k}C, so ${k + 1}C = ${e}°.`, `C = ${e} ÷ ${k + 1} = ${C0}°.`, `${A} + ${k * C0} + ${C0} = 180. ✅`], trap: "Dividing by k instead of k + 1.", ok: () => A + k * C0 + C0 === 180 } });
  // 5 Pythagoras twice: a ladder whose top slides down the wall
  T("triangles", 4, 5, () => { const [c0, p1, p2] = pick([[25, [7, 24], [15, 20]], [50, [14, 48], [30, 40]], [65, [16, 63], [25, 60]], [65, [25, 60], [39, 52]], [65, [33, 56], [39, 52]], [65, [16, 63], [33, 56]], [85, [13, 84], [36, 77]], [85, [40, 75], [51, 68]], [85, [36, 77], [40, 75]]]), m = 1, c = c0 * m;
    const [f1, h1] = [p1[0] * m, p1[1] * m], [f2, h2] = [p2[0] * m, p2[1] * m], drop = h1 - h2, ans = f2 - f1;
    return { q: `A ${c}-foot ladder leans against a wall with its foot ${f1} feet from the wall. The top of the ladder slides ${drop} feet down the wall. How many feet does the foot of the ladder slide away from the wall?`, a: ans, w: [drop, f2, ans + 1, c - h2 - f1, Math.abs(drop - f1)].filter(v => v !== ans && v > 0), step: 1,
      s: ["The ladder is the hypotenuse both before and after; its length doesn't change.", `Before: height = √(${c}² − ${f1}²) = ${h1}. After: height = ${h1} − ${drop} = ${h2}.`, `New foot distance = √(${c}² − ${h2}²) = ${f2}, so the foot moved ${f2} − ${f1} = ${ans} feet.`, `${f2}² + ${h2}² = ${c}². The foot does NOT move the same ${drop} feet as the top. ✅`],
      trap: "Thinking the foot moves the same distance as the top.", ok: () => { const h = Math.sqrt(c * c - f1 * f1), f = Math.sqrt(c * c - (h - drop) ** 2); return Math.abs(f - f1 - ans) < 1e-9; } }; });

  // ───────────── Parity ─────────────
  T("parity", 3, 5, () => { const n = ri(10, 60), a = ri(1, 9), b = ri(1, 9), c = ri(0, 9); let ans = 0; for (let x = 1; x <= n; x++) if ((a * x * x + b * x + c) % 2 === 1) ans++;
    const t = (k, v) => (k === 1 ? v : `${k}${v}`), expr = `${t(a, "x²")} + ${t(b, "x")}${c ? ` + ${c}` : ""}`;
    return { q: `For how many whole numbers x from 1 to ${n} is ${expr} odd?`, a: ans, w: [Math.ceil(n / 2), Math.floor(n / 2), n, 0, n - Math.ceil(n / 2) + 1].filter(v => v !== ans), step: 1,
      s: ["Only odd/even matters. Check x odd and x even separately.", `x even: ${c ? `only the ${c} matters, so the value is ${c % 2 ? "odd" : "even"}` : "every term is even"}. x odd: x² and x are odd, so it is ${a} + ${b} + ${c} = ${a + b + c} → ${(a + b + c) % 2 ? "odd" : "even"}.`, `From 1 to ${n} there are ${Math.ceil(n / 2)} odd and ${Math.floor(n / 2)} even numbers, so ${ans} of them work.`, "Try x = 1 and x = 2 to confirm. ✅"], trap: "Guessing half without checking both cases.", ok: () => { let k = 0; for (let x = 1; x <= n; x++) if (((a * x * x) + (b * x) + c) & 1) k++; return k === ans; } } });
  T("parity", 3, 5, d => { const n = ri(6, d >= 3 ? 30 : 15), kind = pick(["xy+x+y", "x+y", "xy"]); let ans = 0; for (let x = 1; x <= n; x++) for (let y = 1; y <= n; y++) { const v = kind === "xy+x+y" ? x * y + x + y : kind === "x+y" ? x + y : x * y; if (v % 2 === 1) ans++; }
    const e = Math.floor(n / 2), o = n - e, what = kind === "xy+x+y" ? "xy + x + y" : kind === "x+y" ? "x + y" : "xy";
    return { q: `x and y are each whole numbers from 1 to ${n} (they may be equal). For how many ordered pairs (x, y) is ${what} odd?`, a: ans, w: [n * n - ans, o * o, e * e, 2 * o * e, Math.floor(n * n / 2), ans + n].filter(v => v !== ans && v > 0), step: 1,
      s: [`There are ${o} odd and ${e} even numbers from 1 to ${n}.`, kind === "xy+x+y" ? "xy + x + y = (x + 1)(y + 1) − 1, which is odd exactly when (x + 1)(y + 1) is even: when x or y is odd." : kind === "x+y" ? "x + y is odd when one is odd and the other even." : "xy is odd only when both are odd.", kind === "xy+x+y" ? `All pairs minus pairs with both even: ${n * n} − ${e}² = ${ans}.` : kind === "x+y" ? `${o} × ${e} + ${e} × ${o} = ${ans}.` : `${o} × ${o} = ${ans}.`, "Check with x = 1, y = 1 and x = 2, y = 2. ✅"],
      trap: "Treating (x, y) and (y, x) as the same pair.", ok: () => { let k = 0; for (let x = 1; x <= n; x++) for (let y = 1; y <= n; y++) { const v = kind === "xy+x+y" ? (x + 1) * (y + 1) - 1 : kind === "x+y" ? x + y : x * y; if (v & 1) k++; } return k === ans; } }; });

  // ───────────── Stats ─────────────
  T("stats", 3, 4, () => { const n = ri(4, 9), avg = ri(60, 95), newAvg = avg + ri(1, 4), ans = newAvg * (n + 1) - avg * n; if (ans > 100) return null;
    return { q: `After ${n} tests, Sam's average score is ${avg}. What score does Sam need on the next test to raise the average to ${newAvg}?`, a: ans, w: [newAvg, newAvg + (newAvg - avg), avg + n, ans - (newAvg - avg), ans + 1],
      s: ["Work with totals, not averages.", `Total now = ${n} × ${avg} = ${n * avg}. Needed total = ${n + 1} × ${newAvg} = ${(n + 1) * newAvg}.`, `${(n + 1) * newAvg} − ${n * avg} = ${ans}.`, `(${n * avg} + ${ans}) ÷ ${n + 1} = ${newAvg}. ✅`], trap: "Thinking one point more than the new average is enough.", ok: () => (n * avg + ans) / (n + 1) === newAvg } });
  T("stats", 3, 5, () => { const med = ri(12, 40), mode = med - ri(2, 6), r1 = med + ri(1, 4), r2 = r1 + ri(1, 6), mean = med + ri(-1, 3), S = mean * 5, last = S - (2 * mode + med + r1); // list: mode, mode, med, r1, last (last > r1)
    if (last <= r1 || last === r2) return null; const list = [mode, mode, med, r1, last], shown = [mode, med, mode, r1], ans = last;
    return { q: `A list of 5 whole numbers has mean ${mean}, median ${med} and mode ${mode}. Four of the numbers are ${shown.join(", ")}. What is the fifth number?`, a: ans, w: [mean, med, ans + 1, ans - 1, S - med].filter(v => v !== ans && v > 0),
      s: ["The mean gives the total.", `Total = 5 × ${mean} = ${S}.`, `Fifth = ${S} − (${shown.join(" + ")}) = ${ans}.`, `Sorted: ${list.join(", ")}. The middle is ${med} and ${mode} appears most. ✅`], trap: "Using the median or mode as the missing number.",
      ok: () => { const s2 = [...shown, ans].sort((x, y) => x - y), cnt = {}; s2.forEach(x => { cnt[x] = (cnt[x] || 0) + 1; }); const top = Math.max(...Object.values(cnt)); return s2.reduce((t, x) => t + x, 0) === S && s2[2] === med && Object.keys(cnt).filter(k => cnt[k] === top).map(Number).join() === String(mode); } }; });

  // ───────────── Polygons ─────────────
  T("polygons", 3, 5, () => { const n = pick([5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 30, 36, 40, 45, 60, 72]), kind = pick(["fromExt", "fromSum"]), ext = 360 / n, sum = 180 * (n - 2), ans = n * (n - 3) / 2;
    return { q: kind === "fromExt" ? `Each outside (exterior) angle of a regular polygon is ${ext}°. How many diagonals does it have?` : `The inside angles of a polygon add up to ${sum}°. How many diagonals does it have?`, a: ans, w: [n * (n - 3), C(n, 2), n, ans + n, ans - n].filter(v => v !== ans && v >= 0),
      s: [kind === "fromExt" ? `Exterior angles add to 360°, so n = 360 ÷ ${ext} = ${n}.` : `(n − 2) × 180 = ${sum}, so n = ${n}.`, "Each corner joins to n − 3 others by a diagonal, and each diagonal has two ends.", `${n} × ${n - 3} ÷ 2 = ${ans}.`, "A square has 4 × 1 ÷ 2 = 2 diagonals. ✅"], trap: "Forgetting to halve.", ok: () => { let c = 0; for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (!(i === 0 && j === n - 1)) c++; return c === ans && Math.abs(360 / ext - n) < 1e-9; } } });
  T("polygons", 4, 5, () => { const n = pick([5, 6, 8, 9, 10, 12, 15, 18, 20]), m = pick([5, 6, 8, 9, 10, 12, 15, 18, 20]); if (n === m) return null; const ia = 180 - 360 / n, ib = 180 - 360 / m, ans = 360 - ia - ib; if (ans <= 0 || !Number.isInteger(ans)) return null;
    return { q: `A regular ${n}-sided polygon and a regular ${m}-sided polygon are drawn on opposite sides of one shared edge. At one end of that edge, what is the angle of the gap between the two shapes (the part outside both)?`, a: ans, w: [ia + ib - 180, 360 / n + 360 / m, 180 - ans, ans + 10, Math.abs(ia - ib)].filter(v => v !== ans && v > 0), fmt: x => `${x}°`,
      s: ["Around one point the angles add to 360°.", `Inside angle of the ${n}-gon: 180 − 360/${n} = ${ia}°. Of the ${m}-gon: ${ib}°.`, `Gap = 360 − ${ia} − ${ib} = ${ans}°.`, "The two inside angles plus the gap fill the full turn. ✅"], trap: "Forgetting that the angles around one point make a full 360° turn.", ok: () => Math.abs(ia + ib + ans - 360) < 1e-9 } });

  GYM.r3 = Object.keys(start); // chapters that got round 2 kinds
})();
