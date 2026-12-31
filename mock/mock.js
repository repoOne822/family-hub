// 📝 AMC 8 practice test (Bobby 2026-12-22: "block all other features until they do an assessment test/mock test", from 3 AM Dec 23).
// Real contest rules: 25 questions, 40 minutes, one sitting, choices A-E, 1 point per right answer, nothing taken off for a wrong
// or blank answer, no hints, no calculator. The clock is the wall clock from the moment he starts: leaving the app or closing it
// doesn't pause it, and at 40:00 the test hands itself in with whatever he answered.
// Anti-rush: a question's choices open only after he has had it on screen for 20 s (real contest pace is about 96 s a question),
// and "Finish early" opens only once every question has had its 20 s. Time on each question, time to first answer and answer
// changes are kept for the parent view. No points are paid or taken for the test.
// Progress lives in localStorage `${kid}_mock` (the hub syncs it to app_saves, app "mock"). The hub keeps every other feature
// locked for Eric and Ellis until tests.base.done is true.
(() => {
const QS = new URLSearchParams(location.search);
const KID = (QS.get("k") || "").toLowerCase().replace(/[^a-z]/g, "");
const PARENT = QS.get("p") === "1";
const M = window.AMC_MOCK || {}, SCHED = (M.schedule || []).filter(x => x[KID]);
const NOW0 = Date.now(), PAST = SCHED.filter(x => Date.parse(x.start) <= NOW0);
const pickTest = () => { const want = QS.get("t"); return SCHED.find(x => x.id === want && Date.parse(x.start) <= NOW0) || PAST[PAST.length - 1] || SCHED[0]; };
const TEST = pickTest(), FORM = TEST ? TEST[KID] : null, QN = FORM ? M.forms[FORM] : null;
const app = document.getElementById("app");
if (!QN) { app.innerHTML = `<div class="card"><h2>📝 AMC 8 practice test</h2><p>This test is set up for Eric and Ellis.</p></div>`; return; }
const zh = (() => { try { return (localStorage.getItem("fh_lang") || "").includes("zh"); } catch (e) { return false; } })();
const L = (en, z) => zh ? z : en;
const FULL = (TEST.full || []).includes(KID); // ⏳ Bobby Dec 23: Ellis uses the whole 40 minutes on the Jan 4/11/18 tests
const LS = `${KID}_mock`, TID = TEST.id, LIMIT = (M.minutes || 40) * 60000, MINQ = 20000, LET = "ABCDE";
const TOPIC = { equations: ["Equations and arithmetic", "方程与计算"], ratios: ["Ratios, rates and percents", "比例、速度与百分比"], polygons: ["Polygons and angles", "多边形与角"], stats: ["Mean, median and mode", "平均数、中位数与众数"], factors: ["Factors and multiples", "因数与倍数"], parity: ["Odd and even", "奇偶"], logic: ["Logic", "逻辑推理"], probability: ["Probability", "概率"], counting: ["Counting", "计数"], sequences: ["Patterns and sequences", "规律与数列"], triangles: ["Triangles", "三角形"], volumes: ["3D shapes and volume", "立体与体积"], circles: ["Circles", "圆"], bases: ["Number bases", "进位制"] };
const tName = t => (TOPIC[t] || [t, t])[zh ? 1 : 0];
let P; try { P = JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { P = {}; }
P.v = 1; P.tests = P.tests || {};
const save = () => { try { localStorage.setItem(LS, JSON.stringify(P)); } catch (e) {} };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const T = () => P.tests[TID];
const mmss = ms => { ms = Math.max(0, ms); const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const mins = ms => Math.max(1, Math.round(ms / 60000));
let cur = 0, ticker = null, lastTick = 0, lastSave = 0, confirmOpen = false;

function score(t) { let n = 0; QN.forEach((x, i) => { if (t.ans[i] === x.a) n++; }); return n; }
function finish(reason) {
  const t = T(); if (!t || t.done) return;
  const now = Date.now(); t.finishedAt = Math.min(now, t.startedAt + LIMIT); t.used = t.finishedAt - t.startedAt; t.reason = reason;
  t.score = score(t); t.total = QN.length; t.form = FORM; t.done = true;
  if (TEST.fix) { t.fix = t.fix || {}; if (!fixItems(t).length) t.fixDone = true; } // 🔧 from Jan 4: the hub opens only after the misses are fixed
  const by = {}; QN.forEach((x, i) => { const b = by[x.t] = by[x.t] || { n: 0, r: 0 }; b.n++; if (t.ans[i] === x.a) b.r++; }); t.byTopic = by;
  const sn = {}; QN.forEach((x, i) => { if (!t.ans[i] && (t.view[i] || 0) < MINQ) return; const b = sn[x.t] = sn[x.t] || { n: 0, r: 0 }; b.n++; if (t.ans[i] === x.a) b.r++; });
  t.weakSeen = Object.entries(sn).filter(([, b]) => b.r / b.n < 0.5).sort((a, b) => a[1].r / a[1].n - b[1].r / b[1].n).map(([k]) => k); // 🎯 feeds the AMC contest focus
  save(); stop(); render();
}
// 🔧 problems to fix: every wrong answer, and every blank he had on screen for at least 20 s (not the ones time never let him reach)
const fixItems = t => QN.map((x, i) => ({ x, i })).filter(({ x, i }) => t.ans[i] ? t.ans[i] !== x.a : (t.view[i] || 0) >= MINQ)
  .map(({ x, i }) => ({ key: String(i), num: i + 1, q: x.q, c: x.c, you: t.ans[i] ? LET.indexOf(t.ans[i]) : -1, a: LET.indexOf(x.a), hint: x.h || "" }));
function start() { if (PARENT || T()) return; P.tests[TID] = { form: FORM, startedAt: Date.now(), ans: {}, view: {}, first: {}, chg: {}, done: false }; save(); cur = 0; render(); }
function tick() {
  const t = T(); if (!t || t.done) return stop();
  const now = Date.now(), dt = Math.min(1000, now - (lastTick || now)); lastTick = now;
  if (!document.hidden) t.view[cur] = (t.view[cur] || 0) + dt;
  if (now - t.startedAt >= LIMIT) return finish("time");
  if (LIMIT - (now - t.startedAt) <= 120000 && !t.warn2) { t.warn2 = 1; save(); qScreen(); return; } // ⏰ 2 minutes left: fill every blank
  if (now - lastSave > 10000) { lastSave = now; save(); }
  const left = LIMIT - (now - t.startedAt), el = document.getElementById("mClock"); if (el) { el.textContent = "⏱️ " + mmss(left); el.classList.toggle("low", left < 5 * 60000); }
  const w = document.getElementById("mWait"), v = t.view[cur] || 0;
  if (w) { if (v >= MINQ) { w.remove(); app.querySelectorAll(".opt").forEach(b => b.disabled = false); } else w.querySelector("b").textContent = Math.ceil((MINQ - v) / 1000); }
  const fb = document.getElementById("mFinish"); if (fb && FULL) { fb.disabled = true; const n = document.getElementById("mNeed"); if (n) n.textContent = L("This test hands itself in when the 40 minutes are up. Use the extra time to check your answers on paper.", "这次测验 40 分钟到了才自动交卷。多出来的时间用来在纸上检查答案。"); }
  else if (fb) { const need = QN.filter((x, i) => (t.view[i] || 0) < MINQ).length; fb.disabled = need > 0; const n = document.getElementById("mNeed"); if (n) n.textContent = need ? L(`You can hand in early once every question has had at least 20 seconds. ${need} still to look at.`, `每道题都看过至少 20 秒后才能提前交卷。还有 ${need} 道没看。`) : ""; }
}
function go() { stop(); lastTick = Date.now(); ticker = setInterval(tick, 250); }
function stop() { if (ticker) clearInterval(ticker); ticker = null; }
document.addEventListener("visibilitychange", () => { lastTick = Date.now(); const t = T(); if (t && !t.done && Date.now() - t.startedAt >= LIMIT) finish("time"); });

function intro() {
  const n = QN.length;
  app.innerHTML = `<div class="top"><h1>📝 ${L("AMC 8 practice test", "AMC 8 模拟考试")}</h1></div>
  <div class="card"><h2>${L("This is a real practice contest, just like January 23.", "这是一次真正的模拟考试，和 1 月 23 日的比赛一样。")}</h2>
  ${TEST.fix ? `<p class="warnp">${L("After you hand it in, you fix every mistake yourself, with a hint but no answers. The hub opens when that's done too.", "交卷后，你要自己改每一道错题（有提示，没有答案）。改完以后其他功能才会打开。")}</p>` : ""}
  <ul class="rules">
    <li>${L(`${n} questions, <b>40 minutes</b>, one sitting.`, `${n} 道题，<b>40 分钟</b>，一次做完。`)}</li>
    <li>${L("Get scratch paper and a pencil now. No calculator, no hints, no help.", "现在准备好草稿纸和铅笔。不用计算器，没有提示，不能找人帮忙。")}</li>
    <li>${L("Each right answer is 1 point. A wrong or blank answer is 0, so it's fine to skip and come back.", "答对 1 题得 1 分。答错或不答都是 0 分，所以可以先跳过再回来。")}</li>
    <li>${L("The answer choices open after you've read a question for 20 seconds. Work it out on paper first.", "每道题读 20 秒后才能选答案。先在纸上算。")}</li>
    <li>${L("The clock doesn't stop. Leaving the app doesn't pause it, and at 40:00 the test hands itself in.", "时间不会停。离开也不会暂停，40 分钟到了会自动交卷。")}</li>
    ${FULL ? `<li><b>${L("You can't hand this one in early. Use every minute: finish, then check your work on paper.", "这次不能提前交卷。用好每一分钟：做完后在纸上检查。")}</b></li>` : ""}
    <li>${L("Everything else in the hub opens when you finish.", "做完以后，其他功能就都打开了。")}</li>
  </ul>
  ${PARENT ? `<p class="warnp">${L("Not taken yet. Parents can't start the test for him.", "还没考。家长不能替他开始。")}</p>` : `<button class="btn go" id="mStart">▶ ${L("I'm ready: start the 40 minutes", "准备好了：开始 40 分钟")}</button>`}</div>`;
  const b = document.getElementById("mStart"); if (b) b.onclick = start;
}
function qScreen() {
  const t = T(), x = QN[cur], v = t.view[cur] || 0, open = v >= MINQ, left = LIMIT - (Date.now() - t.startedAt), answered = Object.keys(t.ans).length;
  app.innerHTML = `<div class="top"><h1>📝 ${L("Practice test", "模拟考试")}</h1><span class="pill" id="mClock">⏱️ ${mmss(left)}</span><span class="pill" style="background:#fff">${L(`${answered} of ${QN.length} answered`, `已答 ${answered} / ${QN.length}`)}</span></div>
  <div class="card"><div class="qn">${L("Question", "第")} ${cur + 1}${zh ? " 题" : ""} / ${QN.length}</div><div class="q">${esc(x.q)}</div>
    ${open ? "" : `<div class="wait" id="mWait">✏️ ${L("Read it and work on paper. Choices open in", "先读题，在纸上算。选项")} <b>${Math.ceil((MINQ - v) / 1000)}</b> ${L("s", "秒后打开")}</div>`}
    <div class="opts">${x.c.map((c, j) => `<button class="opt ${t.ans[cur] === LET[j] ? "on" : ""}" data-l="${LET[j]}" ${open ? "" : "disabled"}><b>${LET[j]}</b><span>${esc(c)}</span></button>`).join("")}</div>
    <div class="row">${cur > 0 ? `<button class="btn" id="mPrev">← ${L("Back", "上一题")}</button>` : ""}${t.ans[cur] ? `<button class="btn" id="mClear">${L("Clear my answer", "清除答案")}</button>` : ""}<span style="flex:1"></span>${cur < QN.length - 1 ? `<button class="btn go" id="mNext">${t.ans[cur] ? L("Next →", "下一题 →") : L("Skip for now →", "先跳过 →")}</button>` : ""}</div></div>
  <div class="card"><b>${L("Jump to a question", "跳到某一题")}</b><div class="grid">${QN.map((_, i) => `<button class="gq ${t.ans[i] ? "ans" : ""} ${i === cur ? "cur" : ""}" data-g="${i}">${i + 1}</button>`).join("")}</div>
    ${left <= 120000 && answered < QN.length ? `<div class="warnp" id="mBlank">⏰ ${L(`2 minutes left: fill in every blank (${QN.length - answered} left). A guess can score; a blank can't.`, `还剩 2 分钟：把空着的题都填上（还有 ${QN.length - answered} 题）。猜也可能得分，空着一定没分。`)}</div>` : ""}
    <div class="row"><button class="btn" id="mFinish" disabled>✅ ${L("Hand in my test", "交卷")}</button><span class="sub" id="mNeed"></span></div>
    ${confirmOpen ? `<div class="conf"><b>${L(`Hand in now? ${QN.length - answered} left blank, ${mmss(left)} still on the clock.`, `现在交卷？还有 ${QN.length - answered} 题没答，还剩 ${mmss(left)}。`)}</b><div class="row"><button class="btn go" id="mYes">${L("Yes, hand it in", "确定交卷")}</button><button class="btn" id="mNo">${L("Keep working", "继续做")}</button></div></div>` : ""}</div>`;
  app.querySelectorAll(".opt").forEach(b => b.onclick = () => { if ((t.view[cur] || 0) < MINQ) return; const l = b.dataset.l;
    if (t.first[cur] == null) t.first[cur] = Date.now() - t.startedAt; else if (t.ans[cur] && t.ans[cur] !== l) t.chg[cur] = (t.chg[cur] || 0) + 1;
    t.ans[cur] = l; save(); qScreen(); });
  const on = (id, f) => { const e = document.getElementById(id); if (e) e.onclick = f; };
  on("mPrev", () => { cur--; confirmOpen = false; save(); qScreen(); });
  on("mNext", () => { cur++; confirmOpen = false; save(); qScreen(); });
  on("mClear", () => { delete t.ans[cur]; t.chg[cur] = (t.chg[cur] || 0) + 1; save(); qScreen(); });
  on("mFinish", () => { if (FULL) return; confirmOpen = true; qScreen(); });
  on("mYes", () => { if (FULL) return; confirmOpen = false; finish("handed-in"); });
  on("mNo", () => { confirmOpen = false; qScreen(); });
  app.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { cur = +b.dataset.g; confirmOpen = false; save(); qScreen(); });
  tick();
}
function results() {
  const t = T(), by = t.byTopic || {}, weak = Object.entries(by).filter(([, b]) => b.r / b.n < 0.5).sort((a, b) => a[1].r / a[1].n - b[1].r / b[1].n);
  const blanks = QN.filter((x, i) => !t.ans[i]).length, wrong = QN.length - t.score - blanks, fixes = fixItems(t);
  if (!PARENT && TEST.fix && !t.fixDone && fixes.length) return fixScreen();
  const quick = QN.filter((x, i) => t.first[i] != null && (t.view[i] || 0) < MINQ + 8000).length, F = t.fix || {};
  const RZ = Object.fromEntries((window.FixIt ? window.FixIt.REASONS : []).map(([k, en, z]) => [k, zh ? z : en]));
  // 🙈 Bobby 2026-12-23: no answer keys for the boys. He sees right / wrong / blank only; parents see the key, the solution and his fixes.
  const rows = QN.map((x, i) => { const a = t.ans[i], ok = a === x.a, f = F[String(i)];
    return `<tr><td>${i + 1}</td><td>${esc(tName(x.t))}</td><td class="${!a ? "blank" : ok ? "right" : "wrong"}">${!a ? "—" : PARENT ? a : ""} ${!a ? "" : ok ? "✓" : "✗"}</td>${PARENT ? `<td>${x.a}</td><td>${Math.round((t.view[i] || 0) / 1000)} s</td><td>${t.first[i] != null ? mmss(t.first[i]) : "—"}</td><td>${t.chg[i] || 0}</td><td>${f ? `${esc(RZ[f.reason] || f.reason || "")}${f.done ? (f.found ? ` · ✅ ${L("found it", "找到了")}${f.note ? `: “${esc(f.note)}”` : ""}` : ` · 📒 ${L("not found, go over it together", "没找到，一起看")}`) : ""}` : ""}</td><td>${ok ? "" : esc(x.s)}</td>` : ""}</tr>`; }).join("");
  const tabs = PARENT && PAST.length > 1 ? `<div class="row">${PAST.map(x => `<button class="btn ${x.id === TID ? "go" : ""}" data-tt="${x.id}">${esc(new Date(x.start).toLocaleDateString([], { month: "short", day: "numeric" }))}</button>`).join("")}</div>` : "";
  app.innerHTML = `<div class="top"><h1>📝 ${L("Practice test result", "模拟考试成绩")}</h1></div>${tabs}
  <div class="card"><div class="big">${t.score} / ${t.total}</div>${PARENT && TEST.void ? `<p class="warnp"><b>${L("Not counted.", "不算数。")}</b> ${L("You took this test out on Dec 27. The hub doesn't use the score or the topics below.", "你在 12 月 27 日取消了这次成绩。Hub 不使用下面的分数和题型。")}</p>` : ""}${PARENT && TEST.target && TEST.target[KID] ? `<p><b>${L(`Target for this test: ${TEST.target[KID]}`, `这次目标：${TEST.target[KID]}`)}</b> ${t.score >= TEST.target[KID] ? "✅" : L(`(${TEST.target[KID] - t.score} short)`, `（差 ${TEST.target[KID] - t.score} 题）`)}</p>` : ""}
    <p>${L(`${wrong} wrong, ${blanks} blank. Time used: ${mmss(t.used)} of 40:00${t.reason === "time" ? " (time ran out)" : ""}.`, `答错 ${wrong} 题，空 ${blanks} 题。用时 ${mmss(t.used)} / 40:00${t.reason === "time" ? "（时间到自动交卷）" : ""}。`)}</p>
    <p>${weak.length ? L("Topics to work on: ", "要加强的题型：") + weak.map(([k, b]) => `<b>${esc(tName(k))}</b> (${b.r}/${b.n})`).join(", ") : L("No topic below half right. Nice work.", "没有哪类题低于一半。很好。")}</p>
    ${PARENT ? `<p class="sub">${L(`Form ${t.form}. Started ${new Date(t.startedAt).toLocaleString()}. ${quick} answers came within 8 s of the choices opening.${TEST.fix ? ` Fixes: ${t.fixDone ? "done" : `${Object.values(F).filter(f => f.done).length} of ${fixes.length}`}.` : ""}`, `试卷 ${t.form}。开始时间 ${new Date(t.startedAt).toLocaleString()}。有 ${quick} 题在选项打开后 8 秒内就作答。`)}</p>` : `<p>${L("Everything else in the hub is open again. Go back to Home.", "其他功能都打开了。回到首页吧。")}</p>`}</div>
  <div class="card"><b>${L("Every question", "每一题")}</b><table><tr><th>#</th><th>${L("Topic", "题型")}</th><th>${PARENT ? L("His answer", "他的") : L("Right?", "对吗")}</th>${PARENT ? `<th>${L("Key", "答案")}</th><th>${L("Time on it", "用时")}</th><th>${L("First answer at", "首次作答")}</th><th>${L("Changes", "改答案")}</th><th>${L("His fix", "改错")}</th><th>${L("Solution", "解法")}</th>` : ""}</tr>${rows}</table></div>`;
  app.querySelectorAll("[data-tt]").forEach(b => b.onclick = () => { location.search = `?k=${KID}&p=1&t=${b.dataset.tt}`; });
}
function fixScreen() {
  const t = T(); t.fix = t.fix || {};
  app.innerHTML = `<div class="top"><h1>🔧 ${L("Fix your mistakes", "改错")}</h1><span class="pill">${t.score} / ${t.total}</span></div><p class="sub">${L("Work out each one yourself. You get a hint, never the answer. The hub opens when every one is done.", "每题自己想。有提示，没有答案。全部改完，其他功能才打开。")}</p><div id="fixBox"></div>`;
  window.FixIt.run(document.getElementById("fixBox"), fixItems(t), t.fix, { zh, save, real: KID === "eric", done: () => { t.fixDone = true; t.fixDoneAt = Date.now(); save(); render(); } });
}
function inProgressParent() {
  const t = T(), left = LIMIT - (Date.now() - t.startedAt);
  app.innerHTML = `<div class="top"><h1>📝 ${L("AMC 8 practice test", "AMC 8 模拟考试")}</h1></div><div class="card"><p>${L(`In progress: ${Object.keys(t.ans).length} of ${QN.length} answered, ${mmss(left)} left. Started ${new Date(t.startedAt).toLocaleString()}.`, `进行中：已答 ${Object.keys(t.ans).length} / ${QN.length}，还剩 ${mmss(left)}。开始于 ${new Date(t.startedAt).toLocaleString()}。`)}</p></div>`;
}
function render() {
  const t = T();
  if (t && !t.done && Date.now() - t.startedAt >= LIMIT) return finish("time");
  if (!t) return intro();
  if (t.done) return results();
  if (PARENT) return inProgressParent();
  qScreen(); if (!ticker) go();
}
window.addEventListener("pagehide", save);
if (window.NOPASTE) NOPASTE.on(".fixnote", { kid: KID, parent: PARENT, zh }); // ✍️ typed, not pasted (Bobby 2026-12-30)
render();
})();
