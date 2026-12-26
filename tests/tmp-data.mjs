// made-up data for a one-off look at the page
const D = "2026-12-28", at = (t, d = D) => Date.parse(`${d}T${t}:00-08:00`), day = n => new Date(Date.parse(D + "T12:00Z") - n * 864e5).toISOString().slice(0, 10);
const ans = (t, n, m, r) => Array.from({ length: n }, (_, i) => ({ ts: at(t) + (i + 1) * 70e3, s: 65, ok: i < r, m, t: ["logic", "count", "stat"][i % 3], id: `${m}${t}${i}` }));
const amc = (k, x) => ({ kid: k, app: "amc", data: { [`${k}_amc_progress`]: { events: x.ev, sprint: { [D]: { start: at(x.s), used: 520e3, done: true, fixDone: true, score: x.sc, of: 10, ans: {} } }, plan: { [D]: { lad: { items: Array.from({ length: 12 }, (_, i) => ({ you: 1, a: i < 9 ? 1 : 2 })) }, rev: { items: [] }, ladDone: true, revDone: true, fixDone: x.fd } } } } });
const bt = { logic: { n: 5, r: 2 }, count: { n: 5, r: 1 }, stat: { n: 5, r: 4 } };
const mock = (k, a, b) => ({ kid: k, app: "mock", data: { [`${k}_mock`]: { v: 1, tests: { base: { done: true, score: a, total: 25, used: 24e5, byTopic: bt, startedAt: at("08:00", "2026-12-23") }, retake: { done: true, fixDone: true, score: b, total: 25, used: 24e5, byTopic: bt, startedAt: at("12:00", "2026-12-23") } } } } });
const gram = (k, t, f) => ({ kid: k, app: "grammar", data: { [`${k}_grammar`]: { days: { [D]: { q: Array(10).fill({}), t0: at(t), at: new Date(at(t) + 4e5).toISOString(), done: true, first: f, right: {} } } } } });
const kid = (id, name, sort, x) => ({ id, name, name_zh: name, sort, weekly_goal: 500, screen_minutes: 60, avatar: "🦊", ...x });
const mins = { eric: [62, 88, 95, 40, 71, 104, 160], ellis: [35, 64, 61, 70, 48, 77, 120] };
export const data = {
  kids: [kid("eric", "Eric", 1, { journal_required: true, journal_min_words: 200, screen_history: true }), kid("ellis", "Ellis", 2, { journal_required: true, journal_min_words: 200, screen_history: true }), kid("jonah", "Jonah", 3, {})],
  app_time: [...Object.entries(mins).flatMap(([k, l]) => l.map((m, i) => ({ kid: k, date: day(i), app: "amc", secs: m * 60 }))), { kid: "eric", date: D, app: "grammar", secs: 380 }, { kid: "eric", date: D, app: "journal", secs: 700 }, { kid: "ellis", date: D, app: "grammar", secs: 360 }, { kid: "ellis", date: D, app: "fencing", secs: 900 }],
  app_saves: [amc("eric", { s: "10:20", sc: 8, fd: true, ev: [...ans("10:40", 12, "plan", 9), ...ans("11:20", 5, "daily", 4), ...ans("13:30", 20, "gym", 12)] }), amc("ellis", { s: "11:10", sc: 9, fd: false, ev: [...ans("11:30", 12, "plan", 10), ...ans("14:10", 10, "gym", 8)] }), mock("eric", 9, 12), mock("ellis", 10, 11), gram("eric", "10:32", 8), gram("ellis", "12:05", 9)],
  journal: [{ id: 1, kid: "eric", date: D, words: 214, body: "x", created_at: new Date(at("10:15")).toISOString(), process: { active_min: 13 } }, { id: 2, kid: "ellis", date: D, words: 150, body: "x", created_at: new Date(at("11:05")).toISOString(), process: { active_min: 16 } }],
  app_idle: [{ kid: "eric", date: D, kind: "idle", started_at: new Date(at("12:00")).toISOString(), secs: 600 }],
  redemptions: [{ id: 1, kid: "ellis", status: "requested", label: "30 minutes", created_at: new Date(at("09:00")).toISOString() }],
  fencing_classes: [{ id: "f", kid: "ellis", date: day(1), kind: "group", minutes: 90 }],
  chore_cards: ["eric", "ellis"].map(k => ({ id: "c" + k, kid: k, title: "📋 Daily chores", lines: [{ en: "Clean the table", zh: "擦桌子" }], active: true, sort: 1 })),
  behavior_rules: ["eric", "ellis"].flatMap(k => [["started", "reward", "Started my work without being reminded", 10], ["chore_pass", "reward", "Chore passed the done card on the first check", 10], ["chore_fixed", "reward", "Chore passed after one fix", 5], ["argue", "penalty", "Kept arguing after one calm reminder", 0]].map(([code, kind, label, points], i) => ({ id: k + i, kid: k, code, kind, label, points, minutes: 10, active: true, sort: i }))),
  point_ledger: [{ id: 1, kid: "eric", date: D, points: 10, source: "behavior", ref: "beh:chore_pass:1", label: "Chore passed the done card on the first check", created_at: new Date(at("14:00")).toISOString() }],
};
