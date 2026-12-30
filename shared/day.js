// 🌅 The hub's day starts at 5 AM Pacific (Bobby 2026-12-23, "All 6"): work between midnight and 5 AM counts toward the day before.
// Every app and the hub ask here, so they agree with the database (private.hub_day / private.la_today use the same rule).
//   fhDay()            → today's date, "YYYY-MM-DD"          fhDay(ms) → the hub's day a moment belongs to
//   fhNow()            → a Date whose year, month, date and weekday are the hub's day (use it for "this Monday", "is it the weekend")
//   fhHour()           → the device's hour, but 24–28 between midnight and 5 AM, because it is still that evening
// The rule starts with the day of Dec 24, 2026 at 5 AM. Anything earlier keeps its plain Pacific date, so days already recorded don't change.
(function (g) {
  const START = Date.UTC(2026, 11, 24, 13), ROLL = 5 * 36e5;
  const F = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  const wall = ms => { const o = {}; F.formatToParts(new Date(ms)).forEach(p => { o[p.type] = +p.value; }); return Date.UTC(o.year, o.month - 1, o.day, o.hour % 24, o.minute, o.second); }; // Pacific clock time, held as if it were UTC
  const shifted = ms => { const t = ms == null ? Date.now() : +ms; return new Date(wall(t) - (t < START ? 0 : ROLL)); };
  let k0 = null, v0 = ""; // called in loops: remember the answer for the current second
  g.fhDay = ms => { const s = Math.floor((ms == null ? Date.now() : +ms) / 1000); if (s !== k0) { v0 = shifted(s * 1000).toISOString().slice(0, 10); k0 = s; } return v0; };
  g.fhNow = ms => { const u = shifted(ms); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes(), u.getUTCSeconds()); };
  // ✌️ Days with a double load (Bobby 2026-12-27: "Double Ellis's work for today"): two rounds of that day's AMC set, topic, grammar and reading, and twice
  // the AMC minutes. Only the dates listed here; every other day is one round. Round 2 is saved beside round 1 under "<date>#2".
  const TWICE = { ellis: ["2026-12-27"] };
  g.fhDouble = (kid, d) => (TWICE[kid] || []).includes(d || g.fhDay());
  g.fhHour = () => { const d = new Date(), p = n => String(n).padStart(2, "0"), cal = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; return d.getHours() + (cal > g.fhDay() ? 24 : 0); };
})(typeof window !== "undefined" ? window : globalThis);
// 👆 Inside the hub, each app page tells it about real taps, keys and scrolling with the wheel, so work time counts even when the hub can't listen in by itself (Dec 29, 2026).
(function (w) {
  try {
    if (!w || w.parent === w || !w.addEventListener) return;
    const tell = () => { try { if (typeof w.parent.fhTouch === "function") w.parent.fhTouch(); } catch (x) {} };
    ["pointerdown", "mousedown", "click", "keydown", "wheel", "touchstart", "input"].forEach(k => w.addEventListener(k, tell, { passive: true, capture: true }));
  } catch (x) {}
})(typeof window !== "undefined" ? window : null);
