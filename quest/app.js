// Realm of Forces: a turn-based dungeon RPG where every attack is a learning question.
// Physics questions come from ../physics/lessons.js (multiple choice) and gen.js (fresh numbers, typed answer + unit).
// Acts 1-5 are the first game; acts 6-11 and the Rift (Dec 28, 2026) use the harder problems of deep.js. Rules of a battle: see RUNBOOK, "Realm of Forces".
// Saves to localStorage `${kid}_quest_save`; the Family Hub syncs it to app_saves (app "quest").
(() => {
const QS = new URLSearchParams(location.search);
const KID = (QS.get("k") || "eric").toLowerCase().replace(/[^a-z]/g, "") || "eric";
const PARENT = QS.get("p") === "1";
const D = window.QDATA, LESSONS = window.PHY_LESSONS || [], { GEN, check, answerText, fmt } = window.QGEN;
const LMAP = Object.fromEntries(LESSONS.map(l => [l.id, l]));
const KEY = `${KID}_quest_save`;
const today = () => fhDay();
const $ = s => document.querySelector(s), app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const award = (ref, pts, label, zh) => { try { if (window.parent !== window && window.parent.fhAward) window.parent.fhAward("quest", ref, pts, label, zh); } catch (e) {} };

// ---------- save ----------
let P; try { P = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { P = null; }
const fresh = () => ({ v: 1, hero: null, acts: {}, mastery: {}, log: [], daily: { date: today(), secs: 0 }, settings: { limit: 30, sound: true }, stats: { q: 0, ok: 0, kills: 0, deaths: 0 } });
if (!P) P = fresh();
P.settings = Object.assign({ limit: 30, sound: true }, P.settings || {});
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} };
// Beyond the Seal: everything new lives in P.deep, so the old save stays as it is.
// seen = questions already asked (hashes) · cracks = ideas he missed twice or in a boss fight, to be mended with a new problem · taught = scrolls read · boss = tries per boss · rift = endless mode
P.deep = Object.assign({ v: 1, since: null, intro: false, seen: [], cracks: [], taught: {}, boss: {}, fix: { n: 0, good: 0 }, rift: { best: 0, runs: 0 }, left: 0 }, P.deep || {});
const XD = window.QDEEP || { SK: {}, skills: [], why: () => "" };
const H = () => P.hero;
const actState = id => (P.acts[id] = P.acts[id] || { floor: 1, max: 1, cleared: false, bossBest: null, bossWins: 0 });

// ---------- time on task + daily limit (parents set it; default 30 min) ----------
let lastInput = Date.now();
["click", "keydown", "touchstart", "pointermove"].forEach(e => addEventListener(e, () => { lastInput = Date.now(); }, { passive: true }));
setInterval(() => {
  if (P.daily.date !== today()) P.daily = { date: today(), secs: 0 };
  if (document.visibilityState === "visible" && Date.now() - lastInput < 90000) { P.daily.secs += 5; if (P.daily.secs % 30 === 0) save(); }
}, 5000);
const overLimit = () => !PARENT && P.settings.limit > 0 && P.daily.date === today() && P.daily.secs >= P.settings.limit * 60;

// ---------- sound (tiny synth beeps) ----------
let AC = null;
const beep = (f, dur = .08, type = "square", vol = .05, slide = 0) => { if (!P.settings.sound) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; if (slide) o.frequency.linearRampToValueAtTime(f + slide, AC.currentTime + dur); g.gain.value = vol; g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + dur); o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime + dur); } catch (e) {} };
const SFX = { hit: () => beep(180, .12, "sawtooth", .06, -80), crit: () => { beep(520, .08); setTimeout(() => beep(780, .12), 70); }, hurt: () => beep(110, .18, "triangle", .08, -40), miss: () => beep(240, .15, "sine", .04, -120), loot: () => { beep(660, .07, "triangle"); setTimeout(() => beep(990, .1, "triangle"), 80); }, legend: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, .14, "triangle", .06), i * 90)), lvl: () => [392, 523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, .12, "square", .04), i * 100)), heal: () => beep(440, .2, "sine", .05, 220) };

// ---------- hero stats ----------
const CLS = () => D.classes[H().cls];
function stats() {
  const h = H(), c = CLS(), s = { dmg: c.dmg + 2 * h.lvl + 3 * h.skills.might, arm: c.arm + h.lvl, hp: c.hp + 8 * h.lvl + 12 * h.skills.vit, crit: c.crit + 2 * h.skills.focus, gold: 0, xp: 0, swift: 2 * h.skills.focus, mp: 30 + 3 * h.lvl + (c.mp || 0) };
  Object.values(h.equip).forEach(it => { if (it) Object.entries(it.stats).forEach(([k, v]) => s[k] = (s[k] || 0) + v); });
  s.crit = Math.min(60, s.crit); s.block = Math.min(.4, s.arm / (s.arm + 250)); // armor stops at most 40% of a hit, so gear never makes a wrong answer free
  s.clarity = 1 + Math.floor(h.skills.insight / 2); s.skillCost = Math.max(6, c.skill.cost - h.skills.mastery);
  return s;
}
const xpNeed = l => Math.round(60 * Math.pow(l, 1.45));

// ---------- loot ----------
const ROLL = { dmg: l => ri(1, 2 + Math.ceil(l * .7)), arm: l => ri(1, 3 + l), hp: l => ri(4, 8 + 2 * l), crit: l => ri(1, 2 + Math.floor(l / 4)), gold: l => ri(5, 12 + l), xp: l => ri(4, 10 + l), swift: l => ri(1, 2 + Math.floor(l / 6)), mp: l => ri(3, 6 + l) };
const MAIN = { weapon: "dmg", helm: "hp", armor: "arm", boots: "arm", amulet: "mp", ring: "crit" };
function makeItem(ilvl, rarity, slot) {
  slot = slot || pick(Object.keys(D.slots));
  const tier = clamp(Math.floor(ilvl / 7), 0, 3), h = H();
  const base = slot === "weapon" ? D.bases.weapon[h.cls][tier] : D.bases[slot][tier];
  const stats = {}; const add = k => { stats[k] = (stats[k] || 0) + ROLL[k](ilvl); };
  add(MAIN[slot]); if (slot === "weapon") stats.dmg += 2 + tier * 2;
  let name = base;
  if (rarity === 3) { const L = (ilvl >= 30 && D.legendary2 && Math.random() < .75 ? D.legendary2 : D.legendary)[slot]; L.stats.forEach(add); add(MAIN[slot]); Object.keys(stats).forEach(k => stats[k] = Math.round(stats[k] * 1.4)); name = L.name; return { id: Date.now() + "" + ri(100, 999), slot, name, base, rarity, ilvl, stats, flavor: L.flavor }; }
  const pool = Object.keys(ROLL).filter(k => k !== MAIN[slot]);
  const extra = shuffle(pool).slice(0, rarity === 0 ? 0 : rarity === 1 ? ri(1, 2) : ri(3, 4));
  extra.forEach(add);
  if (rarity === 1) { const [a, b] = extra; name = `${a ? D.prefixes[a] + " " : ""}${base}${b ? " " + D.suffixes[b] : ""}`; }
  if (rarity === 2) name = `${pick(D.rareA)} ${pick(D.rareB)}`;
  return { id: Date.now() + "" + ri(100, 999), slot, name, base, rarity, ilvl, stats };
}
const rollRarity = w => { const t = w.reduce((a, b) => a + b, 0); let x = Math.random() * t; for (let i = 0; i < w.length; i++) { if ((x -= w[i]) < 0) return i; } return 0; };
const itemIcon = it => it.slot === "weapon" ? D.classes[H().cls].weapon : D.slotIcon[it.slot];
const itemScore = it => it ? Object.entries(it.stats).reduce((a, [k, v]) => a + v * ({ dmg: 3, arm: 1.2, hp: .6, crit: 2.5, gold: .4, xp: .5, swift: 2, mp: .6 })[k], 0) : 0;
const sellPrice = it => Math.round((6 + it.ilvl * 2) * [1, 2.5, 6, 15][it.rarity]);
const RC = r => D.rarity[r][1];
const itemHtml = (it, cmp) => { const eq = H().equip[it.slot]; const diff = cmp ? itemScore(it) - itemScore(eq) : 0;
  return `<div class="item r${it.rarity}"><div class="iname" style="color:${RC(it.rarity)}">${itemIcon(it)} ${esc(it.name)}</div><div class="ibase">${D.rarity[it.rarity][0]} ${D.slots[it.slot]}${it.rarity && it.rarity < 3 ? " · " + esc(it.base) : ""} · ilvl ${it.ilvl}</div>
    ${Object.entries(it.stats).map(([k, v]) => `<div class="istat">+${v} ${D.statName[k]}</div>`).join("")}${it.flavor ? `<div class="iflav">“${esc(it.flavor)}”</div>` : ""}
    ${cmp ? `<div class="icmp ${diff > 0 ? "up" : diff < 0 ? "down" : ""}">${!eq ? "▲ empty slot" : diff > 0 ? "▲ better than equipped" : diff < 0 ? "▼ weaker than equipped" : "= same"}</div>` : ""}</div>`; };

// ---------- questions ----------
// skill key: lesson id for multiple choice, "g:<gen>" for generated problems
const skillName = k => k.startsWith("x:") ? (XD.SK[k.slice(2)] || { name: k }).name : k.startsWith("g:") ? GEN[k.slice(2)].name : (LMAP[k] ? `${LMAP[k].title} (concepts)` : k);
const actSkills = a => a.deep ? a.skills.map(x => "x:" + x) : [...a.lessons, ...a.gens.map(g => "g:" + g)];
// each physics skill has its own difficulty level (1–3): it starts from the Sage's Trial (the baseline) and adapts as he plays
const FOCUS = ["g:weight", "g:netforce", "g:fma", "forces"];
// beyond the Seal a skill starts at level 2 (it was too easy), except forces, where his last class test had gaps; it adapts from there
const skillLvl = k => (P.lvl && P.lvl[k]) || (k.startsWith("x:") && !/^x:(fbd|fric|weigh|fma)$/.test(k) ? 2 : 1);
function pickKey(act, not) {
  // weaker skills come up more often (weight 4 − level), so play targets what he still needs
  // FOCUS: skills he missed on his last real class test count double until he's at level 3 in them (Unit 3 Forces exam, 11/2026)
  let keys = actSkills(act); if (not) { const k2 = keys.filter(k => !not.has(k)); if (k2.length) keys = k2; }
  const w = keys.map(k => (4 - skillLvl(k)) * (FOCUS.includes(k) && skillLvl(k) < 3 ? 2 : 1)); let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < keys.length; i++) if ((x -= w[i]) < 0) return keys[i]; return keys[0];
}
// 🚫 No question twice (Bobby 12/23: "dont ever generate the same question twice"), anywhere in the game: every question shown is remembered as a short hash.
const keyQ = t => String(t).replace(/\s+/g, " ").trim().toLowerCase().slice(0, 140);
const hashQ = t => { let a = 2166136261, b = 5381; for (const ch of String(t).replace(/\s+/g, " ").trim().toLowerCase()) { const c = ch.codePointAt(0); a = Math.imul(a ^ c, 16777619) >>> 0; b = (Math.imul(b, 33) + c) >>> 0; } return a.toString(36) + (b % 46656).toString(36); };
const OLDQ = new Set([...P.log.filter(e => !String(e.k).startsWith("x:")).map(e => keyQ(e.q)), ...(P.bossAsked || []), ...((P.baseline || {}).items || []).map(e => keyQ(e.q))]); // from before Dec 28
const SEEN = new Set(P.deep.seen);
const isNew = q => q.deep ? !SEEN.has(hashQ(q.sig)) : !SEEN.has(hashQ(q.q)) && !OLDQ.has(keyQ(q.q));
const markSeen = q => { const h = hashQ(q.deep ? q.sig : q.q); if (!SEEN.has(h)) { SEEN.add(h); P.deep.seen.push(h); if (P.deep.seen.length > 12000) P.deep.seen = P.deep.seen.slice(-12000); } };
const cracksOf = id => P.deep.cracks.filter(c => c.act === id);
const homeAct = skill => (D.acts.find(a => a.deep && !a.final && a.skills.includes(skill)) || D.acts.find(a => a.deep && a.skills.includes(skill)) || {}).id;
// one candidate for a skill (null = this skill has no question he hasn't met)
function draw1(key, purpose, d0, kind) {
  const lv = d0 || skillLvl(key), boss = purpose === "boss", hard = purpose === "hard";
  if (key.startsWith("x:")) {
    const L = clamp((boss ? Math.max(2, lv) : hard ? lv + 1 : lv) + (RUN && RUN.rift ? Math.floor((RUN.depth - 1) / 5) : 0), 1, 3);
    for (let t = 0; t < 60; t++) { const q = XD.make(key.slice(2), L, kind); if (isNew(q) && !(boss && F && F.usedT && F.usedT.has(q.t) && t < 40)) return q; }
    return null;
  }
  if (!key.startsWith("g:")) {
    const L = LMAP[key]; const bank = (boss ? [...(L.tq || []), ...L.ch, ...L.pr] : (hard || lv >= 3) ? [...L.ch, ...L.pr] : d0 === 3 ? L.ch : L.pr).filter(isNew);
    if (!bank.length) return null; const q = pick(bank), o = shuffle(q.c.map((c, j) => [c, j]));
    return { type: "mc", key, q: q.q, c: o.map(x => x[0]), a: o.findIndex(x => x[1] === q.a), hint: q.hint, why: q.why };
  }
  const d = d0 || (boss ? 3 : hard ? clamp(lv + 1, 1, 3) : lv);
  for (let t = 0; t < 60; t++) { const p = GEN[key.slice(2)].gen(d); if (isNew(p)) return Object.assign({ type: "num", key, d }, p, { units: p.units ? shuffle(p.units) : null }); }
  return null;
}
// purpose: normal | hard | boss | train:<key> | mend:<act id> | trial:<key>:<d>
function makeQ(act, level, purpose) {
  let q = null;
  if (purpose.startsWith("trial:")) { const [, k, dd] = purpose.split(":"), key = k.replace(/^g-/, "g:"); q = draw1(key, "normal", +dd); if (!q) { const L = LMAP[key], x = L ? pick(L.ch.concat(L.pr)) : null; q = x ? { type: "mc", key, q: x.q, c: x.c.slice(), a: x.a, hint: x.hint, why: x.why } : (p => Object.assign({ type: "num", key, d: +dd }, p, { units: p.units ? shuffle(p.units) : null }))(GEN[key.slice(2)].gen(+dd)); } }
  else if (purpose.startsWith("train:")) q = draw1(purpose.slice(6), "normal");
  else if (purpose.startsWith("mend:")) { for (const c of shuffle(cracksOf(purpose.slice(5)))) { q = draw1("x:" + c.t.split(":")[0], "normal", 0, c.t.split(":")[1]); if (q) break; P.deep.cracks = P.deep.cracks.filter(x => x !== c); } } // a crack with no new problem left closes by itself
  else {
    const cr = act.deep && purpose !== "boss" ? P.deep.cracks.filter(c => act.skills.includes(c.t.split(":")[0])) : [];
    if (cr.length && Math.random() < .4) { const c = pick(cr); q = draw1("x:" + c.t.split(":")[0], purpose, 0, c.t.split(":")[1]); }
    const not = new Set(); if (purpose === "boss" && act.deep) (F.usedK || []).slice(-(Math.min(act.skills.length, 6) - 1)).forEach(k => not.add(k)); // a boss asks about every skill of its region
    for (let i = 0; !q && i < 24; i++) { const k = pickKey(act, not); q = draw1(k, purpose); if (!q) not.add(k); }
    if (!q) for (const a of shuffle(D.acts.filter(a => !a.deep || actState(a.id).cleared))) { for (const k of shuffle(actSkills(a))) if (!q) q = draw1(k, purpose === "boss" ? "normal" : purpose); if (q) { if (purpose === "boss") F.stale = true; break; } } // the act has run out: borrow, and a borrowed question can't pass a checkpoint
  }
  if (q) { markSeen(q); if (F && purpose === "boss") { (F.usedT = F.usedT || new Set()).add(q.t); (F.usedK = F.usedK || []).push(q.key); } }
  return q;
}
function record(q, ok, secs, ans) {
  const m = P.mastery[q.key] = P.mastery[q.key] || []; m.push(ok ? 1 : 0); if (m.length > 12) m.shift();
  // adapt this skill's level: 4 of the last 5 right → harder; 3 of the last 4 wrong → easier
  P.lvl = P.lvl || {}; const r = P.lvlRun = P.lvlRun || {}; const run = r[q.key] = (r[q.key] || []).concat(ok ? 1 : 0).slice(-5);
  const lv = skillLvl(q.key); P.lvl[q.key] = lv; // written down, so reports see his real level
  if (run.length >= 5 && run.reduce((a, b) => a + b, 0) >= 4 && lv < 3) { P.lvl[q.key] = lv + 1; r[q.key] = []; P.lvlUps = (P.lvlUps || []).concat({ d: today(), k: q.key, to: lv + 1 }).slice(-60); }
  else if (run.length >= 4 && run.slice(-4).reduce((a, b) => a + b, 0) <= 1 && lv > 1) { P.lvl[q.key] = lv - 1; r[q.key] = []; }
  P.stats.q++; if (ok) P.stats.ok++;
  const e = { ts: Date.now(), d: today(), k: q.key, ok, secs, q: q.q.slice(0, q.deep ? 320 : 140), a: String(ans).slice(0, 60), r: q.type === "mc" ? q.c[q.a] : answerText(q) };
  if (q.deep) Object.assign(e, { t: q.t, lv: q.lv, l: XD.SK[q.key.slice(2)].lesson }); if (F && F.kind) e.m = F.kind; if (q.deep && RUN) e.act = RUN.act.id;
  P.log.push(e);
  if (P.log.length > 1500) P.log = P.log.slice(-1500);
  return e;
}
const mastery = k => { const m = P.mastery[k] || []; return { n: m.length, pct: m.length ? Math.round(m.reduce((a, b) => a + b, 0) / m.length * 100) : 0 }; };
const mClass = k => { const { n, pct } = mastery(k); return n < 5 ? "m0" : pct >= 80 && n >= 8 ? "m3" : pct >= 60 ? "m2" : "m1"; };


// ---------- the Sage's Trial: a physics placement test that sets the baseline ----------
// Every physics skill gets a medium question; a right answer earns a harder one. "Haven't learned it yet" is always allowed.
const TRIAL = [
  ["inquiry", "Scientific inquiry"], ["measure", "Measurement & units"], ["g:conv", "Metric conversions"],
  ["kinematics", "Motion concepts"], ["g:vdt", "Speed, distance, time"], ["g:accel", "Acceleration"], ["g:avgspeed", "Average speed"],
  ["forces", "Forces & Newton's laws"], ["g:weight", "Weight = m × g"], ["g:netforce", "Net force"], ["g:fma", "F = m × a"],
  ["energy", "Energy concepts"], ["g:work", "Work"], ["g:ke", "Kinetic energy"], ["g:pe", "Potential energy"],
  ["waves", "Wave concepts"], ["g:wave", "Wave speed"], ["g:period", "Period & frequency"]
];
const TRIAL_AREAS = [["🔬 Inquiry & measurement", 0, 3], ["🏃 Motion", 3, 7], ["🧲 Forces", 7, 11], ["⚡ Energy", 11, 15], ["🌊 Waves", 15, 18]];
const realKey = k => k === "g:vdt" ? pick(["g:speed", "g:dist", "g:time"]) : k;
const fanOut = k => k === "g:vdt" ? ["g:speed", "g:dist", "g:time"] : [k];
function trialIntro(retest) {
  window.scrollTo(0, 0);
  const T = P.trial;
  app.innerHTML = `<div class="title"><div class="logo">📜 The Sage's Trial</div><div class="sub">试炼 · find out where your physics journey begins</div></div>
   <div class="panel center"><div class="bossport" style="font-size:96px">🧙</div>
   <p>“Welcome, ${esc(H().name)}. Before you enter the Realm, show me what you already know. This is <b>not</b> a test you pass or fail. It tells me where to start you, so the dungeons are not too easy and not too hard.”</p>
   <ul style="text-align:left;max-width:560px;margin:10px auto"><li>About ${TRIAL.length}–${TRIAL.length * 2} questions on every physics topic: inquiry, units, motion, forces, energy and waves.</li>
   <li>If you have <b>not learned something yet</b>, tap “I haven't learned this yet.” That's an honest, useful answer.</li>
   <li>No timer and no hints. Calculator is OK. You can stop and come back; your place is saved.</li>
   <li>Finishing the Trial earns XP, gold and a magic item, whatever your score.</li></ul>
   ${retest ? `<p class="hint">This is a re-test. Your new results will be compared with your earlier baseline.</p>` : ""}
   <div class="row c"><button class="btn go" id="go">${T && T.items.length ? `Continue (${T.idx} of ${TRIAL.length} topics done) →` : "Begin the Trial →"}</button></div></div>`;
  $("#go").onclick = () => { if (!P.trial) P.trial = { started: today(), idx: 0, stage: 1, items: [], retest: !!retest }; save(); trialStep(); };
}
function trialStep() {
  const T = P.trial;
  if (T.idx >= TRIAL.length) return trialDone();
  const [k, name] = TRIAL[T.idx], d = T.stage === 1 ? 2 : 3;
  const q = makeQ(null, d, `trial:${realKey(k).replace(":", "-")}:${d}`); q.trialKey = k; save();
  const area = TRIAL_AREAS.find(a => T.idx >= a[1] && T.idx < a[2]);
  window.scrollTo(0, 0);
  app.innerHTML = `<div class="hdr"><h1>📜 The Sage's Trial</h1><span class="sp"></span><span class="gold">${T.idx + 1} / ${TRIAL.length}</span></div>
   <div class="panel"><div class="bar xp"><i style="width:${T.idx / TRIAL.length * 100}%"></i><span>${area[0]} · ${esc(name)}${T.stage === 2 ? " · ⬆️ harder one" : ""}</span></div>
   <div class="qcard"><div class="qq">${esc(q.q)}</div>
   ${q.type === "mc" ? `<div class="mc">${q.c.map((c, j) => `<button data-c="${j}"><b>${"ABCD"[j]}</b> ${esc(c)}</button>`).join("")}</div>`
     : `<div class="numrow"><input id="ans" inputmode="decimal" autocomplete="off" placeholder="your answer">${q.units && q.units.length > 1 ? `<select id="unit"><option value="">unit…</option>${q.units.map(u => `<option>${esc(u)}</option>`).join("")}</select>` : q.unit ? `<span class="u">${esc(q.unit)}</span>` : ""}<button class="btn go" id="sub">Answer</button></div><div class="hint">Calculator OK. ${q.units && q.units.length > 1 ? "Pick the unit too." : ""}</div>`}
   <div class="row"><button class="btn ghost sm" id="skip">🤷 I haven't learned this yet</button><span class="sp"></span><button class="btn ghost sm" id="pause">⏸ Stop for now</button></div></div></div>`;
  const t0 = Date.now();
  const done = (ok, ans, skipped) => {
    const secs = Math.round((Date.now() - t0) / 1000);
    T.items.push({ k, d, ok: !!ok, skipped: !!skipped, secs, q: q.q.slice(0, 140), a: String(ans || "").slice(0, 40), r: q.type === "mc" ? q.c[q.a] : answerText(q) });
    if (!skipped) { const m = P.mastery[q.key] = P.mastery[q.key] || []; m.push(ok ? 1 : 0); if (m.length > 12) m.shift(); P.stats.q++; if (ok) P.stats.ok++; }
    if (ok && T.stage === 1) T.stage = 2; else { T.idx++; T.stage = 1; }
    save(); SFX[ok ? "loot" : "miss"](); trialStep();
  };
  if (q.type === "mc") app.querySelectorAll("[data-c]").forEach(b => b.onclick = () => done(+b.dataset.c === q.a, q.c[+b.dataset.c]));
  else { const go = () => { const v = $("#ans").value, u = $("#unit") ? $("#unit").value : q.unit; if (!v.trim()) return $("#ans").focus(); done(check(q, v, u).ok, v + (u ? " " + u : "")); }; $("#sub").onclick = go; $("#ans").onkeydown = e => { if (e.key === "Enter") go(); }; setTimeout(() => $("#ans") && $("#ans").focus(), 50); }
  $("#skip").onclick = () => done(false, "not learned yet", true);
  $("#pause").onclick = () => { save(); app.innerHTML = `<div class="panel center"><h2>⏸ Trial paused</h2><p>Your place is saved. Come back any time to finish.</p><button class="btn go" id="r">Continue now</button></div>`; $("#r").onclick = trialStep; };
}
function trialDone() {
  const T = P.trial, skills = {};
  TRIAL.forEach(([k, name]) => {
    const it = T.items.filter(i => i.k === k), first = it[0], second = it[1];
    const level = !first || first.skipped || !first.ok ? 1 : second && second.ok ? 3 : 2;
    skills[k] = { name, level, taught: !(first && first.skipped), first: first ? first.ok : false, second: second ? second.ok : null };
  });
  const answered = T.items.filter(i => !i.skipped), pct = answered.length ? Math.round(answered.filter(i => i.ok).length / answered.length * 100) : 0;
  const score = Math.round(TRIAL.reduce((a, [k]) => a + (skills[k].level - 1), 0) / (TRIAL.length * 2) * 100);
  const B = { date: today(), skills, items: T.items, pct, score, secs: T.items.reduce((a, i) => a + i.secs, 0) };
  const prev = P.baseline;
  P.baselines = (P.baselines || []).concat(B).slice(-10);
  if (!prev || !T.retest) P.baseline = B; // the first trial stays the baseline; re-tests are kept as history to compare
  P.lvl = P.lvl || {};
  TRIAL.forEach(([k]) => fanOut(k).forEach(kk => { if (!T.retest || !P.lvl[kk]) P.lvl[kk] = skills[k].level; else P.lvl[kk] = Math.max(P.lvl[kk], skills[k].level); }));
  P.trial = null; P.retest = false;
  // reward effort, not score
  const h = H(), it = makeItem(4, 1); h.bag.push(it); h.gold += 60; gainXp(80); save(); SFX.legend();
  const areaRows = TRIAL_AREAS.map(([n, a, b]) => { const ks = TRIAL.slice(a, b), avg = ks.reduce((s, [k]) => s + skills[k].level, 0) / ks.length; return `<div class="mrow ${avg >= 2.6 ? "m3" : avg >= 1.8 ? "m2" : ks.some(([k]) => skills[k].taught) ? "m1" : "m0"}"><span class="mname">${n}</span><span class="mbar"><i style="width:${(avg - 1) / 2 * 100}%"></i></span><span class="mpct">Lv ${avg.toFixed(1)}</span><span></span></div>`; }).join("");
  const strong = TRIAL.filter(([k]) => skills[k].level === 3).map(([, n]) => n), work = TRIAL.filter(([k]) => skills[k].taught && skills[k].level === 1).map(([, n]) => n), notYet = TRIAL.filter(([k]) => !skills[k].taught).map(([, n]) => n);
  app.innerHTML = `<div class="title"><div class="logo">📜 Trial complete!</div></div><div class="panel center"><div class="bossport" style="font-size:80px">🧙</div>
    <p>“Well done, ${esc(h.name)}. Now I know where your journey begins. Every topic has its own level from 1 to 3, and the dungeons will match it. Get better and the questions get harder with you.”</p>
    <p><b>${pct}%</b> correct on the questions you answered · physics level score <b>${score}</b> / 100${prev && T.retest ? ` (first baseline: ${prev.score})` : ""}</p></div>
    <div class="panel"><h2>Your starting levels</h2>${areaRows}
    ${strong.length ? `<p>💪 <b>Strong:</b> ${strong.map(esc).join(", ")}</p>` : ""}${work.length ? `<p>🎯 <b>The Sage will train you on:</b> ${work.map(esc).join(", ")}</p>` : ""}${notYet.length ? `<p>🌱 <b>Not learned yet:</b> ${notYet.map(esc).join(", ")}. No problem; you'll learn them in the Realm.</p>` : ""}
    <p class="hint">Reward for finishing: +80 XP, 🪙 60 and a magic item (in your bag).</p><div class="row c"><button class="btn go" id="go">Enter Haven →</button></div></div>`;
  $("#go").onclick = town;
}
const baseLv = k => { const B = P.baseline; if (!B) return null; const s = B.skills[k] || (/^g:(speed|dist|time)$/.test(k) ? B.skills["g:vdt"] : null); return s ? s.level : null; };
const needsTrial = () => H() && (!P.baseline || P.retest || P.trial);

// ---------- screens ----------
const top = (title, back) => `<div class="hdr">${back ? `<button class="btn ghost" id="back">← ${back}</button>` : ""}<h1>${title}</h1><span class="sp"></span>${H() ? `<span class="gold">🪙 ${H().gold}</span>` : ""}<button class="btn ghost sm" id="snd" title="Sound">${P.settings.sound ? "🔊" : "🔇"}</button></div>`;
const wire = (back) => { const b = $("#back"); if (b) b.onclick = back || town; const s = $("#snd"); if (s) s.onclick = () => { P.settings.sound = !P.settings.sound; save(); s.textContent = P.settings.sound ? "🔊" : "🔇"; }; };
const bar = (v, max, cls, label) => `<div class="bar ${cls}"><i style="width:${clamp(v / max * 100, 0, 100)}%"></i><span>${label || `${Math.max(0, Math.round(v))} / ${max}`}</span></div>`;

function create() {
  app.innerHTML = `<div class="title"><div class="logo">⚔️ Realm of Forces</div><div class="sub">力之境 · a physics dungeon crawl where knowledge is your weapon</div></div>
   <div class="panel"><h2>Choose your hero</h2><div class="classes">${Object.entries(D.classes).map(([id, c]) => `<button class="cls" data-c="${id}"><div class="big">${window.QA ? QA.sprite(id, 72) : c.icon}</div><b>${c.name}</b> <span class="zh">${c.zh}</span><p>${c.blurb}</p><p class="skl">${c.skill.icon} ${c.skill.name}: ${c.skill.desc}</p></button>`).join("")}</div>
   <label class="nm">Hero name <input id="hname" maxlength="16" value="${esc(KID.charAt(0).toUpperCase() + KID.slice(1))}"></label>
   <p class="hint">How it works: every Strike is a question, and every right answer is one blow. Right answers in a row help you block. After a miss you get a clue and a second try. Bosses are mastery tests: 3 misses and you're out.</p></div>`;
  app.querySelectorAll("[data-c]").forEach(b => b.onclick = () => {
    P.hero = { cls: b.dataset.c, name: ($("#hname").value || "Hero").slice(0, 16), lvl: 1, xp: 0, gold: 40, sp: 0, skills: { might: 0, vit: 0, focus: 0, insight: 0, mastery: 0 }, equip: { weapon: null, helm: null, armor: null, boots: null, amulet: null, ring: null }, bag: [], potions: 3 };
    P.hero.equip.weapon = makeItem(1, 0, "weapon"); save(); trialIntro();
  });
}

function town() {
  window.scrollTo(0, 0);
  if (!H()) return create();
  if (needsTrial() && !PARENT) return trialIntro(P.retest);
  if (!P.deep.intro && !PARENT && actState("a5").cleared) return sealBreaks();
  RUN = null;
  app.innerHTML = `<div id="world"></div>
   <div class="qbar"><button class="btn ghost sm" data-go="portal">🌀 Waypoints</button><button class="btn ghost sm" data-go="gear">🎒 Gear (${H().bag.length})</button><button class="btn ghost sm" data-go="skills">✨ Skills${H().sp ? ` <em>+${H().sp}</em>` : ""}</button><button class="btn ghost sm" data-go="shop">⚖️ Merchant</button><button class="btn ghost sm" data-go="codex">📖 Codex</button></div>
   ${PARENT ? parentHtml() : ""}`;
  const go = id => ({ portal: waypoints, gear, skills, shop, codex })[id]();
  if (window.QW) QW.mount({ host: $("#world"), map: QW.genTown(), cls: H().cls, hud: townHud, onNPC: go });
  wireHud();
  app.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go));
  wireParent();
}
const heroChip = () => { const h = H(), c = CLS(); return `<div class="qh-hero"><span class="qh-port">${window.QA ? QA.sprite(h.cls, 40) : c.icon}</span><div><b>${esc(h.name)}</b> <small>Lv ${h.lvl} ${c.name}</small>${bar(h.xp, xpNeed(h.lvl), "xp", `XP ${h.xp}/${xpNeed(h.lvl)}`)}</div></div>`; };
const townHud = () => `${heroChip()}<span class="sp"></span><span class="qh-pill">🪙 ${H().gold}</span><span class="qh-pill">🧪 ${H().potions}</span>${P.settings.limit ? `<span class="qh-pill">⏳ ${Math.floor(P.daily.secs / 60)}/${P.settings.limit} min</span>` : ""}<button class="btn ghost sm" id="snd">${P.settings.sound ? "🔊" : "🔇"}</button>`;
function wireHud() { const s = $("#snd"); if (s) s.onclick = () => { P.settings.sound = !P.settings.sound; save(); s.textContent = P.settings.sound ? "🔊" : "🔇"; }; }

// 🔓 shown once, the first time he opens the game after beating all five old bosses
function sealBreaks() {
  window.scrollTo(0, 0);
  app.innerHTML = `<div class="title"><div class="logo">🔓 The Seal Breaks</div><div class="sub">封印破碎 · five bosses down, and something woke up below</div></div>
   <div class="panel center"><div class="bossport" style="font-size:96px">🌋</div>
   <p>“So, ${esc(H().name)}. You cleared all five lands, and you said it was too easy. You were right: your gear did half the work. Below the Seal it won't.”</p>
   <ul style="text-align:left;max-width:600px;margin:10px auto">
    <li>🗺️ <b>Six new regions</b> with new monsters and six new bosses, then the <b>Endless Rift</b>, which never runs out.</li>
    <li>🧩 <b>Problems with 2 to 4 steps:</b> graphs, force diagrams, tables, and worked solutions with a hidden mistake.</li>
    <li>⚔️ <b>Every right answer is one blow.</b> Gear keeps you alive, but only answers win.</li>
    <li>👑 <b>A boss throws you out at your 3rd miss.</b> The ideas you missed leave cracks. Mend them with new problems before you go back in.</li>
    <li>🐢 <b>Being fast gives nothing now.</b> Right answers in a row help you block. Get your paper and pencil.</li>
    <li>🔁 <b>No answers are shown after a miss.</b> You get a clue about what went wrong and a second try.</li></ul>
   <p class="hint">You keep your hero, level, gear, gold and everything you've beaten.</p>
   <div class="row c"><button class="btn go" id="go">I'm ready →</button></div></div>`;
  $("#go").onclick = () => { P.deep.intro = true; P.deep.since = today(); save(); SFX.legend(); town(); };
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
const actOpen = a => a.side || a.n === 1 || actState(D.acts[a.n - 2].id).cleared;
function waypoints() {
  window.scrollTo(0, 0);
  const acts = D.acts;
  const card = a => { const st = actState(a.id), ok = actOpen(a), cr = cracksOf(a.id).length; return `<button class="act ${ok ? "" : "locked"}" data-a="${a.id}" style="--bg:${a.bg}"${ok ? "" : " disabled"}>
     <div class="aname">${a.side ? "📐" : "Act " + ROMAN[a.n - 1]} · ${esc(a.name)} <span class="zh">${a.zh}</span></div><div class="ablurb">${esc(a.blurb)}</div>
     <div class="aprog">${ok ? `${st.cleared ? `👑 Boss defeated (best ${st.bossBest}%)` : `Floor ${st.max} / 5`}${cr ? ` · 🩹 ${cr} crack${cr > 1 ? "s" : ""} to mend` : ""}` : "🔒 Defeat the previous act's boss"}</div>
     <div class="amobs">${a.mobs.map(m => m[0]).join(" ")} … ${a.boss[0]}</div></button>`; };
  const rift = actState("a6").cleared, old = acts.filter(a => !a.deep), deep = acts.filter(a => a.deep), first = actState("a5").cleared;
  const deepHtml = `<h2>🔓 Beyond the Seal</h2><div class="acts">${deep.map(card).join("")}
     <button class="act ${rift ? "" : "locked"}" id="rift" style="--bg:#2b1140"${rift ? "" : " disabled"}><div class="aname">🕳️ The Endless Rift <span class="zh">无尽裂隙</span></div><div class="ablurb">Problems from every region you have opened. It gets harder the deeper you go. How deep can you get on one life?</div><div class="aprog">${rift ? `Best depth: ${P.deep.rift.best}` : `🔒 Defeat ${esc(deep[0].boss[1])} first`}</div></button></div>`;
  const oldHtml = `<h2>The first five lands</h2><div class="acts">${old.map(card).join("")}</div>`;
  app.innerHTML = top("🌀 Waypoints", "Haven") + (first ? deepHtml + oldHtml : oldHtml + deepHtml);
  if ($("#rift")) $("#rift").onclick = startRift;
  wire();
  app.querySelectorAll("[data-a]").forEach(b => b.onclick = () => floorPick(D.acts.find(a => a.id === b.dataset.a)));
}

function floorPick(act) {
  if (overLimit()) return rest();
  const st = actState(act.id);
  app.innerHTML = top(`${act.side ? "📐" : "Act " + ROMAN[act.n - 1]} · ${esc(act.name)}`, "Waypoints") + `<div class="panel"><p>${esc(act.blurb)} Choose a floor. Floor 5 holds the boss: <b>${act.boss[0]} ${esc(act.boss[1])}</b>.</p>
    <div class="floors">${[1, 2, 3, 4, 5].map(f => `<button class="floor ${f === 5 ? "bossf" : ""}" data-f="${f}"${f <= st.max ? "" : " disabled"}>${f === 5 ? act.boss[0] : "🕯️"}<b>Floor ${f}</b><small>${f === 5 ? (st.cleared ? "Boss (rematch)" : "BOSS") : f < st.max ? "cleared" : f === st.max ? "next" : "locked"}</small></button>`).join("")}</div></div>`;
  wire(waypoints);
  app.querySelectorAll("[data-f]").forEach(b => b.onclick = () => startRun(act, +b.dataset.f));
}

// ---------- a run: walk a generated floor; defeat 2 monsters to open the stairs (floor 5 = the boss lair) ----------
let RUN = null;
function startRun(act, floor) {
  const s = stats();
  RUN = { act, floor, step: 0, hp: s.hp, mp: s.mp, buff: 1, loot: [], gold: 0 };
  RUN.map = window.QW ? QW.genFloor(act, floor) : null;
  dungeon();
}
const riftAct = () => { const A = D.acts.filter(a => a.deep && actOpen(a)); return { id: "rift", n: 6, deep: true, rift: true, name: "The Endless Rift", zh: "无尽裂隙", bg: "#2b1140", blurb: "Everything at once.", skills: [...new Set(A.flatMap(a => a.skills))], mobs: A.flatMap(a => a.mobs), elite: A.flatMap(a => a.elite), boss: A[A.length - 1].boss }; };
function startRift() {
  if (overLimit()) return rest();
  const s = stats(); RUN = { act: riftAct(), floor: 1, step: 0, hp: s.hp, mp: s.mp, buff: 1, loot: [], gold: 0, map: null, rift: true, depth: 1 }; P.deep.rift.runs++; save();
  fight("fight");
}
function riftNext() { if (overLimit()) return rest(); RUN.depth++; RUN.floor = 1 + (RUN.depth - 1) % 4; RUN.act.n = 6 + Math.min(6, Math.floor(RUN.depth / 3)); fight(RUN.depth % 5 === 0 ? "elite" : "fight"); }
const doors = () => RUN.rift ? riftNext() : dungeon();
const runBar = () => { const s = stats(); return `<div class="runbar">${bar(RUN.hp, s.hp, "hp")}${bar(RUN.mp, s.mp, "mp")}<span>🧪 ${H().potions}</span>${RUN.buff > 1 ? "<span>🔥 Blessed</span>" : ""}<span>💰 ${RUN.gold}</span><span>🎁 ${RUN.loot.length}</span></div>`; };
const dungeonHud = () => { const s = stats(), m = RUN.map, left = Math.max(0, m.need - m.kills);
  return `${heroChip()}<div class="qh-bars">${bar(RUN.hp, s.hp, "hp")}${bar(RUN.mp, s.mp, "mp")}</div><span class="sp"></span>
    <span class="qh-pill">${RUN.act.side ? "📐" : "Act " + ROMAN[RUN.act.n - 1]} · F${RUN.floor}</span>${RUN.floor < 5 ? `<span class="qh-pill">${left ? `🔒 ${left} to open stairs` : "🪜 Stairs open"}</span>` : ""}${RUN.buff > 1 ? `<span class="qh-pill">🔥 Blessed</span>` : ""}
    <span class="qh-pill">💰 ${RUN.gold} · 🎁 ${RUN.loot.length}</span><button class="btn ghost sm" id="hpot"${H().potions && RUN.hp < s.hp ? "" : " disabled"}>🧪 ${H().potions}</button><button class="btn ghost sm" id="hport">🌀 Town</button><button class="btn ghost sm" id="snd">${P.settings.sound ? "🔊" : "🔇"}</button>`; };
function refreshHud() { if (!window.QW) return; QW.hud(dungeonHud()); wireHud();
  const hp = $("#hpot"); if (hp) hp.onclick = () => { const s = stats(); H().potions--; RUN.hp = Math.min(s.hp, RUN.hp + s.hp * .5); SFX.heal(); save(); QW.toast("🧪 You feel much better."); refreshHud(); };
  const pt = $("#hport"); if (pt) pt.onclick = () => endRun(false); }
function dungeon() {
  if (overLimit()) return rest();
  if (!window.QW || !RUN.map) return RUN.floor === 5 ? bossIntro() : fight("fight");
  window.scrollTo(0, 0);
  app.innerHTML = `<div id="world"></div>`;
  QW.mount({ host: $("#world"), map: RUN.map, act: RUN.act, cls: H().cls, hud: dungeonHud,
    onEncounter: e => { RUN.cur = e; if (e.t === "boss") bossIntro(); else fight(e.elite ? "elite" : "fight"); },
    onChest: chest, onShrine: shrine, onStairs: stairs });
  refreshHud();
  if (!RUN.greeted) { RUN.greeted = true; QW.toast(RUN.floor === 5 ? `👑 The lair of ${RUN.act.boss[1]}…` : `🕯️ ${RUN.act.name}, floor ${RUN.floor}. Defeat ${RUN.map.need} monsters to open the stairs.`); }
}
function chest() {
  if (RUN.act.deep) return runeChest();
  openChest();
}
// 🔐 beyond the Seal a chest is locked by a worked solution with a hidden mistake: one try, and it says nothing about the right line
function runeChest() {
  const act = RUN.act, kinds = act.skills.flatMap(k => XD.SK[k].kinds.filter(x => /^fix/.test(x.t)).map(x => [k, x.t])); const own = kinds.length ? kinds : XD.skills.flatMap(k => XD.SK[k].kinds.filter(x => /^fix/.test(x.t)).map(x => [k, x.t]));
  const [k, t] = pick(own), q = draw1("x:" + k, "normal", 0, t); if (!q) return openChest(); markSeen(q); save();
  const t0 = Date.now(); let open = false; F = { kind: "chest" };
  QW.popup(`<h2>🔐 A rune-locked chest</h2><div class="qcard" style="text-align:left"><div class="qq" style="font-size:16px">${esc(q.stem)}</div>${linesHtml(q)}<div class="hint2">${esc(q.ask)} You have one try.</div><div class="wait"><i id="wt"></i></div><div class="mc inrow">${q.c.map((c, j) => `<button data-c="${j}" disabled>${esc(c)}</button>`).join("")}</div></div><div class="row c"><button class="btn ghost sm" id="leave">Leave it (the chest is lost)</button></div>`, (el, close) => {
    openAfter(el, 10, () => { open = true; el.querySelectorAll("[data-c]").forEach(b => b.disabled = false); });
    el.querySelector("#leave").onclick = () => { F = null; close(); refreshHud(); };
    el.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { if (!open) return; const ok = +b.dataset.c === q.a; record(q, ok, Math.round((Date.now() - t0) / 1000), q.c[+b.dataset.c]); if (ok) mend(q); F = null; save(); close();
      if (ok) return openChest(esc(q.why)); SFX.miss(); const g = ri(3, 8) * act.n; RUN.gold += g;
      QW.popup(`<h2>🔒 The lock snaps shut</h2><p>That isn't the line. Only 🪙 ${g} fell out through a gap.</p><p class="hint">Next time: solve it yourself first, then check the lines one by one from the top.</p><div class="row c"><button class="btn go" id="pc">OK →</button></div>`, (e2, c2) => { e2.querySelector("#pc").onclick = () => { c2(); refreshHud(); }; }); });
  });
}
const linesHtml = q => `<ol class="wlines">${q.lines.map((l, i) => `<li><b>Line ${i + 1}</b> ${esc(l)}</li>`).join("")}</ol>`;
// answers open after a short reading time that only runs while the page is on screen
function openAfter(root, secs, done, keep = {}) { // keep.left: time still to wait when the card is drawn again
  const bar = root.querySelector("#wt"), all = secs * 1000; let left = keep.left ?? all, last = Date.now();
  const iv = setInterval(() => { if (!root.isConnected || !bar.isConnected) return clearInterval(iv); const n = Date.now(); if (document.visibilityState === "visible") left -= Math.min(1000, n - last); keep.left = left; last = n; bar.style.width = Math.max(0, left / all * 100) + "%"; if (left <= 0) { clearInterval(iv); bar.parentElement.classList.add("off"); done(); } }, 200);
}
function openChest(note) {
  const ilvl = ilvlNow(), it = makeItem(ilvl, rollRarity([45, 40, 13, 2])), g = ri(10, 25) * (RUN.act.side ? 2 : RUN.act.n);
  RUN.loot.push(it); RUN.gold += g; it.rarity === 3 ? SFX.legend() : SFX.loot();
  QW.popup(`<h2>🧰 Treasure!</h2>${note ? `<p>✅ ${note}</p>` : ""}<p>You pry the chest open: <b>🪙 ${g} gold</b> and…</p><div class="beam r${it.rarity}">${itemHtml(it, true)}</div><div class="row c"><button class="btn go" id="pc">Take it →</button></div>`, (el, close) => { el.querySelector("#pc").onclick = () => { close(); refreshHud(); }; });
}
function shrine(e) {
  const s = stats();
  QW.popup(`<h2>⛲ Shrine</h2><p>An old shrine glows softly. Choose one blessing:</p><div class="doors"><button class="door" id="heal"><div class="big">❤️</div><b>Restore</b><small>Full health and mana</small></button><button class="door" id="pow"><div class="big">🔥</div><b>Empower</b><small>+30% damage for this floor</small></button></div>`, (el, close) => {
    el.querySelector("#heal").onclick = () => { RUN.hp = s.hp; RUN.mp = s.mp; SFX.heal(); e.used = true; close(); refreshHud(); };
    el.querySelector("#pow").onclick = () => { RUN.buff = 1.3; SFX.crit(); e.used = true; close(); refreshHud(); }; });
}
function stairs() {
  const { act, floor } = RUN, st = actState(act.id);
  if (floor >= st.max) st.max = Math.min(5, floor + 1);
  save();
  QW.popup(`<h2>🪜 Floor ${floor} cleared!</h2><p>${floor + 1 === 5 ? `Below lies the lair of <b>${act.boss[0]} ${esc(act.boss[1])}</b>.` : `Floor ${floor + 1} awaits.`}</p><div class="row c"><button class="btn go" id="down">Descend →</button><button class="btn ghost" id="stay">Keep exploring</button><button class="btn ghost" id="tp">🌀 Town</button></div>`, (el, close) => {
    el.querySelector("#down").onclick = () => { close(); RUN.floor++; RUN.buff = 1; RUN.greeted = false; RUN.hp = Math.min(stats().hp, RUN.hp + stats().hp * .3); RUN.map = QW.genFloor(act, RUN.floor); dungeon(); };
    el.querySelector("#stay").onclick = close; el.querySelector("#tp").onclick = () => { close(); endRun(false); }; });
}
const ilvlNow = () => RUN.act.deep ? 26 + (RUN.act.n - 5) * 2 + Math.ceil(RUN.floor / 2) : (RUN.act.side ? 4 : (RUN.act.n - 1) * 5) + RUN.floor + 1; // new gear is a little better each region, never enough to replace answers
function endRun(died) {
  const h = H(); let lost = 0;
  if (died) { lost = Math.floor(h.gold * .1); h.gold -= lost; P.stats.deaths++; }
  h.gold += RUN.gold; const got = RUN.loot.slice();
  got.forEach(it => { if (h.bag.length < 24) h.bag.push(it); else h.gold += sellPrice(it); });
  save();
  app.innerHTML = top(died ? "💀 You have fallen" : "🌀 Back in Haven") + `<div class="panel center">${died ? `<p>The healer pulls you back to town. You dropped 🪙 ${lost} gold, but kept everything you found.</p><p class="hint">Tip: wrong answers let enemies hit you hard. Read the clue after a miss: the same idea comes back with new numbers.</p>` : `<p>You return safely.</p>`}
    ${RUN.rift ? `<p>🕳️ You fell or left at depth <b>${RUN.depth}</b>. Best depth cleared: <b>${P.deep.rift.best}</b>.</p>` : ""}<p>Brought home: 🪙 ${RUN.gold} gold${got.length ? ` and ${got.length} item${got.length > 1 ? "s" : ""}` : ""}.</p>${got.map(it => itemHtml(it, true)).join("")}<button class="btn go" id="ok">To town</button></div>`;
  wire(); RUN = null; $("#ok").onclick = town;
}

// ---------- combat ----------
let F = null, CURQ = null;
function fight(kind, opts = {}) {
  const act = RUN.act, s = stats(), floor = RUN.floor;
  const boss = kind === "boss", elite = kind === "elite", train = kind === "train";
  const [icon, name] = boss ? act.boss : train ? ["🎯", "Training Dummy"] : pick(elite ? act.elite : act.mobs);
  // Every right answer is one blow, whatever the gear (Dec 28: his gear had cut an 8-question boss to 5 or 6).
  const deep = !!act.deep, hits = boss ? (act.final ? 12 : deep ? 10 : 8) : elite ? (deep ? 3 : 4) : train ? 999 : floor <= 2 ? 2 : 3;
  const hp = Math.round(s.dmg * RUN.buff * hits);
  const atk = train ? 0 : (10 * (act.n || 1) + 2) * (1 + .06 * floor) * (boss ? 1.5 : elite ? 1.25 : 1); // set by the region, not by his health, so better armor and health still help
  F = { kind, icon, name, hp, max: hp, hits, atk, deep, stun: false, turn: 0, clarity: boss ? 0 : s.clarity, level: floor <= 2 ? 1 : floor <= 4 ? 2 : 3, purpose: train ? (opts.mend ? "mend:" + act.id : "train:" + opts.key) : boss ? "boss" : elite ? "hard" : "normal", log: [], qs: 0, right: 0, miss: 0, run: 0, pots: 0, missed: [] };
  if (boss) { const b = P.deep.boss[act.id] = P.deep.boss[act.id] || { tries: 0 }; b.tries++; save(); }
  if (train) { F.hp = F.max = 9999; F.trainLeft = opts.mend ? Math.min(12, cracksOf(act.id).length * 2) : deep ? 6 : 10; F.mend = !!opts.mend; }
  combatView(boss ? `${icon} ${name} rises! ${act.boss[2]}` : RUN.rift ? `🕳️ Depth ${RUN.depth}: a ${name} crawls out of the dark!` : `A ${name} blocks your path!`);
}
function combatView(msg) {
  if (msg) F.log.unshift(msg); F.log = F.log.slice(0, 4);
  const s = stats(), c = CLS();
  app.innerHTML = top(F.kind === "boss" ? "👑 Boss battle" : F.kind === "train" ? (F.mend ? "🩹 Mending cracks" : "🎯 Training") : RUN.rift ? `🕳️ The Rift · depth ${RUN.depth}` : "⚔️ Battle") + `
   <div class="arena" style="--bg:${RUN.act.bg}">
    <div class="foe ${F.kind}"><div class="fport" id="foe">${F.icon}</div><div class="fname">${esc(F.name)}${F.kind === "elite" ? " <em>Elite</em>" : ""}</div>${F.kind === "train" ? `<div class="hint">${F.mend ? `Cracks left: ${cracksOf(RUN.act.id).length} · ` : ""}Questions left: ${F.trainLeft}</div>` : bar(F.hp, F.max, "fhp", `${Math.ceil(F.hp / F.max * F.hits * 2 - .01) / 2} blow${F.hp / F.max * F.hits > 1.01 ? "s" : ""} to go`)}${F.kind === "boss" ? `<div class="hearts" title="The boss drives you out at the 3rd miss">${[0, 1, 2].map(i => i < F.miss ? "🖤" : "❤️").join("")}</div>` : ""}${F.stun ? `<div class="stun">💫 Stunned</div>` : ""}</div>
    <div class="clog">${F.log.map((l, i) => `<div style="opacity:${1 - i * .22}">${l}</div>`).join("")}</div>
    <div class="me"><div class="mport" id="me">${c.icon}</div><div class="mbars">${bar(RUN.hp, s.hp, "hp")}${bar(RUN.mp, s.mp, "mp")}</div></div>
   </div>
   <div class="actions" id="acts">
    <button class="abtn" data-x="strike">⚔️<b>Strike</b><small>Answer a question</small></button>
    <button class="abtn" data-x="skill"${RUN.mp < s.skillCost ? " disabled" : ""}>${c.skill.icon}<b>${c.skill.name}</b><small>${s.skillCost} mana · harder question</small></button>
    <button class="abtn" data-x="potion"${H().potions && RUN.hp < s.hp && !(F.deep && F.pots) ? "" : " disabled"}>🧪<b>Potion</b><small>${H().potions} left · heal 50%${F.deep ? " · 1 a fight" : ""}</small></button>
    <button class="abtn" data-x="flee">🏃<b>${F.kind === "train" ? "Stop" : "Flee"}</b><small>${F.kind === "train" ? "Back to the Codex" : "Portal to town"}</small></button>
   </div><div id="qbox"></div>`;
  wire(() => {}); if ($("#back")) $("#back").remove();
  app.querySelectorAll("[data-x]").forEach(b => b.onclick = () => act(b.dataset.x));
  if (window.QA) QA.mount(F, H().cls);
  if (window.QW) QW.arenaFX($(".arena"), RUN.act.id);
}
function act(x) {
  const s = stats(), c = CLS();
  if (x === "potion") { H().potions--; F.pots++; RUN.hp = Math.min(s.hp, RUN.hp + s.hp * .5); SFX.heal(); save(); if (window.QA) QA.later(() => QA.heal()); return enemyTurn("🧪 You drink a potion and feel much better."); }
  if (x === "flee") { if (F.kind === "train") { RUN = null; return codex(); } return endRun(false); }
  const skill = x === "skill", train = F.kind === "train";
  const q = makeQ(RUN.act, F.level, skill && !train ? (F.purpose === "boss" ? "boss" : "hard") : F.purpose);
  if (!q) return trainDone(true); // training only: this skill has no question he hasn't met
  if (skill) RUN.mp -= s.skillCost;
  if (q.deep) P.deep.open = { t: q.t, act: RUN.act.rift ? homeAct(q.key.slice(2)) : RUN.act.id, boss: F.kind === "boss", second: false };
  save(); // the question counts as met from here on, also if he leaves
  const sk = q.deep && q.key.slice(2), low = q.deep && skillLvl(q.key) === 1 && (P.mastery[q.key] || []).slice(-4).length === 4 && (P.mastery[q.key] || []).slice(-4).reduce((a, b) => a + b, 0) <= 1;
  if (sk && F.kind !== "boss" && (!P.deep.taught[sk] || (low && !(F.scroll || {})[sk]))) { (F.scroll = F.scroll || {})[sk] = 1; return scroll(sk, () => ask(q, skill)); }
  ask(q, skill);
}
// 📜 the idea behind a new skill, before its first problem (and again when he is stuck on it)
function scroll(sk, next) {
  const S = XD.SK[sk]; $("#acts").style.display = "none";
  $("#qbox").innerHTML = `<div class="qcard"><div class="qhead"><span>📜 Sage's scroll</span><span class="qskill">${esc(S.name)}</span></div><div class="qq">${esc(S.big)}</div><div class="steps">${S.how.map((h, i) => `<div>${i + 1}. ${esc(h)}</div>`).join("")}</div><div class="wait"><i id="wt"></i></div><div class="row c"><button class="btn go" id="rd" disabled>I've read it →</button></div></div>`;
  openAfter($("#qbox"), 8, () => { const b = $("#rd"); if (b) b.disabled = false; });
  $("#rd").onclick = () => { P.deep.taught[sk] = today(); save(); next(); };
}
const crackAt = (t, act) => { if (P.deep.cracks.some(c => c.t === t && c.act === act)) return true; if (cracksOf(act).length >= 6) return false; P.deep.cracks.push({ t, act, d: today() }); return true; };
const addCrack = q => q.deep && crackAt(q.t, RUN.act.rift ? homeAct(q.key.slice(2)) : RUN.act.id);
// a page closed on an open problem: in a boss fight, or after a first miss, the idea stays open as a crack; otherwise parents see how often it happened
function leftOpen() { const o = P.deep.open; if (!o) return; P.deep.open = null; if (o.boss || o.second) crackAt(o.t, o.act); else P.deep.left = (P.deep.left || 0) + 1; save(); }
const mend = q => { if (!q.deep) return false; const n = P.deep.cracks.length; P.deep.cracks = P.deep.cracks.filter(c => c.t !== q.t); return P.deep.cracks.length < n; };
const WAIT = q => q.type === "mc" ? 10 : q.deep ? 10 : 5; // seconds of reading before he can answer
function ask(q, skill) {
  $("#acts").style.display = "none";
  const s = stats(), box = $("#qbox"), t0 = Date.now(), boss = F.kind === "boss", train = F.kind === "train";
  let second = false, clar = 0, bad = null, opened = false, entry = null; const wait = {}; CURQ = q;
  const draw = () => {
    const mending = q.deep && P.deep.cracks.some(c => c.t === q.t);
    box.innerHTML = `<div class="qcard"><div class="qhead"><span>${second ? "🔁 Second try" : skill ? CLS().skill.icon + " " + CLS().skill.name : "⚔️ Strike"}${mending ? " · 🩹 mends a crack" : ""}</span><span class="qskill">${esc(skillName(q.key))}${q.deep ? " " + "◆".repeat(q.lv) + "◇".repeat(3 - q.lv) : ""}</span></div>
      <div class="qq">${esc(q.err ? q.stem : q.q)}</div>${q.err ? linesHtml(q) + `<div class="hint2">${esc(q.ask)}</div>` : ""}${q.fig || ""}
      <div class="wait${opened ? " off" : ""}"><i id="wt"></i><span>Read it, then plan on paper</span></div>
      ${q.type === "mc" ? `<div class="mc">${q.c.map((c, j) => `<button data-c="${j}"${opened && j !== bad && !(q.kill || []).includes(j) ? "" : " disabled"}${j === bad || (q.kill || []).includes(j) ? " class='gone'" : ""}>${q.err ? "" : `<b>${"ABCDEF"[j]}</b> `}${esc(c)}</button>`).join("")}</div>`
        : `<div class="numrow"><input id="ans" inputmode="${q.t === "graph:vtslope" ? "text" : "decimal"}" autocomplete="off" placeholder="${q.kind === "frac" ? "e.g. 7/12 or 3" : "your answer"}">${q.units && q.units.length > 1 ? `<select id="unit"><option value="">unit…</option>${q.units.map(u => `<option>${esc(u)}</option>`).join("")}</select>` : q.unit ? `<span class="u">${esc(q.unit)}</span>` : ""}<button class="btn go" id="sub"${opened ? "" : " disabled"}>Cast!</button></div>
           <div class="hint">Calculator OK. ${q.units && q.units.length > 1 ? "Pick the unit too. Units matter!" : ""}</div>`}
      ${clar ? `<div class="clar">📜 ${clueLines(q).slice(0, clar).map(esc).join("<br>📜 ")}</div>` : ""}
      <div class="row">${F.clarity > 0 && !second && clar < (q.deep ? clueLines(q).length : 1) ? `<button class="btn ghost sm" id="clar">📜 Scroll of Clarity (${F.clarity})</button>` : ""}</div></div>`;
    if (!opened) openAfter(box, WAIT(q), () => { opened = true; box.querySelectorAll("[data-c]").forEach(b => { if (!b.classList.contains("gone")) b.disabled = false; }); if ($("#sub")) $("#sub").disabled = false; }, wait);
    if (q.type === "mc") box.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { const j = +b.dataset.c; if (!opened || j === bad || (q.kill || []).includes(j)) return; resolve(j === q.a, q.c[j], "", j); });
    else { const go = () => { if (!opened) return; const v = $("#ans").value, u = $("#unit") ? $("#unit").value : q.unit; if (!v.trim()) return $("#ans").focus(); if ($("#unit") && !u) return $("#unit").focus(); const r = check(q, v, u); if (!r.ok && q.deep && XD.same(q, Number(String(v).replace(/,/g, "").replace(/−/g, "-")), u)) r.ok = true; if (r.why === "number") { $("#ans").value = ""; $("#ans").placeholder = "a number, please"; return; } resolve(r.ok, v + (u ? " " + u : ""), r.why, Number(String(v).replace(/,/g, "").replace(/−/g, "-")), u); }; $("#sub").onclick = go; $("#ans").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); if (!e.repeat) go(); } }; setTimeout(() => $("#ans") && $("#ans").focus(), 50); }
    const cb = $("#clar"); if (cb) cb.onclick = () => { F.clarity--; clar++; const keep = $("#ans") && $("#ans").value, ku = $("#unit") && $("#unit").value; if (q.type === "mc" && !q.deep) q.kill = shuffle([0, 1, 2, 3].filter(j => j !== q.a)).slice(0, 1); draw(); if (keep && $("#ans")) $("#ans").value = keep; if (ku && $("#unit")) $("#unit").value = ku; };
  };
  // a right answer is always one blow, a second try half of one. A critical hit always blocks; the special attack also stuns, heals or blocks.
  const strike = done => {
    const s2 = stats(), crit = Math.random() * 100 < s2.crit, blow = second ? .5 : 1;
    const dmg = Math.max(1, Math.round(F.max / F.hits * blow)); F.hp -= F.max / F.hits * blow; if (F.hp < F.max / F.hits * .05) F.hp = 0; (crit ? SFX.crit : SFX.hit)();
    if (window.QA) QA.heroHit({ cls: H().cls, skill, crit, dmg, kill: F.hp <= 0 }); else { floatNum("#foe", dmg, crit); shake("#foe"); }
    let msg = `${crit && !second ? "💥 CRITICAL! " : ""}${second ? "Your second try" : skill ? CLS().skill.name : "Strike"} lands for ${dmg}!`;
    if (skill && !second && H().cls === "vanguard") { F.stun = true; msg += " 💫 Stunned!"; }
    if (skill && !second && H().cls === "arcanist") { const heal = Math.round(s2.hp * .12); RUN.hp = Math.min(s2.hp, RUN.hp + heal); msg += ` (+${heal} HP)`; }
    RUN.mp = Math.min(s2.mp, RUN.mp + 5);
    // Steady: right answers in a row (and Focus, and "Steady" on gear) make a block more likely. Speed doesn't matter.
    const block = !second && (crit || Math.random() * 100 < Math.min(95, 45 + 3 * s2.swift + 10 * Math.min(4, F.run - 1)) || (skill && H().cls === "ranger"));
    done(() => F.hp <= 0 ? victory() : enemyTurn(msg, block, second));
  };
  const resolve = (ok, ans, why, val, unit) => {
    if (!second) {
      entry = record(q, ok, Math.round((Date.now() - t0) / 1000), ans); F.qs++; if (ok) { F.right++; F.run++; } else { F.miss++; F.run = 0; }
      if (train) F.trainLeft--;
    } else { entry.f2 = ok ? 1 : 0; entry.a2 = String(ans).slice(0, 60); P.deep.fix.n++; if (ok) P.deep.fix.good++; }
    const mended = ok && !second && mend(q); let cracked = false; if (!ok && (boss || second)) { cracked = addCrack(q); F.missed.push(q); }
    if (P.deep.open) P.deep.open = !ok && !second && !boss && q.deep ? Object.assign(P.deep.open, { second: true }) : null;
    save();
    if (ok) {
      const go = next => feedback(q, { ok: true, second, mended }, next);
      if (train) return go(trainNext("🎯 Bullseye!"));
      return strike(next => go(next));
    }
    SFX.miss(); if (window.QA && !train) QA.heroMiss(H().cls, skill); else shake("#me");
    const clue = missClue(q, ans, why, val, unit, second), last = second || boss;
    if (!last) return feedback(q, { ok: false, ans, clue, retry: true }, () => { second = true; bad = q.type === "mc" ? val : null; q.kill = q.kill || []; draw(); });
    feedback(q, { ok: false, ans, clue, second, boss, cracked }, train ? trainNext("Not this one. The idea will come back with new numbers.") : boss && F.miss >= 3 ? bossLost : () => enemyTurn(`❌ Your ${skill ? CLS().skill.name : "strike"} misses!`));
  };
  draw();
}
const trainNext = msg => () => (F.trainLeft <= 0 || (F.mend && !cracksOf(RUN.act.id).length)) ? trainDone() : combatView(msg);
// how to think about it, never the answer (Bobby 12/23: learn why, "but not giving out any answer keys")
const clueLines = q => q.deep ? q.plan : q.type === "mc" ? [q.hint || "Read every choice again. Which ones can't be true?"] : [q.steps[0]].filter(x => !String(x).replace(/,/g, "").includes(String(q.kind === "frac" ? q.ans.n + "/" + q.ans.d : q.ans)) || /^(Formula|[A-Z]\w* = [^\d]*$)/.test(x)).concat("Write the formula first, then what you know with its units.").slice(0, 1);
function missClue(q, ans, why, val, unit, second) {
  const own = why === "unit" ? "The number fits, but the unit doesn't. What does the question ask for?" : why === "simplify" ? "Right value, but simplify the fraction all the way." : q.deep && q.type === "num" ? XD.why(q, val, unit === undefined || unit === q.unit) : "";
  const lines = clueLines(q); return { own, lines: second || (F && F.kind === "boss") ? lines : lines.slice(0, own ? 1 : Math.max(1, lines.length - 1)) };
}
// 🧪 the Physics 6 simulations (physics/sims.js) open over the battle for the topic of the question
const SIM_OF = { conv: "measure", speed: "kinematics", dist: "kinematics", time: "kinematics", accel: "kinematics", avgspeed: "kinematics", weight: "forces", netforce: "forces", fma: "forces", work: "energy", ke: "energy", pe: "energy", wave: "waves", period: "waves" };
const simTopic = key => { if (!window.SIMS || !key) return null; const k = key.startsWith("x:") ? (XD.SK[key.slice(2)] || {}).lesson : key.startsWith("g:") ? SIM_OF[key.slice(2)] : key; return window.SIMS[k] ? k : null; };
function openSim(topic) {
  const ov = document.createElement("div"); ov.className = "simov";
  ov.innerHTML = `<div class="simbox"><div class="row" style="justify-content:space-between;align-items:center"><b>🧪 See it move</b><button class="btn ghost sm" data-x>✕ Back to battle</button></div><div id="simq"></div></div>`;
  document.body.appendChild(ov); ov.querySelector("[data-x]").onclick = () => ov.remove(); ov.onclick = e => { if (e.target === ov) ov.remove(); };
  try { window.SIMS[topic](ov.querySelector("#simq")); } catch (e) { ov.remove(); }
}
function feedback(q, r, next) {
  const box = $("#qbox"), topic = simTopic(q.key), lesson = (XD.SK[q.key.slice(2)] || {}).lesson || q.key;
  box.innerHTML = r.ok ? `<div class="qcard good"><div class="verdict">✅ ${r.second ? "Fixed it yourself!" : F.run >= 3 ? `Correct! ${F.run} in a row.` : "Correct!"}</div>${r.mended ? `<div class="clar">🩹 <b>Crack mended.</b> That idea holds now.</div>` : ""}
      ${q.type === "mc" ? `<div class="why">💡 ${esc(q.why)}</div>` : `<div class="steps">${q.steps.map(s => `<div>▸ ${esc(s)}</div>`).join("")}</div>`}
      <div class="row c">${topic ? `<button class="btn ghost" id="seeit">🧪 See it move</button>` : ""}<button class="btn go" id="cont">Continue →</button></div></div>`
    : `<div class="qcard bad"><div class="verdict">❌ Not ${r.second ? "this time" : "yet"}.</div><div class="yours">You said: <b>${esc(r.ans)}</b></div>
      ${r.clue.own ? `<div class="why">🔎 ${esc(r.clue.own)}</div>` : ""}<div class="steps">${r.clue.lines.map(s => `<div>▸ ${esc(s)}</div>`).join("")}</div>
      <p class="hint2">${r.retry ? "Find what went wrong on your paper, then try again. This battle isn't lost." : q.deep ? `Work it out on paper if you like.${r.cracked ? " This idea leaves a crack: it comes back with new numbers until you get one right." : ""}` : `Read the ${esc((LMAP[lesson] || LMAP[SIM_OF[q.key.slice(2)]] || { title: "Physics" }).title)} lesson in the Physics app if you're stuck.`}</p>
      <div class="row c">${topic ? `<button class="btn ghost" id="seeit">🧪 See it move</button>` : ""}<button class="btn go" id="cont">${r.retry ? "Try again" : "Go on"} →</button></div></div>`;
  const b = $("#cont"); b.focus(); b.onclick = next;
  const si = $("#seeit"); if (si) si.onclick = () => openSim(topic);
  if (!r.ok) { b.disabled = true; setTimeout(() => { b.disabled = false; }, 4000); } // a moment to actually read the clue
}
function enemyTurn(msg, dodge, soft) {
  const s = stats();
  if (F.stun) { F.stun = false; return combatView(msg + ` ${F.name} is stunned and can't attack.`); }
  if (dodge) { if (window.QA) QA.later(() => QA.dodge()); return combatView(msg + " You block the counterattack!"); }
  const dmg = Math.max(1, Math.round(F.atk * (1 - s.block) * (F.run > 0 || soft ? .5 : 1) * (.85 + Math.random() * .3))); // a right answer without a block costs half a hit
  RUN.hp -= dmg;
  if (window.QA) QA.later(() => QA.foeHit(dmg, RUN.hp <= 0, () => SFX.hurt()));
  else setTimeout(() => { SFX.hurt(); shake("#me"); floatNum("#me", dmg, false, true); }, 50);
  if (RUN.hp <= 0) { RUN.hp = 0; if (window.QA) { combatView(msg + ` ${F.name} hits you for ${dmg}.`); $("#acts").style.display = "none"; return setTimeout(() => endRun(true), 1700); } return setTimeout(() => endRun(true), 650); }
  combatView(msg + ` ${F.name} hits you for ${dmg}.`);
}
function victory() {
  const h = H(), act = RUN.act, boss = F.kind === "boss", elite = F.kind === "elite", s = stats();
  P.stats.kills++;
  const xp = Math.round((boss ? 120 : elite ? 40 : 18) * (1 + (act.side ? 1 : act.n - 1) * .35 + RUN.floor * .1) * (1 + s.xp / 100));
  const gold = Math.round(ri(6, 14) * (boss ? 8 : elite ? 3 : 1) * (act.side ? 1.5 : act.n) * (1 + s.gold / 100));
  const drops = [];
  const ilvl = ilvlNow();
  if (boss) { drops.push(makeItem(ilvl + 2, rollRarity([0, 0, 70, 30]))); drops.push(makeItem(ilvl + 1, rollRarity([0, 50, 40, 10]))); }
  else if (elite) drops.push(makeItem(ilvl + 1, rollRarity([0, 62, 31, 7])));
  else if (Math.random() < .35) drops.push(makeItem(ilvl, rollRarity([62, 30, 7, 1])));
  if (Math.random() < (boss ? 1 : .12)) h.potions = Math.min(9, h.potions + 1);
  RUN.loot.push(...drops); RUN.gold += gold;
  const lv = gainXp(xp);
  drops.some(d => d.rarity === 3) ? SFX.legend() : drops.length ? SFX.loot() : SFX.hit();
  if (RUN.rift) P.deep.rift.best = Math.max(P.deep.rift.best, RUN.depth);
  let bossHtml = "";
  if (boss) {
    const st = actState(act.id), pct = Math.round(F.right / F.qs * 100), first = !st.cleared;
    if (first && P.deep.boss[act.id]) P.deep.boss[act.id].won = P.deep.boss[act.id].tries;
    st.cleared = true; st.bossWins++; st.bossBest = Math.max(st.bossBest || 0, pct);
    // The regions beyond the Seal (act.deep) never pay points: that needs Bobby's yes.
    // checkpoint: ≥ 80% first-try, all questions fresh, no hints → 30 points once per act (+5 for 100%). Points come only from this.
    P.cp = P.cp || {}; const cpPass = pct >= 80 && !F.stale && !act.deep, firstPass = cpPass && !P.cp[act.id];
    if (cpPass && !P.cp[act.id]) { P.cp[act.id] = { passed: today(), pct }; award(`cp:${act.id}`, 30, `Realm of Forces checkpoint passed: ${act.boss[1]}`, `力之境关卡通过：${act.zh}`); if (pct === 100) award(`cp10:${act.id}`, 5, `Realm of Forces checkpoint perfect: ${act.boss[1]}`, `力之境关卡满分：${act.zh}`); }
    F.cpMsg = act.deep ? `🏆 Region mastered in ${(P.deep.boss[act.id].won || P.deep.boss[act.id].tries)} ${(P.deep.boss[act.id].won || P.deep.boss[act.id].tries) === 1 ? "try" : "tries"}.` : P.cp[act.id] ? (firstPass ? `🏁 Checkpoint passed! +30 points${pct === 100 ? " +5 perfect" : ""}.` : `🏁 Checkpoint already passed on ${P.cp[act.id].passed}.`) : F.stale ? "🏁 Not a checkpoint this time: this act ran out of brand-new boss questions." : `🏁 Checkpoint not passed yet: it needs 80% right with no hints. Train in the Codex and face the boss again (new questions every time).`;
    bossHtml = `<div class="bosswin"><h2>👑 ${esc(act.boss[1])} is defeated!</h2><p><b>${esc(F.cpMsg || "")}</b><br>Mastery check: <b>${F.right} of ${F.qs}</b> answered correctly (${pct}%).${pct >= 80 ? " ⭐ That's mastery-level!" : " Keep training this unit in the Codex."}</p>${first && act.id === "a6" ? `<p>🕳️ The <b>Endless Rift</b> opens too. Look at the waypoints.</p>` : ""}${first && act.final ? `<p>👑 You have beaten everything the Realm had left. The Rift still goes deeper.</p>` : ""}${first && !act.side && D.acts[act.n] ? `<p>🌀 A new waypoint opens: <b>${esc(D.acts[act.n].name)}</b>!</p>` : ""}</div>`;
  }
  save();
  app.innerHTML = top("🏆 Victory!") + runBar() + `<div class="panel center">${bossHtml}<p>${F.icon} ${esc(F.name)} is defeated. +${xp} XP · 🪙 ${gold}</p>${lv ? `<div class="lvup">⬆️ LEVEL UP! You are now level ${h.lvl}. You have ${h.sp} skill point${h.sp > 1 ? "s" : ""}.</div>` : ""}
    ${drops.length ? `<div class="drops">${drops.map(d => `<div class="beam r${d.rarity}">${itemHtml(d, true)}</div>`).join("")}</div>` : `<p class="hint">No item this time.</p>`}
    ${RUN.rift ? `<p>🕳️ Depth ${RUN.depth} cleared${RUN.depth >= P.deep.rift.best ? ": your best so far!" : ` (best ${P.deep.rift.best})`}</p>` : ""}<div class="row c">${boss ? `<button class="btn go" id="home">🌀 Return to Haven</button>` : `<button class="btn go" id="on">${RUN.rift ? "Deeper" : "Onward"} →</button><button class="btn ghost" id="home">🌀 Town</button>`}</div></div>`;
  wire();
  const on = $("#on"); if (on) on.onclick = () => { if (RUN.cur) { RUN.cur.alive = false; RUN.map.kills++; RUN.cur = null; } RUN.hp = Math.min(s.hp, RUN.hp + s.hp * (RUN.rift ? .08 : .15)); doors(); };
  $("#home").onclick = () => endRun(false);
}
function gainXp(x) {
  const h = H(); h.xp += x; let up = false;
  while (h.xp >= xpNeed(h.lvl)) { h.xp -= xpNeed(h.lvl); h.lvl++; h.sp++; up = true; }
  if (up) { SFX.lvl(); if (RUN) RUN.hp = stats().hp; }
  return up;
}
function bossIntro() {
  const act = RUN.act, st = actState(act.id), cr = cracksOf(act.id).length, need = act.final ? 12 : act.deep ? 10 : 8;
  app.innerHTML = top("👑 The boss lair") + runBar() + `<div class="panel center"><div class="bossport">${act.boss[0]}</div><h2>${esc(act.boss[1])}</h2><p><i>${esc(act.boss[2])}</i></p>
    <p>This boss is your <b>mastery test</b> for ${esc(act.blurb.split(".")[0].toLowerCase())}. You need <b>${need} right answers</b>, and at the <b>3rd miss it throws you out</b> (❤️❤️❤️). No scrolls, no second tries, and only questions you have never met.</p>
    ${cr ? `<p class="crk">🩹 <b>${cr} crack${cr > 1 ? "s" : ""}</b> from earlier misses feed${cr > 1 ? "" : "s"} the boss's shield. Mend ${cr > 1 ? "them" : "it"} first: one new problem right for each.</p>` : ""}
    ${st.bossBest != null ? `<p class="hint">Your best so far: ${st.bossBest}% correct.</p>` : ""}<div class="row c">${cr ? `<button class="btn go" id="mend">🩹 Mend the cracks</button>` : `<button class="btn go" id="fight">⚔️ Fight!</button>`}<button class="btn ghost" id="portal">↩️ Not yet, step back</button></div></div>`;
  wire(); if ($("#fight")) $("#fight").onclick = () => fight("boss"); if ($("#mend")) $("#mend").onclick = () => startMend(act.id); $("#portal").onclick = () => RUN.map ? dungeon() : endRun(false);
}
function startMend(id) { if (overLimit()) return rest(); const a = D.acts.find(x => x.id === id), s = stats(); if (RUN) { H().gold += RUN.gold; RUN.loot.forEach(it => H().bag.length < 24 ? H().bag.push(it) : H().gold += sellPrice(it)); save(); } RUN = { act: a, floor: 1, step: 0, hp: s.hp, mp: s.mp, buff: 1, loot: [], gold: 0 }; fight("train", { mend: true }); }
function bossLost() {
  const act = RUN.act, cr = cracksOf(act.id).length, names = [...new Set(F.missed.map(q => q.key))];
  app.innerHTML = top("👑 Driven back") + `<div class="panel center"><div class="bossport">${act.boss[0]}</div><h2>${esc(act.boss[1])} throws you out.</h2><p>You landed <b>${F.right}</b> of ${F.hits} blows. That was a real try. Next time every question will be new.</p>
    <div class="steps" style="text-align:left;max-width:560px;margin:10px auto;color:#2a1d12"><div><b>What to look at:</b></div>${names.map(k => `<div>▸ <b>${esc(skillName(k))}:</b> ${esc(k.startsWith("x:") ? XD.SK[k.slice(2)].big : (LMAP[k] || LMAP[SIM_OF[k.slice(2)]] || {}).title ? "read the lesson “" + (LMAP[k] || LMAP[SIM_OF[k.slice(2)]]).title + "” in the Physics app" : "train it in the Codex")}</div>`).join("")}</div>
    <div class="row c">${cr ? `<button class="btn go" id="mend">🩹 Mend ${cr} crack${cr > 1 ? "s" : ""}</button>` : ""}<button class="btn ${cr ? "ghost" : "go"}" id="home">🌀 Back to Haven</button></div></div>`;
  wire(); if ($("#mend")) $("#mend").onclick = () => startMend(act.id); $("#home").onclick = () => endRun(false);
}

// ---------- town services ----------
function gear() {
  window.scrollTo(0, 0);
  const h = H();
  app.innerHTML = top("🎒 Gear", "Haven") + `<div class="panel"><h2>Equipped</h2><div class="eqgrid">${Object.keys(D.slots).map(sl => `<div class="eqslot">${h.equip[sl] ? itemHtml(h.equip[sl]) : `<div class="item empty">${sl === "weapon" ? CLS().weapon : D.slotIcon[sl]} ${D.slots[sl]}: empty</div>`}</div>`).join("")}</div></div>
   <div class="panel"><h2>Bag (${h.bag.length}/24)</h2>${h.bag.length ? `<div class="baggrid">${h.bag.map((it, i) => `<div class="bagit">${itemHtml(it, true)}<div class="row"><button class="btn go sm" data-eq="${i}">Equip</button><button class="btn ghost sm" data-sell="${i}">Sell 🪙${sellPrice(it)}</button></div></div>`).join("")}</div>
     <div class="row"><button class="btn ghost sm" id="sellj">Sell all Common & Magic items that are weaker than equipped</button></div>` : `<p class="hint">Empty. Go find some loot!</p>`}</div>`;
  wire();
  app.querySelectorAll("[data-eq]").forEach(b => b.onclick = () => { const it = h.bag.splice(+b.dataset.eq, 1)[0], old = h.equip[it.slot]; h.equip[it.slot] = it; if (old) h.bag.push(old); SFX.loot(); save(); gear(); });
  app.querySelectorAll("[data-sell]").forEach(b => b.onclick = () => { const it = h.bag.splice(+b.dataset.sell, 1)[0]; h.gold += sellPrice(it); save(); gear(); });
  const sj = $("#sellj"); if (sj) sj.onclick = () => { const keep = []; h.bag.forEach(it => { if (it.rarity <= 1 && itemScore(it) <= itemScore(h.equip[it.slot])) h.gold += sellPrice(it); else keep.push(it); }); h.bag = keep; save(); gear(); };
}
function skills() {
  window.scrollTo(0, 0);
  const h = H(), c = CLS();
  const T = [["might", "💪", "Might", "+3 damage per point (bigger numbers; a right answer is always one blow)"], ["vit", "❤️", "Vitality", "+12 max health per point"], ["focus", "⏱️", "Focus", "+2 Steady (you block more often) and +2% critical hits per point (a critical hit always blocks)"], ["insight", "📜", "Insight", "+1 Scroll of Clarity per fight every 2 points"], ["mastery", c.skill.icon, `${c.skill.name} mastery`, "Costs 1 less mana per point"]];
  app.innerHTML = top("✨ Skills", "Haven") + `<div class="panel"><p>You get 1 skill point each level. Points to spend: <b>${h.sp}</b></p>${T.map(([k, ic, n, d]) => `<div class="talent"><span class="big">${ic}</span><div><b>${n}</b> <span class="rank">${h.skills[k]} / 10</span><div class="hint">${d}</div></div><button class="btn go sm" data-t="${k}"${h.sp && h.skills[k] < 10 ? "" : " disabled"}>+1</button></div>`).join("")}</div>`;
  wire();
  app.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { h.sp--; h.skills[b.dataset.t]++; SFX.lvl(); save(); skills(); });
}
function shop() {
  window.scrollTo(0, 0);
  const h = H(), price = 20 + 4 * h.lvl;
  const stock = (P.shop && P.shop.date === today() && P.shop.lvl === h.lvl) ? P.shop.items : (P.shop = { date: today(), lvl: h.lvl, items: [makeItem(h.lvl + 2, 1), makeItem(h.lvl + 2, 1), makeItem(h.lvl + 3, 2)] }).items;
  const cost = it => Math.round(sellPrice(it) * 3.2);
  app.innerHTML = top("⚖️ Merchant", "Haven") + `<div class="panel"><p>“Welcome, ${esc(h.name)}. Fresh stock every day.”</p>
    <div class="talent"><span class="big">🧪</span><div><b>Healing potion</b><div class="hint">Heals 50%. You have ${h.potions} (max 9).</div></div><button class="btn go sm" id="pot"${h.gold >= price && h.potions < 9 ? "" : " disabled"}>Buy 🪙${price}</button></div>
    <h2>Today's wares</h2><div class="baggrid">${stock.map((it, i) => it ? `<div class="bagit">${itemHtml(it, true)}<button class="btn go sm" data-buy="${i}"${h.gold >= cost(it) && h.bag.length < 24 ? "" : " disabled"}>Buy 🪙${cost(it)}</button></div>` : `<div class="bagit"><div class="item empty">Sold</div></div>`).join("")}</div>
    <p class="hint">Sell loot from the 🎒 Gear screen.</p></div>`;
  wire();
  $("#pot").onclick = () => { h.gold -= price; h.potions++; SFX.loot(); save(); shop(); };
  app.querySelectorAll("[data-buy]").forEach(b => b.onclick = () => { const it = stock[+b.dataset.buy]; h.gold -= cost(it); h.bag.push(it); stock[+b.dataset.buy] = null; SFX.loot(); save(); shop(); });
}
function codex() {
  window.scrollTo(0, 0);
  app.innerHTML = top("📖 Codex of Mastery", "Haven") + `<div class="panel"><p>Every skill tracks your last 12 answers. <span class="m3 pill">⭐ Mastered</span> = 80%+ over 8 or more tries. <span class="m2 pill">Getting there</span> 60–79% · <span class="m1 pill">Needs work</span> under 60% · <span class="m0 pill">New</span> fewer than 5 tries.</p>
    <p class="hint">Each skill also has a difficulty level 1–3 that rises as you get questions right (⬆️ = higher than your start). Train any skill against the 🎯 Training Dummy: no danger, all XP. You never get the same question twice, so an old skill can run out.</p></div>
    ${(actState("a5").cleared ? D.acts.filter(a => a.deep && actOpen(a)).concat(D.acts.filter(a => !a.deep)) : D.acts.filter(a => !a.deep)).map(a => `<div class="panel">${cracksOf(a.id).length ? `<button class="btn go sm" style="float:right" data-mend="${a.id}">🩹 Mend ${cracksOf(a.id).length}</button>` : ""}<h2>${a.side ? "📐" : "Act " + ROMAN[a.n - 1]} · ${esc(a.name)}</h2>${actSkills(a).map(k => { const m = mastery(k); return `<div class="mrow ${mClass(k)}"><span class="mname">${esc(skillName(k))}</span><span class="mbar"><i style="width:${m.n ? m.pct : 0}%"></i></span><span class="mpct">${m.n ? m.pct + "%" : "–"} <small>(${m.n})</small><br><small title="difficulty now (start)">Lv ${skillLvl(k)}${baseLv(k) != null ? ` (start ${baseLv(k)})` : ""}${baseLv(k) != null && skillLvl(k) > baseLv(k) ? " ⬆️" : ""}</small></span><button class="btn ghost sm" data-tr="${k}" data-a="${a.id}">🎯 Train</button></div>`; }).join("")}</div>`).join("")}`;
  wire();
  app.querySelectorAll("[data-mend]").forEach(b => b.onclick = () => startMend(b.dataset.mend));
  app.querySelectorAll("[data-tr]").forEach(b => b.onclick = () => { if (overLimit()) return rest(); const a = D.acts.find(x => x.id === b.dataset.a); const s = stats(); RUN = { act: a, floor: 1, step: 0, hp: s.hp, mp: s.mp, buff: 1, loot: [], gold: 0 }; fight("train", { key: b.dataset.tr }); });
}
function trainDone(empty) {
  const xp = F.qs ? 15 + F.right * 6 : 0, up = gainXp(xp), a = RUN.act, k = F.mend ? null : F.purpose.slice(6), left = F.mend ? cracksOf(a.id).length : 0; save();
  app.innerHTML = top(F.mend ? "🩹 Mending done" : "🎯 Training complete") + `<div class="panel center"><h2>${F.right} / ${F.qs} right on the first try</h2><p>+${xp} XP${up ? ` · ⬆️ Level ${H().lvl}!` : ""}</p>
    ${empty && F.mend ? `<p>That idea has no new problems left, so its crack closed by itself.</p>` : empty ? `<p>You have met every question the Codex had for <b>${esc(k ? skillName(k) : "this")}</b>. ${a.deep ? "" : "The harder ones wait beyond the Seal."}</p>` : ""}
    ${F.mend ? `<p>${left ? `Still open: <b>${left}</b> crack${left > 1 ? "s" : ""}.` : `<b>All cracks are closed.</b> ${a.boss[0]} ${esc(a.boss[1])} has no shield now.`}</p>` : `<p>${esc(skillName(k))}: now ${mastery(k).pct}% over the last ${mastery(k).n}.</p>`}
    <div class="row c">${F.mend && !left ? `<button class="btn go" id="boss">${a.boss[0]} To the boss lair</button>` : empty ? "" : `<button class="btn go" id="again">${F.mend ? "Keep mending" : "Train again"}</button>`}<button class="btn ghost" id="cx">Codex</button></div></div>`;
  wire(codex);
  if ($("#again")) $("#again").onclick = () => { if (F.mend) return startMend(a.id); if (overLimit()) return rest(); const s = stats(); RUN = { act: a, floor: 1, step: 0, hp: s.hp, mp: s.mp, buff: 1, loot: [], gold: 0 }; fight("train", { key: k }); };
  if ($("#boss")) $("#boss").onclick = () => actState(a.id).max >= 5 ? startRun(a, 5) : floorPick(a);
  $("#cx").onclick = () => { RUN = null; codex(); };
}
function rest() {
  if (RUN) { const h = H(); h.gold += RUN.gold; RUN.loot.forEach(it => h.bag.length < 24 ? h.bag.push(it) : h.gold += sellPrice(it)); save(); }
  RUN = null;
  app.innerHTML = top("🌙 The realm rests") + `<div class="panel center"><div class="big">🏕️</div><h2>That's today's adventure time (${P.settings.limit} min).</h2><p>Your hero camps by the fire. Your loot is safe in your bag. Come back tomorrow, stronger!</p><p class="hint">Go move around, read, or tell someone one thing you learned today. 🙂</p><button class="btn ghost" id="ok">Look at my gear</button></div>`;
  wire(); $("#ok").onclick = gear;
}

// ---------- parent corner ----------
function parentHtml() {
  const wk = fhDay(Date.now() - 6 * 864e5), L = P.log.filter(e => e.d >= wk);
  const acc = L.length ? Math.round(L.filter(e => e.ok).length / L.length * 100) : 0;
  const misses = P.log.filter(e => !e.ok).slice(-8).reverse();
  return `<div class="panel parent"><h2>👨‍👩‍👦 Parent corner <small>(hidden from ${esc(H().name)})</small></h2>
   <label>Daily adventure limit: <select id="plim">${[0, 15, 20, 30, 45, 60].map(m => `<option value="${m}"${P.settings.limit === m ? " selected" : ""}>${m ? m + " min" : "no limit"}</option>`).join("")}</select></label>
   <p>Today: ${Math.floor(P.daily.secs / 60)} min · Last 7 days: <b>${L.length}</b> questions, <b>${acc}%</b> correct · Fights won: ${P.stats.kills} · Falls: ${P.stats.deaths}</p>
   ${deepParent()}<p><b>Bosses of the first five acts (mastery tests):</b> ${D.acts.filter(a => !a.deep).map(a => { const st = actState(a.id); return `${a.boss[0]} ${st.cleared ? `best ${st.bossBest}%` : "not yet"}`; }).join(" · ")}</p>
   ${P.baseline ? `<p><b>Baseline (Sage's Trial, ${P.baseline.date}):</b> ${P.baseline.pct}% correct on answered questions · level score ${P.baseline.score}/100 · ${Math.round(P.baseline.secs / 60)} min.${(P.baselines || []).length > 1 ? ` Re-tests: ${P.baselines.slice(1).map(b => `${b.date} → ${b.score}/100`).join(" · ")}` : ""} Not learned yet: ${Object.values(P.baseline.skills).filter(x => !x.taught).map(x => esc(x.name)).join(", ") || "none"}.</p>` : `<p><b>Baseline:</b> not taken yet (he'll be asked to take the Sage's Trial when he opens the game).</p>`}
   <p><button class="btn ghost sm" id="retest">${P.retest ? "✅ Re-test requested for his next visit" : "📜 Ask for a new Sage's Trial (re-test) on his next visit"}</button></p>
   <table class="ptab"><tr><th>Skill</th><th>Last 12</th><th>Tries</th><th>Level now</th><th>Baseline</th></tr>${D.acts.flatMap(a => actSkills(a)).filter((k, i, all) => all.indexOf(k) === i && (!k.startsWith("x:") || mastery(k).n)).map(k => { const m = mastery(k); return `<tr class="${mClass(k)}"><td>${esc(skillName(k))}</td><td>${m.n ? m.pct + "%" : "–"}</td><td>${m.n}</td><td>${skillLvl(k)}</td><td>${baseLv(k) ?? "–"}</td></tr>`; }).join("")}</table>
   ${misses.length ? `<p><b>Recent misses:</b></p><ul class="pmiss">${misses.map(e => `<li>${esc(e.q)}<br><small>He said <b>${esc(e.a)}</b> · answer <b>${esc(e.r)}</b></small></li>`).join("")}</ul>` : ""}
   <p class="hint">Questions: multiple choice from the Physics 6 lessons (bosses use a held-back set) + fresh-number problems that need a typed answer and the right unit. Points: only the boss checkpoints of the first five acts pay (30, and 5 more for 100%), once each. The regions beyond the Seal pay no points. After a miss he gets a clue and a second try, never the answer.</p></div>`;
}
function deepParent() {
  const L = P.log.filter(e => String(e.k).startsWith("x:")), A = D.acts.filter(a => a.deep); if (!P.deep.intro) return `<p><b>Beyond the Seal (Dec 28, 2026):</b> six harder regions and the Endless Rift. He hasn't opened them yet.</p>`;
  const acc = l => l.length ? Math.round(l.filter(e => e.ok).length / l.length * 100) + "%" : "–";
  return `<p><b>Beyond the Seal (since ${P.deep.since}):</b> ${L.length} problems, <b>${acc(L)}</b> right on the first try${P.deep.fix.n ? ` · second try fixed ${P.deep.fix.good} of ${P.deep.fix.n}` : ""} · open cracks (missed ideas still to redo): ${P.deep.cracks.length} · Rift best depth: ${P.deep.rift.best}${P.deep.left ? ` · closed the page on an open problem: ${P.deep.left}×` : ""}</p>
   <p>${A.map(a => { const st = actState(a.id), b = P.deep.boss[a.id], l = L.filter(e => e.act === a.id); return actOpen(a) ? `${a.boss[0]} <b>${esc(a.name)}</b>: ${st.cleared ? `boss beaten${b && b.won ? ` in ${b.won} tr${b.won === 1 ? "y" : "ies"}` : ""}` : `floor ${st.max} of 5${b ? `, boss tried ${b.tries}×` : ""}`}, ${l.length} problems, ${acc(l)}` : ""; }).filter(Boolean).join("<br>")}</p>
   <p class="hint">He plays alone here, so these numbers show practice, not proof of what he knows.</p>`;
}
function wireParent() { const s = $("#plim"); if (s) s.onchange = () => { P.settings.limit = +s.value; save(); town(); }; const r = $("#retest"); if (r) r.onclick = () => { P.retest = !P.retest; save(); town(); }; }

// ---------- fx ----------
function shake(sel) { const el = $(sel); if (el) el.animate([{ transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-3px)" }, { transform: "none" }], 260); }
function floatNum(sel, n, crit, hurt) { const el = $(sel); if (!el) return; const r = el.getBoundingClientRect(), d = document.createElement("div"); d.className = "dmg" + (crit ? " crit" : "") + (hurt ? " hurt" : ""); d.textContent = (hurt ? "-" : "") + n + (crit ? "!" : ""); d.style.left = r.left + r.width / 2 + scrollX + "px"; d.style.top = r.top + scrollY + "px"; document.body.appendChild(d); setTimeout(() => d.remove(), 1100); }

if (window.__QTEST) window.__quest = { P, D, XD, check, F: () => F, RUN: () => RUN, q: () => CURQ, fight, startRun, startRift, startMend, town, waypoints, codex, runeChest, makeQ, actOpen, stats }; // for tests/realm.mjs only
if (!PARENT) leftOpen();
town();
})();
