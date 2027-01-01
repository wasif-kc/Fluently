# Fluently: progress notes

Read this at the start of every session (CLAUDE.md section 0).

## Session 6 (1 Jan 2027): two mixed drills before sign-in

Requested: let visitors try two drills before asking for Gmail, with neutral wording because the whole site is free, and gentle reasons to sign up (CLAUDE.md 3.8). **Approved by Tonim and published on 1 Jan 2027** (PR #10; the publish run also released the new security rules). Checked on the live site on a computer and a phone, with the visitor count blocked so the check wasn't counted.
- Mixed drill 1 "Fast food" (Task 2): tenses, agreement, conjunctions, countable nouns, articles, prepositions. Mixed drill 2 "Travel to work" (Task 1, a bar chart): comma splices, data language, relative clauses, passive, word form, parallel structure. Each has 6 errors, 3 blanks and no hint limit. No rules or flashcards.
- Excel: new `MixedDrills` sheet; 2 Drills, 12 Errors and 6 Blanks rows (tags MIX1, MIX2); one sentence added to the README sheet. 18 new AppText rows: `land.try`, `land.continue`, `land.try_note`, `land.or`, `land.done_*` (6), `bar.signin`, `mixed.*` (4), `res.guest`, `dash.mixed`, `privacy.guest`. No existing row changed.
- New anonymous daily counters (`src/lib/funnel.ts`, `funnel/{day}`), shown on the admin page. **The new security rules must be published with the site** (the publish button and `npm run deploy` both do this).

Still to do: Tonim tries the real Google sign-in once on a phone and once on a computer (the tests use a pretend sign-in).
- Built from Tonim's plan (PLAN_LANDING_PAGE) and the patch made for it; applied cleanly on main (PR #9). As Tonim asked, the plan is not kept as a separate file: everything in it is now in CLAUDE.md (sections 1, 2.1, 3.2–3.5, 3.8, 5, 6.1, 6.3, 6.6–6.8, 8 and 11), `docs/IELTS_Grammar_Project_Brief.md`, `HOW-TO-UPDATE.md` and `README.md`.
- Added while checking: the "Developed by" line now stays on the right when a page has no how-to line (the sign-in page after both drills); the browser test checks it, looks for "free lesson / trial / unlock / upgrade" on the first page, the results and the sign-in page, and takes a picture of the end of the results.
- Checked against the real database: the count request is understood and, until the new rules are published, refused (so nothing was stored).
- Tests: 581 unit, 14 rules, browser walk-through on a computer and a phone (all pass).


## Session 5 (11 Dec 2026): reset a topic

Requested: a way to go back to a topic's rules for revision. Added a **reset per topic** (CLAUDE.md "Changed 11 Dec").
- Where: a ↺ button on each dashboard card that has progress (with the word "Reset" on tablets and phones), and a "↺ Reset this topic" link under the drill list on the drill page.
- Always asks first: "Start {unit} again?" with Cancel / "Reset and start again".
- What it clears: that topic's rules read, warm-up cards and drill scores (Firestore `grammar.{TAG}` deleted) and its unfinished drill answers on the device. Then it opens the topic's rules; the warm-up and drills lock again. Other topics and the streak are kept.
- Counted in `resets.{TAG}` (count, lastAt); the admin page has a new "Times reset" column.
- New AppText rows (page "Reset topic"): `reset.button`, `reset.button_label`, `reset.short`, `reset.title`, `reset.body`, `reset.confirm`, `reset.cancel`. No other cell changed.
- Tests: rules test for resetting (own document only) and a browser walk-through of the reset (all pass: 558 unit, 11 rules, browser).
- 12 Dec: on some phones a long topic name ran under the Reset button (the phone styles cancelled the space kept for it). Moved the button to the bottom-right corner of the card, beside the short status line, which keeps that corner clear. Checked at 10 widths from 360 to 1440 px: no overlap.
- GitHub MCP tools are retired in this setup: pull requests, merges and the publish button are done with `gh api` (REST).


## Session 4 (15 Nov 2026): smaller first visit and caching

Measured what a brand-new visitor downloads (compressed sizes):

| | Before | After |
|---|---|---|
| Sign-in page, new visitor | 335 KB, 7 files | **166 KB**, 9 files |
| Phones, every visit | + Google's sign-in helper | only when "Continue with Google" is pressed |
| Signed-in dashboard, fresh device | about 370 KB | **277 KB** (includes the database code) |
| Opening a rule page after that | (already in the big file) | 11 KB (lesson + page) |
| **Live site, measured** (phone): new visitor | ~340 KB + Google helper | **172 KB** in 9 requests |
| **Live site, measured** (phone): same visitor comes back | page + lessons re-sent | **0.9 KB** (everything else from the phone's cache; unchanged files get a 0-byte 304) |

What changed:
- Firestore code is loaded only after sign-in (`src/lib/db.ts`, `loadDb()` in `src/firebase.ts`); a returning student's device starts loading it straight away (`fluently:signedIn` note in local storage).
- Auth is set up without the popup/redirect helper; it is passed to `signInWithPopup` / `signInWithRedirect` / `getRedirectResult` only when used. A returning phone sign-in is checked only if one was started in that tab (`fluently:redirect` in session storage). Tested both paths with the auth emulator: OK.
- Each page (rules, warm-up, drill, privacy, profile setup, admin) is its own file. After a signed-in page loads, the three lesson pages are fetched quietly (about 12 KB) so moving around is instant and works offline.
- Libraries (React, Firebase sign-in) are separate files whose names do not change when the app changes, so returning visitors keep them.
- Fonts: Inter is one variable file (48 KB for all weights, was up to 5 files of 24 KB); Open Sans and Atkinson load only the Latin alphabet. The stylesheet went from 24 KB to 8 KB.
- Caching (`firebase.json`): pages and lessons `public, max-age=0, s-maxage=86400` (browsers always check; Firebase's network keeps a copy, cleared on every publish, so unchanged files get a 0-byte "304" reply. Plain `no-cache` made Firebase re-send the whole file every time; before, Firebase's default let browsers keep the page for an hour, which could show a blank page right after an update); `/assets/**` kept for a year; missing old assets return 404; the app reloads once if an open tab asks for an old file, and shows "This lesson couldn't load…" with Retry if a page file cannot be downloaded (e.g. offline).
- This session's cloud environment now allows `apis.google.com` and `fluently-b9f39.web.app` (new personal environment "Fluently"), so sign-in and the live site can be checked from here.


## Session 3 (15 Nov 2026): fixes from the live site

Requested after testing the live site; CLAUDE.md updated (look for "Changed 15 Nov").

| Request | Done |
|---|---|
| (?) tip cut off on the left on phones | Tip is kept inside the screen and opens upwards near the bottom. |
| Remove the tagline | Logo is now "Fluently · IELTS" only (top bar and sign-in page). AppText row `bar.tagline` deleted (it was one I added). |
| Streak only on the dashboard | Done. |
| I/me instead of we | All wording rows updated (`setup.*`, `privacy.*`); error messages made neutral (`err.load`, `err.notfound_text`). |
| Privacy: report mistakes/bugs | New section `privacy.report_h` / `privacy.report` with both contact emails. |
| "Rule in one line": one line per sentence, box centred | Split by the content script (Excel unchanged); box sized to its text and centred, text left-aligned. |
| Flashcards jiggle | The 3D flip made the card row taller for a moment; the row no longer changes size (measured: nothing moves now). |
| Deleting words | 🗑 button (or an empty box) deletes the selected words; deleted words show struck through and can be undone with ↺. 41 of the 265 errors are fixed this way. Results say "You removed **have**". |
| Footer how-to as steps | Shown as 1, 2, 3 in a light teal box (one step per sentence). |
| More phone-friendly | Compact drill header; keyboard opens on the first tap on iPhone; no double-tap zoom or text-selection pop-ups on words; hover effects only on devices with a mouse; results open at the top; smaller paddings on phones. |
| Streak check | New browser test fakes the date: 0 → 1 → same day 1 → next day 2 → 3 → after a gap 0 → 1. All pass. |

AppText now: 41 original rows + 126 added (6 new: `privacy.report_h`, `privacy.report`, `drill.delete_fix`, `drill.restore_fix`, `drill.fix_placeholder`, `res.removed`; 1 removed: `bar.tagline`).


## Session 2 (13 Nov 2026)

### Answers to the open questions (CLAUDE.md section 10)
- Admin emails: kishoarwasif2000@gmail.com, kishoarwasif@gmail.com (in `fluently.config.json` and `firestore.rules`).
- Contact emails for the privacy page: both of the above (shown as "a or b").
- Domain: none yet. Launch on the free address https://fluently-b9f39.web.app
- Test Google account: kishoarfisaw@gmail.com (for trying the live site as a student).

### Done
- Firebase project `fluently-b9f39` connected (`fluently.config.json`, `.firebaserc`).
- Checked with read-only calls: Google sign-in is on; Firestore exists and is locked; `fluently-b9f39.web.app` and `.firebaseapp.com` are authorised domains.
- Privacy wording now final apart from Tonim's approval. Changed `privacy.sell` to "We never sell your data or share it with advertisers or other companies." (Firebase stores it, so "share with anyone" was not accurate.)
- Added one more AppText row: `privacy.or` ("or", joins the two contact emails). AppText now has 121 added rows in total.
- All tests pass: 554 unit, 10 rules, full browser test.

### Publishing
- Attempt 1 ([wasif-kc/Fluently#1](https://github.com/wasif-kc/Fluently/pull/1) merged): content, tests and build passed; the publish step stopped before uploading anything, because the `firebase-adminsdk` service account had no serviceusage permission (403).
- The user then gave that account the roles **Firebase Admin** and **Service Usage Consumer**, and added `https://fluently-b9f39.web.app/__/auth/handler` to the OAuth client's redirect URIs. Checked: Google now accepts it, so `authDomain` is now `fluently-b9f39.web.app` (redirect sign-in works on iPhones and Firefox).
- Workflows moved to actions/checkout@v5 and actions/setup-node@v5.
- Attempt 2 ([wasif-kc/Fluently#2](https://github.com/wasif-kc/Fluently/pull/2) merged): **"Deploy complete"**. Security rules released, 150 files uploaded. **Live at https://fluently-b9f39.web.app**

### Next
1. The user tries the live site: sign in on a computer and on a phone (test account kishoarfisaw@gmail.com), finish a warm-up and a drill, and open /admin with an admin email.
2. Tonim approves the privacy wording (or sends changes for the `privacy.*` AppText rows).
3. Later: connect a custom domain when one is bought (add it in Firebase Hosting, add it to Auth's authorised domains and to the OAuth redirect URIs, then update `authDomain`).

### Open problems
- This cloud machine's network blocks `*.firebaseapp.com`, `*.web.app` and `apis.google.com`, so the real Google popup cannot be tested here (only through the emulators). Test the live site from a normal browser.


## Session 1 (13 Nov 2026)

### Done
Build stages 1–11 are built and tested on the local "pretend Firebase" (the emulators). Nothing is published yet.

| Stage | Status |
|---|---|
| 1 Setup | React + Vite + TypeScript, fonts, colours, top bar, footer, settings file (`fluently.config.json`). |
| 2 Content script + answer checker | `npm run content` with all checks; engine in `src/lib/engine.js`; `npm test` (554 tests: every error, every blank, broken-Excel checks, progress rules). |
| 3 Sign-in | Landing page, Google sign-in (popup on computers, redirect on phones), first-visit profile screen with unticked email box, user document, security rules + 10 rules tests (`npm run test:rules`). |
| 4 Dashboard | Welcome line, progress block, 12 topic cards, Coming Soon card, "Pick up where you left off", 3-step tour. |
| 5 Profile menu | Name edit, 4 fonts, text size 90–130%, dark mode, email switch (time recorded), Privacy, Sign out. |
| 6 Rule page | 75/25 with "On this page", Sections dropdown on phones, Next rule / Start warm-up, Further study links. |
| 7 Warm-up | 10 flip cards, dots + counter, arrows and swipe, Start drills locked until all 10 turned. |
| 8 Drill page | Tap/stretch selection, correction box, blanks with (?) tips, 2 hints, clock, exit confirm, check, results pop-up, review mode, retakes, unlocking, hideable drill list (drawer on phones). |
| 9 Streak and stats | Streak by local date, errors-only stats, weakest area. |
| 10 Admin + Privacy | `/admin` (totals, new per week, active 7/30 days, per-unit stats, opted-in list + CSV). Privacy page wording is in AppText. |
| 11 Test pass | `npm test`, `npm run test:rules`, `npm run test:browser` (signs in, rules, warm-up, a drill, results, saved progress, dark mode, phone size) all pass. |

### AppText rows added (120 rows, at the bottom of the AppText sheet)
No other cell in the workbook was changed. New rows by page:
- Top bar (2): bar.tagline, bar.streak
- Landing page (5): land.*
- First visit (10): setup.*, tour.skip/next/done/step
- Dashboard (15): dash.progress_*, dash.stat_*, dash.start_first, dash.coming_soon_card, status.* (card status lines), place.* (resume button)
- Profile menu (10): menu.*
- Rule page (6), Warm-up (7, including warm.howto for the footer), Drill page (28), Results pop-up (12)
- Errors and empty states (7): err.*
- Privacy page (18): privacy.* (the whole privacy text; `{email}` is filled from the settings file)

### Next
1. Tonim creates the Firebase project (free Spark plan) and sends the web-app config. Then Claude puts it in `fluently.config.json` (set `authDomain` to `<project>.web.app` so phone sign-in works).
2. Answers to the open questions: admin emails, contact email, domain, test account (CLAUDE.md section 10).
3. Tonim reads and approves the privacy wording (AppText rows privacy.*).
4. Publish (stage 12): either `npm run deploy` on a computer with Node, or the "Publish Fluently" button on GitHub (needs a `FIREBASE_SERVICE_ACCOUNT` secret). Ask Tonim before publishing.
5. Add the hosting address to Firebase Auth → Settings → Authorized domains (`.web.app` is usually there already).

### Notes for the next session (how things were built)
- Addresses use unit names, not tags: `/grammar/subject-verb-agreement/drill/4`.
- Extra fields in `users/{uid}` beyond CLAUDE.md 3.3: `grammar.{TAG}.lastPage`, `lastSection`, `lastDrill` (so a topic card reopens where the student was). Times are stored as numbers (milliseconds).
- After a drill is checked, "Pick up where you left off" points to the next drill.
- The content files keep each sentence's original spacing (`sp`), so "18–30" and "café" display as written; words written together (like "2000s") are selected as one piece.
- Saving the box with the same words as the original removes the edit (it is not a change).
- The security rules are generated from `fluently.config.json` by `npm run rules` (the admin list lives in one place).
- On this cloud machine the emulator cannot reload rules while running (proxy quirk): restart it after changing admin emails.
- The JS bundle is about 280 KB compressed, mostly Firebase.

### Open problems
- None blocking. Waiting for Tonim's Firebase project and answers.
