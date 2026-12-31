// 📖 Daily Reading (Bobby 2026-12-22: "daily reading materials for all the boys", with a separate agent doing QA,
// and "choose the kid to choose which type of story they like to read").
// Each day the boy picks a story type from his own list, reads one piece, answers its questions, and (Eric, Ellis) writes a
// short answer in the past tense, checked with the journal's spell + grammar checker (shared/jcheck.js).
// Mix-it-up rule (same idea as Space Quest): a type rests after 3 reading days in a row on it, if another type still has pieces.
// Every piece in data.js was written to his level and checked by a separate cold reviewer before it went in.
// Jonah reads aloud with a parent: one page at a time, big words, a 🔊 button, and 3 tap questions read to him.
// Progress lives in localStorage `${kid}_reading` (the hub syncs it to app_saves).
// Points: +10 for finishing with most answers right first try (+5 if fewer), +5 more for a written answer that
// addresses the question (reading/answers.js, since Dec 27 2026) and has no flagged mistakes.
(() => {
const QS = new URLSearchParams(location.search);
const KID = (QS.get("k") || "eric").toLowerCase().replace(/[^a-z]/g, "") || "eric";
const PARENT = QS.get("p") === "1";
const BK = (window.READ || {})[KID];
const app = document.getElementById("app");
if (!BK) { app.innerHTML = `<div class="card"><h2>📖 Daily Reading</h2><p>Daily Reading is set up for Eric, Ellis and Jonah.</p></div>`; return; }
const zh = (() => { try { return (localStorage.getItem("fh_lang") || "").includes("zh"); } catch (e) { return false; } })();
const L = (en, z) => zh ? z : en;
const LITTLE = KID === "jonah";
const LS = `${KID}_reading`;
let P; try { P = JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { P = {}; }
P.days = P.days || {}; P.read = P.read || {};
const save = () => { try { localStorage.setItem(LS, JSON.stringify(P)); } catch (e) {} };
const today = fhDay();
// ✌️ Double day (shared/day.js fhDouble): a second piece after the first. Saved in P.days["<date>#2"]. No second award, and the page says so.
const DBL = !PARENT && fhDouble(KID, today); let K = DBL && P.days[today] && P.days[today].stage === "done" ? today + "#2" : today; const PAYS = () => K === today;
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const award = (ref, pts, label, lz) => { try { if (window.parent !== window && window.parent.fhAward) window.parent.fhAward("reading", ref, pts, label, lz); } catch (e) {} };
const TYPES = BK.types, PIECES = BK.pieces, byId = Object.fromEntries(PIECES.map(p => [p.id, p])), tById = Object.fromEntries(TYPES.map(t => [t.id, t]));
const tName = t => zh ? t.zh : t.t;
const words = s => (String(s || "").match(/[A-Za-z0-9’']+/g) || []).length;
const D = () => P.days[K];
// ⏱️ Active-time clock (learning audit 2026-12-23, Bobby "All 5": the reading timer counted idle time, so readSecs ran into hours).
// A second counts only while this page is on screen AND he touched, scrolled, clicked or typed in the last 90 s (the hub's own rule).
// readSecs and secs are active seconds now; the old wall-clock numbers are kept as readWall and wall.
const IDLE_MS = 90000; let lastIn = Date.now(), tickN = 0;
["pointerdown", "keydown", "wheel", "touchstart", "scroll", "input"].forEach(e => window.addEventListener(e, () => { lastIn = Date.now(); }, { passive: true, capture: true }));
window.addEventListener("pointermove", () => { if (Date.now() - lastIn > 3000) lastIn = Date.now(); }, { passive: true, capture: true });
const activeNow = () => document.visibilityState === "visible" && Date.now() - lastIn < IDLE_MS;
setInterval(() => { const d = D(); if (PARENT || !d || d.stage === "done" || !activeNow()) return;
  d.act = (d.act || 0) + 1; if (d.stage === "read") d.ract = (d.ract || 0) + 1; if (++tickN % 5 === 0) save(); }, 1000);

// ---------- voice (Jonah): natural voice when the hub has it, else the device voice ----------
let HV = null;
if (LITTLE) import("../shared/hubvoice.js").then(m => { HV = m; m.init({ getS: () => ({}) }); }).catch(() => {});
const webSay = t => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.rate = 0.85; u.lang = "en-US"; speechSynthesis.speak(u); } catch (e) {} };
const say = t => { t = String(t || "").replace(/\.\.\./g, ", blank"); if (HV && HV.canSpeak(t)) { try { speechSynthesis.cancel(); } catch (e) {} HV.speakDone(t).catch(() => { try { HV.stop(); } catch (e) {} webSay(t); }); return; } webSay(t); };

// ---------- which types he can pick today ----------
const nextPiece = tid => PIECES.find(p => p.type === tid && !P.read[p.id]);
function restingType() {
  const done = Object.entries(P.days).filter(([k, v]) => v && v.stage === "done" && k < today).sort((a, b) => a[0].localeCompare(b[0])).slice(-3).map(([, v]) => v.type);
  if (done.length < 3 || !done.every(t => t === done[0])) return null;
  const others = TYPES.some(t => t.id !== done[0] && nextPiece(t.id));
  return others ? done[0] : null;
}

// ---------- views ----------
const head = () => `<div class="top"><h1>📖 ${L("Daily Reading", "每日阅读")}</h1><span class="pill">${esc(BK.grade)} · ${Object.keys(P.read).length} ${L("read", "篇已读")}</span></div>`;

function home() {
  if (PARENT) return parent();
  const d = D();
  if (d && d.stage === "done") return doneView();
  if (d && byId[d.id]) return d.stage === "q" ? quiz() : d.stage === "write" ? writeView() : readView();
  picker();
}
function picker() {
  const rest = restingType();
  const cards = TYPES.map(t => {
    const p = nextPiece(t.id), resting = rest === t.id, left = PIECES.filter(x => x.type === t.id && !P.read[x.id]).length;
    const off = !p || resting;
    const foot = resting ? L("Resting today: you picked it 3 days in a row", "今天休息：已经连续选了 3 天")
      : !p ? L("All read! New ones are coming.", "都读完了！新的快来了。") : `${p.mins} ${L("min", "分钟")} · ${left} ${L("left", "篇")}`;
    return `<button class="type" data-t="${t.id}" ${off ? "disabled" : ""}><span class="ic">${t.icon}</span><b>${esc(tName(t))}</b>${p && !resting ? `<span>${esc(p.title)}</span>` : ""}<small>${esc(foot)}</small></button>`;
  }).join("");
  const none = TYPES.every(t => !nextPiece(t.id));
  app.innerHTML = `${head()}<div class="card"><h2>${LITTLE ? L("Pick a story!", "选一个故事！") : PAYS() ? L("What do you want to read today?", "今天想读什么？") : L("Round 2: pick your second piece", "第 2 轮：再选一篇")}</h2>
    <div class="sub">${LITTLE ? L("Tap a picture. Read it with Mom or Dad.", "点一个。和爸爸妈妈一起读。") : !PAYS() ? L("One new piece, 5 questions and a short answer. Today's reading points came from round 1.", "一篇新文章，5 道题，再写一段简短的回答。今天的阅读积分已经在第 1 轮算过了。") : L("Pick a type. You'll read one piece, answer 5 questions and write a short answer.", "选一个类型。读一篇，答 5 道题，再写一段简短的回答。")}</div>
    ${none ? `<p class="fb good">🎉 ${L("You've read every piece we have. New ones are coming soon!", "所有文章都读完了！新的很快就来。")}</p>` : `<div class="types">${cards}</div>`}</div>${pastHtml()}`;
  app.querySelectorAll(".type:not([disabled])").forEach(b => b.onclick = () => start(b.dataset.t));
  if (LITTLE) say("Pick a story!");
}
function start(tid) {
  const p = nextPiece(tid); if (!p) return picker();
  P.days[K] = { id: p.id, type: tid, stage: "read", t0: Date.now(), rs: Date.now(), page: 0, qi: 0, ans: {}, first: 0, again: [], write: "" };
  save(); readView();
}
const artHtml = p => p.art ? `<div class="art" role="img" aria-label="${esc(p.art_alt || p.title)}">${p.art}</div>` : "";
const glossHtml = p => p.gloss && p.gloss.length ? `<div class="gloss"><b>${L("Words to know", "生词")}:</b> ${p.gloss.map(([w, m]) => `<b>${esc(w)}</b> = ${esc(m)}`).join(" · ")}</div>` : "";
const srcHtml = p => p.source ? `<p class="src">${esc(p.source.author)}, <i>${esc(p.source.work)}</i> (${esc(p.source.year)})${p.source.translator ? `, ${L("translated by", "译者")} ${esc(p.source.translator)}` : ""}. ${L("Public domain text from Project Gutenberg", "公版文本，来自古登堡计划")} #${esc(p.source.gutenberg)}.</p>` : "";
const storyHtml = p => `<div class="story">${p.paras.map(x => `<p>${esc(x)}</p>`).join("")}</div>`;
const minSecs = p => LITTLE ? 0 : Math.round(words(p.paras.join(" ")) * 0.15); // about 400 words a minute at the fastest

function readView() {
  const d = D(), p = byId[d.id];
  if (LITTLE) return jonahPage();
  const need = minSecs(p);
  app.innerHTML = `${head()}<div class="card"><div class="sub">${esc(tName(tById[p.type]))} · ${p.mins} ${L("min", "分钟")}</div><h2>${esc(p.title)}</h2>
    ${artHtml(p)}${p.intro ? `<p class="intro">${esc(p.intro)}</p>` : ""}${glossHtml(p)}<div style="margin-top:14px">${storyHtml(p)}</div>${srcHtml(p)}
    <button class="btn go" id="go" disabled>${L("I finished reading → questions", "读完了 → 去答题")}</button><div class="sub" id="wait"></div></div>`;
  const go = document.getElementById("go"), wait = document.getElementById("wait");
  const tick = () => { const left = need - (d.ract || 0); // active reading seconds, so leaving the screen doesn't run it down
    if (left <= 0) { go.disabled = false; wait.textContent = ""; clearInterval(iv); } else wait.textContent = L(`Read carefully. The questions open in ${left} s.`, `认真读。${left} 秒后可以答题。`); };
  const iv = setInterval(tick, 1000); tick();
  go.onclick = () => { clearInterval(iv); d.stage = "q"; d.readSecs = d.ract || 0; d.readWall = Math.round((Date.now() - d.rs) / 1000); save(); window.scrollTo(0, 0); quiz(); };
}
function jonahPage() {
  const d = D(), p = byId[d.id], n = p.paras.length, i = Math.min(d.page || 0, n - 1);
  app.innerHTML = `${head()}<div class="card"><h2 style="text-align:center">${esc(p.title)}</h2>${i === 0 ? artHtml(p) : ""}
    <div class="jpage">${esc(p.paras[i])}</div>
    <div class="jbar"><button class="btn" id="hear">🔊 ${L("Hear it", "听一听")}</button>${i > 0 ? `<button class="btn" id="back">← ${L("Back", "上一页")}</button>` : ""}
      <button class="btn go" id="next">${i < n - 1 ? L("Next →", "下一页 →") : L("Questions →", "答题 →")}</button></div>
    <div class="sub" style="text-align:center">${L(`Page ${i + 1} of ${n}. Point to each word as you read.`, `第 ${i + 1} / ${n} 页。读的时候指着每个字。`)}</div></div>`;
  document.getElementById("hear").onclick = () => say(p.paras[i]);
  const b = document.getElementById("back"); if (b) b.onclick = () => { d.page = i - 1; save(); jonahPage(); };
  document.getElementById("next").onclick = () => { if (i < n - 1) { d.page = i + 1; save(); jonahPage(); } else { d.stage = "q"; d.readSecs = d.ract || 0; d.readWall = Math.round((Date.now() - (d.rs || d.t0)) / 1000); save(); quiz(); } };
}
function quiz() {
  const d = D(), p = byId[d.id], n = p.questions.length, seq = p.questions.map((q, k) => k).concat(d.again || []);
  if (d.qi >= seq.length) return afterQuiz();
  const k = seq[d.qi], q = p.questions[k], again = d.qi >= n;
  app.innerHTML = `${head()}<div class="card"><div class="bar"><i style="width:${Math.round(100 * Math.min(d.qi, n) / n)}%"></i></div>
    <div class="sub">${L(`Question ${Math.min(d.qi + 1, n)} of ${n}`, `第 ${Math.min(d.qi + 1, n)} / ${n} 题`)}${again ? ` · ${L("second try", "再试一次")}` : ""}</div>
    ${LITTLE ? artHtml(p) : ""}<div class="q">${esc(q.q)}</div>
    <div class="opts ${LITTLE ? "big" : ""}">${q.c.map((c, j) => `<button class="opt" data-j="${j}" disabled>${esc(c)}</button>`).join("")}</div>
    ${LITTLE ? `<button class="btn" id="hear">🔊 ${L("Hear it", "听一听")}</button>` : `<details class="look"><summary>📄 ${L("Look back at the text", "回去看原文")}</summary>${storyHtml(p)}</details>`}
    <div id="fb"></div></div>`;
  const read = () => say(`${q.q} ${q.c.join(". ")}`);
  if (LITTLE) { document.getElementById("hear").onclick = read; read(); }
  setTimeout(() => app.querySelectorAll(".opt").forEach(b => b.disabled = false), LITTLE ? 2500 : 1500);
  app.querySelectorAll(".opt").forEach(b => b.onclick = () => {
    const j = +b.dataset.j, ok = j === q.a;
    app.querySelectorAll(".opt").forEach(x => x.disabled = true);
    b.classList.add(ok ? "right" : "wrong");
    if (!ok) app.querySelector(`.opt[data-j="${q.a}"]`).classList.add("right");
    const rec = d.ans[k];
    if (!rec) { d.ans[k] = { pick: j, ok }; if (ok) d.first++; else if (!again) d.again.push(k); }
    else if (ok) rec.fixed = true;
    save();
    document.getElementById("fb").innerHTML = `<div class="fb ${ok ? "good" : "bad"}">${ok ? "✅ " + L("Right!", "答对了！") : "❌ " + L("Not quite.", "不对。") + ` ${L("The answer is", "答案是")} <b>${esc(q.c[q.a])}</b>.`} ${esc(q.why || "")}
      <div><button class="btn go" id="nx" ${ok ? "" : "disabled"}>${L("Next →", "下一题 →")}</button></div></div>`;
    if (LITTLE) say(ok ? "Yes! " + (q.why || "") : `The answer is ${q.c[q.a]}. ${q.why || ""}`);
    const nx = document.getElementById("nx"); if (!ok) setTimeout(() => nx.disabled = false, 2000);
    nx.onclick = () => { d.qi++; save(); quiz(); };
  });
}
function afterQuiz() { const d = D(), p = byId[d.id]; if (p.write) { d.stage = "write"; save(); return writeView(); } finish(); }
let JC = null; const jc = () => JC || (JC = import("../shared/jcheck.js").then(() => window.JCHECK).catch(e => { JC = null; throw e; }));
const fits = (p, t) => { try { return window.READ_ANSWER.check(p, t); } catch (e) { return { ok: true, why: "", missing: [] }; } }; // the checker didn't load: never his fault
const fitHtml = f => `<div class="fb bad" id="fitMsg"><b>${f.why === "part" ? L("Good start, but part of the question isn't answered yet.", "开头不错，但问题还有一部分没回答。") : f.why === "short" ? L("Most of these words are repeats or come from the question. Say it in your own words.", "大部分词是重复的，或者是从题目里抄的。用自己的话写。") : L("This doesn't answer the question yet.", "这还没有回答问题。")}</b>${f.missing.length ? `<div>${L("Still needed:", "还需要：")}</div><ul class="issues">${f.missing.map(m => `<li>${esc(zh ? m[1] : m[0])}</li>`).join("")}</ul>` : ""}
    <div>${f.giveup ? `${L("Give it your best try, even if you're not sure.", "不确定也没关系，尽力试一试。")} ` : ""}${f.tip ? `${esc(zh ? f.tip[1] : f.tip[0])} ` : ""}${PAYS() ? L("Read the question again, look back at the text, and fix your answer to earn the +5.", "再读一遍问题，回去看看原文，改好回答就能拿到 +5。") : L("Read the question again, look back at the text, and fix your answer.", "再读一遍问题，回去看看原文，把回答改好。")}</div></div>`;
// ⌨️ How the written answer went in: typed key by key or in big pieces (Bobby 2026-12-28, "All four": "Track typing in reading answers").
// The same counts the journal keeps, plus pastes. Numbers only, never the pasted words. Nothing depends on them: no points, no locks, and it proves nothing by itself.
function typeLog(w, d) {
  if (PARENT) return; const G = () => d.wlog || (d.wlog = { typed: 0, big: 0, bigc: 0, max: 0, del: 0, ev: 0, ms: 0, last: 0, paste: 0, pastec: 0, kinds: {} }); let len = w.value.length;
  w.addEventListener("paste", e => { const g = G(); let n = 0; try { n = (e.clipboardData.getData("text") || "").length; } catch (x) {} g.paste++; g.pastec += n; save(); });
  w.addEventListener("input", e => { const g = G(), now = Date.now(), t = e.inputType || "", comp = t === "insertCompositionText", grew = w.value.length - len, n = comp ? grew : Math.max((e.data || "").length, grew); len = w.value.length;
    if (g.last && now - g.last < 60000) g.ms += now - g.last; g.last = now; g.ev++;
    if (/^delete/.test(t)) return void g.del++; if (n <= 0) return;
    if (t !== "insertText" && !comp) g.kinds[t || "other"] = (g.kinds[t || "other"] || 0) + 1;
    if (n > 3) { g.big++; g.bigc += n; g.max = Math.max(g.max, n); } else g.typed += n; });
}
function typeSum(g, text) { if (!g) return { v: 1, none: 1 }; const chars = String(text || "").replace(/\s/g, "").length || 1, min = Math.round(g.ms / 6000) / 10; // none: no input was seen at all
  return { v: 1, typed_ratio: Math.round(100 * Math.min(1, g.typed / chars)) / 100, big_inserts: g.big, big_chars: g.bigc, max_insert: g.max, pastes: g.paste, paste_chars: g.pastec, deletes: g.del, events: g.ev, active_min: min, wpm: min >= 0.5 ? Math.round(words(text) / min) : null, kinds: g.kinds }; }
function writeView() {
  const d = D(), p = byId[d.id], min = p.write.min_words || 15;
  app.innerHTML = `${head()}<div class="card"><h2>✍️ ${L("Write your answer", "写下你的回答")}</h2><p class="q" style="font-size:19px">${esc(p.write.prompt)}</p>
    <textarea id="w" spellcheck="false" placeholder="${L("Write in full sentences, in the past tense.", "用完整的句子写，用过去时。")}">${esc(d.write || "")}</textarea>
    <div class="sub" id="wc"></div><ul class="issues" id="iss"></ul><div id="fit"></div>
    <details class="look"><summary>📄 ${L("Look back at the text", "回去看原文")}</summary>${storyHtml(p)}</details>
    <button class="btn go" id="sub" disabled>${L("Done ✓", "完成 ✓")}</button> <button class="btn" id="nob" hidden>${PAYS() ? L("Finish without the +5", "不要 +5，直接完成") : L("Finish anyway", "直接完成")}</button></div>`;
  const w = document.getElementById("w"), wc = document.getElementById("wc"), iss = document.getElementById("iss"), sub = document.getElementById("sub"), fitEl = document.getElementById("fit"), nob = document.getElementById("nob");
  let tm = null, last = null;
  typeLog(w, d);
  const show = () => { const n = words(w.value); wc.textContent = L(`${n} of ${min} words`, `${n} / ${min} 个词`) + (last && last.mistakes ? PAYS() ? L(` · ${last.mistakes} thing(s) to fix for the bonus`, ` · 还有 ${last.mistakes} 处要改（改完有奖励分）`) : L(` · ${last.mistakes} thing(s) to fix`, ` · 还有 ${last.mistakes} 处要改`) : last && n >= min ? L(" · no mistakes found ⭐", " · 没有发现错误 ⭐") : ""); sub.disabled = n < min; };
  const run = async () => { try { const J = await jc(), v = w.value, r = await J.check(v); if (w.value !== v) return; last = r;
    iss.innerHTML = (r.issues || []).slice(0, 8).map(x => `<li>⚠️ "<b>${esc(v.slice(x.start, x.end))}</b>" ${esc(x.msg || "")}${x.fix ? ` → <b>${esc(Array.isArray(x.fix) ? x.fix[0] : x.fix)}</b>` : ""}</li>`).join(""); show(); } catch (e) { last = null; } };
  w.oninput = () => { d.write = w.value; save(); last = null; iss.innerHTML = ""; fitEl.innerHTML = ""; show(); clearTimeout(tm); tm = setTimeout(run, 700); };
  show(); if (w.value) run();
  // 🎯 An answer that doesn't address the question comes back to him with what's missing. He can fix it as often as he likes, or finish without the +5.
  const done = async () => { sub.disabled = nob.disabled = true; await run(); d.write = w.value; d.wwords = words(w.value); d.wmist = last ? last.mistakes : null; d.wok = fits(p, w.value).ok; d.wproc = typeSum(d.wlog, w.value); delete d.wlog; save(); finish(); };
  if (d.wtry) nob.hidden = false;
  sub.onclick = () => { const f = fits(p, w.value); if (f.ok) return done();
    d.wtry = (d.wtry || 0) + 1; save(); sub.disabled = true; nob.hidden = false; fitEl.innerHTML = fitHtml(f); };
  nob.onclick = done;
}
function finish() {
  const d = D(), p = byId[d.id]; if (d.stage === "done") return doneView();
  d.stage = "done"; d.at = new Date().toISOString(); d.secs = d.act || 0; d.wall = Math.round((Date.now() - d.t0) / 1000); P.read[p.id] = today; save();
  const n = p.questions.length, most = d.first >= Math.ceil(n * 0.6);
  if (!PAYS()) return doneView();
  award(`day:${today}`, most ? 10 : 5, `📖 Read "${p.title}" (${d.first}/${n} first try)`, `📖 读完《${p.title}》（一次答对 ${d.first}/${n}）`);
  if (p.write && d.wwords >= (p.write.min_words || 15) && d.wmist === 0 && d.wok !== false) { d.strong = true; save(); award(`write:${today}`, 5, "📖 Written answer: fits the question, no mistakes", "📖 书面回答：切题，没有错误"); }
  doneView();
}
function doneView() {
  const d = D(), p = byId[d.id], n = p.questions.length;
  app.innerHTML = `${head()}<div class="card done"><div style="font-size:54px">🎉</div><h2>${DBL && PAYS() ? L("Round 1 of 2 is done!", "第 1 轮完成了，共 2 轮！") : L("Today's reading is done!", "今天的阅读完成了！")}</h2>
    <p style="font-size:20px">${esc(p.title)} · ${L("first try", "一次答对")} <b>${d.first}/${n}</b>${d.strong ? ` · ⭐ ${L("bonus for a clean answer that fits the question", "回答切题又没有错误的奖励")}` : ""}</p>
    ${d.write ? `<p class="wrote" style="text-align:left">${esc(d.write)}</p>` : ""}
    ${DBL && PAYS() ? `<button class="btn go" id="r2">${L("Round 2: pick a second piece →", "第 2 轮：再选一篇 →")}</button>` : `<p class="sub">${L("Come back tomorrow and pick again.", "明天再来选一篇。")}</p>`}
    <details class="look" style="text-align:left"><summary>📄 ${L("Read it again", "再读一遍")}</summary>${artHtml(p)}${storyHtml(p)}</details></div>${pastHtml()}`;
  const r2 = document.getElementById("r2"); if (r2) r2.onclick = () => { K = today + "#2"; window.scrollTo(0, 0); home(); };
  if (LITTLE) say("Great reading!");
}
function pastHtml() {
  const days = Object.entries(P.days).filter(([k]) => k < today).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 7).reverse();
  if (!days.length) return "";
  return `<div class="card"><b>${L("Your last reading days", "最近的阅读")}</b><div class="dots">${days.map(([k, v]) => { const t = tById[v.type] || {};
    return `<span class="dot ${v.stage === "done" ? "" : "no"}" title="${esc((byId[v.id] || {}).title || "")}">${t.icon || ""} ${v.stage === "done" ? `${v.first}/${(byId[v.id] || { questions: [] }).questions.length}` : "—"}<small>${new Date(k.slice(0, 10) + "T12:00").toLocaleDateString(zh ? "zh-CN" : "en-US", { weekday: "short" })}</small></span>`; }).join("")}</div></div>`;
}
function parent() {
  const days = Object.entries(P.days).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 14);
  const picks = TYPES.map(t => ({ t, n: Object.values(P.days).filter(v => v.type === t.id && v.stage === "done").length, left: PIECES.filter(x => x.type === t.id && !P.read[x.id]).length }));
  app.innerHTML = `<div class="top"><h1>📖 ${L("Daily Reading", "每日阅读")} · ${esc(KID[0].toUpperCase() + KID.slice(1))}</h1><span class="pill">${esc(BK.grade)}</span></div>
    <div class="card parent"><b>${L("What he picks", "他选了什么")}</b><table><tr><th>${L("Type", "类型")}</th><th>${L("Days picked", "选了几天")}</th><th>${L("Pieces left", "剩余篇数")}</th></tr>
      ${picks.map(x => `<tr><td>${x.t.icon} ${esc(tName(x.t))}</td><td>${x.n}</td><td>${x.left}${x.left <= 1 ? ` ⚠️ ${L("needs more", "需要补充")}` : ""}</td></tr>`).join("")}</table></div>
    <div class="card parent"><b>${L("Last 14 days", "最近 14 天")}</b><table><tr><th>${L("Day", "日期")}</th><th>${L("Piece", "文章")}</th><th>${L("First try", "一次答对")}</th><th>${L("Active min", "专注分钟")}</th>${LITTLE ? "" : `<th>${L("His written answer", "他的书面回答")}</th>`}</tr>
      ${days.length ? days.map(([k, v]) => { const p = byId[v.id] || { title: v.id, questions: [] };
        return `<tr><td>${k.replace("#2", " · 2")}</td><td>${(tById[v.type] || {}).icon || ""} ${esc(p.title)}${v.stage === "done" ? "" : ` (${L("not finished", "没做完")})`}</td><td>${v.stage === "done" ? `${v.first}/${p.questions.length}` : "—"}</td><td>${Math.round((v.secs || 0) / 60)}</td>${LITTLE ? "" : `<td>${v.write ? `<div class="wrote">${esc(v.write)}</div>${v.wok === false ? `<small>🎯 ${L("didn't fully answer the question, no +5", "没有完整回答问题，没有 +5")}</small> ` : ""}${v.wmist ? `<small>${v.wmist} ${L("flagged", "处标记")}</small>` : v.strong ? "⭐" : ""}` : "—"}</td>`}</tr>`; }).join("") : `<tr><td colspan="5">${L("No reading yet.", "还没有阅读记录。")}</td></tr>`}</table></div>`;
}
if (window.NOPASTE) NOPASTE.on("#w", { kid: KID, parent: PARENT, zh }); // ✍️ his answer is typed (Bobby 2026-12-30, "All four"). The typing record counts the tries that were stopped
window.__readAudit = { D: () => D(), finish: () => finish() }; // tests/audit.mjs
home();
})();
