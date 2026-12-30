// 🧲 Eric's physics hour (Bobby 2026-12-29: "Eric really needs work on his physics, set 1 hour plan each day plus AMC"). The plan and its numbers: shared/physday.js. What it teaches: ideas.js, ideas2.js.
//   1 Warm-up    5 problems: what he still missed on earlier days first, then ideas he already passed
//   2 New idea   the idea in plain words, one small step, and one worked example he opens line by line
//   3 Climb      problems on that step. 3 right in a row on the first try → next step. 2 misses in a row → the step again with a new example, then one step back. Until 40 counted minutes
//   4 Fix        up to 5 of today's mistakes: what went wrong → a worked example of ANOTHER problem of that kind → one sentence in his words → a new problem. Not right? It comes back in tomorrow's warm-up
//   5 Explain    the idea in his own words, and he tells it to Dad
//   6 Last part  mixed problems until 60 counted minutes
// Never the same problem twice (P.hour.seen). After a miss he gets a hint, then a way to work, never the answer; the worked solution shows only on a problem he got right.
// Everything is saved after each tap, so a reload, a closed page or another device goes on where he was. At 5 AM a new day starts. No points.
(function (g) {
  const I = g.PHYIDEAS, HD = g.PHYDAY, { shuffle, pick, ri } = I.lib, ID = Object.fromEntries(I.IDEAS.map(d => [d.id, d])), LET = "ABCD";
  const PN = { warm: "Warm-up", learn: "New idea", climb: "Climb", fix: "Fix mistakes", say: "Explain it", last: "Last stretch" };
  const REASONS = [["misread", "I misread the question"], ["slip", "I made a slip in the math"], ["unit", "I mixed up the units or the formula"], ["method", "I didn't know how to do it"], ["rushed", "I rushed or guessed"]];
  const hash = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).slice(-8); };
  const norm = t => String(t).replace(/\s+/g, " ").trim().toLowerCase();
  // the picture in words, so the answer log says which graph it was
  const picText = p => !p ? "" : p.t === "line" ? ` [graph, ${p.y[0]}: ${p.lines.map(([n, q]) => (n && n !== "parts" ? n + " " : "") + q.map(z => `(${I.f(z[0])}, ${I.f(z[1])})`).join(" ")).join("; ")}]` : p.t === "nl" ? ` [number line: ${p.marks.map(m => `${m[1]} ${m[0]}`).join(", ")}]` : p.t === "push" ? ` [forces: left ${p.l.map(x => x[0]).join(" + ") || 0} N, right ${p.r.map(x => x[0]).join(" + ") || 0} N]` : ` [wave: ${p.len} m long, ${p.amp} m high]`;
  const qtext = p => p.q + picText(p.pic);
  function number(s) { // "3,360" "−5" "1/2" "9.8 m/s" → a number, or null
    s = String(s == null ? "" : s).replace(/[−–—]/g, "-").replace(/,(?=\d{3}(\D|$))/g, "").replace(/,/g, ".").trim().replace(/^\+/, ""); const m = /^(-?\s*(?:\d+\.?\d*|\.\d+))\s*(?:\/\s*(\d+\.?\d*|\.\d+))?\s*([a-zA-Z%°].*)?$/.exec(s); if (!m) return null; const v = +m[1].replace(/\s/g, "") / (m[2] ? +m[2] : 1); return isFinite(v) ? v : null; }
  const near = (x, a) => Math.abs(x - a) <= Math.max(1e-9, 0.005 * Math.abs(a));
  function calc(t) { // + − × ÷ and brackets, nothing else
    const s = String(t).replace(/[−–—]/g, "-").replace(/[×x*]/gi, "*").replace(/[÷:]/g, "/").replace(/,(?=\d{3}(\D|$))/g, "").replace(/\s+/g, ""); let i = 0; const bad = () => { throw 0; };
    const atom = () => { if (s[i] === "-") { i++; return -atom(); } if (s[i] === "(") { i++; const v = sum(); if (s[i++] !== ")") bad(); return v; } const m = /^\d*\.?\d+/.exec(s.slice(i)); if (!m) bad(); i += m[0].length; return +m[0]; };
    const prod = () => { let v = atom(); while (s[i] === "*" || s[i] === "/") { const o = s[i++], w = atom(); v = o === "*" ? v * w : v / w; } return v; }, sum = () => { let v = prod(); while (s[i] === "+" || s[i] === "-") { const o = s[i++], w = prod(); v = o === "+" ? v + w : v - w; } return v; };
    try { const v = sum(); return i === s.length && isFinite(v) ? v : null; } catch (e) { return null; } }

  function create(o) {
    const { P, KID, PARENT, save, sync, track, esc, phWait, waitHtml, openAfter, home, app, confetti } = o, $ = s => app.querySelector(s), $$ = s => [...app.querySelectorAll(s)];
    const SC = () => g.__PRWAIT != null ? g.__PRWAIT : 1; // tests shorten the reading waits too
    let dk = "", T = null, had = false; // the day this screen belongs to; the stopwatch
    const H = () => { const h = P.hour = P.hour || {}; h.days = h.days || {}; h.base = h.base || {}; h.due = h.due || {}; h.seen = h.seen || {}; return h; };
    const D = () => H().days[dk], tal = () => HD.tally(P, dk), nowDay = () => fhDay();
    const put = () => { const d = D(); if (!d) return; d.rev = (d.rev || 0) + 1; const t = tal(); d.sum = { secs: t.secs, n: t.n, first: t.first, quick: t.quick }; save(); };
    // ---- the stopwatch: only while this page is in front ----
    const front = () => { if (document.hidden) return false; try { if (g.top.document.querySelector(".coachov.on")) return false; /* the hub's break covers the page */ const f = g.top.document.hasFocus(); if (f) had = true; return f || !had; } catch (e) { return true; } };
    // The stopwatch is kept in a key of its own (not synced), so a reload or a look at the Units page loses no time and the hub isn't sent the whole save every few seconds
    const CK = `fh_physclock_${KID}`, hand = () => { const d = D(); if (!T || !d) return; const c = d.cur || {}; try { localStorage.setItem(CK, JSON.stringify({ d: dk, n: d.n, vs: Math.round(T.vs), car: Math.round(T.car), at: Date.now(), val: c.val, unit: c.unit, eq: c.eq, cp: T.cp })); } catch (e) {} };
    function takeUp() { let k = null; try { k = JSON.parse(localStorage.getItem(CK) || "null"); } catch (e) {} const d = D(); if (!k || k.d !== dk || k.n !== d.n) return; clock(k.vs); T.car = Math.min(k.car || 0, k.vs); if (k.cp) T.cp = 1; const gone = Math.max(0, Math.round((Date.now() - k.at) / 1000));
      if (d.cur) { d.cur.away = (d.cur.away || 0) + gone; for (const f of ["val", "unit", "eq"]) if (k[f] != null) d.cur[f] = k[f]; } } // time on the Units page or with the page closed is time away from the problem
    const clock = carry => { const n = Date.now(), c = Math.max(0, carry || 0); T = { t0: n - c, vs: c, car: c, last: n, kept: n }; hand(); };
    const tick = () => { if (!T) return; const n = Date.now(), dt = Math.min(2000, n - T.last); T.last = n; if (front()) T.vs += dt; if (n - T.kept > 5000) { T.kept = n; hand(); } };
    const keep = () => { tick(); hand(); };
    setInterval(tick, 500); if (g.addEventListener) g.addEventListener("pagehide", keep);
    if (document.addEventListener) document.addEventListener("copy", () => { if (T) T.cp = 1; });
    // seconds since the last answer: secs = all of it, vs = in front, a = on this problem alone (without reading the last feedback)
    const take = cap => { tick(); const s = Math.round((Date.now() - T.t0) / 1000), vs = Math.min(s, Math.round(T.vs / 1000)), r = { secs: cap ? Math.min(cap, s) : s, vs: cap ? Math.min(cap, vs) : vs }; if (T.car > 500) r.a = Math.max(0, vs - Math.round(T.car / 1000)); if (T.cp) r.cp = 1; clock(0); return r; };
    const log = ev => track(Object.assign({ d: dk, m: "hour" }, ev));

    // ---- which idea, which problem ----
    const base = id => { const b = H().base; return b[id] = b[id] || { s: 0, days: 0, at: 0 }; }, touch = id => { base(id).at = Date.now(); };
    const dueKey = (id, s) => `${id}.${s}`;
    const setDue = (id, s) => { const x = H().due[dueKey(id, s)]; H().due[dueKey(id, s)] = { id, s, at: Date.now(), n: ((x && x.n) || 0) + 1 }; }, clearDue = (id, s) => { const k = dueKey(id, s), x = H().due[k]; if (x && !x.done) H().due[k] = Object.assign({}, x, { at: Date.now(), done: 1 }); };
    const openDue = () => Object.values(H().due).filter(x => x && !x.done && ID[x.id]).sort((a, b) => a.at - b.at);
    function nextIdea(skip) { // in order; after 3 days on one idea the next one gets a turn and the hard one comes back later
      const all = I.IDEAS.map(x => x.id).filter(id => !(skip || []).includes(id)), todo = all.filter(id => base(id).s < 4); let id = todo.find(x => base(x).days < 3);
      if (!id && todo.length) { todo.forEach(x => { base(x).days = 0; touch(x); }); id = todo[0]; }
      if (!id) { const rate = x => { const l = P.events.filter(e => e.m === "hour" && "ok" in e && String(e.id || "").startsWith(x + ".")).slice(-20); return l.length ? l.filter(e => e.ok).length / l.length : 0.5; }; id = all.sort((a, b) => rate(a) - rate(b))[0]; base(id).s = 2; base(id).r = (base(id).r || 0) + 1; } // all passed: the weakest one again, harder half
      base(id).days++; touch(id); return id; }
    function make(id, s) { // a problem he has never had
      const h = H(), used = new Set(P.events.map(e => norm(e.q || "")).concat(P.cpAsked || [])), d0 = D() || {}; d0.lk = d0.lk || {};
      const from = (id, s) => { const d = ID[id], key = dueKey(id, s), ks = shuffle(d.steps[s].kinds.map((m, k) => k)).sort((a, b) => (a === d0.lk[key]) - (b === d0.lk[key])); // another kind than last time first
        for (const k of ks) for (let z = 0; z < 120; z++) { const p = d.steps[s].kinds[k](); if (!p) continue; const x = hash(`${id}.${s}.${k}|${JSON.stringify(p.key)}`); if (h.seen[x] || used.has(norm(qtext(p)))) continue; h.seen[x] = 1; d0.lk[key] = k; delete p.key;
          return Object.assign(p, { id, s, t: d.t }, p.eqs ? { eqo: shuffle(p.eqs.map((_, j) => j)) } : {}, p.ty === "n" ? { uo: shuffle(p.units) } : {}); } return null; };
      const near4 = [0, 1, 2, 3].sort((a, b) => Math.abs(a - s) - Math.abs(b - s)); for (const x of near4) { const p = from(id, x); if (p) return p; } // this kind is used up: the closest step
      for (const x of shuffle(I.IDEAS)) for (const y of [1, 2, 3, 0]) { const p = from(x.id, y); if (p) return p; } return null; }
    function warmList() { const l = openDue().slice(0, HD.WARM).map(x => [x.id, x.s]), old = shuffle(I.IDEAS.flatMap(x => Array.from({ length: base(x.id).s }, (_, s) => [x.id, s])));
      const more = old.length ? old : [["disp", 0], ["speed", 0], ["disp", 1], ["speed", 1], ["dtg", 0]]; for (let k = 0; l.length < HD.WARM; k++) l.push(more[k % more.length]); return l; }
    function begin() { const h = H(); dk = nowDay(); if (h.days[dk]) return; const keep = fhDay(Date.now() - 14 * 864e5);
      for (const d of Object.keys(h.days)) if (d < keep && h.days[d].warm) { const x = h.days[d]; h.days[d] = { at: x.at, doneAt: x.doneAt, rev: (x.rev || 0) + 1, idea: x.idea, title: x.title, step: x.step, fixed: x.fixed, open: x.open, say: x.say, sum: x.sum }; } // old days keep only their result
      const id = nextIdea(), d = h.days[dk] = { at: Date.now(), rev: 0, n: 0, part: "warm", idea: id, main: id, title: ID[id].name, step: Math.min(3, base(id).s), run: 0, miss: 0, re: {}, wrong: [], fixed: 0, open: 0 }; d.warm = { list: warmList(), i: 0 }; put(); }

    // ---- the frame ----
    function frame(body) { const d = D(), t = tal(), i = HD.PARTS.indexOf(d.part), m = Math.min(HD.MIN, Math.floor(t.secs / 60)); g.scrollTo(0, 0);
      app.innerHTML = `<div class="top"><button class="btn" id="hBack">← Units</button><h1 style="font-size:24px">🧲 Physics hour</h1><span class="pill" id="hClock">⏱ ${m} of ${HD.MIN} min</span></div>
        <div class="prog"><i style="width:${Math.min(100, t.secs / HD.NEED * 100).toFixed(1)}%"></i></div>
        <div class="steps">${HD.PARTS.map((p, k) => `<button disabled style="cursor:default" class="${d.doneAt || k < i ? "done" : k === i ? "on" : ""}">${k + 1} · ${PN[p]}</button>`).join("")}</div>${body}`;
      $("#hBack").onclick = () => { keep(); T = null; home(); }; }
    const on = (el, fn) => { if (!el) return; const n = (D() || {}).n, part = (D() || {}).part; el.onclick = ev => { // every tap checks that this screen is still the right one
      if (nowDay() !== dk) return newDay(); sync(); /* another tab or an older page may have gone on meanwhile */ const d = D(); if (!d || d.n !== n || d.part !== part) { save(); return screen(); } return fn(ev); }; };
    function newDay() { T = null; const l = $("#hClock"); void l; app.innerHTML = `<div class="card done"><div class="big">🌅</div><div class="q">A new day has started</div><p class="sub">What you did is saved. Today's physics hour starts fresh.</p><div class="row" style="justify-content:center"><button class="btn go" id="hNew">Open today's hour →</button></div></div>`; $("#hNew").onclick = () => HD.on(KID, nowDay()) ? open() : home(); }
    const lines = (st, k) => st.slice(0, k).map((x, j) => `<div class="step s${j % 4}"><span class="lb">${["Think", "Work it out", "Answer"][j] || ""}</span><span>${esc(x)}</span></div>`).join("");
    const picBox = p => p.pic ? `<div class="vis" style="max-width:560px">${I.draw(p.pic)}</div>` : "";
    const how = (id, s) => `<div class="fb hint"><b>How to work these</b><ol style="margin:6px 0 0 20px;padding:0">${ID[id].steps[s].how.map(x => `<li>${esc(x)}</li>`).join("")}</ol></div>`;
    const words = s => String(s).split(/\s+/).filter(Boolean).length, readMs = s => Math.min(45, Math.max(5, words(s) / 160 * 60)) * 1000 * SC();
    const plain = s => String(s).split(/\s+/).filter(w => !/[0-9=×÷*\/^²₂+]/.test(w) && !/^(kg|km|cm|mm|hz|[b-hj-z])[.,;:!?)]*$/i.test(w)).join(" "); // "W = m × g" and "70 kg" aren't random letters
    function hold(btn, ms) { if (!btn) return; const L = btn.textContent; let left = ms, last = Date.now(); if (left <= 0) return; btn.disabled = true; btn.textContent = "📖 Read it first…"; const iv = setInterval(() => { if (!btn.isConnected) return clearInterval(iv); const n = Date.now(); if (!document.hidden) left -= Math.min(1000, n - last); last = n; if (left <= 0) { clearInterval(iv); btn.disabled = false; btn.textContent = L; } }, 200); }

    // ---- one page of teaching: the idea (big), one step, one worked example opened line by line ----
    function teach() { const d = D(), t = d.teach, x = ID[t.id], st = x.steps[t.s];
      if (t.big) { const txt = x.big.join(" "); if (!T) clock(0);
        frame(`<div class="card six"><div class="sub">${t.why === "again" ? "Let's look at the idea once more, slowly." : t.why === "new" ? "🎉 You passed the last idea. Here is a new one." : "Today's idea"}</div><div class="q" style="font-size:26px">${esc(x.name)}</div>${x.big.map(p => `<p>${esc(p)}</p>`).join("")}</div><div class="row"><span class="spacer"></span><button class="btn go" id="hNext">Got it →</button></div>`);
        hold($("#hNext"), readMs(txt)); on($("#hNext"), () => { log({ t: x.t, part: d.part, rd: 1, id: dueKey(x.id, t.s + 1), ...take(Math.max(45, Math.round(words(txt) * 1.2))) }); t.big = 0; d.n++; put(); teach(); }); return; }
      if (!t.ex) { t.ex = make(t.id, t.s); t.k = 0; put(); }
      const e = t.ex, why = { first: "", up: "⬆️ Step passed! The next one is a little harder.", again: "Two misses in a row. That's fine: here is the step again with a new example.", back: "Let's go one step back and make it solid first.", new: "" }[t.why] || "";
      if (!T) clock(0);
      frame(`<div class="card">${why ? `<div class="fb ${t.why === "up" ? "ok" : "hint"}" style="margin-top:0">${why}</div>` : ""}<div class="sub" style="margin-top:8px">${esc(x.name)} · step ${t.s + 1} of 4</div><div class="q">${esc(st.name)}</div><p>${esc(st.idea)}</p>${how(t.id, t.s)}</div>
        <div class="card"><div class="sub">👀 Watch one. Before each line, think: what would you do?</div><div class="q">${esc(e.q)}</div>${picBox(e)}<div id="hLines">${lines(e.steps, t.k)}</div><div class="row"><span class="spacer"></span><button class="btn go" id="hNext">${t.k < e.steps.length ? (t.k ? "Next line" : "Show the first line") : "My turn →"}</button></div></div>`);
      hold($("#hNext"), t.k ? 2500 * SC() : readMs(st.idea + st.how.join(" ") + e.q)); on($("#hNext"), () => { if (t.k < e.steps.length) { t.k++; put(); const n = $("#hLines"); n.innerHTML = lines(e.steps, t.k); $("#hNext").textContent = t.k < e.steps.length ? "Next line" : "My turn →"; hold($("#hNext"), 2500 * SC()); return; }
        log({ t: x.t, part: d.part, rd: 1, id: dueKey(x.id, t.s + 1), ex: qtext(e).slice(0, 300), ...take(120) }); d.taught = [t.id, t.s]; if (!d.title.includes(x.name)) d.title += `, then ${x.name}`; d.teach = null; d.n++; if (d.part === "learn") d.part = "climb"; put(); screen(); }); }

    // ---- one problem ----
    // c = D.cur = { p, tries, bad: [choices he tried], vs, car, val, unit, eq }; end(res) gets { first, right }
    function problem(label, end) { const d = D(), c = d.cur, p = c.p, n = p.ty === "n"; let open = true;
      if (!T) clock(0);
      frame(`<div class="card"><div class="sub">${label}</div><div class="q" style="margin-top:6px">${esc(p.q)}</div>${picBox(p)}
        ${n ? `<div class="sub" style="margin-top:10px">✏️ On paper: <b>Given</b>, <b>Equation</b>, <b>Substitute</b>, <b>Solve</b>. Then type your answer.</div>
          ${p.eqs ? `<div style="margin-top:10px"><b>Which equation do you need?</b><div class="hch" id="hEq">${p.eqo.map(j => `<button data-e="${j}">${esc(p.eqs[j])}</button>`).join("")}</div></div>` : ""}
          <div style="margin-top:10px"><b>Your answer</b><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px"><input id="hAns" autocomplete="off" inputmode="text" placeholder="number" style="width:150px;padding:10px;border:3px solid #16161d;border-radius:12px;font:600 20px Fredoka,system-ui">${p.noUnit ? `<span>${esc(p.unit)}</span>` : `<span class="hch" id="hUnit" style="margin:0">${p.uo.map(u => `<button data-u="${esc(u)}">${esc(u)}</button>`).join("")}</span>`}</div></div>
          <details class="hcalc"><summary>🧮 Calculator</summary><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px"><input id="hCalc" autocomplete="off" placeholder="like 37 × 9.8" style="flex:1;min-width:150px;padding:8px;border:2px solid #16161d;border-radius:10px;font:inherit"><button class="btn sm" id="hEqual">=</button><b id="hOut"></b></div></details>
          <div id="fb"></div><div class="row"><span class="spacer"></span><button class="btn go" id="hCheck">Check ✓</button></div>`
        : `${c.tries ? "" : waitHtml(phWait())}<div class="ch">${p.c.map((x, j) => `<button data-c="${j}"${c.tries && !c.bad.includes(j) ? "" : " disabled"} class="${c.bad.includes(j) ? "wrong" : ""}"><span class="L">${LET[j]}</span><span>${esc(x)}</span></button>`).join("")}</div><div id="fb"></div>`}</div>`);
      const fb = $("#fb"), hint = () => `<div class="fb hint">💡 ${esc(p.hint)}</div>`;
      const fast = (ok, t) => !ok && HD.rushing(HD.log(P, dk)) && (t.a != null ? t.a : t.vs) >= HD.SLOW ? `<div class="fb no">⏱ That's ${HD.ROW} or more misses in a row in under ${HD.ROW_S} seconds each, so this one adds nothing to your hour. Slow down: draw it or write Given, Equation, Substitute, Solve.</div>` : !ok && (t.a != null ? t.a : t.vs) < HD.SLOW ? `<div class="fb no">⏱ That was too fast to count toward your hour. Take your time: a wrong answer in under ${HD.SLOW} seconds adds nothing.</div>` : "";
      function answer(ok, you, msg, extra) { const t = take(), first = !c.tries; c.tries++; c.away = (c.away || 0) + Math.max(0, t.secs - t.vs); if (t.cp) c.cp = 1;
        log({ t: p.t, part: d.part, id: dueKey(p.id, p.s + 1), q: qtext(p), you: String(you).slice(0, 80), ...(first ? { ok, first: ok } : { try: 2, got: ok ? 1 : 0 }), ...t, ...extra });
        if (ok || !first) { finish(ok, first && ok, you, t, msg); return; }
        put(); $("#hClock").textContent = `⏱ ${Math.min(HD.MIN, Math.floor(tal().secs / 60))} of ${HD.MIN} min`; fb.innerHTML = `<div class="fb no"><b>Not yet.</b> ${esc(msg || "")}</div>${hint()}${fast(ok, t)}`; if (fb.scrollIntoView) fb.scrollIntoView({ block: "nearest" }); }
      function finish(ok, first, you, t, msg) { app.querySelectorAll("#hAns,[data-c],[data-e],[data-u],#hCheck").forEach(x => { x.disabled = true; }); const btn = $("#hCheck"); if (btn) btn.closest(".row").remove();
        const old = c, note = end({ ok, first, away: c.away, cp: c.cp, you }); d.cur = null; d.n++; put(); $("#hClock").textContent = `⏱ ${Math.min(HD.MIN, Math.floor(tal().secs / 60))} of ${HD.MIN} min`; void old;
        fb.innerHTML = (ok ? `<div class="fb ok"><b>${first ? "✅ Yes!" : "✅ Right on the second try."}</b>${msg ? " " + esc(msg) : ""}</div>${note ? `<div class="fb hint">${note}</div>` : ""}<div class="sol"><div class="solh">Compare with your paper</div>${lines(p.steps, 3)}</div>`
          : `<div class="fb no"><b>Not this time.</b> ${note || "This kind goes on your fix list. You'll see how it works, then get a new one."}</div>${how(p.id, p.s)}${fast(ok, t)}`) + `<div class="row"><span class="spacer"></span><button class="btn go" id="hNext">Next →</button></div>`;
        on($("#hNext"), () => { const carry = Math.min(45000, T ? T.vs : 0); clock(carry); screen(); }); if ($("#hNext").scrollIntoView) $("#hNext").scrollIntoView({ block: "nearest" }); }
      if (!n) { if (c.tries) fb.innerHTML = hint(); else if (phWait()) { open = false; openAfter(app, phWait(), () => { open = true; }); } else $$("[data-c]").forEach(b => { b.disabled = false; });
        $$("[data-c]").forEach(b => on(b, () => { const j = +b.dataset.c; if (d.cur !== c) return screen(); if (!open || c.bad.includes(j)) return; const ok = j === p.a; b.classList.add(ok ? "right" : "wrong"); if (!ok) { c.bad.push(j); b.disabled = true; } answer(ok, p.c[j], ""); })); return; }
      const A = $("#hAns"), mark = () => { $$("[data-e]").forEach(b => b.classList.toggle("on", c.eq === +b.dataset.e)); $$("[data-u]").forEach(b => b.classList.toggle("on", c.unit === b.dataset.u)); };
      A.value = c.val || ""; A.oninput = () => { c.val = A.value; }; mark(); if (c.tries) fb.innerHTML = hint();
      $$("[data-e]").forEach(b => { b.onclick = () => { c.eq = +b.dataset.e; mark(); }; }); $$("[data-u]").forEach(b => { b.onclick = () => { c.unit = b.dataset.u; mark(); }; });
      const eq = () => { const v = calc($("#hCalc").value); $("#hOut").textContent = v == null ? "?" : I.f(v); }; $("#hEqual").onclick = eq; $("#hCalc").onkeydown = ev => { if (ev.key === "Enter") { ev.preventDefault(); eq(); } };
      A.onkeydown = ev => { if (ev.key === "Enter") { ev.preventDefault(); $("#hCheck") && $("#hCheck").click(); } };
      on($("#hCheck"), () => { if (d.cur !== c) return screen(); const say = m => { fb.innerHTML = `<div class="fb hint">${m}</div>`; }, v = number(A.value);
        if (p.eqs && c.eq == null) return say("First pick the equation you need."); if (v == null) return say("Type your answer as a number, like 12 or 4.5."); if (!p.noUnit && !c.unit) return say("Now pick the unit. A number without a unit isn't an answer yet.");
        const nOk = near(v, p.ans), uOk = p.noUnit || c.unit === p.unit, eOk = !p.eqs || c.eq === 0, trap = (p.traps || []).find(z => near(v, z[0]));
        const msg = nOk && uOk ? (eOk ? "" : `The equation that gives it directly is ${p.eqs[0]}.`) : nOk ? `The number is right. Look at the unit. ${p.unitMsg || ""}` : trap ? trap[1] : !eOk ? "Start with the equation. The one you picked doesn't fit what you know and what you need." : "Check each step on your paper: did you copy the numbers right, and does the unit fit?";
        answer(nOk && uOk, `${A.value.trim()} ${c.unit || ""}`.trim(), msg, p.eqs ? { eq: eOk ? 1 : 0 } : null); }); }
    const start = (id, s) => { const d = D(); if (!d.cur) { const p = make(id, s); d.cur = { p, tries: 0, bad: [] }; put(); } return d.cur; };
    const missed = (r, p) => { const d = D(); d.wrong.push({ id: p.id, s: p.s, q: qtext(p).slice(0, 400), you: String(r.you).slice(0, 80), two: r.ok ? 0 : 1, ...(p.pic ? { pic: p.pic } : {}) }); setDue(p.id, p.s); };

    // ---- the six parts ----
    function screen() { const d = D(); if (!d) return home(); if (nowDay() !== dk) return newDay(); if (d.doneAt) return done();
      if (!d.brk && tal().secs >= HD.NEED / 2 && !d.cur && !d.teach) { d.brk = 1; put(); T = null; frame(`<div class="card done"><div class="big">🙌</div><div class="q">Half way!</div><p class="sub">Stand up, stretch and drink some water. The clock waits for you.</p><div class="row" style="justify-content:center"><button class="btn go" id="hNext">I'm back →</button></div></div>`); on($("#hNext"), () => { clock(0); screen(); }); return; }
      return { warm, learn, climb, fix, say, last }[d.part](); }
    const go = part => { const d = D(); d.part = part; d.n++; put(); screen(); };
    function warm() { const d = D(), w = d.warm; if (w.i >= w.list.length) { d.teach = { id: d.idea, s: d.step, why: "first", big: 1 }; return go("learn"); }
      const [id, s] = w.list[w.i], p = start(id, s).p, back = openDue().some(x => x.id === p.id && x.s === p.s);
      problem(`🔥 Warm-up ${w.i + 1} of ${w.list.length} · ${esc(ID[p.id].name)}${back ? " · 🔁 one you missed before" : ""}`, r => { w.i++; if (r.first) { clearDue(p.id, p.s); clearDue(id, s); } else missed(r, p); return ""; }); }
    function learn() { const d = D(); if (!d.teach) return go("climb"); teach(); }
    function climb() { const d = D(); if (!d.cur && tal().secs >= HD.CLIMB_TO) { d.teach = null; return go("fix"); } if (d.teach) return teach();
      const x = ID[d.idea], p = start(d.idea, d.step).p;
      problem(`🧗 ${esc(x.name)} · step ${d.step + 1} of 4: ${esc(x.steps[d.step].name)} · in a row ${"●".repeat(d.run)}${"○".repeat(Math.max(0, 3 - d.run))}`, r => {
        if (!r.first) missed(r, p);
        if (r.first) { d.run++; d.miss = 0; if (d.run < 3) return ""; const b = base(d.idea); if (d.step + 1 > b.s) b.s = d.step + 1; touch(d.idea); clearDue(d.idea, d.step); d.run = 0;
          if (d.step < 3) { d.step++; d.teach = { id: d.idea, s: d.step, why: "up" }; return `⬆️ Three in a row! Step ${d.step} is solid.`; }
          I.IDEAS.forEach(z => { const w = base(z.id); if (w.s < 4 && w.days >= 3) { w.days = 0; touch(z.id); } }); /* an idea that had to wait gets its next turn now */ const nx = nextIdea([d.idea]); d.idea = nx; d.step = Math.min(3, base(nx).s); d.re = {}; d.teach = { id: nx, s: d.step, why: "new", big: 1 }; return `🏆 You passed all 4 steps of "${esc(x.name)}".`; }
        d.run = 0; d.miss++; if (d.miss < 2) return ""; d.miss = 0;
        if (!d.re[d.step]) { d.re[d.step] = 1; d.teach = { id: d.idea, s: d.step, why: "again" }; } else if (d.step > 0) { d.re[d.step] = 0; d.step--; d.teach = { id: d.idea, s: d.step, why: "back" }; } else { d.re[0] = 0; d.teach = { id: d.idea, s: 0, why: "again", big: 1 }; }
        return ""; }); }
    function fix() { const d = D(); if (!d.fix) { const seen = new Set(), l = []; // one per kind, the ones he missed twice first; kinds he has since shown three in a row are done
        for (const w of d.wrong.slice().reverse().sort((a, b) => b.two - a.two)) { const k = dueKey(w.id, w.s); if (seen.has(k) || (H().due[k] || {}).done) continue; seen.add(k); if (l.length < HD.FIXMAX) l.push({ id: w.id, s: w.s, q: w.q, you: w.you, st: 0, ...(w.pic ? { pic: w.pic } : {}) }); }
        d.fix = { list: l, i: 0 }; d.wrong = []; d.open = l.length; put(); }
      const F = d.fix, it = F.list[F.i]; if (!it) return go("say"); const x = ID[it.id], head = `🔧 Mistake ${F.i + 1} of ${F.list.length} · ${esc(x.name)}`; if (!T) clock(0);
      const mine = `<div class="q" style="margin-top:6px">${esc(it.q.replace(/ \[(graph|number line|forces|wave)[^\]]*\]$/, ""))}</div>${picBox(it)}<p class="sub">Your answer was: <b>${esc(it.you)}</b></p>`, rd = () => log({ t: x.t, part: "fix", rd: 1, id: dueKey(it.id, it.s + 1), ...take(120) });
      if (it.st === 0) { frame(`<div class="card"><div class="sub">${head}</div>${mine}<b>What went wrong?</b><div class="ch">${REASONS.map(([k, t]) => `<button data-r="${k}"><span>${t}</span></button>`).join("")}</div></div>`); $$("[data-r]").forEach(b => on(b, () => { rd(); it.reason = b.dataset.r; it.st = 1; d.n++; put(); fix(); })); return; }
      if (it.st === 1) { if (!it.ex) { it.ex = make(it.id, it.s); it.k = 0; put(); } const e = it.ex, st = x.steps[it.s];
        frame(`<div class="card"><div class="sub">${head}</div><div class="q">${esc(st.name)}</div><p>${esc(st.idea)}</p>${how(it.id, it.s)}</div><div class="card"><div class="sub">👀 Another problem of the same kind, worked out</div><div class="q">${esc(e.q)}</div>${picBox(e)}<div id="hLines">${lines(e.steps, it.k)}</div><div class="row"><span class="spacer"></span><button class="btn go" id="hNext">${it.k < e.steps.length ? (it.k ? "Next line" : "Show the first line") : "I see it →"}</button></div></div>`);
        hold($("#hNext"), it.k ? 2500 * SC() : readMs(st.idea + st.how.join(" ") + e.q)); on($("#hNext"), () => { if (it.k < e.steps.length) { it.k++; put(); $("#hLines").innerHTML = lines(e.steps, it.k); $("#hNext").textContent = it.k < e.steps.length ? "Next line" : "I see it →"; hold($("#hNext"), 2500 * SC()); return; } log({ t: x.t, part: "fix", rd: 1, id: dueKey(it.id, it.s + 1), ex: qtext(e).slice(0, 300), ...take(120) }); it.st = 2; d.n++; put(); fix(); }); return; }
      if (it.st === 2) { frame(`<div class="card"><div class="sub">${head}</div>${mine}<b>In one sentence: what will you do differently next time?</b><textarea id="hNote" rows="3" style="width:100%;margin-top:8px;padding:10px;border:3px solid #16161d;border-radius:12px;font:inherit"></textarea><div id="fb"></div><div class="row"><span class="spacer"></span><button class="btn go" id="hNext">Now a new one →</button></div></div>`);
        const N = $("#hNote"); N.value = it.note || ""; N.oninput = () => { it.note = N.value.slice(0, 300); }; on($("#hNext"), () => { const v = N.value.trim(), nm = norm(v); if (!g.FixIt.realWords(plain(v))) { it.nbad = (it.nbad || 0) + 1; put(); $("#fb").innerHTML = `<div class="fb hint">${esc(g.FixIt.realMsg(false))}</div>`; return; } if (nm.length > 20 && norm(it.q).includes(nm.slice(0, 40))) { it.nbad = (it.nbad || 0) + 1; put(); $("#fb").innerHTML = `<div class="fb hint">That's the question itself. What will YOU do differently next time?</div>`; return; } it.note = v.slice(0, 300); rd(); it.st = 3; d.n++; put(); fix(); }); return; }
      const p = start(it.id, it.s).p; problem(`${head} · a new one. Stay on this page: that's how it counts as fixed`, r => { const left = r.away >= 3 || r.cp; // looked somewhere else (2 s in AMC; here one more for rounding): another new one, twice at most
        if (r.ok && left && (it.redo || 0) < 2) { it.redo = (it.redo || 0) + 1; return "You left this page or copied something during this problem, so it doesn't close the mistake yet. Here comes another new one."; }
        const ok = r.ok && !left; F.i++; it.st = 4; it.ok = ok ? 1 : 0; if (ok) { d.fixed++; d.open = Math.max(0, d.open - 1); clearDue(it.id, it.s); } else setDue(it.id, it.s); return ok ? "🔧 Mistake fixed." : "It stays open and comes back in tomorrow's warm-up. That's how it gets solid."; }); }
    function say() { const d = D(), x = ID[d.main || d.idea]; if (!T) clock(0); let typed = Date.now();
      frame(`<div class="card"><div class="sub">🗣️ Explain it, like Dr. Covert asks: teach it to someone</div><div class="q" style="margin-top:6px">${esc(x.say)}</div><p class="sub">Write at least 3 sentences in your own words. Spelling doesn't matter. Tonight, tell the same thing to Dad without looking.</p><textarea id="hSay" rows="7" style="width:100%;padding:10px;border:3px solid #16161d;border-radius:12px;font:inherit"></textarea><div id="fb"></div><div class="row"><span class="sub" id="hWords"></span><span class="spacer"></span><button class="btn go" id="hNext">Done →</button></div></div>`);
      const N = $("#hSay"), cnt = () => { $("#hWords").textContent = `${words(N.value)} words`; }; N.value = d.draft || ""; cnt(); N.onpaste = () => { d.pasted = 1; }; N.oninput = () => { d.draft = N.value.slice(0, 1200); typed = Date.now(); cnt(); };
      const iv = setInterval(() => { if (!N.isConnected || !T || D() !== d || d.part !== "say") return clearInterval(iv); const w = words(N.value); if (T.vs >= 120000 && Date.now() - typed < 60000 && w >= (d.sayW || 0) + 8 && (d.sayS || 0) < 300 && nowDay() === dk) { d.sayW = w; const t = take(150); d.sayS = (d.sayS || 0) + t.vs; log({ t: x.t, part: "say", rd: 1, ...t }); put(); } }, 2000); // writing longer than 3 minutes counts too
      on($("#hNext"), () => { const v = N.value.trim(), no = m => { $("#fb").innerHTML = `<div class="fb hint">${m}</div>`; }, nv = norm(v).replace(/[^a-z0-9 ]/g, ""), src = norm(x.big.join(" ")).replace(/[^a-z0-9 ]/g, ""), w = nv.split(" "); let copied = 0; for (let k = 0; k + 9 <= w.length; k++) if (src.includes(w.slice(k, k + 9).join(" "))) copied++;
        if (words(v) < 25) return no(`A little more, please: at least 25 words. You have ${words(v)}.`); if (!g.FixIt.realWords(plain(v))) return no("Write it in real words. Typos are fine, random letters aren't."); if (!x.key.some(k => nv.includes(k))) return no(`Use ${x.key.length > 1 ? "one of these words" : "this word"} in it: <b>${x.key.map(esc).join(", ")}</b>.`); if (copied > 3) return no("Parts of this are copied from the lesson. Say it the way you would to a friend.");
        d.say = v.slice(0, 1200); delete d.draft; log({ t: x.t, part: "say", w: words(v), ...(d.pasted ? { pasted: 1 } : {}), ...take(180) }); d.n++; go("last"); }); }
    function last() { const d = D(), t = tal(); if (!d.cur && t.secs >= HD.NEED) { d.doneAt = Date.now(); d.n++; put(); try { if (g.parent !== g && g.parent.fhSaveNow) g.parent.fhSaveNow(); } catch (e) {} T = null; confetti(); return done(); }
      const pool = I.IDEAS.flatMap(x => Array.from({ length: base(x.id).s }, (_, s) => [x.id, s])), [id, s] = !pool.length || Math.random() < 0.5 ? d.taught || [d.idea, d.step] : pick(pool), p = start(id, s).p, m = Math.max(1, Math.ceil((HD.NEED - t.secs) / 60));
      problem(`🏁 Last stretch: mixed problems, about ${m} min to go · ${esc(ID[p.id].name)}`, r => { if (r.first) { clearDue(p.id, p.s); clearDue(id, s); } else setDue(p.id, p.s); return r.ok ? "" : "This kind comes back in tomorrow's warm-up."; }); }
    function done() { const d = D(), t = tal(); T = null; frame(`<div class="card done"><div class="big">🧲</div><div class="q">Physics hour done!</div><p>${Math.floor(t.secs / 60)} minutes · ${t.first} of ${t.n} right on the first try${d.fixed ? ` · ${d.fixed} mistake${d.fixed === 1 ? "" : "s"} fixed` : ""}</p><p class="sub">Today: ${esc(d.title.replace(/\?$/, ""))}.${openDue().length ? ` ${openDue().length} kind${openDue().length === 1 ? "" : "s"} of problem will come back in your next warm-up.` : ""}</p><p><b>Tonight:</b> explain "${esc(ID[d.main || d.idea].name)}" to Dad in one minute, without looking.</p><div class="row" style="justify-content:center"><button class="btn go" id="hHome">Back to Physics</button></div></div>`); $("#hHome").onclick = home; }
    function open() { dk = nowDay(); if (PARENT || !HD.on(KID, dk)) return home(); begin(); T = null; takeUp(); screen(); }

    // ---- the card on the Physics home page, and what parents see ----
    function card() { const d0 = nowDay(); if (PARENT || !HD.on(KID, d0)) return ""; const t = HD.tally(P, d0), m = Math.min(HD.MIN, Math.floor(t.secs / 60));
      return `<div class="card plan"><div class="q">🧲 Your physics hour <span class="pill">⏱ ${m} of ${HD.MIN} min</span></div><div class="prog"><i style="width:${Math.min(100, t.secs / HD.NEED * 100).toFixed(1)}%"></i></div>
        <p class="sub">${t.done ? `✅ Done for today: ${esc(t.title)}. ${t.first} of ${t.n} right on the first try.` : `Every day, after AMC. Warm-up, one idea, problems that get harder in small steps, fix your mistakes, explain it, last stretch. Paper and pencil ready, other tabs closed.${t.started ? ` You're at: <b>${PN[t.part] || PN.warm}</b>.` : ""}`}</p>
        <div class="row"><button class="btn ${t.done ? "" : "go"}" id="hourBtn">${t.done ? "See today" : t.started ? "Keep going →" : "Start →"}</button></div></div>`; }
    const wire = () => { const b = $("#hourBtn"); if (b) b.onclick = open; };
    function parentCard() { if (!HD.KIDS.includes(KID)) return ""; const h = H(), ds = Object.keys(h.days).sort().slice(-7).reverse(), doneN = I.IDEAS.filter(x => base(x.id).s >= 4).length;
      return `<p style="margin-top:12px"><b>🧲 Physics hour</b> (every day from ${HD.FROM}, no end date): ${doneN} of ${I.IDEAS.length} ideas passed</p>${ds.length ? `<table style="width:100%;border-collapse:collapse;font-size:15px"><tr style="text-align:left"><th>Day</th><th>Done</th><th>Minutes</th><th>First try</th><th>Fixed</th><th>Topic</th></tr>${ds.map(d => { const t = HD.tally(P, d); return `<tr style="border-top:1px dashed #0003"><td>${d.slice(5)}</td><td>${t.done ? "✅" : "not finished"}</td><td>${Math.floor(t.secs / 60)}</td><td>${t.first} of ${t.n}</td><td>${t.fixed}${t.open ? `, ${t.open} open` : ""}</td><td>${esc(t.title)}</td></tr>`; }).join("")}</table>` : `<p class="sub">No day yet.</p>`}
        ${ds.filter(d => h.days[d].say).slice(0, 3).map(d => `<p class="sub"><b>${d.slice(5)}, in his own words:</b> ${esc(h.days[d].say)}</p>`).join("")}
        <details><summary>All ${I.IDEAS.length} ideas and how far he is</summary><ol>${I.IDEAS.map(x => `<li>${esc(x.name)}: ${base(x.id).s} of 4 steps</li>`).join("")}</ol></details>`; }
    return { open, card, wire, parentCard, _: { make, D, tal, H, screen, warmList, nextIdea, T: () => T } }; }
  g.PHYHOUR = { create, number, calc, qtext, near };
})(typeof window !== "undefined" ? window : globalThis);
