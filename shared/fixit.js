// 🔧 Fix your mistakes (Bobby 2026-12-23: "after each test, push them into learning why they made the mistakes but not giving out
// any answer keys"). Used after the AMC practice tests, the daily contest set, daily/weekly exams and checkpoints.
// For each missed (or blank-but-seen) problem, in order:
//   1. He picks what went wrong (misread, math slip, didn't know how, rushed or guessed, ran out of time).
//   2. He sees one hint that points at the idea (never the answer) and works it out on paper.
//      The choices open after 30 s, and the choices he already tried stay crossed out.
//   3. Right: he writes one sentence on what he'll do differently. Wrong twice: it goes on his list to go over with Mom or Dad.
//   4. Contest set only (o.again, Bobby 2026-12-26 "make sure they understand the concepts thorougly"): right or not, he reads the big idea in one
//      sentence and uses it on a new problem of the same kind with other numbers. If he misses that too, the idea comes back in a later set.
// The right answer is never shown to him, not even after two misses. Parents see everything in their own views.
// FixIt.run(el, items, store, { save, done, zh, wait, again }) where again(item) gives { q, c, a, idea } or null, and items = [{ key, q, c: [5 choices], you: index or -1, a: index, hint }]
// and store is a plain object kept in the app's save ({ [key]: { reason, tries, tried: [], found, note, done } }).
(function () {
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const LET = "ABCDE";
  const REASONS = [["misread", "I misread the question", "我看错题了"], ["slip", "I made a slip in the math", "我算错了"], ["method", "I didn't know how to do it", "我不会这类题"], ["rushed", "I rushed or guessed", "我太快了或者是猜的"], ["time", "I ran out of time", "时间不够"]];
  const words = s => (String(s || "").match(/[A-Za-z\u4e00-\u9fff']+/g) || []).length;
  function run(el, items, store, o) {
    o = o || {}; const zh = !!o.zh, L = (en, z) => zh ? z : en, WAIT = o.wait == null ? (window.__FIXWAIT != null ? window.__FIXWAIT : 30000) : o.wait, save = o.save || (() => {}), done = o.done || (() => {}), again = o.again || (() => null);
    let timer = null;
    const left = () => items.filter(it => !(store[it.key] && store[it.key].done));
    function next() {
      clearInterval(timer);
      const todo = left();
      if (!todo.length) return done();
      const it = todo[0], st = store[it.key] = store[it.key] || { tries: 0, tried: it.you >= 0 ? [it.you] : [] };
      const n = items.indexOf(it) + 1, of = items.length;
      const head = `<div class="card fix"><div class="sub">🔧 ${L(`Fix your mistakes: ${items.length - todo.length + 1} of ${of} (problem ${it.num || n})`, `改错：第 ${items.length - todo.length + 1} / ${of} 题（原第 ${it.num || n} 题）`)}</div>
        <p class="q" style="white-space:pre-line">${esc(it.q)}</p>`;
      const chHtml = open => `<div class="fixch">${it.c.map((c, j) => { const x = st.tried.includes(j); return `<button class="fixopt ${x ? "fixx" : ""}" data-j="${j}" ${x || !open ? "disabled" : ""}><b>${LET[j]}</b> <span>${esc(c)}</span>${x ? ` <i>✗</i>` : ""}</button>`; }).join("")}</div>`;
      if (!st.reason) {
        el.innerHTML = `${head}${chHtml(false)}<p><b>${it.you >= 0 ? L(`You picked ${LET[it.you]}, and that isn't right.`, `你选了 ${LET[it.you]}，不对。`) : L("You left this one blank.", "这题你没答。")} ${L("What went wrong?", "哪里出了问题？")}</b></p>
          <div class="fixreasons">${REASONS.map(([k, en, z]) => `<button class="btn" data-r="${k}">${zh ? z : en}</button>`).join("")}</div></div>`;
        el.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { st.reason = b.dataset.r; st.reasonAt = Date.now(); save(); next(); });
        return;
      }
      const finish = () => { if (o.again && !st.learn) { st.learn = 1; st.twin = again(it) || null; if (st.twin) { save(); return next(); } } st.done = true; st.doneAt = Date.now(); save(); next(); };
      if (st.learn && st.twin) { // 💡 the big idea, then a new problem of the same kind
        const t = st.twin, opt = open => `<div class="fixch">${t.c.map((c, j) => `<button class="fixopt" data-j="${j}" ${open ? "" : "disabled"}><b>${LET[j]}</b> <span>${esc(c)}</span></button>`).join("")}</div>`,
          top = `<div class="card fix"><div class="sub">🔧 ${L(`Fix your mistakes: ${items.length - todo.length + 1} of ${of} (problem ${it.num || n})`, `改错：第 ${items.length - todo.length + 1} / ${of} 题（原第 ${it.num || n} 题）`)}</div><div class="fixhint fixidea">💡 <b>${L("The big idea", "关键想法")}:</b> ${esc(t.idea)}</div>`;
        if (t.you != null) {
          el.innerHTML = `${top}<div class="${t.ok ? "fixok" : "fixno"}">${t.ok ? L("✅ Yes! You used the idea on a new problem.", "✅ 对了！你把这个想法用在了新题上。") : L("Not yet. Read the big idea once more. It will come back in another contest set, with new numbers.", "还不对。再读一遍关键想法。以后的比赛练习里会再出现，数字不同。")}</div><button class="btn go" id="fixNext">${L("Next →", "下一题 →")}</button></div>`;
          el.querySelector("#fixNext").onclick = finish; return;
        }
        const t0 = Date.now();
        el.innerHTML = `${top}<p><b>${L("Now use it on a new one: same idea, different numbers.", "现在用在一道新题上：同样的想法，不同的数字。")}</b></p><p class="q" style="white-space:pre-line">${esc(t.q)}</p>
          <div class="fixwait" id="fixWait">✏️ ${L("Work it out on paper. The choices open in", "先在纸上算。选项")} <b>${Math.ceil(WAIT / 1000)}</b> ${L("s", "秒后打开")}</div>${opt(false)}</div>`;
        timer = setInterval(() => { const ms = WAIT - (Date.now() - t0), w = el.querySelector("#fixWait"); if (ms <= 0) { clearInterval(timer); if (w) w.remove(); el.querySelectorAll(".fixopt").forEach(b => { b.disabled = false; }); } else if (w) w.querySelector("b").textContent = Math.ceil(ms / 1000); }, 250);
        el.querySelectorAll(".fixopt").forEach(b => b.onclick = () => { if (Date.now() - t0 < WAIT || t.you != null) return; t.you = +b.dataset.j; t.ok = t.you === t.a; t.s = Math.round((Date.now() - t0) / 1000); if (o.signs) { const g = o.signs(t0, Date.now()); if (g) t.sg = g; } save(); next(); });
        return;
      }
      if (st.found && !st.learn) {
        el.innerHTML = `${head}<div class="fixok">✅ ${L("You found it yourself.", "你自己找到了！")}</div>
          <p><b>${L("In one sentence: what will you do differently next time?", "用一句话写：下次你会怎么做？")}</b></p>
          <textarea class="fixnote" rows="3" style="width:100%;font:inherit;padding:8px;border-radius:12px;border:2px solid #16161d">${esc(st.note || "")}</textarea>
          <div class="sub" id="fixNeed"></div><button class="btn go" id="fixNext" disabled>${L("Next →", "下一题 →")}</button></div>`;
        const ta = el.querySelector(".fixnote"), b = el.querySelector("#fixNext"), need = el.querySelector("#fixNeed");
        const chk = () => { const w = words(ta.value); b.disabled = w < 6; need.textContent = w < 6 ? L(`At least 6 words (${w} so far).`, `至少 6 个字词（现在 ${w}）。`) : ""; };
        ta.oninput = chk; chk();
        b.onclick = () => { st.note = ta.value.trim(); finish(); };
        return;
      }
      if (st.tries >= 2) {
        el.innerHTML = `${head}<div class="fixno">📒 ${L("Not found yet. That's OK: this one goes on your list to go over with Mom or Dad. Nobody will just tell you the answer; you'll work it out together.", "还没找到，没关系：这题记到你的清单上，和爸爸妈妈一起看。没有人会直接告诉你答案，你们一起想。")}</div>
          <button class="btn go" id="fixNext">${L("Next →", "下一题 →")}</button></div>`;
        el.querySelector("#fixNext").onclick = () => { st.found = false; finish(); };
        return;
      }
      const t0 = Date.now(), wait = WAIT;
      el.innerHTML = `${head}${it.hint ? `<div class="fixhint">💡 <b>${L("Hint", "提示")}:</b> ${esc(it.hint)}</div>` : `<div class="fixhint">💡 ${L("Read it again slowly. Write down what you know and what it asks for.", "再慢慢读一遍。写下已知和要求的是什么。")}</div>`}
        ${st.tries ? `<div class="fixno">${L("Not yet. Look at it a different way.", "还不对。换个思路再想想。")}</div>` : ""}
        <div class="fixwait" id="fixWait">✏️ ${L("Work it out on paper. The choices open in", "先在纸上算。选项")} <b>${Math.ceil(wait / 1000)}</b> ${L("s", "秒后打开")}</div>${chHtml(false)}</div>`;
      const open = () => { clearInterval(timer); const w = el.querySelector("#fixWait"); if (w) w.remove(); el.querySelectorAll(".fixopt").forEach(b => { if (!st.tried.includes(+b.dataset.j)) b.disabled = false; }); };
      timer = setInterval(() => { const ms = wait - (Date.now() - t0), w = el.querySelector("#fixWait b"); if (ms <= 0) return open(); if (w) w.textContent = Math.ceil(ms / 1000); }, 250);
      el.querySelectorAll(".fixopt").forEach(b => b.onclick = () => {
        if (Date.now() - t0 < wait) return; const j = +b.dataset.j; if (st.tried.includes(j)) return;
        st.tried.push(j); if (j === it.a) st.found = true; else st.tries++; save(); next(); });
    }
    next();
    return { stop: () => clearInterval(timer), left: () => left().length };
  }
  const css = `.fix .fixch{display:grid;gap:8px;margin:10px 0}.fixopt{text-align:left;border:3px solid #16161d;background:#fff;border-radius:14px;padding:8px 12px;font:inherit;font-size:19px;cursor:pointer}.fixopt[disabled]{opacity:.55;cursor:default}.fixopt.fixx{text-decoration:line-through;background:#ffe4e4}.fixopt b{display:inline-block;min-width:26px}
.fixreasons{display:grid;gap:8px}.fixhint{background:#eef6ff;border-radius:12px;padding:10px 12px;margin:8px 0}.fixwait{background:#fef3c7;border-radius:12px;padding:8px 12px;margin:8px 0}.fixok{background:#dcfce7;border-radius:12px;padding:10px 12px;font-weight:600}.fixno{background:#fff1e6;border-radius:12px;padding:10px 12px;margin:8px 0}`;
  try { const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); } catch (e) {}
  window.FixIt = { run, REASONS };
})();
