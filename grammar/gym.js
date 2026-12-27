// 📐 Grammar Gym (Bobby 2026-12-22: a mandatory daily grammar exercise for Eric and Ellis).
// Every day: a 30-second rule card for today's skill, then 10 questions:
//   6 on today's skill · 2 "find the mistake" sentences · 2 review questions from skills he already passed.
// A miss shows why and comes back at the end, so the day is done only when all 10 are right. The score is first-try right.
// Answer buttons wake up after 2 s, so he reads the sentence before he taps (Eric's plan: slow down, read line by line).
// A skill is passed after 10+ first-try answers on it with 9 of his last 10 right; then the next skill opens.
// The day's 10 questions are fixed once picked, so reloading doesn't reshuffle them.
// Progress lives in localStorage `${kid}_grammar` (the hub syncs it to app_saves). Points: +10 for the day, +5 more at 8/10+
// first try, +10 when a skill is passed (the database caps grammar at 30 a day and needs real time in the app).
(() => {
const QS = new URLSearchParams(location.search);
const KID = (QS.get("k") || "ellis").toLowerCase().replace(/[^a-z]/g, "") || "ellis";
const PARENT = QS.get("p") === "1";
const TR = (window.GRAM || {})[KID];
const app = document.getElementById("app");
if (!TR) { app.innerHTML = `<div class="card"><h2>📐 Grammar Gym</h2><p>Grammar Gym is set up for Eric and Ellis.</p></div>`; return; }
const zh = (() => { try { return (localStorage.getItem("fh_lang") || "").includes("zh"); } catch (e) { return false; } })();
const L = (en, z) => zh ? z : en;
const LS = `${KID}_grammar`;
let P; try { P = JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { P = {}; }
P.sk = P.sk || {}; P.seen = P.seen || {}; P.days = P.days || {};
const save = () => { try { localStorage.setItem(LS, JSON.stringify(P)); } catch (e) {} };
const today = fhDay();
// ✌️ Double day (shared/day.js fhDouble): a second round of 10 after the first. Saved in P.days["<date>#2"]; every question is one he has never had. No second award.
const DBL = !PARENT && fhDouble(KID, today); let K = DBL && P.days[today] && P.days[today].done ? today + "#2" : today;
const rName = () => DBL ? ` · ${K === today ? L("round 1 of 2", "第 1 轮，共 2 轮") : L("round 2 of 2", "第 2 轮，共 2 轮")}` : "";
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const award = (ref, pts, label, lz) => { try { if (window.parent !== window && window.parent.fhAward) window.parent.fhAward("grammar", ref, pts, label, lz); } catch (e) {} };
const WAIT = 2000, N_SKILL = 6, N_FIND = 2, N_REV = 2;
// ⏱️ Pace check (learning audit 2026-12-23, Bobby "All 5"; Ellis logged 35 s for all 10 on Dec 22): an answer tapped sooner than he could
// have read the sentence and its choices doesn't count. He gets "Read it again" and the choices lock for 2 s. Nothing is marked wrong and
// no points are taken; the question just waits for a real answer. Time needed: 2 s + 0.3 s a word, at least 4 s and at most 10 s.
const wc = s => (String(s || "").match(/[A-Za-z0-9’']+/g) || []).length;
const paceSecs = it => Math.max(4, Math.min(10, Math.round(2 + 0.3 * (wc(it.q) + wc(it.c.join(" "))))));
function tooFast(shown, it) { if (PARENT || Date.now() - shown >= paceSecs(it) * 1000) return false;
  const d = D(); d.fast = (d.fast || 0) + 1; save();
  let tip = document.getElementById("gFast"); if (!tip) { tip = document.createElement("div"); tip.id = "gFast"; tip.className = "fb bad"; const card = app.querySelector(".card"); if (card) card.appendChild(tip); }
  tip.innerHTML = "👀 " + L("<b>Read it again.</b> That was too fast to count. Read the whole sentence and every choice, then tap.", "<b>再读一遍。</b>太快了，不算。把整句和每个选项都读完再点。");
  const btns = app.querySelectorAll(".opt, .wd"); btns.forEach(b => b.disabled = true); setTimeout(() => btns.forEach(b => { if (!b.classList.contains("wrong") && !b.classList.contains("right")) b.disabled = false; }), WAIT);
  return true; }

const SK = TR.skills, skById = Object.fromEntries(SK.map(s => [s.id, s]));
const ITEMS = {}; SK.forEach(s => s.items.forEach((it, i) => { ITEMS[`${s.id}:${i}`] = { id: `${s.id}:${i}`, sk: s.id, q: it[0], c: it[1], a: it[2], why: it[3], blank: it[0].includes("___") }; }));
const skSt = id => P.sk[id] || (P.sk[id] = { n: 0, ok: 0, last: [], passed: false });
const passedNow = st => st.n >= 10 && st.last.slice(-10).filter(Boolean).length >= 9;
const curSkill = () => SK.find(s => !skSt(s.id).passed) || SK[SK.length - 1];
const allPassed = () => SK.every(s => skSt(s.id).passed);
P.names = Object.fromEntries(SK.map(s => [s.id, s.t]));

// pick order: never-seen first, then the ones he got wrong, then the ones he hasn't seen for a while
const prio = it => { const s = P.seen[it.id]; return !s ? 0 + Math.random() : (s.streak === 0 ? 1 : 3 + Math.min(s.streak, 3)) + (s.last === today ? 10 : 0) - Math.min(20, (Date.parse(today) - Date.parse(s.last || today)) / 864e5) / 10 + Math.random() * 0.8; };
const pickFrom = (ids, n, cond) => ids.map(id => ITEMS[id]).filter(it => !cond || cond(it)).sort((a, b) => prio(a) - prio(b)).slice(0, n);
function buildSet() {
  const cur = curSkill(), curIds = Object.keys(ITEMS).filter(id => ITEMS[id].sk === cur.id);
  const doneSk = SK.filter(s => skSt(s.id).passed && s.id !== cur.id).map(s => s.id);
  const revIds = Object.keys(ITEMS).filter(id => doneSk.includes(ITEMS[id].sk));
  if (K !== today) { // ✌️ round 2: only questions he has never had, from today's skill first, then passed skills, then the next ones
    const fresh = f => shuffle(Object.keys(ITEMS).filter(id => f(ITEMS[id].sk) && !P.seen[id])), pool = [...fresh(s => s === cur.id), ...fresh(s => doneSk.includes(s)), ...SK.filter(s => s.id !== cur.id && !doneSk.includes(s.id)).flatMap(s => fresh(x => x === s.id))].map(id => ITEMS[id]);
    const take = (n, cond) => { const o = []; for (let i = 0; i < pool.length && o.length < n;) if (!cond || cond(pool[i])) o.push(pool.splice(i, 1)[0]); else i++; return o; };
    const f2 = take(N_FIND, it => it.blank), q = shuffle(take(N_SKILL + N_REV)).map(x => ({ id: x.id, mode: "mc" })).concat(f2.map(x => ({ id: x.id, mode: "find" })));
    if (q.length === N_SKILL + N_FIND + N_REV) return { skill: cur.id, q, i: 0, again: [], first: 0, right: {}, misses: 0, fast: 0, t0: Date.now(), secs: 0, done: false }; }
  const main = pickFrom(curIds, N_SKILL);
  const used = new Set(main.map(x => x.id));
  // find-the-mistake: from passed skills first (he should catch these in his own writing), else today's skill
  let find = pickFrom(revIds.length ? revIds : curIds, N_FIND, it => it.blank && !used.has(it.id));
  if (find.length < N_FIND) find = find.concat(pickFrom(curIds, N_FIND - find.length, it => it.blank && !used.has(it.id) && !find.some(f => f.id === it.id)));
  find.forEach(x => used.add(x.id));
  let rev = pickFrom(revIds, N_REV, it => !used.has(it.id));
  if (rev.length < N_REV) rev = rev.concat(pickFrom(curIds, N_REV - rev.length, it => !used.has(it.id) && !rev.some(r => r.id === it.id)));
  const q = shuffle(main.map(x => ({ id: x.id, mode: "mc" })).concat(rev.map(x => ({ id: x.id, mode: "mc", rev: 1 })))).concat(find.map(x => ({ id: x.id, mode: "find" })));
  return { skill: cur.id, q, i: 0, again: [], first: 0, right: {}, misses: 0, fast: 0, t0: Date.now(), secs: 0, done: false };
}
const D = () => P.days[K];
function ensureDay() { if (!D() || !D().q || !D().q.length) { P.days[K] = buildSet(); save(); } return D(); }

// ---------- views ----------
const head = () => { const d = D(), cur = d ? skById[d.skill] : curSkill(), nPass = SK.filter(s => skSt(s.id).passed).length;
  return `<div class="top"><h1>📐 ${L("Grammar Gym", "语法健身房")}</h1><span class="pill">${esc(TR.grade)} · ${nPass}/${SK.length} ${L("skills", "个技能")}</span></div>
    <div class="sub">${L("Today's skill", "今天的技能")}: <b>${esc(cur.t)}</b>${zh && cur.zh ? ` · ${esc(cur.zh)}` : ""}</div>`; };

function viewHome() {
  if (PARENT) return viewParent();
  const d = D();
  if (d && d.done) return viewDone();
  const cur = d ? skById[d.skill] : curSkill(), started = d && d.i > 0;
  app.innerHTML = `${head()}
    <div class="card"><div class="must">✅ ${L("Required every day · about 10 minutes", "每天必做 · 约 10 分钟")}${rName()}</div>
      <h2>${esc(cur.t)}</h2>
      <p class="rule">${esc(cur.rule)}</p>${zh && cur.rule_zh ? `<p class="rule zh">${esc(cur.rule_zh)}</p>` : ""}
      <div class="exs">${cur.ex.map(x => `<div class="ex">✓ ${esc(x)}</div>`).join("")}
        <div class="ex oops">✗ <s>${esc(cur.oops[0])}</s><br>✓ ${esc(cur.oops[1])}</div></div>
      <p class="sub">${K !== today ? L("10 new questions, 2 of them \"find the mistake\" sentences. If you miss one, read why; it comes back at the end.", "10 道新题，其中 2 道“找错误”。做错了先看原因，这道题最后会再出现。") : L("10 questions: 6 on this skill, 2 \"find the mistake\" sentences and 2 review questions. If you miss one, read why; it comes back at the end.", "10 道题：6 道今天的技能、2 道“找错误”、2 道复习。做错了先看原因，这道题最后会再出现。")}</p>
      <button class="btn go" id="go">${started ? L(`▶ Keep going (${d.i}/${d.q.length + d.again.length})`, `▶ 继续（${d.i}/${d.q.length + d.again.length}）`) : L("▶ Start today's 10", "▶ 开始今天的 10 题")}</button></div>
    ${pastHtml()}`;
  document.getElementById("go").onclick = () => { ensureDay(); viewQ(); };
}
function pastHtml() {
  const days = Object.entries(P.days).filter(([k]) => k < today).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 7);
  if (!days.length) return "";
  return `<div class="card"><b>${L("Your last days", "最近几天")}</b><div class="dots">${days.reverse().map(([k, v]) => `<span class="dot ${v.done ? "ok" : "no"}" title="${k}">${v.done ? `${v.first}/${v.q.length}` : "—"}<small>${new Date(k.slice(0, 10) + "T12:00").toLocaleDateString(zh ? "zh-CN" : "en-US", { weekday: "short" })}</small></span>`).join("")}</div></div>`;
}
function viewQ() {
  const d = D(), all = d.q.concat(d.again);
  if (d.i >= all.length) return finish();
  const step = all[d.i], it = ITEMS[step.id];
  if (!it) { d.i++; save(); return viewQ(); }
  const total = d.q.length, doneN = Object.keys(d.right).length, isAgain = d.i >= d.q.length;
  const bar = `<div class="bar"><i style="width:${Math.round(100 * doneN / total)}%"></i></div><div class="sub">${doneN}/${total} ${L("right", "已答对")}${isAgain ? ` · ${L("second try", "再试一次")}` : ""}${step.rev ? ` · ${L("review", "复习")}` : ""}</div>`;
  if (step.mode === "find") return viewFind(step, it, bar);
  const order = shuffle(it.c.map((c, k) => k));
  app.innerHTML = `${head()}<div class="card">${bar}
    <div class="q">${esc(it.q).replace("___", '<span class="blank">_____</span>').replace(/\n/g, "<br>")}</div>
    <div class="opts">${order.map(k => `<button class="opt" data-k="${k}" disabled>${esc(it.c[k])}</button>`).join("")}</div>
    <div class="readme">👀 ${L("Read the whole sentence first…", "先把整句读完……")}</div><div id="fb"></div></div>`;
  const shown = Date.now();
  setTimeout(() => { app.querySelectorAll(".opt").forEach(b => b.disabled = false); const r = app.querySelector(".readme"); if (r) r.remove(); }, WAIT);
  app.querySelectorAll(".opt").forEach(b => b.onclick = () => { if (tooFast(shown, it)) return; answer(step, it, +b.dataset.k === it.a, b, shown); });
}
function viewFind(step, it, bar) {
  // the sentence with one wrong option dropped in; he taps the wrong part, then picks the fix
  const st = step.wrong != null ? step : Object.assign(step, { wrong: shuffle(it.c.map((c, k) => k).filter(k => k !== it.a))[0] }); save();
  const [pre, post] = it.q.split("___"), tok = s => (s.match(/\S+/g) || []);
  const parts = tok(pre).map(w => ({ w })).concat([{ w: it.c[st.wrong], bad: 1 }]).concat(tok(post).map(w => ({ w })));
  app.innerHTML = `${head()}<div class="card">${bar}<div class="must find">🔎 ${L("Find the mistake: tap the part that's wrong", "找错误：点出句子里错的部分")}</div>
    <div class="q words">${parts.map((p, k) => `<button class="wd" data-k="${k}" disabled>${esc(p.w)}</button>`).join(" ")}</div>
    <div class="readme">👀 ${L("Read it slowly, word by word…", "慢慢读，一个词一个词地看……")}</div><div id="fb"></div></div>`;
  const shown = Date.now();
  setTimeout(() => { app.querySelectorAll(".wd").forEach(b => b.disabled = false); const r = app.querySelector(".readme"); if (r) r.remove(); }, WAIT);
  app.querySelectorAll(".wd").forEach(b => b.onclick = () => {
    if (tooFast(shown, it)) return;
    const k = +b.dataset.k, ok = !!parts[k].bad;
    app.querySelectorAll(".wd").forEach(x => x.disabled = true);
    if (!ok) { b.classList.add("wrong"); app.querySelector(`.wd[data-k="${parts.findIndex(p => p.bad)}"]`).classList.add("right");
      return showWhy(step, it, false, `${L("The mistake was", "错的是")} "<b>${esc(it.c[st.wrong])}</b>". ${L("It should be", "应该是")} "<b>${esc(it.c[it.a])}</b>". ${esc(it.why)}`, shown); }
    b.classList.add("right");
    const order = shuffle(it.c.map((c, kk) => kk).filter(kk => kk !== st.wrong));
    document.getElementById("fb").innerHTML = `<div class="fb good">✅ ${L("Found it! Now fix it:", "找到了！现在改正：")} <div class="opts" style="margin-top:8px">${order.map(kk => `<button class="opt" data-k="${kk}">${esc(it.c[kk])}</button>`).join("")}</div></div>`;
    document.querySelectorAll("#fb .opt").forEach(o => o.onclick = () => answer(step, it, +o.dataset.k === it.a, o, shown));
  });
}
function answer(step, it, ok, btn, shown) {
  app.querySelectorAll(".opt").forEach(b => b.disabled = true);
  btn.classList.add(ok ? "right" : "wrong");
  if (!ok) { const rb = [...app.querySelectorAll(".opt")].find(b => +b.dataset.k === it.a); if (rb) rb.classList.add("right"); }
  showWhy(step, it, ok, esc(it.why), shown);
}
function showWhy(step, it, ok, html, shown) {
  const d = D(); d.tried = d.tried || {}; const firstTime = !d.tried[step.id];
  if (firstTime) { // first try on this question today: counts for the score and for the skill
    const s = P.seen[it.id] || (P.seen[it.id] = { n: 0, ok: 0, streak: 0 }); s.n++; if (ok) { s.ok++; s.streak++; } else s.streak = 0; s.last = today;
    const st = skSt(it.sk); st.n++; if (ok) st.ok++; st.last = st.last.concat([ok ? 1 : 0]).slice(-10);
    if (ok) d.first++;
  }
  d.tried[step.id] = 1;
  if (ok) d.right[step.id] = 1; else { d.misses++; d.again.push({ id: step.id, mode: "mc" }); }
  save();
  document.getElementById("fb").innerHTML = `<div class="fb ${ok ? "good" : "bad"}">${ok ? "✅ " + L("Right!", "答对了！") : "❌ " + L("Not quite.", "不对。")} ${html}
    <div><button class="btn ${ok ? "go" : ""}" id="nx" ${ok ? "" : "disabled"}>${ok ? L("Next →", "下一题 →") : L("Got it →", "明白了 →")}</button></div></div>`;
  const nx = document.getElementById("nx");
  if (!ok) setTimeout(() => { nx.disabled = false; }, WAIT);
  nx.onclick = () => { const dd = D(); dd.i++; dd.secs = Math.round((Date.now() - dd.t0) / 1000); save(); viewQ(); };
}
function finish() {
  const d = D(); if (d.done) return viewDone();
  d.done = true; d.at = new Date().toISOString(); save();
  const total = d.q.length;
  if (K === today) award(`day:${today}`, 10 + (d.first >= 8 ? 5 : 0), `📐 Grammar Gym done (${d.first}/${total} first try)`, `📐 语法练习完成（一次答对 ${d.first}/${total}）`);
  const st = skSt(d.skill);
  if (!st.passed && passedNow(st)) { st.passed = true; st.passedOn = today; save(); award(`skill:${d.skill}`, 10, `📐 Grammar skill passed: ${skById[d.skill].t}`, `📐 通过语法技能：${skById[d.skill].zh || skById[d.skill].t}`); d.newPass = d.skill; save(); }
  viewDone();
}
function viewDone() {
  const d = D(), total = d.q.length, nx = curSkill(), st = skSt(d.skill), last10 = st.last.slice(-10).filter(Boolean).length;
  app.innerHTML = `${head()}<div class="card done"><div style="font-size:54px">🎉</div><h2>${DBL && K === today ? L("Round 1 of 2 is done!", "第 1 轮完成了，共 2 轮！") : L("Today's grammar is done!", "今天的语法练习完成了！")}</h2>
    <p class="big">${L("First try", "一次答对")}: <b>${d.first}/${total}</b>${d.first >= 8 && K === today ? ` · ⭐ ${L("bonus points", "奖励分")}` : ""}</p>
    ${d.newPass ? `<p class="big">🏅 ${L("Skill passed", "技能通过")}: <b>${esc(skById[d.newPass].t)}</b>. ${allPassed() ? L("You passed every skill!", "所有技能都通过了！") : L(`Next up: ${nx.t}`, `下一个：${nx.zh || nx.t}`)}</p>`
      : st.passed ? "" : `<p>${L(`This skill: ${last10} of your last ${Math.min(10, st.last.length)} right first try. Pass it with 9 of 10 (after at least 10 questions).`, `这个技能：最近 ${Math.min(10, st.last.length)} 题一次答对 ${last10} 题。答够 10 题、最近 10 题对 9 题就通过。`)}</p>`}
    ${d.fast >= 4 ? `<p class="warnp">⚡ ${L("You tapped a lot of these before reading them. Tomorrow, read each sentence all the way to the end before you tap.", "今天很多题答得太快了。明天每句话读到最后再点。")}</p>` : ""}
    ${DBL && K === today ? `<button class="btn go" id="r2">${L("▶ Round 2: 10 new questions", "▶ 第 2 轮：10 道新题")}</button>` : `<p class="sub">${L("Come back tomorrow for the next 10.", "明天再来做下一组 10 题。")}</p>`}</div>${pastHtml()}`;
  const r2 = document.getElementById("r2"); if (r2) r2.onclick = () => { K = today + "#2"; window.scrollTo(0, 0); viewHome(); };
}
function viewParent() {
  const days = Object.entries(P.days).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 14);
  app.innerHTML = `<div class="top"><h1>📐 ${L("Grammar Gym", "语法健身房")} · ${esc(KID[0].toUpperCase() + KID.slice(1))}</h1><span class="pill">${esc(TR.grade)}</span></div>
    <div class="card parent"><b>${L("Skills, in teaching order", "技能（按教学顺序）")}</b><table><tr><th></th><th>${L("Skill", "技能")}</th><th>${L("First-try right", "一次答对")}</th><th>${L("Last 10", "最近 10 题")}</th></tr>
      ${SK.map(s => { const st = P.sk[s.id]; return `<tr><td>${st && st.passed ? "🏅" : s === curSkill() ? "▶" : ""}</td><td>${esc(s.t)}</td><td>${st && st.n ? `${st.ok}/${st.n}` : "—"}</td><td>${st && st.last.length ? `${st.last.filter(Boolean).length}/${st.last.length}` : "—"}</td></tr>`; }).join("")}</table></div>
    <div class="card parent"><b>${L("Last 14 days", "最近 14 天")}</b><table><tr><th>${L("Day", "日期")}</th><th>${L("Done", "完成")}</th><th>${L("First try", "一次答对")}</th><th>${L("Skill", "技能")}</th><th>${L("Too fast", "太快")}</th><th>${L("Minutes", "分钟")}</th></tr>
      ${days.length ? days.map(([k, v]) => `<tr><td>${k.replace("#2", " · 2")}</td><td>${v.done ? "✅" : "❌"}</td><td>${v.first}/${v.q.length}</td><td>${esc((skById[v.skill] || {}).t || v.skill)}</td><td>${v.fast || 0}</td><td>${Math.round((v.secs || 0) / 60)}</td></tr>`).join("") : `<tr><td colspan="6">${L("No days yet.", "还没有记录。")}</td></tr>`}</table>
      <p class="sub">${L("\"Too fast\" counts taps that came before he could have read the question (2 s + 0.3 s a word, 4 to 10 s). Those taps didn't count; he had to read it and answer again. Before Dec 23 it counted answers within 3.5 s.", "“太快”是还没读完题就点的次数（2 秒 + 每个词 0.3 秒，4 到 10 秒）。这些点击不算，要读完再答。12 月 23 日以前统计的是 3.5 秒内的作答。")}</p></div>`;
}
window.__gramAudit = { D: () => D(), ITEMS, paceSecs, finish: () => finish() }; // tests/audit.mjs
viewHome();
})();
