# Family Hub — Operations runbook

How the hub is kept safe, tested and recoverable. Written 2026-11-26.

## Architecture in one paragraph
Static site (this repo) served by GitHub Pages → talks to one private Supabase project (`family-hub`, id `iiplawparuxicjyflhzu`, us-west-1).
All rules that matter (points, fair play, journal gate, exams, nightly coach) run **inside the database** as functions, triggers and
pg_cron jobs. Three edge functions (`amc-tutor`, `journal-buddy`, `abby-coach`) call AI models with server-side keys.

## What protects what

| Layer | What it does |
|---|---|
| Sign-in | Only emails in `allowed_users` can sign up (`block_unlisted_signup` trigger). Kids sign in with a PIN a parent sets. |
| Row-level security | Every table has RLS. Kids read their own rows; parent-only data (ratings, concerns, idle log, flags, errors) is unreadable to kids. |
| Parent functions | `parent_*`, `set_kid_pin`, `integrity_scan` check the caller is a parent. Kids' accounts are never "family". |
| **Server-side fair play (new)** | `log_app_time` can't claim more time than has passed. `award_app_points` pays only when backed by active time in that app (≤1 pt / 3 s, none without time). `kid_tapin` accepts today/yesterday only and holds back app-checked habits (AMC minutes, Look Back, once-a-week) until the evidence exists. Journal: no backdating, the date can't be moved, the word count is capped at the server's count, the mistake count can't change without the text changing. |
| **Tamper evidence (new)** | Every app save keeps the first version of each day for 21 days (`private.app_saves_history`). If wrong answers disappear from an app's history, a 🧽 high-severity fair-play flag is raised and the older copy is kept. |
| Nightly scans | `integrity_scan` (6:50 PM and 9:50 PM PT), `learn_refresh` (7:35 PM), `brain_refresh` (7:45 PM). |

## What "today" means
The hub's day starts at **5 AM Pacific** (since Dec 24, 2026): work between midnight and 5 AM counts toward the day before, weeks roll over at
5 AM Monday. Apps ask `shared/day.js` (`fhDay()`, `fhNow()`, `fhHour()`); the database asks `private.la_today()` / `private.hub_day(ts)`. Never write
`new Date().toLocaleDateString(...)` or `(now() at time zone ...)::date` for a day; `tests/day.mjs` fails if an app does. Days before Dec 24 keep the date they were recorded with.

## The parents' page (At a glance)
The hub opens here for parents. Order, from what they ask most: time worked today and when, today's work, AMC 8 scores, AMC minutes for 7 days; the rest opens
with a tap. How long he worked is always `app_time.secs`; the timeline only shows when, from the answer logs. Keep it plain: no emoji (`glPlain`), two bar colors,
each boy only against his own goals, never the journal's text. `tests/glance.mjs` checks these with made-up data.

## Fencing classes as work time
A parent adds each real class (group or private, minutes) on At a glance; it's saved in `public.fencing_classes`, apart from `app_time`. The minutes join
today's "worked" time, "Time by subject" and the Daily tracker. Points, AMC goals, game locks and the 15-minute Piste Duel limit don't read it. Kids can only read
their own rows; the database takes 15 to 240 minutes, one row per type and day (a second one replaces the first), today or up to 7 days back.

## AMC rules added Dec 25, 2026
- **Same kind of problem:** `private.amc_kind(text)` and `kindOf()` in `amc/index.html` are one formula (numbers and plus/minus signs ignored). Change both together.
- **Very fast checkpoint passes** (either boy, middle answer time under 10 s): `private.scan_fast_cp(day)` runs inside `integrity_scan` and holds the points under
  the rule `fast_checkpoint` until a parent decides on the 🛡️ panel, or 3 days pass like any other hold.
- **Method lessons** (`METHODS` in `amc/index.html`): a kind he keeps missing is taught once, before the day's contest set. Tries are in `P.method.<id>.tries`, never in the answer log.
- **Eric's free practice:** the choices open after 10 s on screen (`PR_WAIT`).

## Harder contest sets, Dec 27, 2026 (`amc/gym4.js`, `tests/gym4.mjs`, `tests/contest.mjs`)
- **Where the problems come from:** `GYM.contest` in `amc/gym4.js`, used by the daily contest set only. Every kind has a place in a real contest: band 3 = #8 to 12, 4 = #13 to 18, 5 = #19 to 25
  (saved as `lv`). `MIX` sets how many of each band a week: 5 of 10 from band 5, then 6 from Jan 6. One-step kinds are left out. Old `lv` 3 and 4 in sets before Dec 27 don't mean the same thing.
- **Time:** still 15 minutes for 10 (the contest gives 96 s a problem). Choices open after 20, 30 or 45 s by band, for both boys. Don't tighten this: understanding comes before speed (Bobby, Dec 26).
- **Every miss teaches:** after he fixes it, he reads the kind's big idea and tries a new problem of that kind (`fix[i].twin`: q, you, a, ok, s), at most 5 a day. It isn't in the answer log.
  An idea he still misses (`ctDue`) comes back in a later set (`back: 1`), at most 2 a set. The answer is never shown to him. No points either way.

## Basics first, from Dec 28, 2026 (`amc/gym5.js`, "Basics first" in `amc/index.html`, `tests/gym5.mjs`, `tests/basics.mjs`)
- **Why:** what a boy really knows comes only from tests a parent watched. `BA` in `amc/index.html` holds it by hand (weak topics, starting steps). Homework never changes `BA`.
- **What:** 12 topics, 5 steps each (`GYM.basics`), from the plain idea to problems like 1 to 8 of a real AMC 8. Used by the daily set, topic of the day, review, gym, mixed review and daily exam until Jan 22.
  A step is taught (idea, method, worked example) before it is asked. 3 right in a row opens the next step, 2 misses in a row teach it again, 2 more go one step back. His step: `P.base[topic]` = { st, at, top }.
- **Contest-level problems stay closed** in a topic until a watched check shows he has it (4 of 5). The hub then adds the topic to `BA.open` by itself (`fh_open_<kid>`). The contest sets (`amc/gym4.js`) are kept but not used from Dec 28 to Jan 22.
- **In the saves:** `sprint[day].base` and `plan[day].base` = 1, `lv` = step 1 to 5, `tid` = topic:b1 to b5; in the answer log `k` = tid. Don't compare these scores or levels with days before Dec 28.
- **Focus signs:** `sg` on an answer (and `sprint[day].sg`, `twin.sg`): h = seconds the page was hidden, w = another window or panel in use, p = the page squeezed by a side panel, c = copies, r = right-clicks.
  They prove nothing by themselves and can't see a phone. A panel opened before the page isn't seen as p. The boys' pages don't show them.
- **Not changed:** points, round 2 checkpoints, the weekly exam, the Jan 4/11/18 tests. Targets since Dec 27 ("Both"): Eric 9, 11, 13 and Ellis 5, 7, 9 (`MOCK_TARGET` in app.js and `target` in mock/data.js must match).

## Watched checks, once a week from Dec 31, 2026 (`sealed/`, `supabase/migrations/20261228_watched_checks.sql`, `tests/watched.mjs`)
- **What:** 10 questions, 20 minutes, two topics (5 each), for each boy: Dec 31, Jan 7, Jan 14. A parent opens one in At a glance (AMC 8) and sits beside him; he starts it on his own page.
- **Opened for one hour:** a check that isn't started within an hour closes again. One at a time. Until it and the fixes are done, his hub waits, like the practice tests.
- **4 of 5 right in a topic** opens that topic's harder problems in the AMC app (`sealed_list` → `passed` → `fh_open_<kid>` → `BA.open`). No points, and no other rule changes.
- **Which checks exist** is in `private.sealed_tests` (kind, minutes, day, retired). Questions, answers, hints and solutions are only in `private.sealed_items`: never in this public repo.
- The Dec 27 practice test in the same tables is `retired` (taken on paper), so the hub no longer offers it.

## Rules added Dec 26, 2026 (`tests/tryfirst.mjs`, `tests/story.mjs`)
- **Eric's thinking time:** his contest set opens its choices after 20 s a problem (`ctUnlock`), his daily plan after 20 s, or 30 s from level 4 (`plWait`), free practice after 10 s. The test fails if any drops below 10 s.
- **Ellis tries first:** in every practice (gym, Starter, Challenge, mixed) and in the basics, the hint opens only after he has tried an answer (`TRY_FIRST`), and Ask Buddy
  rests until then. His first 10 gym problems a day still have no hints at all.
- **Jonah's story star:** one button on his page after a story, with his run of days (`storyRun`, `storyKidHtml`). It calls `kid_story_tap()`, which fills his "Read together"
  habit (`jonah-readaloud`) for today, so that habit's usual points and weekly goal apply. A parent sees it on his At a glance card. Undo: "How was today?" on his page.

## Rules added after the Dec 26, 2026 audit (Bobby: "All four"; `tests/account.mjs`, `tests/tryfirst.mjs`)
- **One page, one account:** all tabs of a browser share one sign-in. A page remembers whose it is (`pageUid`). When another account signs in, `acctSwitched()` closes the open app, sends
  nothing more, and shows one button that opens the new account. The boy's work stays in localStorage and is saved the next time he signs in there. Ask `stillMe()` before any new kind of save.
- **Points go to the page's boy:** the hub calls `award_app_points_to(kid, ...)`; -2 means someone else is signed in. An AMC checkpoint is paid only when that boy's own save holds the pass
  (`private.amc_pass_saved`; -1 otherwise), so `fhAward` saves first. What can't be paid yet waits in `fh_award_pend` (14 days) and is tried again after his next save, in full or not yet (-3).
- **Wins need real words:** `private.win_ok(text)` decides (everyday words, at most one in five that can't be a word; typos are fine). `win_guard` refuses the rest and a second copy on the same day; `pts_entry`
  doesn't pay without it. Jonah's wins are buttons and aren't checked. Add words to the list in `win_ok` if a real sentence is refused.
- **Eric's 10 seconds** (`PR_WAIT`) now also cover his daily exam, weekly test and both rounds of checkpoints. Skipping ahead is allowed; each problem keeps what he has waited.

## Rules added after the Dec 27, 2026 audit (Bobby, Dec 28: "All four"; `tests/audit27.mjs`)
- **Eric's fix notes need real words:** the sentence after a fixed mistake is checked by `FixIt.realWords` in `shared/fixit.js`, the same rule and word list as `private.win_ok`. Change both together (the test compares the
  lists). On for Eric in the AMC app, practice tests and watched checks (`real: true`). A note that comes back is counted: `nbad` (times) and `nlast` (the last one). Ellis's page is as before.
- **How reading answers go in:** `days[date].wproc` in the reading save, for both boys: `typed_ratio`, `big_inserts`, `big_chars`, `max_insert`, `pastes`, `paste_chars`, `deletes`, `events`, `active_min`, `wpm`, `kinds`
  (`none: 1` = no typing seen). The same counts as the journal's `process`. Never the pasted words. Points, locks and flags don't read it, and by itself it proves nothing.
- **Points earned while a journal entry needs fixes** wait in `private.award_waits` and are paid once, dated the day he earned them, when no entry is over the mistake limit (`private.award_settle`, run by
  the `zz_journal_settle` trigger on `journal` and before any new award). Daily caps count waiting points. Nothing is paid during the pause. `supabase/migrations/20261228_award_waits.sql`.
- **Points a parent keeps on hold:** `integrity_flags.detail.parent_hold = true` is never released by the 3-day rule, and a new scan of that day keeps it (`supabase/migrations/20261228_parent_hold.sql`).

## Screen history extension
- `screen-extension/` is the browser extension; `screen-extension.zip` is the copy the setup page hands out. **Rebuild the zip after any change** (`tests/screen.mjs` fails if they differ):
  `cd screen-extension && rm ../screen-extension.zip && zip -X ../screen-extension.zip manifest.json background.js options.html options.js popup.html popup.js icon*.png`, and raise `version` in `manifest.json`.
- `screen-extension/setup.html` is the page a boy opens on his laptop. When the extension is in the Chrome Web Store, put the store address in `STORE` there: the page then shows one button.
- Chrome lets a program on a Mac or a PC add an extension only if the extension is in the Chrome Web Store, so a separate installer app can't replace the store.
- The extension must stay in the open: no hiding, no way round a browser's warnings, no page access (no `content_scripts`, no other `host_permissions`).
- `tests/screen.mjs` runs it in a pretend browser against the real `screen-log` code; `tests/screen-browser.mjs` installs it in a real Chromium on GitHub.

## Realm of Forces, beyond the Seal (Dec 28, 2026; `quest/deep.js`, `quest/app.js`, `tests/realm.mjs`)
Bobby: "Eric said the Realm game is completed and too easy, we need to update the game, make it more updated, better logics and more difficult questions".
- **New:** acts 6 to 11 and the Endless Rift, 18 skills and 94 problem kinds in `quest/deep.js` (2 to 4 steps, graphs to read, force diagrams, tables, "which line has the first mistake"). They open when the five old bosses are beaten. A new skill starts at level 2 (forces at 1) and adapts.
- **Battle rules (all acts):** a right first answer is one blow, whatever the gear. A boss takes 8 (old), 10 (new) or 12 (last) right answers and throws him out at the 3rd miss, with no scrolls and no second tries. Elsewhere a miss gives a clue and one second try for half a blow. The answer is never shown after a miss. Answers open after 10 s of reading (5 s for the old typed ones).
- **Cracks:** an idea missed twice, or missed in a boss fight, has to be mended with a new problem of the same kind before that region's boss opens. Closing the page on an open boss problem or second try leaves a crack too.
- **No question twice:** hashes in `deep.seen` in the save; the same numbers count as the same problem whatever the names in it.
- **Points:** nothing new pays. The old checkpoints still pay 30, and 5 more for 100%, once each.
- **Save:** everything new is in `deep` inside `eric_quest_save`; the old fields are untouched. New log entries: `k` = `x:<skill>`, `t` kind, `lv`, `l` the Physics lesson, `act`, `m` fight type, `f2`/`a2` the second try. Never remove an `ok: false` entry: the server flags it.

## Careful work instead of minutes, Dec 30, 2026 to Jan 22 (`shared/amcday.js`, `tests/careful.mjs`)
Bobby, Dec 29 ("Build all three", for Eric and Ellis): on Dec 29 both boys passed their AMC minutes while missing most practice problems.
- **The AMC day** is the contest set, the topic (with review and fixes), then grammar and reading, then 10 careful practice problems (gym, Starter, Challenge or mixed). Then practice closes until 5 AM and the day is
  finished: `P.prac[day].doneAt` in the AMC save. That opens Realm of Forces and Piste Duel. The 90 and 60 minutes open nothing on these days; before Dec 30 and after Jan 22 they do.
- **Our numbers, not Bobby's:** careful = at least 20 s on screen before the first answer and right by the second try. Quick miss = not right first try in under 20 s. 20 tries at a careful pace finish the day too, whatever the score.
- **Paper stop:** 3 quick misses in a row stop practice for one new problem with no choices; he types a number (45 s on screen before the box opens). Missed twice: the steps to copy, then one more of the same kind. After that
  practice opens either way. Saved in `P.stops[day]`, not in the answer log. The hub can't see paper: a right answer there shows only that he didn't pick from choices.
- **Grammar and reading first:** the AMC app asks `window.parent.fhFirst(kid)` before it opens practice or the daily exam. A boy who has read all his pieces (`READING_PIECES` in app.js, 16 each) isn't held back by reading; raise it with new pieces.
- **Always open:** lessons, basics, both rounds of checkpoints, the weekly test, practice tests, watched checks.
- **In the answer log:** `got: 1` = right on the second try; `vs` = seconds on the page, only when he left it for part of the time.
- **Lost time** (Bobby, Dec 29: "If the error rate remains high and the negative behaviors remains consistent, then add the lost time to his overall time. That way I have an idea as well"). All numbers are at the top of `shared/amcday.js`:
  lost = off the page in the middle of an AMC problem, in trips of 2 s or more; trips of 10 min or more (`sg.b`) are breaks. Two hub days in a row (from Dec 29) with over half of the first tries wrong and 10 min or more lost add
  the second day's lost minutes to the next day, 30 at most, no carry-over. He makes them up after the 10 careful problems with any practice at a careful pace, right or wrong (up to 3 min a problem, plus up to 1 min of reading before it, `g`). `P.prac[day].add` keeps what a finished day had.
  Parents see on page, lost, total, missed and added on Kids at a glance ("AMC time and lost time"). To switch it off, set `ADD = 0`.
- **Eric's 90 qualified minutes** (Bobby, Dec 30: "90 minutes qualified minutes only"; Eric only, hub days Dec 31 to Jan 22, `MINS` in `shared/amcday.js`). His day ends when the list above is done **and** he has 90 qualified minutes; 10 careful problems or 20 careful tries alone no longer end it.
  Qualified = page in front, his own work, right or wrong, up to 3 min a problem (up to 1 min of reading the last solution included). A problem gives nothing if he left the page in the middle of it (2 s or more), copied, had a side panel open or answered in under 20 s; only that problem is lost, never minutes he has. Every AMC problem counts (set, topic, review, new problems after a mistake, practice, exams, checkpoints, paper problems); lessons, repeats and blanks don't.
  Lost time is added to the 90. On Jan 4, 11 and 18 the practice test counts as 45 (`TESTS`). After the 10, Go opens the mixed review, and a gym round stops after 20 problems. `P.prac[day]` keeps `min` and `of`. He sees his count under every problem; parents see it on Kids at a glance with what gave no minutes. To switch it off, set `MINS = {}`.
- **Points:** nothing changed. The 20 points for AMC still need 45 minutes, so a short finished day can miss them.

## Rules added after the Dec 29, 2026 audit (Bobby: "All three"; `tests/stay.mjs`, `tests/physwait.mjs`)

- **A new problem after a mistake counts only if he stays on the page** (both boys, `stay` in `shared/fixit.js`, `STAY` in `amc/index.html`). Another tab, app or window for 2 s or more (the clock's own 2 s; trips straight from one to the next are one trip), copying, or closing or reloading the page: that problem is set aside and he gets another of the same kind. At most 3 for a mistake, missed and set aside together, and 1 each once 6 were used up in a list. Then the mistake stays open (`open: 1`), he goes on, and the idea comes back in a later set. A problem set aside is saved in `miss` (or as `twin` if it was the last one) with `void`: `left`, `copy` or `closed`. A clean right answer has `ok`, `at`, no `void` and no `h`, `w` or `c` in `sg`. A side panel that is only open is noted (`p`) but doesn't count. The hub's break waits and the screen stays awake meanwhile. Practice tests (`mock/`) and watched checks are unchanged.
- **Eric's choices in Physics open after 10 s on screen** (`phWait` in `physics/app.js`): Endless, Practice, Challenge, checkpoint, unit test, quick quiz. Not typed worksheets, not the second try, not Realm of Forces.
- **Ellis: Factors on Dec 30 and 31 too, from step 1** (`baAgain`, once, at 5 AM on Dec 30), and his later topics two days later (`BA_DAYS`).
- A new version reaches open pages only when `app.js?v=` in `index.html` changes; change the `?v=` of the app frame in `app.js` with it.

## Eric's physics hour, every day from Dec 30, 2026 (`shared/physday.js`, `physics/hour.js`, `physics/ideas.js`, `physics/ideas2.js`, `tests/hour.mjs`)
Bobby, Dec 29: "Eric really needs work on his physics, set 1 hour plan each day plus AMC". Eric only, no end date. It replaces the Tue/Thu/Sat physics plan.
- **The hour** has six parts in this order: warm-up (5, what he still missed first), the idea of the day with a worked example, problems that climb in 4 steps (until 40 counted minutes), up to 5 of his mistakes, the idea in his own words, mixed problems
  until 60. Done = all six parts and 60 counted minutes: `P.hour.days[day].doneAt` in the Physics save.
- **Our numbers, not Bobby's (he gave the hour):** page in front only, 3 minutes at most for one answer; a wrong answer in under 20 s adds nothing, and from the fourth first-try miss in a row in under 40 s neither does that; 3 right in a row on the first try pass a step,
  2 misses in a row bring the step again with a new example, 2 more go one step back; an idea keeps the first place for 3 days at most. All in `shared/physday.js` and `hour.js`.
- **22 ideas** of 4 steps, motion first, then forces, measuring and experiments, energy, waves. Every problem is made fresh; `P.hour.seen` keeps what he has had (worked examples too), so nothing comes twice. After a miss: a hint, then how to work that kind, never the answer.
- **Fixing a mistake** closes it only with a right new problem of that same kind, on the first try, on the page, nothing copied. Otherwise it stays in `P.hour.due` and opens the next warm-up. By kind since Dec 31, see below.
- **Two copies:** `PHYDAY.merge` joins tabs, devices and old pages. The hour is also saved under its own key (`eric_physics_hour`), because a page opened before Dec 30 rewrites `eric_physics_progress` without it. The stopwatch is in `fh_physclock_eric` (not synced).
- **Realm of Forces** waits for the hour after AMC and grammar (`PHYS_GATE` in `app.js`; take "quest" out to undo). No points, no balances, no database change. The answers are events with `m: "hour"`; second tries have `try: 2` and `got`, reading pages `rd: 1`.
- Parents: At a glance has a 7-day table and today's line; the Physics app opened by a parent shows every idea and his explanations. A parent's preview plays on a copy that is thrown away.

## Rules added after the Dec 30, 2026 audit (Bobby: "All four"; first day Dec 31; `tests/dec30.mjs`)

- **Eric's physics, mistakes by kind.** A step can hold several kinds of problems. `P.hour.due` was kept by step, so a right answer of one kind closed a miss of another. Now the key is `idea.step.kind` ("disp.3.0", step from 0). A kind closes only when he gets that kind right
  on the first try, on the page, with nothing copied. A step passes, but a kind he last got wrong there stays open. `reopen()` ran once over the Dec 30 answers and opened the 3 kinds that had closed too early. No answer, step or minute was changed.
- **Eric's physics, qualified minutes** (`qual` in `shared/physday.js`, from `QUAL_FROM`). As in AMC: no minutes for a problem with 2 s or more off the page, a copy, a side panel, or a right or wrong answer in under 20 s; 3 minutes at most for a problem, both tries together.
  Reading the idea and writing his explanation count on the same terms. He sees under every problem what it added, or why nothing. Dec 30 keeps its old count. In the events: `v: 2`, `kd` (kind), `sg` (h hidden, w other window, p panel, c copies).
- **Ellis stays on Factors** (`HOLD_*` in `amc/index.html`) until 4 of his last 5 Factors problems are right on the first try with the page in front. A problem he left (2 s or more), copied or closed is passed over, neither right nor wrong. The five may run over two days. The next topic starts on his next training day,
  and every held day moves the later topics back a day; what no longer fits before Jan 18 falls off the end. The hold also ends when no new Factors problems are left, or when a watched check shows Factors is there. Nothing on the page locks because of it.
- **No pasting where a boy writes in his own words** (`shared/nopaste.js`): reading answers, physics explanations and notes, every "what will you do differently" note, the hub's journal questions, plans and wins. Typing, spelling fixes and Chinese input work; words he cut or copied from his own box may go back in.
  Nothing he wrote is lost. Typed copying from another screen can't be seen.
- **Not changed:** points, balances, held points, locks, tests, watched checks, the database.

## Comet the Code Pup, Jonah's coding game (Jan 1, 2027; `comet/`, `tests/comet.mjs`)
- **What:** Scratch-style blocks (tap or drag) for a child who is just starting to read: pictures, short words, everything read aloud. Six worlds, 32 puzzles: order, fix the bug, loops, patterns, signals, if.
  **My Studio** is free play: friends, places, and blocks that start with Go, a tap, a signal or a bump. Each world brings a new friend to the studio.
- **Files:** `engine.js` (rules, levels, help; no screen, so the test plays every level), `art.js`, `blocks.js` (the editor), `studio.js`, `game.js`, `comet.css`. To add a level: a map, the blocks, `max`, one `sol`; then set `COMET_ALL` in `app.js`.
- **No pressure, on purpose:** no timer he can see, no points, nothing to lose. A world opens after 4 solved puzzles in the one before. Help adds one block at most, never the last one, and never takes his away.
- **In the hub:** a card on Jonah's page (`cometKidHtml`, not a row in `subjects`), a section on his At a glance card, save `jonah_comet` in `app_saves` (app `comet`). It counts toward his play time, breaks, game mix and bedtime lock like his other games.
- A parent opening it (`?p=1`) sees what each world teaches, with everything open. Nothing a parent does there is saved.

## Double days (`tests/double.mjs`)
- `TWICE` in `shared/day.js` lists the dates on which a boy has two rounds of work (Bobby, Dec 27 2026: "Double Ellis's work for today"). Only Ellis, only Dec 27, 2026. To add a day, add its date there and a second topic in `PL_ROUND2` (`amc/index.html`).
- After round 1 (contest set, topic, review, fixes) round 2 opens with new problems; grammar and reading offer a second round when the first is done. The AMC goal and the Piste Duel lock are twice as long.
- Round 2 is saved beside round 1 under `"<date>#2"` (`sprint`, `plan`, grammar `days`, reading `days`). AMC answers keep the plain date and carry `r: 2`. No extra points: the day's 10 AMC points come after both rounds, grammar and reading pay for round 1.

## Tests and deploys
- `npm install && npx playwright install chromium` once, then `npm test`:
  - `tests/check.mjs`: every JS file and inline script parses; no secret keys committed.
  - `tests/smoke.mjs`: opens the hub and all 16 apps (inside a frame, like the hub does) in headless Chrome; fails on any JavaScript error.
  - `tests/audit.mjs` (jsdom): the Dec 23 learning-audit fixes: AMC checkpoints avoid kinds seen today, a kind pauses after 3 misses, two AMC copies keep each other's answers, Grammar Gym pace check, Daily Reading idle clock.
  - Offline sandbox: `SMOKE_OFFLINE=1 CHROME_PATH=/usr/bin/google-chrome node tests/smoke.mjs`.
- GitHub Actions **CI** runs both on every push.
- **Gate deploys on tests (one-time switch, recommended):** Settings → Pages → Source → *GitHub Actions*, then Settings → Variables → `PAGES_VIA_ACTIONS` = `true`. After that a push only goes live if the tests pass. Until then, Pages publishes every push directly.
- **Cache-busting:** when `app.js` changes, bump `?v=` in `index.html` so tablets don't keep the old copy. The boys' pages also look for a new `app.js?v=` every
  5 minutes and take it between problems or when an app opens or closes, so **bump it on every publish**, app-only changes included.

## Monitoring
- **Health check** (GitHub Actions, every 30 min): site and database must answer 200. On failure an issue labelled `outage` opens (GitHub emails you); it closes itself on recovery.
- **App errors:** any JavaScript error on a family device is saved to `client_errors` (signed-in users only, ≤40/person/day, kept 60 days). Parents see them on **Family → 🩺 System health**.
- **Fair-play flags:** Dashboard → each boy's 🛡️ panel. New rules: 🧽 *history_rewritten* (high), 🔤 *journal_unchecked* (low).
- Supabase advisors: run `get_advisors` (security + performance) after every schema change. Remaining known items are intentional; see "Accepted findings".

## Backups and restore
- **Supabase Free plan has no automatic backups you can restore yourself.** Options, cheapest first:
  1. *App progress:* `private.app_saves_history` keeps 21 days of daily copies. To restore a boy's app (ask Claude or run in SQL):
     `update app_saves s set data = h.data from private.app_saves_history h where h.id = <id> and s.kid = h.kid and s.app = h.app;`
     Find the id with `select id, day, kind, saved_at from private.app_saves_history where kid='eric' and app='amc' order by saved_at desc;`
  2. *Weekly schema snapshot:* `.github/workflows/schema-snapshot.yml` writes `supabase/schema.sql`. Needs the repo secret `SUPABASE_DB_URL`
     (Supabase → Project Settings → Database → connection string, session pooler) and **only runs while the repo is private**.
  3. *Full daily backups + point-in-time restore:* Supabase Pro ($25/mo) — recommended before other families' data lives here.
- Code: GitHub is the source of truth. `supabase/migrations/` holds the migrations written from 2026-11-26 on; earlier ones live in the
  database's migration history (51 entries) and will be captured by the schema snapshot.

## Site or database down
1. Check https://status.supabase.com and https://www.githubstatus.com.
2. Supabase project paused? Free projects pause after 7 days with no activity: Dashboard → Restore. (Daily use prevents this.)
3. Site loads but shows an error: Family → 🩺 System health, or the browser console. Roll back with `git revert <commit>` and push.

## Accepted findings (reviewed 2026-11-26)
- `my_journal_replies` is a SECURITY DEFINER view on purpose: it shows a boy only his own replies and hides internal columns.
- `SECURITY DEFINER` RPCs callable by signed-in users: each checks the caller's role inside the function.
- Leaked-password protection is off (needs Supabase Pro). Kids use PINs set by parents; parents use magic links.

## Known limits (client-trusted, by design for now)
- The apps compute right/wrong in the browser; a determined, technical child could forge answers. The server caps how much that can be worth
  (time-backed points, daily caps, nightly flags) and keeps history so it's detectable. Moving answer-checking to the server is on the roadmap.
- Ellis's "fencing game" and "fencing journal" habit checks are still app-screen only.

## Intellectual property
- Code is proprietary: see `LICENSE`. **The GitHub repo is currently public**, which exposes the source and weakens trade-secret protection.
  Options: make the repo private and host on Netlify/Cloudflare Pages (free with private repos), or GitHub Pro ($4/mo) to keep Pages.

## How writing is graded (from Dec 27, 2026)

Point amounts did not change; what it takes to earn them did. Rules only, on the device: they read patterns, not meaning.

- **Reading, +5 for the written answer:** it must address the question (`reading/answers.js`, one list per piece of what the question asks for) and have no flagged mistakes. If it doesn't, he sees which part is missing and can fix it, or finish without the +5. Saved per day: `wok` (addressed it), `wtry` (times it came back), `strong` (+5 earned). **New pieces need an entry in `answers.js`**; `tests/grading.mjs` fails without one.
- **Journal, Thinking 0 to 5 (`shared/jthink.js`):** a reason, lesson, question, feeling or choice counts only when something specific follows it. Filler phrases and a copied earlier entry are named. The writing score stops at 60, 70 or 80 while Thinking is 0, 1 or 2 (`traits.v` = 2, `traits.craft` = the score before that limit).
- Entries dated before Dec 27 keep the old count, also when he fixes them later.
- Test: `node tests/grading.mjs`.

## How time is counted (Dec 25, 2026)

One number per boy, subject and day: `public.app_time.secs`. Read that and nothing else. Add `public.fencing_classes` separately; the journal's own minutes are not in it.

- **What counts:** touches up to 2 minutes apart with the page on screen, and up to 3 minutes of thinking on a problem he then answers (contest sets, checkpoints and practice tests included). Longer gaps don't.
- **The clock stops when he leaves the page** (since Dec 30, 2026): another tab, app or window, or the side panel, for 2 s or more, for every subject. The page looks twice a second (`frontClock` in app.js) and sends where it was: `private.app_front`, kind `f` in front, `h` out of sight, `w` behind another window. A phone or a second computer beside him can't be seen. Answers saved before that carry their own count of seconds off the page, so Dec 28 and 29 were recounted with it (the exact minute of a short trip is a guess on those two days). Dec 23 to 27 keep their numbers. The AMC page's own minutes, which unlock the games, stop behind another window too. The hub's 5-minute break cover isn't work, and it waits until a contest set or exam is handed in (`window.fhTimed`).
- **Two windows or devices:** each moment counts once, for the subject opened last.
- **How:** the hub page sends stretches with start and end times (`log_app_spans` → `private.app_spans`). `private.work_time(kid, day)` joins them with the apps' answer logs: `private.work_parts` (when each answer was open and how many of its seconds count) → `work_pieces` (where those seconds lie, and the time off the page) → `work_segments` (one subject at a time). The daily chart draws the same stretches: `select * from private.day_timeline()`. The same function runs with every save and in the nightly jobs, so the number doesn't change method during the day.
- **Checking a day:** `select * from private.work_time('<kid>', '<day>')`. `touch_secs` far below `answer_secs` means the page missed taps; `app_spans.healed` counts how often it had to listen again. Dec 25 to 29 the hub didn't hear clicks inside the AMC, grammar and physics pages; since then every app page also reports its own taps (`window.fhTouch`, end of `shared/day.js`, so every new app page needs that file).
- **`live_secs`** is the old 90-second clock. Points, habit taps and the AMC focus award use whichever clock is larger, so better counting never makes them harder to earn.
- **Not counted:** a checkpoint question voided because he left the page. Stretches kept from a closed or offline page are saved later (`src` = `late`), up to 6 days.
- Days before Dec 23, 2026 keep the old method.
- The day chart is `private.day_timeline(day)`; time off the page alone is `private.off_page(kid, day)`.
- Test: `node tests/time.mjs`.
