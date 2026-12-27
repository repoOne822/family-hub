// 🧠 How a journal entry's thinking is graded (Bobby 2026-12-26: "Tighten the grading": filler must not earn the depth points).
// Used by app.js for every entry dated JT_FROM or later; earlier entries keep the rules they were written under.
// A thinking move counts only when something real follows it: "because I have to go" says nothing, "because my foot landed
// before my arm" does. Length never adds anything. Rules only, on this device: it reads patterns, not meaning.
// Point amounts live in the database (private.pts_journal) and are unchanged.
export const JT_FROM = "2026-12-27";
const words = s => (String(s || "").toLowerCase().replace(/’/g, "'").match(/[a-z']+/g) || []);
// words that carry no detail of their own, so "I will practice more things" doesn't pass as a plan
const EMPTY = new Set(("the a an and or but so to of in on at for with it its it's is was were be been being am are i i'm i'll i've me my myself we our us you your he she they them him his her their this that these those there here then than as if not no nor do does did done don't didn't doesn't can can't could couldn't will won't would wouldn't should shouldn't may might must have has had having just from by up down out about into over under again after before when while what who which where why how all any some every each one two much many more most less least lot lots very really too also only even still ever never always "
  + "go goes going gone went get gets getting got make makes made making let put take took thing things stuff something anything everything nothing someone everyone good better best bad worse worst fun nice cool great awesome okay ok hard harder easy well like likes liked want wants wanted try tries tried trying know knows knew day days today tomorrow yesterday time times now later soon next last same other another yeah yes um uh lol bye ha haha because cause since said say says tell told talk talking write writing wrote journal diary dairy entry sentence sentences words finish finished sleep bed because").split(/\s+/));
const real = s => /^\s*(so |um |uh )?yeah\b/i.test(s) ? [] : [...new Set(words(s).filter(w => w.length > 2 && !EMPTY.has(w)))];
// what follows a marker, up to the end of the sentence, the next marker or 22 words
const after = (t, re) => { const out = []; let m; re.lastIndex = 0;
  while ((m = re.exec(t))) { out.push(t.slice(m.index + m[0].length).split(/[.!?\n]|\bbecause\b|\bso that\b/i)[0].split(/\s+/).slice(0, 22).join(" ")); if (!m[0]) re.lastIndex++; } return out; };
const distinct = (list, need) => { const seen = []; for (const s of list) { const r = real(s); if (r.length < need) continue;
  if (seen.some(p => r.filter(w => p.includes(w)).length / Math.min(r.length, p.length) >= 0.7)) continue; seen.push(r); } return seen.length; }; // the same reason twice counts once
const FILL = [/\bin today'?s? (journal|diary|dairy|prompt|entry|entries)\b/gi, /\b(i am|i'm|i will|i'll|let me|now let'?s|now lets|lets|going to|just) (just )?(going to )?(talk|write|start talking|start writing) about\b/gi, /\b(so )?yeah\b/gi, /\bum+\b/gi, /\bgood ?night\b/gi,
  /\b(that is it|that's it|that is all|that's all|the end)\b/gi, /\bfor the next (few|couple) (sentences|words|lines)\b/gi, /\bi (do not|don't|dont) know what (else )?to (write|say)\b/gi, /\bnot going to tell you\b/gi, /\b(blah|bla)\b/gi, /\b(more|enough) words\b/gi, /\bmy (journal|diary|dairy) is (done|finished)\b/gi];

export function journalThink(main, answers = [], opt = {}) {
  const ans = (answers || []).filter(a => String(a).trim()), all = [main, ...ans].join(".\n").replace(/’/g, "'"), sents = String(main || "").split(/(?<=[.!?])\s+|\n+/).map(x => x.trim()).filter(x => /[A-Za-z]/.test(x)), len = sents.map(x => words(x).length);
  const why = Math.min(2, distinct(after(all, /\b(because|so that|that is why|that's why|the reason (is|was|why)?)\b/gi), 2));
  const lesson = Math.min(2, distinct([...after(all, /\b(i(?: have| had|'ve)? (learn|learned|learnt|realize|realized|realise|realised|figured out|found out|noticed|discovered)|taught me|next time|(i will|i'll|i can) (try|practice|work on|change|stop|start|keep|use|ask)|i should(n't| not)?( have|'ve)?|instead of|my plan is)\b/gi)], 3));
  const wonder = Math.min(1, distinct([...after(all, /\b(i wonder(ed)?|what if|i'm not sure|i am not sure|i think that|i think|i believe|in my opinion|i thought that)\b/gi), ...(all.match(/[^.!?\n]+\?/g) || []).filter(q => words(q).length >= 5)], 3));
  const feel = Math.min(1, (all.match(/\b(i|it|that|this) (really |also |just )?(felt|feel|was|am|made me( feel)?|makes me( feel)?)\b[^.!?\n]{0,50}\b(because|when|after|since)\b[^.!?\n]*/gi) || []).filter(x => /\b(happy|sad|proud|nervous|excited|worried|angry|mad|scared|calm|frustrat\w+|annoy\w+|relieved|bored|disappointed|surprised|confident|embarrass\w+|grateful|thankful|upset|glad|lonely|jealous|curious|unhappy|tired|weird|irritat\w+)\b/i.test(x) && real(x.split(/\b(?:because|when|after|since)\b/i).slice(1).join(" ")).length >= 2).length);
  const weigh = Math.min(1, distinct(after(all, /\b(better than|(it is|it's|it was|it would be|would be) (better|worse|easier|harder) (to|if|for)|worse than|compared (to|with)|on the other (side|hand)|i (decided|chose|picked)( to)?|even though|although|the (only )?problem (is|was))\b/gi), 3));
  const think = Math.min(5, why + lesson + wonder + feel + weigh), sig = [], zh = [];
  const w = words(main), open = new Set(w.slice(0, 12)), earlier = (opt.earlier || []).slice(-5);
  const sim = earlier.map(b => { const p = new Set(words(b).slice(0, 12)); return [...open].filter(x => p.has(x)).length / Math.max(1, new Set([...open, ...p]).size); });
  if (sim.filter(x => x >= 0.35).length >= 2) { sig.push("starts the same way as other days"); zh.push("开头和前几天一样"); }
  // most of it is an earlier entry again (a revision day copies one paragraph and rewrites it, which stays under this line)
  const key = s => words(s).join(" "), old = new Set((opt.earlier || []).flatMap(b => String(b).split(/(?<=[.!?])\s+|\n+/).map(key)).filter(k => k.split(" ").length >= 5));
  const same = sents.filter(s => old.has(key(s))).reduce((a, s) => a + words(s).length, 0), copied = w.length >= 40 && same / w.length >= 0.6;
  if (copied) { sig.push("mostly the same entry as an earlier day"); zh.push("大部分和以前的日记一样"); }
  const fillers = FILL.reduce((a, re) => a + (all.match(re) || []).length, 0);
  if (fillers >= 3) { sig.push(`${fillers} filler phrases (like "yeah" or "now I will talk about")`); zh.push(`${fillers} 处凑字数的话（比如 “yeah”“现在我来说说”）`); }
  const routine = (String(main).match(/\b(woke|wake|waking|got up|stairs|got dressed|put (my|on)|brushed|breakfast|ate|shower|cold breeze|shiver)\b/gi) || []).length;
  if (routine >= 5 && why + lesson <= 1) { sig.push("mostly a list of the day (woke up, ate, shower) with little thinking"); zh.push("大多是流水账（起床、吃饭、洗澡），思考很少"); }
  const runs = len.filter(x => x > 30).length; // a writing flaw (already in the score), so a thoughtful entry isn't called filler for it
  if (runs >= 2 && think <= 2) { sig.push(`${runs} run-on sentences (30+ words)`); zh.push(`${runs} 个超长句（30 词以上）`); }
  const total = words(all).length, last = (sents[sents.length - 1] || "").toLowerCase();
  if (opt.min && total >= opt.min && total <= opt.min + 15 && /(that is it|that's it|for today|journal is done|the end|so that is|what a .* day|good ?night)/.test(last)) { sig.push("stops right at the minimum with a sign-off"); zh.push("刚到最少字数就收尾"); }
  if (ans.length && ans.filter(a => real(a).length < 4).length >= 2) { sig.push("reflection answers don't say anything specific (how, or why)"); zh.push("反思回答没有具体内容（怎么做、为什么）"); }
  if (think <= 1) { sig.push("almost no thinking (a real why, what you learned, what you'd change)"); zh.push("几乎没有思考（真正的为什么、学到什么、要怎么改）"); }
  const tips = [], tz = []; if (think < 3) {
    if (why < 2) { tips.push("give a real reason: because + what exactly made it happen"); tz.push("写出真正的原因：因为 + 具体是什么造成的"); }
    if (lesson < 1) { tips.push("say exactly what you learned or will change, not just \"practice more\""); tz.push("具体写学到了什么、要改什么，不要只写“多练习”"); }
    if (!weigh && !wonder) { tips.push("add what you decided or wonder about, and why"); tz.push("写写你的决定或疑问，以及为什么"); } }
  return { v: 2, think, parts: { why, lesson, wonder, feel, weigh }, signs: sig, signs_zh: zh, padded: copied || sig.length >= 2, copied, tips, tips_zh: tz };
}
// The writing score can't outrun the thinking: spelling and layout alone don't make a strong entry. 3 or more of 5 = no limit.
export const THINK_CAP = [60, 70, 80, 100, 100, 100];
export const thinkScore = (score, think) => Math.min(score, THINK_CAP[Math.max(0, Math.min(5, think | 0))]);
