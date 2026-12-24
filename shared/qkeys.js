// 🚫 "Has he met this AMC problem before?" One set of keys, used by the AMC app and by the weekly $20 exam (Bobby 2026-12-23: "dont ever
// generate the same question twice", "make sure this doesn't happen again", "All 6"). A problem counts as met when any of these match:
//   the whole text · its first 90 characters (all the answer log keeps) ·
//   "a": the same wording with the same numbers in any order (3 red, 4 blue, 1 green = 1 red, 3 blue, 4 green) ·
//   "b": for problems with 2 or more numbers, the same set of numbers, however it is worded.
// Saved in his AMC progress: qseen (whole text), qk (first 90), qn (a and b keys), qt (a and b keys of old log entries that were cut at 90 characters).
(function (g) {
  const CUT = 90;
  const qh = q => { let h = 5381; const s = String(q || "").replace(/\s+/g, " ").trim().toLowerCase(); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const cut = q => String(q || "").slice(0, CUT);
  const nums = q => (String(q || "").match(/\d+(?:\.\d+)?/g) || []).sort();
  const near = q => { const t = String(q || "").toLowerCase().replace(/\s+/g, " ").trim(), n = nums(t), k = ["a" + qh(t.replace(/\d+(?:\.\d+)?/g, "#")) + ":" + n.join(",")]; if (n.length >= 2) k.push("b" + n.join(",")); return k; };
  // Problems kept for paper only (the hub must never show them). Keys only, no text, because this file is public.
  const PAPER = { eric: ["a1vzqhuz:1,1,1,2160,2160,2160,432,5","b1,1,1,2160,2160,2160,432,5","a17z8xoe:12,3600,5","b12,3600,5","avira5f:360,40","b360,40"] };
  // seen(P, q): against everything saved in his AMC progress P
  const seen = (P, q) => { if (!q || !P) return false; const n = near(q);
    if ((P.qseen || {})[qh(q)] || (P.qk || {})[qh(cut(q))] || n.some(k => (P.qn || {})[k])) return true;
    return String(q).length >= CUT && near(cut(q)).some(k => (P.qt || {})[k]); };
  const paper = (kid, q) => { const L = PAPER[kid]; return !!(L && L.length && near(q).some(k => L.includes(k))); };
  g.QKEYS = { CUT, qh, cut, nums, near, seen, paper, PAPER };
})(typeof window !== "undefined" ? window : globalThis);
