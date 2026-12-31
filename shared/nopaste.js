// ✍️ No pasting into answers written in his own words (Bobby 2026-12-30, "All four", from the Dec 30 audit: "Both, written answers: No pasting"). Eric and Ellis, not parents.
// The journal has had this rule since November; this is the same one for the reading answer, the physics explanation, "what will you do differently", wins, the fencing notes and the rest.
// Pasting and dropping text are refused, and a line under the box says so. One exception: words he has just cut, copied or dragged out of one of these boxes are his own, so moving a sentence works. What is already in the box stays. Typing, deleting, undo, spelling fixes, word suggestions, dictation and Chinese
// input all work: only insertFromPaste, insertFromDrop and their relatives are stopped. Boxes that take a number, a name, a password or code are left alone (they aren't in `boxes`).
// It can't see text that is typed over by hand from another screen.
// NOPASTE.on(boxes, { kid, parent, zh }) once per page: boxes = a CSS selector, so boxes drawn later are covered too. zh may be a function.
(function (g) {
  const KIDS = ["eric", "ellis"], STOP = /^insertFrom(Paste|PasteAsQuotation|Drop|Yank)$/;
  const SAY = ["✍️ Type it yourself, in your own words. Pasting from somewhere else is turned off here. What you already wrote is still there.", "✍️ 请自己打字，用你自己的话写。这里不能粘贴别处的内容。你已经写的内容还在。"];
  function on(boxes, o) {
    o = o || {}; if (o.parent || (o.kid && !KIDS.includes(o.kid))) return; const doc = o.doc || document;
    const box = e => { const t = e.target && e.target.closest ? e.target : (e.target || {}).parentElement; return t ? t.closest(boxes) : null; };
    const say = b => { const el = b.closest(".addgoal") || b; let n = el.nextElementSibling; if (!n || !n.hasAttribute("data-nopaste")) { n = doc.createElement("div"); n.setAttribute("data-nopaste", ""); n.setAttribute("role", "status"); n.style.cssText = "margin:6px 0;padding:8px 10px;border-radius:10px;background:#fff7ed;color:#9a3412;font-weight:600;font-size:15px;flex-basis:100%"; el.after(n); }
      n.textContent = SAY[(typeof o.zh === "function" ? o.zh() : o.zh) ? 1 : 0]; clearTimeout(n.__t); n.__t = setTimeout(() => n.remove(), 8000); };
    let own = "", okAt = 0; const flat = t => String(t || "").replace(/\s+/g, " ").trim(), mine = e => { const el = box(e); let t = ""; if (el) try { t = el.value.slice(el.selectionStart, el.selectionEnd); } catch (x) {} own = flat(t); }; // what he last took out of a box
    ["cut", "copy", "dragstart"].forEach(k => doc.addEventListener(k, mine, true));
    const stop = e => { if (o.off && o.off()) return; const el = box(e); if (!el) return; let t = ""; try { t = flat((e.clipboardData || e.dataTransfer).getData("text")); } catch (x) {}
      if (own && t === own) { okAt = Date.now(); return; } if (e.type === "beforeinput" && !t && Date.now() - okAt < 1000) return; e.preventDefault(); say(el); };
    doc.addEventListener("paste", stop, true); doc.addEventListener("drop", stop, true);
    doc.addEventListener("beforeinput", e => { if (STOP.test(e.inputType || "")) stop(e); }, true); // a browser that skips the paste event still ends up here
  }
  g.NOPASTE = { on, KIDS, STOP };
})(typeof window !== "undefined" ? window : globalThis);
