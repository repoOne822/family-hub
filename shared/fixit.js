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
// must: { tries, budget, last } (last: the last day of the contest plan, so nothing comes back) (Ellis, Bobby 2026-12-29 "All three"; on Dec 28 he closed 10 of 13 with two wrong picks): a mistake closes ONLY when he gets a new
//      problem of the same kind right. After a wrong pick, example(item) gives { q, steps, trap }: ANOTHER new problem of that kind, solved step by step (never his own
//      problem, so it is no answer key). After `tries` missed new problems, or one each once `budget` were missed in this list, the mistake stays OPEN (open: 1): he can
//      go on, so his hub never locks for good, and the app brings the idea back another day. An item with back: 1 is such an idea: it starts at the new problem.
//      Saved: miss = the new problems he missed before the last one, exq = the examples he was shown, open = 1 while it is not closed.
// stay: { take(from, to), away(), last } (both boys, Bobby 2026-12-29 "All three", the Dec 29 audit: on 6 of Eric's 7 right new problems the page had been hidden and the problem copied): the new
//      problem counts only if he stays on the page until he answers. Another tab, app or window for 2 s or more (the same 2 s as the hub's clock; typing in a side panel counts too), copying from
//      the page, or closing or reloading it: he gets another new problem of the same kind instead, with a plain line saying why. No answer is taken from the one he left.
//      Never a loop: a problem he left counts toward the same limits as a missed one (must above, or 3 for a mistake and 1 each once 6 were used up in this list). After that the mistake stays
//      OPEN, he goes on, and the idea comes back another day. last: nothing comes back after the last day of the plan.
//      Saved: the problem he left goes to miss with void: "left" | "copy" | "closed" (no you, no ok); if it was the last one allowed, it stays as twin, also with void. sg as always.
//      A problem shown under this rule has at (when it was first shown) and pg (which page load showed it). A right answer with at and no void was done without leaving.
// real: true (Eric, Bobby 2026-12-28 "All four"): the sentence in step 3 needs real words, checked by realWords() below, the same rule as his wins.
// and store is a plain object kept in the app's save ({ [key]: { reason, tries, tried: [], found, note, done } }). With real: nbad = how often a sentence came back, nlast = the last one that did.
(function () {
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const LET = "ABCDE";
  const REASONS = [["misread", "I misread the question", "我看错题了"], ["slip", "I made a slip in the math", "我算错了"], ["method", "I didn't know how to do it", "我不会这类题"], ["rushed", "I rushed or guessed", "我太快了或者是猜的"], ["time", "I ran out of time", "时间不够"]];
  const words = s => (String(s || "").match(/[A-Za-z\u4e00-\u9fff']+/g) || []).length;
  // ✍️ Real words, not random letters. The same rule as private.win_ok in the database (his wins): change both together (tests/audit27.mjs compares them).
  const COMMON = new Set("a about above after again all almost alone already also always am an and answer answered any anything are around art as ask asked at ate away baby back bad ball baseball basketball be beat became because bed been before began behind being best better between big bike bit book books both bought box boy break brother build built but buy by cake call called came can car card cards care carefully chapter check checked chess chinese clean cleaned clear class close coach code coding cold comic cook cooked cool could dad day days did didn't different dinner dishes do does dog doing don't done down draw drawing drew drill each early easy eat eight end english enough essay even ever every everything explained extra family fast favorite feel feeling feels felt fencing few fifth fight figured finally find fine finish finished first five fix fixed focus focused food for found four free friend friends from full fun game games gave get getting give given go goal goes going gold good got grade grades grammar great group had half happy hard harder has have he help helped helping her here high him his hit home homework hour hours house how i i'm i've idea if improved in instead into is it it's its job journal jump jumped just keep kept kid kids kind knew know last late learn learned learning less lesson let level library like little lived long longer look looked lost lot lots loud love lunch lunge made make makes making many match math maybe me mean medal messy minute minutes miss missed mistake mistakes mom more morning most move much music my myself near need needed never new next nice night no not nothing now number of off old on once one only open or other our out over own paper parent parents park part pass passed people perfect physics piano pick picked place plan planned play played playing please poem point points practice practiced practise practised problem problems project proud put question questions quick quickly quiet quiz ran read reading ready real really remember remembered rest review right robot robotics room round run said same save saved saw say school science score scored second see set seven share shared she short show showed sister six sleep slow slowly small so solve solved some someone something sorry speech spelling sport started stayed step still stop stopped story strong studied study stuff swam swim take taking talk talked teacher team ten test than thank that the their them then there these they thing things think third this thought three through time times to today together told tomorrow too took topic touch touches tournament training tried tries trouble try trying turn two under understand understood until up us use used very video wait waited walk walked want wanted was wasn't watch watched water way we week weekend well went were what when where which while who whole why will win with without woke won word words work worked working workout world would write writing written wrong wrote year yes yesterday yet you your".split(" "));
  function realWords(text) {
    text = String(text == null ? "" : text); const cjk = text.replace(/[^\u3400-\u9fff]/g, ""), known = new Set(), seen = new Set(); let n = 0, bad = 0;
    if (cjk.length >= 8) return new Set(cjk).size >= 5; // Chinese: at least 8 characters, at least 5 of them different
    for (const t of text.replace(/’/g, "'").split(/\s+/)) { const w = t.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ""), l = w.toLowerCase(); if (!w) continue; n++; seen.add(l);
      if (COMMON.has(l)) known.add(l); else if (/[0-9]/.test(w) || /^[A-Z]{2,4}$/.test(w)) continue; // 15-9, 10/10, AMC
      else if (!/[aeiouy]/.test(l) || w.length < 2 || w.length > 20 || /[bcdfghjklmnpqrstvwxz]{5}/.test(l) || /[aeiou]{4}/.test(l) || /(.)\1\1/.test(l)
        || /(asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|tyui|yuio|uiop|zxcv|xcvb|cvbn|vbnm)/.test(l) || ["asd", "qwe", "zxc", "jkl"].includes(l)) bad++; }
    // at least 5 words, 4 of them different, 2 everyday words (a quarter of a long one), and at most one in five that can't be a word (typos are fine)
    return n + Math.floor(cjk.length / 2) >= 5 && seen.size + cjk.length >= 4 && (known.size >= 2 || cjk.length >= 4) && known.size * 4 >= Math.min(n, 24) - cjk.length && bad * 5 <= n;
  }
  const PAGE = Math.random().toString(36).slice(2, 8); // this page load: a new problem shown by an earlier one was left when that page closed
  const realMsg = zh => zh ? "用真正的词写一句话：下次你会怎么做？拼错没关系，乱打的字母不行。" : "Write it in real words: what will you do differently next time? Typos are fine, random letters aren't.";
  function run(el, items, store, o) {
    o = o || {}; const zh = !!o.zh, L = (en, z) => zh ? z : en, WAIT = o.wait == null ? (window.__FIXWAIT != null ? window.__FIXWAIT : 30000) : o.wait, save = o.save || (() => {}), done = o.done || (() => {}), again = o.again || (() => null), must = o.must || null, example = o.example || (() => null), stay = o.stay || null, LIM = must || { tries: 3, budget: 6, last: stay && stay.last };
    let timer = null;
    const missed = () => Object.values(store).reduce((n, x) => n + ((x && x.miss) || []).length + (x && x.twin && (x.twin.ok === false || x.twin.void) ? 1 : 0), 0); // new problems missed or left in this list
    const room = st => (st.miss || []).length + 1 < LIM.tries && missed() < LIM.budget, more = st => !!must && room(st); // may he try another new one after this one? (more: after a miss, Ellis only)
    // 👀 did he leave this new problem? sg = what the page noticed (seconds away, in a window, beside an open side panel, copies)
    const leftIt = (t, sg) => !stay || !sg ? "" : sg.c ? "copy" : sg.h || sg.w ? "left" : ""; // a side panel that is only open (p) is noted, not counted: it can be a reading list he never touched
    const leave = (st, it, why, sg) => { const t = st.twin; t.void = why; if (t.pg === PAGE && t.at) t.s = Math.round((Date.now() - t.at) / 1000); if (sg) t.sg = sg; clearInterval(timer); // he gets another one, or the mistake stays open
      if (room(st)) { st.twin = null; const n = again(it); if (n) { (st.miss = st.miss || []).push(t); st.twin = n; } else st.twin = t; } save(); next(); };
    const WHY = { copy: ["The problem was copied, so that one doesn't count.", "题目被复制了，所以那道不算。"], left: ["The page was left before the answer, so that one doesn't count.", "回答之前离开了页面，所以那道不算。"], closed: ["The page was closed or reloaded before the answer, so that one doesn't count.", "回答之前页面关闭或重新加载了，所以那道不算。"] };
    let lock = null, lockT = 0; const awake = on => { try { clearTimeout(lockT); if (!on) { if (lock) lock.release().catch(() => {}); lock = null; } else { lockT = setTimeout(() => awake(false), 6e5); if (!lock && navigator.wakeLock) { lock = "asking"; navigator.wakeLock.request("screen").then(l => { if (lock === "asking") lock = l; else l.release().catch(() => {}); }, () => { lock = null; }); } } } catch (e) { lock = null; } }; // 💡 the screen stays on while he works it out on paper (10 minutes at most): a screen that goes to sleep looks the same as leaving
    const back = () => LIM.last ? L("Go over it with Mom or Dad.", "和爸爸妈妈一起看一看。") : L("The idea comes back another day with new numbers.", "以后会用新的数字再出现。");
    const show = (st, it) => { const x = must && example(it); if (x && x.steps && x.steps.length) { st.ex = x; (st.exq = st.exq || []).push(x.q); } };
    const left = () => items.filter(it => !(store[it.key] && store[it.key].done));
    function next() {
      clearInterval(timer); if (stay) awake(false);
      const todo = left();
      if (!todo.length) return done();
      const it = todo[0], st = store[it.key] = store[it.key] || { tries: 0, tried: it.you >= 0 ? [it.you] : [] };
      const n = items.indexOf(it) + 1, of = items.length;
      const cnt = `<div class="card fix"><div class="sub">🔧 ${it.back ? L(`Fix your mistakes: ${items.length - todo.length + 1} of ${of} (an idea from an earlier test)`, `改错：第 ${items.length - todo.length + 1} / ${of} 题（以前考试里的想法）`) : L(`Fix your mistakes: ${items.length - todo.length + 1} of ${of} (problem ${it.num || n})`, `改错：第 ${items.length - todo.length + 1} / ${of} 题（原第 ${it.num || n} 题）`)}</div>`;
      if (it.back && !st.learn) { st.learn = 1; st.reason = "back"; st.reasonAt = Date.now(); st.tried = []; }
      const head = `${cnt}
        <p class="q" style="white-space:pre-line">${esc(it.q)}</p>`;
      const chHtml = open => `<div class="fixch">${it.c.map((c, j) => { const x = st.tried.includes(j); return `<button class="fixopt ${x ? "fixx" : ""}" data-j="${j}" ${x || !open ? "disabled" : ""}><b>${LET[j]}</b> <span>${esc(c)}</span>${x ? ` <i>✗</i>` : ""}</button>`; }).join("")}</div>`;
      if (!st.reason) {
        el.innerHTML = `${head}${chHtml(false)}<p><b>${it.you >= 0 ? L(`You picked ${LET[it.you]}, and that isn't right.`, `你选了 ${LET[it.you]}，不对。`) : L("You left this one blank.", "这题你没答。")} ${L("What went wrong?", "哪里出了问题？")}</b></p>
          <div class="fixreasons">${REASONS.map(([k, en, z]) => `<button class="btn" data-r="${k}">${zh ? z : en}</button>`).join("")}</div></div>`;
        el.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { st.reason = b.dataset.r; st.reasonAt = Date.now(); save(); next(); });
        return;
      }
      const finish = () => { if (o.again && !st.learn) { st.learn = 1; st.twin = again(it) || null; if (st.twin) { save(); return next(); } } if ((must && !(st.twin && st.twin.ok)) || (st.twin && st.twin.void)) st.open = 1; st.done = true; st.doneAt = Date.now(); save(); next(); };
      if (st.ex) { // 📖 one like it, solved all the way through, before the next try
        const x = st.ex, t0 = Date.now(), need = Math.round(WAIT * 2 / 3);
        el.innerHTML = `${cnt}<p><b>${L("Not yet. First, watch one like it get solved. It's a different problem, so look at HOW it's done.", "还不对。先看一道同类题怎么解。题目不同，注意看方法。")}</b></p><p class="q" style="white-space:pre-line">${esc(x.q)}</p><ol class="fixex">${x.steps.map(y => `<li>${esc(y)}</li>`).join("")}</ol>${x.trap ? `<div class="fixhint">⚠️ ${esc(x.trap)}</div>` : ""}
          <button class="btn go" id="fixNext" disabled>${L("My turn →", "我来试 →")}</button> <span class="sub" id="fixRead"></span></div>`;
        const b = el.querySelector("#fixNext"), rd = el.querySelector("#fixRead"), tick = () => { const ms = need - (Date.now() - t0); b.disabled = ms > 0; rd.textContent = ms > 0 ? L(`Read it for ${Math.ceil(ms / 1000)} more seconds.`, `再读 ${Math.ceil(ms / 1000)} 秒。`) : ""; if (ms <= 0) clearInterval(timer); };
        timer = setInterval(tick, 250); tick(); b.onclick = () => { if (Date.now() - t0 < need) return; st.ex = null; save(); next(); }; return;
      }
      if (must && st.learn && !st.twin) { st.twin = again(it) || null; if (!st.twin) { st.open = 1; st.done = true; st.doneAt = Date.now(); save(); return next(); } save(); } // nothing new of this kind left: it stays open, he goes on
      if (st.learn && st.twin) { // 💡 the big idea, then a new problem of the same kind
        const t = st.twin, opt = open => `<div class="fixch">${t.c.map((c, j) => `<button class="fixopt" data-j="${j}" ${open ? "" : "disabled"}><b>${LET[j]}</b> <span>${esc(c)}</span></button>`).join("")}</div>`,
          top = `${cnt}<div class="fixhint fixidea">💡 <b>${L("The big idea", "关键想法")}:</b> ${esc(t.idea)}</div>`;
        if (stay && !t.void && t.you == null && t.at && t.pg !== PAGE) return leave(st, it, "closed"); // shown on an earlier page load and never answered
        if (t.void && t.you == null) { // the last one allowed, and he left it too
          el.innerHTML = `${top}<div class="fixno">${L(WHY[t.void] ? WHY[t.void][0] : "", WHY[t.void] ? WHY[t.void][1] : "")} ${L("This mistake stays open for now.", "这道错题先留着。")} ${back()}</div><button class="btn go" id="fixNext">${L("Next →", "下一题 →")}</button></div>`;
          el.querySelector("#fixNext").onclick = finish; return; }
        if (t.you != null) {
          const go = !t.ok && more(st);
          if (must) el.innerHTML = `${top}<div class="${t.ok ? "fixok" : "fixno"}">${t.ok ? L("✅ Yes! You used the idea on a new problem, so this mistake is closed.", "✅ 对了！你把这个想法用在了新题上，这道错题改完了。") : go ? L("Not yet. Next: watch one like it get solved, then try another new one.", "还不对。接下来先看一道同类题怎么解，再试一道新的。") : must.last ? L("Not yet, so this one stays open. That's OK. Go over it with Mom or Dad.", "还不对，这道先留着，没关系。和爸爸妈妈一起看一看。") : L("Not yet, so this one stays open. That's OK. The idea comes back another day with new numbers, and it closes when you get one right.", "还不对，这道先留着，没关系。以后会用新的数字再出现，做对一道就算改完。")}</div><button class="btn go" id="fixNext">${L("Next →", "下一题 →")}</button></div>`;
          else el.innerHTML = `${top}<div class="${t.ok ? "fixok" : "fixno"}">${t.ok ? L("✅ Yes! You used the idea on a new problem.", "✅ 对了！你把这个想法用在了新题上。") : L("Not yet. Read the big idea once more. It will come back in another contest set, with new numbers.", "还不对。再读一遍关键想法。以后的比赛练习里会再出现，数字不同。")}</div><button class="btn go" id="fixNext">${L("Next →", "下一题 →")}</button></div>`;
          el.querySelector("#fixNext").onclick = go ? () => { (st.miss = st.miss || []).push(st.twin); st.twin = null; show(st, it); save(); next(); } : finish; return;
        }
        const t0 = Date.now(), prev = (st.miss || [])[(st.miss || []).length - 1], gone = prev && prev.void && WHY[prev.void]; /* it starts when he can see it */ const begin = () => { if (stay && !t.at && !stay.away()) { t.at = Date.now(); t.pg = PAGE; save(); } }; begin();
        el.innerHTML = `${top}${gone ? `<div class="fixwait" id="fixGone">↪️ ${L(gone[0], gone[1])} ${L("Here is a new one with the same idea.", "这是一道同样想法的新题。")}</div>` : ""}<p><b>${(st.miss || []).length ? L("Your turn again: a new one, same idea.", "再来一次：新题，同样的想法。") : t.near ? L("Now try a new one from the same topic.", "现在试一道同一专题的新题。") : L("Now use it on a new one: same idea, different numbers.", "现在用在一道新题上：同样的想法，不同的数字。")}${must ? ` ${L("Get it right and this mistake is closed.", "做对了，这道错题就改完了。")}` : ""}</b>${stay ? ` ${L("Stay on this page until you answer. If you leave it or copy the problem, you get a different one.", "回答之前请留在这个页面。离开或复制题目会换一道新题。")}` : ""}</p><p class="q" style="white-space:pre-line">${esc(t.q)}</p>
          <div class="fixwait" id="fixWait">✏️ ${L("Work it out on paper. The choices open in", "先在纸上算。选项")} <b>${Math.ceil(WAIT / 1000)}</b> ${L("s", "秒后打开")}</div>${opt(false)}</div>`; if (stay) awake(true);
        const look = tap => { if (!stay || !t.at || (stay.away() && !tap)) return false; const sg = stay.take(t.at, Date.now()), why = leftIt(t, sg); if (!why) return false; leave(st, it, why, sg); return true; }; // once he is back
        timer = setInterval(() => { if (!el.isConnected || !el.querySelector(".fixidea")) { awake(false); return clearInterval(timer); } begin(); if (stay) window.fhTimed = Date.now() + 3000; /* no break cover in the middle of it */ if (t.you != null || look()) return; const ms = WAIT - (Date.now() - t0), w = el.querySelector("#fixWait"); if (ms <= 0) { if (!stay) clearInterval(timer); if (w) { w.remove(); el.querySelectorAll(".fixopt").forEach(b => { b.disabled = false; }); } } else if (w) w.querySelector("b").textContent = Math.ceil(ms / 1000); }, 250);
        el.querySelectorAll(".fixopt").forEach(b => b.onclick = () => { if (Date.now() - t0 < WAIT || t.you != null || t.void || look(1)) return; t.you = +b.dataset.j; t.ok = t.you === t.a; t.s = Math.round((Date.now() - t0) / 1000); if (o.signs) { const g = o.signs(t0, Date.now()); if (g) t.sg = g; } save(); next(); });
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
        b.onclick = () => { const v = ta.value.trim(); if (o.real && !realWords(v)) { st.nbad = (st.nbad || 0) + 1; st.nlast = v.slice(0, 120); save(); need.textContent = realMsg(zh); ta.focus(); return; } st.note = v; finish(); };
        return;
      }
      if (st.tries >= 2) {
        if (must && (st.exq || []).length) { st.found = false; return finish(); } // he has just read an example: straight to the new problem
        el.innerHTML = `${head}<div class="fixno">📒 ${must ? L("Not found yet. That's OK. Next, try the same idea on a new problem.", "还没找到，没关系。接下来用同样的想法做一道新题。") : L("Not found yet. That's OK: this one goes on your list to go over with Mom or Dad. Nobody will just tell you the answer; you'll work it out together.", "还没找到，没关系：这题记到你的清单上，和爸爸妈妈一起看。没有人会直接告诉你答案，你们一起想。")}</div>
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
        st.tried.push(j); if (j === it.a) st.found = true; else { st.tries++; if (must) show(st, it); } save(); next(); });
    }
    next();
    return { stop: () => clearInterval(timer), left: () => left().length };
  }
  const css = `.fix .fixch{display:grid;gap:8px;margin:10px 0}.fixopt{text-align:left;border:3px solid #16161d;background:#fff;border-radius:14px;padding:8px 12px;font:inherit;font-size:19px;cursor:pointer}.fixopt[disabled]{opacity:.55;cursor:default}.fixopt.fixx{text-decoration:line-through;background:#ffe4e4}.fixopt b{display:inline-block;min-width:26px}
.fixreasons{display:grid;gap:8px}.fixhint{background:#eef6ff;border-radius:12px;padding:10px 12px;margin:8px 0}.fixwait{background:#fef3c7;border-radius:12px;padding:8px 12px;margin:8px 0}.fixex li{margin:6px 0}.fixok{background:#dcfce7;border-radius:12px;padding:10px 12px;font-weight:600}.fixno{background:#fff1e6;border-radius:12px;padding:10px 12px;margin:8px 0}`;
  try { const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); } catch (e) {}
  window.FixIt = { run, REASONS, realWords, realMsg };
})();
