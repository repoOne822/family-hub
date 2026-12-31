// 🔐 AMC 8 practice test with the answers kept on the server (Dec 27, 2026: "Regen the test for both boys").
// This page never gets the key. It asks the hub (window.parent.fhSealed), which calls the database functions in
// supabase/migrations/20261228_sealed_test.sql: questions come only after he starts, grading and the fix-your-mistakes check run there,
// and a hint comes only for a problem he missed. A parent opens the test for him in "At a glance"; until then this page has nothing.
// Same contest rules as mock/: 25 questions, 40 minutes on the server's clock, choices open after 20 s, Ellis uses the full time.
// Time away from this page is saved with its start and length; only parents see it.
// 👀 The same page also runs the weekly watched check (kind "check"): 10 questions, 20 minutes, a parent beside him (20261228_watched_checks.sql).
(() => {
const app = document.getElementById("app"), LET = "ABCDE", MINQ = 20000, SAVE_MS = 15000, AWAY_MIN = 2000;
const call = (fn, args) => window.parent.fhSealed(fn, args), KID = (new URLSearchParams(location.search).get("k") || "").toLowerCase().replace(/[^a-z]/g, ""), PICK = (new URLSearchParams(location.search).get("t") || "").replace(/[^a-z0-9]/g, "");
const zh = (() => { try { return (localStorage.getItem("fh_lang") || "").includes("zh"); } catch (e) { return false; } })(), L = (en, z) => zh ? z : en;
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const mmss = ms => { const s = Math.round(Math.max(0, ms) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const TOPIC = { equations: ["Equations and arithmetic", "方程与计算"], ratios: ["Ratios, rates and percents", "比例、速度与百分比"], polygons: ["Polygons and angles", "多边形与角"], stats: ["Mean, median and mode", "平均数、中位数与众数"], factors: ["Factors and multiples", "因数与倍数"], parity: ["Odd and even", "奇偶"], logic: ["Logic", "逻辑推理"], probability: ["Probability", "概率"], counting: ["Counting", "计数"], sequences: ["Patterns and sequences", "规律与数列"], triangles: ["Triangles", "三角形"], volumes: ["3D shapes and volume", "立体与体积"], circles: ["Circles", "圆"], bases: ["Number bases", "进位制"] };
const tName = t => (TOPIC[t] || [t, t])[zh ? 1 : 0], fig = f => f ? `<div class="fig">${f}</div>` : "";
const head = (t, x = "") => `<div class="top"><h1>📝 ${t}</h1>${x}</div>`;
let S = null, cur = 0, endAt = 0, t0 = 0, ticker = null, lastTick = 0, lastSave = 0, dirty = false, busy = false, confirmOpen = false, warned = false, awayFrom = null, awayKind = "", awayQ = [], offline = false, fixTimer = null;

const isCheck = () => !!S && S.kind === "check", mins = () => (S && S.minutes) || 40, title = () => isCheck() ? L("AMC check", "AMC 小测") : L("AMC 8 practice test", "AMC 8 模拟考试"), doneTitle = () => isCheck() ? L("Check result", "小测成绩") : L("Practice test result", "模拟考试成绩");
const stop = () => { if (ticker) clearInterval(ticker); ticker = null; if (fixTimer) clearInterval(fixTimer); fixTimer = null; };
function show(s) { stop(); S = s || { state: "none" }; if (S.state === "run") { endAt = Date.now() + S.left_ms; t0 = endAt - S.minutes * 60000; } render(); }
async function load() { try { show(await call("sealed_page", { p_kid: KID || null, ...(PICK ? { p_test: PICK } : {}) })); } catch (e) { fail(load); } }
function fail(again) { stop(); app.innerHTML = `${head(title())}<div class="card"><p>${L("The hub can't be reached right now. Check the internet connection. Your saved answers are safe.", "现在连不上。请检查网络。已保存的答案还在。")}</p><button class="btn go" id="sAgain">${L("Try again", "再试一次")}</button></div>`; document.getElementById("sAgain").onclick = again; }

/* ---- the 40 minutes ---- */
const watched = () => { if (document.hidden) return false; try { return window.top.document.hasFocus(); } catch (e) { return document.hasFocus(); } };
function awayCheck() { // left the page (another tab, window or app) → keep when and how long
  const now = Date.now();
  if (!watched()) { if (awayFrom == null) { awayFrom = now; awayKind = document.hidden ? "hidden" : "window"; } else if (document.hidden) awayKind = "hidden"; }
  else if (awayFrom != null) { if (now - awayFrom >= AWAY_MIN) { awayQ.push({ at: awayFrom - t0, s: Math.round((now - awayFrom) / 1000), k: awayKind }); save(true); } awayFrom = null; }
}
const packet = () => { const a = awayQ.slice(); if (awayFrom != null && Date.now() - awayFrom >= AWAY_MIN) a.push({ at: awayFrom - t0, s: Math.round((Date.now() - awayFrom) / 1000), k: awayKind }); return { ans: S.ans, view: S.view, first: S.first, chg: S.chg, away: a }; };
async function save(now) {
  dirty = true; if (busy || (!now && Date.now() - lastSave < 1500)) return;
  busy = true; dirty = false; lastSave = Date.now(); const sent = awayQ.length, p = { ans: S.ans, view: S.view, first: S.first, chg: S.chg, away: awayQ.slice() };
  try { const r = await call("sealed_save", { p }); offline = false; awayQ.splice(0, sent); if (r.over) { busy = false; return load(); } endAt = Date.now() + r.left_ms; }
  catch (e) { offline = true; dirty = true; }
  busy = false; const o = document.getElementById("sOff"); if (o) o.hidden = !offline;
}
async function finish() { if (S.sending) return; S.sending = true; stop(); app.innerHTML = `${head(title())}<div class="card"><p>${L("Handing in…", "正在交卷…")}</p></div>`;
  for (let i = 0; i < 4; i++) { try { return show(await call("sealed_finish", { p: packet() })); } catch (e) { if (/full time|look at every/.test(String(e && e.message))) { S.sending = false; return render(); } await new Promise(r => setTimeout(r, 1500)); } }
  S.sending = false; fail(load); }
function tick() {
  if (!S || S.state !== "run") return stop(); const now = Date.now(), dt = Math.min(1000, now - (lastTick || now)); lastTick = now; awayCheck();
  if (watched()) S.view[cur] = (S.view[cur] || 0) + dt;
  const left = endAt - now; if (left <= 0) return finish();
  if (left <= 120000 && !warned) { warned = true; return qScreen(); }
  if (dirty ? now - lastSave > 1500 : now - lastSave > SAVE_MS) save(true);
  const el = document.getElementById("mClock"); if (el) { el.textContent = "⏱️ " + mmss(left); el.classList.toggle("low", left < 300000); }
  const w = document.getElementById("mWait"), v = S.view[cur] || 0; if (w) { if (v >= MINQ) { w.remove(); app.querySelectorAll(".opt").forEach(b => { b.disabled = false; }); } else w.querySelector("b").textContent = Math.ceil((MINQ - v) / 1000); }
  const fb = document.getElementById("mFinish"), n = document.getElementById("mNeed"); if (!fb) return;
  if (S.full) { fb.disabled = true; n.textContent = L(`This test hands itself in when the ${mins()} minutes are up. Use the extra time to check your answers on paper.`, "40 分钟到了才自动交卷。多出来的时间用来在纸上检查答案。"); }
  else { const need = S.items.filter((x, i) => (S.view[i] || 0) < MINQ).length; fb.disabled = need > 0; n.textContent = need ? L(`You can hand in early once every question has had at least 20 seconds. ${need} still to look at.`, `每道题都看过至少 20 秒后才能提前交卷。还有 ${need} 道没看。`) : ""; }
}
function ready() {
  app.innerHTML = `${head(title())}<div class="card"><h2>${isCheck() ? L("A short check with Mom or Dad beside you.", "爸爸或妈妈坐在旁边的小测。") : L("New questions, real contest rules.", "全新的题目，真正的比赛规则。")}</h2><ul class="rules">
    <li>${L(`${S.total} questions, <b>${mins()} minutes</b>, one sitting. The clock doesn't stop, even if you close this page.`, `${S.total} 道题，<b>${mins()} 分钟</b>，一次做完。时间不会停，关掉页面也不会停。`)}</li>
    <li>${L("Scratch paper and a pencil only. No calculator, no other device or tab, no help.", "只用草稿纸和铅笔。不用计算器，不用别的设备或网页，不找人帮忙。")}</li>
    <li>${L("Each right answer is 1 point. A wrong or blank answer is 0, so skip a hard one and come back.", "答对 1 题得 1 分。答错或不答都是 0 分，难题可以先跳过再回来。")}</li>
    <li>${L("The answer choices open after you've read a question for 20 seconds.", "每道题读 20 秒后才能选答案。")}</li>
    <li>${L("If you leave this page, the time you were away is saved for your parents.", "如果离开这个页面，离开的时间会记录下来给爸爸妈妈看。")}</li>
    ${S.full ? `<li><b>${L("You can't hand this one in early. Use every minute.", "这次不能提前交卷。用好每一分钟。")}</b></li>` : ""}
    <li>${L("Afterwards you fix your mistakes, with hints but no answers. Then the hub opens again.", "交卷后自己改错题，有提示，没有答案。改完其他功能就打开。")}</li></ul>
    ${S.parent ? `<p class="warnp">${L("Open for him, not started yet. Only he can start it.", "已为他打开，还没开始。只有他自己能开始。")}</p>` : `<button class="btn go" id="mStart">▶ ${L(`I'm ready: start the ${mins()} minutes`, `准备好了：开始 ${mins()} 分钟`)}</button>`}</div>`;
  const b = document.getElementById("mStart"); if (b) b.onclick = async () => { b.disabled = true; try { cur = 0; show(await call("sealed_start", {})); } catch (e) { if (/not open/.test(String(e && e.message))) return show({ state: "none", parent: false }); fail(load); } };
}
function qScreen() {
  const x = S.items[cur], v = S.view[cur] || 0, open = v >= MINQ, left = endAt - Date.now(), N = S.items.length, answered = Object.keys(S.ans).length;
  app.innerHTML = `${head(isCheck() ? title() : L("Practice test", "模拟考试"), `<span class="pill" id="mClock">⏱️ ${mmss(left)}</span><span class="pill" style="background:#fff">${L(`${answered} of ${N} answered`, `已答 ${answered} / ${N}`)}</span>`)}
  <div class="warnp" id="sOff" ${offline ? "" : "hidden"}>${L("Not connected. Keep working: your answers are sent when the connection is back.", "网络断了。继续做，连上后会自动保存。")}</div>
  <div class="card"><div class="qn">${L("Question", "第")} ${cur + 1}${zh ? " 题" : ""} / ${N}</div><div class="q">${esc(x.q)}</div>${fig(x.fig)}
    ${open ? "" : `<div class="wait" id="mWait">✏️ ${L("Read it and work on paper. Choices open in", "先读题，在纸上算。选项")} <b>${Math.ceil((MINQ - v) / 1000)}</b> ${L("s", "秒后打开")}</div>`}
    <div class="opts">${x.c.map((c, j) => `<button class="opt ${S.ans[cur] === LET[j] ? "on" : ""}" data-l="${LET[j]}" ${open ? "" : "disabled"}><b>${LET[j]}</b><span>${esc(c)}</span></button>`).join("")}</div>
    <div class="row">${cur > 0 ? `<button class="btn" id="mPrev">← ${L("Back", "上一题")}</button>` : ""}${S.ans[cur] ? `<button class="btn" id="mClear">${L("Clear my answer", "清除答案")}</button>` : ""}<span style="flex:1"></span>${cur < N - 1 ? `<button class="btn go" id="mNext">${S.ans[cur] ? L("Next →", "下一题 →") : L("Skip for now →", "先跳过 →")}</button>` : ""}</div></div>
  <div class="card"><b>${L("Jump to a question", "跳到某一题")}</b><div class="grid">${S.items.map((_, i) => `<button class="gq ${S.ans[i] ? "ans" : ""} ${i === cur ? "cur" : ""}" data-g="${i}">${i + 1}</button>`).join("")}</div>
    ${left <= 120000 && answered < N ? `<div class="warnp" id="mBlank">⏰ ${L(`2 minutes left: fill in every blank (${N - answered} left). A guess can score; a blank can't.`, `还剩 2 分钟：把空着的题都填上（还有 ${N - answered} 题）。`)}</div>` : ""}
    <div class="row"><button class="btn" id="mFinish" disabled>✅ ${L("Hand in my test", "交卷")}</button><span class="sub" id="mNeed"></span></div>
    ${confirmOpen ? `<div class="conf"><b>${L(`Hand in now? ${N - answered} left blank, ${mmss(left)} still on the clock.`, `现在交卷？还有 ${N - answered} 题没答，还剩 ${mmss(left)}。`)}</b><div class="row"><button class="btn go" id="mYes">${L("Yes, hand it in", "确定交卷")}</button><button class="btn" id="mNo">${L("Keep working", "继续做")}</button></div></div>` : ""}</div>`;
  const on = (id, f) => { const e = document.getElementById(id); if (e) e.onclick = f; }, to = i => { cur = i; confirmOpen = false; save(); qScreen(); };
  app.querySelectorAll(".opt").forEach(b => b.onclick = () => { if ((S.view[cur] || 0) < MINQ) return; const l = b.dataset.l; if (S.first[cur] == null) S.first[cur] = Date.now() - t0; else if (S.ans[cur] && S.ans[cur] !== l) S.chg[cur] = (S.chg[cur] || 0) + 1; S.ans[cur] = l; save(true); qScreen(); });
  on("mPrev", () => to(cur - 1)); on("mNext", () => to(cur + 1)); app.querySelectorAll("[data-g]").forEach(b => b.onclick = () => to(+b.dataset.g));
  on("mClear", () => { delete S.ans[cur]; S.chg[cur] = (S.chg[cur] || 0) + 1; save(true); qScreen(); });
  on("mFinish", () => { if (S.full) return; confirmOpen = true; qScreen(); }); on("mYes", () => { confirmOpen = false; finish(); }); on("mNo", () => { confirmOpen = false; qScreen(); });
  if (!ticker) { lastTick = Date.now(); ticker = setInterval(tick, 250); } tick();
}

/* ---- 🔧 fix your mistakes: the server says right or not yet, never the answer ---- */
function fixScreen() {
  const F = S.fix || [], todo = F.filter(f => !f.done), it = todo[0]; if (!it) return load();
  const step = async (p, btns) => { btns.forEach(b => { b.disabled = true; }); try { show(await call("sealed_fix", { p_idx: it.idx, p })); } catch (e) { fail(load); } };
  const RZ = (window.FixIt || {}).REASONS || [], n = F.length - todo.length + 1, card = b => { app.innerHTML = `<div class="top"><h1>🔧 ${L("Fix your mistakes", "改错")}</h1><span class="pill">${S.score} / ${S.total}</span></div><p class="sub">${L("Work out each one yourself. You get a hint, never the answer. The hub opens when every one is done.", "每题自己想。有提示，没有答案。全部改完，其他功能才打开。")}</p><div class="card fix"><div class="sub">${L(`${n} of ${F.length} (problem ${it.idx + 1})`, `第 ${n} / ${F.length} 题（原第 ${it.idx + 1} 题）`)}</div><p class="q">${esc(it.q)}</p>${fig(it.fig)}${b}</div>`; };
  const ch = open => `<div class="fixch">${it.c.map((c, j) => { const x = it.tried.includes(LET[j]) || (!it.reason && it.mine === LET[j]); return `<button class="fixopt ${x ? "fixx" : ""}" data-j="${LET[j]}" ${x || !open ? "disabled" : ""}><b>${LET[j]}</b> <span>${esc(c)}</span></button>`; }).join("")}</div>`;
  if (!it.reason) { card(`${ch(false)}<p><b>${it.mine ? L(`You picked ${it.mine}, and that isn't right.`, `你选了 ${it.mine}，不对。`) : L("You left this one blank.", "这题你没答。")} ${L("What went wrong?", "哪里出了问题？")}</b></p><div class="fixreasons">${RZ.map(([k, en, z]) => `<button class="btn" data-r="${k}">${zh ? z : en}</button>`).join("")}</div>`);
    const bs = [...app.querySelectorAll("[data-r]")]; bs.forEach(b => b.onclick = () => step({ reason: b.dataset.r }, bs)); return; }
  if (it.found) { card(`<div class="fixok">✅ ${L("You found it yourself.", "你自己找到了！")}</div><p><b>${L("In one sentence: what will you do differently next time?", "用一句话写：下次你会怎么做？")}</b></p><textarea class="fixnote" rows="3" style="width:100%;font:inherit;padding:8px;border-radius:12px;border:2px solid #16161d"></textarea><div class="sub" id="fixNeed"></div><button class="btn go" id="fixNext" disabled>${L("Next →", "下一题 →")}</button>`);
    const ta = app.querySelector(".fixnote"), b = app.querySelector("#fixNext"), chk = () => { const w = (ta.value.match(/[A-Za-z\u4e00-\u9fa5']+/g) || []).length; b.disabled = w < 6; app.querySelector("#fixNeed").textContent = w < 6 ? L(`At least 6 words (${w} so far).`, `至少 6 个字词（现在 ${w}）。`) : ""; };
    ta.oninput = chk; chk(); b.onclick = () => { const v = ta.value.trim(), X = window.FixIt || {}; if ((S.kid || KID) === "eric" && X.realWords && !X.realWords(v)) { app.querySelector("#fixNeed").textContent = X.realMsg(zh); return ta.focus(); } step({ note: v }, [b]); }; return; }
  if (it.tries >= 2) { card(`<div class="fixno">📒 ${L("Not found yet. That's OK: go over this one with Mom or Dad.", "还没找到，没关系：这题和爸爸妈妈一起看。")}</div><button class="btn go" id="fixNext">${L("Next →", "下一题 →")}</button>`); const b = app.querySelector("#fixNext"); b.onclick = () => step({ next: true }, [b]); return; }
  const until = Date.now() + it.wait_ms;
  card(`<div class="fixhint">💡 <b>${L("Hint", "提示")}:</b> ${esc(it.hint)}</div>${it.tries ? `<div class="fixno">${L("Not yet. Look at it a different way.", "还不对。换个思路再想想。")}</div>` : ""}<div class="fixwait" id="fixWait">✏️ ${L("Work it out on paper. The choices open in", "先在纸上算。选项")} <b>${Math.ceil(it.wait_ms / 1000)}</b> ${L("s", "秒后打开")}</div>${ch(false)}`);
  const bs = [...app.querySelectorAll(".fixopt")]; fixTimer = setInterval(() => { const ms = until - Date.now(), w = app.querySelector("#fixWait"); if (ms <= 0) { clearInterval(fixTimer); fixTimer = null; if (w) w.remove(); bs.forEach(b => { if (!it.tried.includes(b.dataset.j)) b.disabled = false; }); } else if (w) w.querySelector("b").textContent = Math.ceil(ms / 1000); }, 250);
  bs.forEach(b => b.onclick = () => { if (Date.now() >= until) step({ ans: b.dataset.j }, bs); });
}

/* ---- results ---- */
function doneKid() {
  const m = S.marks || [], tp = isCheck() ? Object.entries(S.by_topic || {}).map(([t, b]) => `${esc(tName(t))} ${b.r}/${b.n}`).join(L(", ", "，")) : "", blank = m.filter(x => x.m == null).length;
  app.innerHTML = `${head(doneTitle())}<div class="card"><div class="big">${S.score} / ${S.total}</div><p>${L(`${S.total - S.score - blank} wrong, ${blank} blank. Time used: ${mmss(S.used_ms)} of ${mins()}:00.`, `答错 ${S.total - S.score - blank} 题，空 ${blank} 题。用时 ${mmss(S.used_ms)} / ${mins()}:00。`)}</p>${tp ? `<p><b>${tp}</b></p>` : ""}<p>${L("Everything else in the hub is open again. Go back to Home.", "其他功能都打开了。回到首页吧。")}</p></div>
  <div class="card"><table><tr><th>#</th><th>${L("Topic", "题型")}</th><th>${L("Right?", "对吗")}</th></tr>${m.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(tName(x.t))}</td><td class="${x.m == null ? "blank" : x.m ? "right" : "wrong"}">${x.m == null ? "—" : x.m ? "✓" : "✗"}</td></tr>`).join("")}</table></div>`;
}
const awayHtml = () => { const A = (S.away || []).slice().sort((a, b) => a.at - b.at), tot = A.reduce((n, a) => n + (+a.s || 0), 0), K = { hidden: L("another tab or app", "别的标签页或应用"), window: L("another window", "别的窗口"), closed: L("page closed or no connection", "页面关闭或断网") };
  return `<div class="card"><b>${L("Time away from the test", "离开考试页面")}</b>${A.length ? `<p>${L(`${A.length} time${A.length > 1 ? "s" : ""}, ${mmss(tot * 1000)} in all.`, `共 ${A.length} 次，合计 ${mmss(tot * 1000)}。`)}</p><table><tr><th>${L("Left at", "离开时间")}</th><th>${L("For", "时长")}</th><th>${L("Where", "去向")}</th></tr>${A.map(a => `<tr><td>${mmss(+a.at)}</td><td>${mmss(a.s * 1000)}</td><td>${K[a.k] || ""}</td></tr>`).join("")}</table>` : `<p>${L("None seen.", "没有记录到。")}</p>`}<p class="note">${isCheck() ? L("A second device can't be seen here, so what you saw beside him counts too.", "这里看不到第二台设备，所以你在旁边看到的也算。") : L("A second device can't be seen here. The paper test with you beside him is the one that counts.", "这里看不到第二台设备。你在旁边看着做的纸质考试才算数。")}</p></div>`; };
function parentView() {
  if (S.state === "run") { app.innerHTML = `${head(title())}<div class="card"><p>${L(`In progress: ${S.answered} of ${S.total} answered, ${mmss(S.left_ms)} left.`, `进行中：已答 ${S.answered} / ${S.total}，还剩 ${mmss(S.left_ms)}。`)}</p></div>${awayHtml()}`; return; }
  const RZ = Object.fromEntries(((window.FixIt || {}).REASONS || []).map(([k, en, z]) => [k, zh ? z : en])), I = S.items || [], blank = I.filter(x => !x.mine).length, s = ms => ms == null ? "—" : `${Math.round(ms / 1000)} s`;
  app.innerHTML = `${head(doneTitle())}<div class="card"><div class="big">${S.score} / ${S.total}</div><p>${L(`${S.total - S.score - blank} wrong, ${blank} blank. Time used: ${mmss(S.used_ms)} of ${mins()}:00. Started ${new Date(S.started_at).toLocaleString()}.`, `答错 ${S.total - S.score - blank} 题，空 ${blank} 题。用时 ${mmss(S.used_ms)} / ${mins()}:00。开始于 ${new Date(S.started_at).toLocaleString()}。`)} ${S.state === "fix" ? L("He is still fixing his mistakes.", "他还在改错。") : ""}</p></div>${awayHtml()}
  <div class="card"><b>${L("Every question", "每一题")}</b><table class="all"><tr><th>#</th><th>${L("Topic", "题型")}</th><th>${L("His answer", "他的")}</th><th>${L("Key", "答案")}</th><th>${L("Time on it", "用时")}</th><th>${L("First answer at", "首次作答")}</th><th>${L("Changes", "改答案")}</th><th>${L("His fix", "改错")}</th><th>${L("Solution", "解法")}</th></tr>${I.map((x, i) => { const ok = x.mine === x.a, f = x.fix; return `<tr><td>${i + 1}</td><td>${esc(tName(x.t))}</td><td class="${!x.mine ? "blank" : ok ? "right" : "wrong"}">${x.mine || "—"} ${!x.mine ? "" : ok ? "✓" : "✗"}</td><td>${x.a}</td><td>${s(x.view)}</td><td>${x.first == null ? "—" : mmss(+x.first)}</td><td>${x.chg || 0}</td><td>${f ? `${esc(RZ[f.reason] || "")}${f.done ? (f.found ? ` · ✅ “${esc(f.note)}”` : ` · 📒 ${L("not found, go over it together", "没找到，一起看")}`) : ""}` : ""}</td><td>${ok ? "" : esc(x.s)}</td></tr>`; }).join("")}</table></div>`;
  const T = app.querySelector("table.all"), H = [...T.querySelectorAll("th")].map(h => h.textContent); T.querySelectorAll("tr").forEach(r => [...r.querySelectorAll("td")].forEach((d, i) => d.setAttribute("data-l", H[i]))); // labels for the phone layout
}
function render() {
  if (S.state === "none") { app.innerHTML = `${head(title())}<div class="card"><p>${S.parent ? L("This test isn't open for him. Open it in At a glance.", "还没有为他打开。请在“一眼看懂”里打开。") : L("There is no test to take right now. If Mom or Dad just opened one, ask them to open it again.", "现在没有考试。如果爸爸妈妈刚刚打开过，请他们再打开一次。")}</p></div>`; return; }
  if (S.state === "ready") return ready();
  if (S.parent) return parentView();
  if (S.state === "run") return qScreen();
  if (S.state === "fix") return fixScreen();
  doneKid();
}
if (window.NOPASTE) NOPASTE.on(".fixnote", { kid: KID, zh }); // ✍️ typed, not pasted (Bobby 2026-12-30)
document.addEventListener("visibilitychange", () => { if (S && S.state === "run" && !S.parent) { awayCheck(); if (document.hidden) save(true); } });
window.addEventListener("pagehide", () => { if (S && S.state === "run" && !S.parent) save(true); });
app.innerHTML = `${head(title())}<div class="card"><p>${L("Loading…", "加载中…")}</p></div>`; load();
})();
