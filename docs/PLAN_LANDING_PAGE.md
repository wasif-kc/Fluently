# Plan: two mixed drills before sign-in

**For Claude Code working in `wasif-kc/Fluently`.** Read `CLAUDE.md` and `PROGRESS.md` first. Everything you need is in this file. Nothing below is in the repository yet.

## 1. Goal

People leave because they must sign in with Google before seeing anything. Let visitors do two drills first, then invite them to sign in.

**The whole platform is free.** An earlier draft called these "free lessons", which sounded as if payment starts after sign-in. So:

- Call them **Mixed drill 1** and **Mixed drill 2** everywhere, including web addresses.
- Never write "free lesson", "trial", "unlock" or "upgrade". The word "free" may only describe all of Fluently.
- Describe sign-in as what it is: a way to save progress and open the 12 topics.

## 2. How to start

**If you have the file `mixed-drills.patch`:** it holds the finished, tested change, made on commit `411491d` (PR #9).

1. Make a branch from main called `mixed-drills`.
2. Run `git apply --3way --binary mixed-drills.patch`.
3. Run `npm ci` if needed, then `npm run content`. The patch leaves out the generated files in `public/content/grammar/`, and this creates them. Commit them too.
4. Check the result against sections 3 to 7, then do section 8.

If the Excel file conflicts because main has moved on, keep main's Excel and add the rows from sections 5 and 6 to it.

**If you don't have the patch:** build it from sections 3 to 7.

## 3. What a visitor sees

1. **First page:** the present description, a large teal "Start practicing →" button, then "No sign-in needed for the first two mixed drills." under it, then a small "or" with a thin line on each side, then "Continue with Google" and Privacy. After one drill, the button says "Continue practicing" and the rest stays the same.
2. **Mixed drill 1** opens straight on the normal drill page. No rules and no flashcards. 6 errors, 3 blanks, and no limit on hints. The left panel lists the two mixed drills and has no reset link. The top bar has a small "Sign in" button.
3. **Results:** the normal pop-up, plus one quiet line at the end (`res.guest`). The button is "Next drill".
4. **Mixed drill 2:** the same. The button is "See what to practice next".
5. **Sign-in page after both drills:** the visitor's own score, up to 3 topics they made mistakes in, what sign-in gives them, "Everything on Fluently is free." in bold on its own line, the Google button, and a short note about emails.
6. **After sign-in:** scores and streak are in the account. "Start your first topic" opens a topic they made mistakes in.

Every other topic still asks for sign-in. Signed-in lessons keep their rules, flashcards and 2-hint limit.

## 4. Gentle sign-up nudges

| Nudge | Where | Why it helps |
|---|---|---|
| Their own score | Sign-in page after both drills | They have something worth keeping |
| Topics to practice next, from their own mistakes | Same page | Signing in leads to something personal |
| "Want to keep this result?" | One line at the end of each results pop-up | Offers sign-in when they have just finished something |
| "No email updates unless you ask for them" | Under the Google button | Answers the usual worry about giving a Gmail address |
| First topic chosen from their mistakes | Dashboard, new students only | Gives them a clear next step after signing up |

**Limits:** no pop-ups, countdowns, invented numbers, reviews or "only today" messages. Nothing may block or interrupt a drill.

## 5. Wording (add to the AppText sheet and `src/lib/textDefaults.json`)

Words in curly brackets are filled in by the app. Don't change existing rows.

| text_id | page | text |
|---|---|---|
| `land.try` | Landing page | Start practicing |
| `land.continue` | Landing page | Continue practicing |
| `land.try_note` | Landing page | No sign-in needed for the first two mixed drills. |
| `land.or` | Landing page | or |
| `land.done_title` | Landing page | You fixed {fixed} of {total} errors |
| `land.done_topics` | Landing page | Good topics to practice next: |
| `land.done_perfect` | Landing page | You got every one. The topic drills go further into each rule. |
| `land.done_text` | Landing page | Sign in to keep this progress and open all {topics} topics, with clear rules, warm-up cards and {drills} drills. |
| `land.done_free` | Landing page | Everything on Fluently is free. |
| `land.done_note` | Landing page | Your progress follows you to any device you use. No email updates unless you ask for them. |
| `bar.signin` | Top bar | Sign in |
| `mixed.complete` | Mixed drills | {n}% of this drill complete |
| `mixed.keep_going` | Mixed drills | See what to practice next |
| `mixed.hints` | Mixed drills | Tap for a hint |
| `res.guest` | Results pop-up | Want to keep this result? You can sign in at any time. Everything on Fluently is free. |
| `mixed.not_started` | Dashboard | Not started yet |
| `dash.mixed` | Dashboard | Mixed drills |
| `privacy.guest` | Privacy page | If you practice without signing in, your answers and progress stay on your own device until you sign in. I also count how many visitors open the site and start or finish each of the two mixed drills. These are daily totals only, with no names, emails or other personal details. |

On the sign-in page after both drills, leave out the footer line (`land.howto`), so the page asks for sign-in only once.

`land.done_free` stands on its own line in bold, slightly larger than the text above it, with a clear gap above and below.

`land.done_perfect` replaces `land.done_topics` when the visitor fixed every error. After Mixed drill 1, use the existing `drill.next` ("Next drill").

## 6. Content (Excel)

Add a sheet **MixedDrills** after Units, with the columns `order`, `tag`, `drill_name`, `summary`:

| order | tag | drill_name | summary |
|---|---|---|---|
| 1 | MIX1 | Mixed drill 1 | Mixed grammar: agreement, articles, tenses, countable nouns, prepositions and conjunctions. |
| 2 | MIX2 | Mixed drill 2 | Mixed grammar: passives, relative clauses, punctuation, word form, parallel structure and data language. |

Then add the rows below to Drills, Errors and Blanks. Copy the formulas in the light-blue columns down from the row above. Edit with openpyxl, because SheetJS loses the formatting.

### Mixed drill 1: Fast food (MIX1)

**Drills row:** drill_id `MIX1-01`, unit_tag `MIX1`, drill_no 1, level Guided, task_type Task 2, topic "Fast food", time_limit_min 8, show_error_count Y, show_sentence_locations N, sentence_locations "1, 2, 3, 4, 6 and 8", status approved.

**paragraph:**

```
(1) Over the past twenty years, fast food became a normal part of life in many cities. (2) The number of children who eat it every day are rising, and doctors are increasingly [[B1]] about the effects. (3) Although these meals are cheap and convenient, but they usually contain too much salt and sugar. (4) Many parents work long hours and have few time to cook at home. (5) As a result, takeaway meals often [[B2]] the fresh food that families used to prepare together. (6) Schools can play important role in changing these habits. (7) For example, cooking classes teach students how to prepare healthy meals at a low [[B3]]. (8) In my view, this kind of education depends of support from both parents and the government.
```

**Errors rows** (is_review N, status approved):

```
MIX1-01-E1  sentence 1  error_tag TNS
  wrong_text:     became
  accepted_fixes: has become
  hint:           Does this time phrase describe a finished time, or a time up to now?
  explanation:    Tenses: over the past twenty years continues up to now, so use the present perfect.
MIX1-01-E2  sentence 2  error_tag SVA
  wrong_text:     are rising
  accepted_fixes: is rising | has been rising | has risen | is increasing | is growing
  hint:           Is the verb about the children or about the number?
  explanation:    Subject–Verb Agreement: the number of + plural noun takes a singular verb.
MIX1-01-E3  sentence 3  error_tag CONJ
  wrong_text:     but they
  accepted_fixes: they
  hint:           Does the sentence already have a contrast word?
  explanation:    Conjunctions: although and but cannot be used together.
MIX1-01-E4  sentence 4  error_tag CNT
  wrong_text:     few
  accepted_fixes: little | very little | too little | limited
  hint:           Can time be counted here?
  explanation:    Countable and Uncountable Nouns: time is uncountable here, so use little, not few.
MIX1-01-E5  sentence 6  error_tag ART
  wrong_text:     important role
  accepted_fixes: an important role | important roles
  hint:           Role is a singular countable noun. What does it need before it?
  explanation:    Articles: a singular countable noun needs an article.
MIX1-01-E6  sentence 8  error_tag PREP
  wrong_text:     depends of
  accepted_fixes: depends on | relies on
  hint:           Which preposition always follows depend?
  explanation:    Dependent Prepositions: depend always takes on.
```

**Blanks rows** (status approved):

```
MIX1-01-B1  token B1  sentence 2
  accepted_answers: worried | concerned | anxious
  first_letter: w or c or a   word_class: adjective
  meaning: feeling that something bad may happen
MIX1-01-B2  token B2  sentence 5
  accepted_answers: replace | displace | supplant
  first_letter: r or d   word_class: verb
  meaning: take the position of something else
MIX1-01-B3  token B3  sentence 7
  accepted_answers: cost | price
  first_letter: c or p   word_class: noun
  meaning: the amount of money you pay for something
```

### Mixed drill 2: Travel to work (MIX2)

**Drills row:** drill_id `MIX2-01`, unit_tag `MIX2`, drill_no 1, level Guided, task_type Task 1, topic "Travel to work", time_limit_min 8, show_error_count Y, show_sentence_locations N, sentence_locations "2, 3, 4, 5, 7 and 8", status approved.

**paragraph:**

```
(1) The bar chart [[B1]] how people in one city traveled to work in 2000 and 2020. (2) In 2000, the car was the most popular choice, it was used by 60% of workers. (3) By 2020, this figure had dropped from 60% by 45%. (4) In contrast, the proportion of people which cycled to work rose [[B2]], from 5% to 20%. (5) The bus was took by 25% of workers in both years, so its figure remained [[B3]]. (6) Only 10% of people walked to work in each year, which made this the least common option in 2020. (7) Overall, the most noticeable change was the grow in cycling. (8) By the end of the period, residents were driving less, cycling more and still used the bus as often as before.
```

**Errors rows** (is_review N, status approved):

```
MIX2-01-E1  sentence 2  error_tag PUNC
  wrong_text:     choice, it
  accepted_fixes: choice. It | choice; it | choice, and it | choice and it | choice, as it | choice as it | choice, which | choice, and | choice and
  hint:           Could both sides of the comma stand alone as sentences?
  explanation:    Comma Splices: a comma alone cannot join two sentences.
MIX2-01-E2  sentence 3  error_tag T1
  wrong_text:     by 45%
  accepted_fixes: to 45%
  hint:           Is 45% the size of the drop, or the figure at the end?
  explanation:    Task 1 Data Language: use from … to … for the start and end figures, and by for the size of a change.
MIX2-01-E3  sentence 4  error_tag REL
  wrong_text:     which
  accepted_fixes: who | that
  hint:           Are we describing people or things?
  explanation:    Relative Clauses: use who or that for people.
MIX2-01-E4  sentence 5  error_tag PASS
  wrong_text:     was took
  accepted_fixes: was taken | was used | was chosen
  hint:           Which form of take follows was?
  explanation:    Passive Voice: use be + past participle. The past participle of take is taken.
MIX2-01-E5  sentence 7  error_tag WF
  wrong_text:     grow
  accepted_fixes: growth | rise | increase
  hint:           After the, do we need a noun or a verb?
  explanation:    Word Form: after the, use a noun.
MIX2-01-E6  sentence 8  error_tag PAR
  wrong_text:     still used
  accepted_fixes: still using | using
  hint:           The list starts with driving and cycling. Does the last verb match?
  explanation:    Parallel Structure: all items in a list need the same form.
```

**Blanks rows** (status approved):

```
MIX2-01-B1  token B1  sentence 1
  accepted_answers: shows | illustrates | compares | presents | depicts | demonstrates
  first_letter: s or i or c   word_class: verb (present simple)
  meaning: gives information in a picture
MIX2-01-B2  token B2  sentence 4
  accepted_answers: sharply | significantly | considerably | dramatically | substantially | steeply | markedly | rapidly
  first_letter: s or c or d   word_class: adverb
  meaning: by a large amount
MIX2-01-B3  token B3  sentence 5
  accepted_answers: stable | steady | unchanged | constant | the same
  first_letter: s or u or c   word_class: adjective
  meaning: not going up or down
```

## 7. How to build it

**Content script (`scripts/build-content.mjs`)**
- Read MixedDrills and build each row like a unit, but with no rules or cards, exactly one drill, and 5 to 6 errors allowed.
- Write `MIX1.json` and `MIX2.json`. List them in `index.json` under `mixedDrills`, separate from `units`, with `mixed: true`.
- The drill title is "Mixed drill 1 · Fast food". Each error also carries `topic` (its `error_tag`), which must be a tag in Units.

**Pages**
- `src/App.tsx`: signed-out visitors can open `/grammar/mixed-drill-1/drill/1` and `/grammar/mixed-drill-2/drill/1`. Any other lesson address shows the landing page.
- `DrillPage.tsx`: mixed drills skip the warm-up lock. Each hint click moves to the next unfixed error, then starts again from the first. Save `missed` (the topics not fixed) with the score. Don't change `last`, so "Pick up where you left off" still means a topic.
- `Landing.tsx`, `ResultsModal.tsx`, `Layout.tsx`, `Dashboard.tsx`, `Privacy.tsx`: as in sections 3 to 5. Show `privacy.guest` under "What I store".
- The dashboard shows a "Mixed drills" heading with both cards only for students who tried them. They count in the totals but never as the weakest area.
- Rules and warm-up addresses for a mixed drill show "Page not found".

**Progress before sign-in (`src/state/user.tsx`)**
- Keep it on the device under `fluently:guest`, in the same shape as the account (`grammar.MIX1`, `grammar.MIX2`, `streak`).
- New student: copy it into the new account. Existing student: add only the mixed drills their account doesn't have. Then clear the device copy.
- Unfinished mixed-drill answers use one device key for everyone, so signing in part-way loses nothing.

**Anonymous counting (`src/lib/funnel.ts`)**
- Count `visit`, `start1`, `finish1`, `start2` and `finish2`, once per device, signed-out visitors only.
- Store daily totals in `funnel/{day}`, where day is the number of days since 1 Jan 1970 (UTC). Send one small web request to Firestore, so visitors still don't download the database code.
- Security rules (`scripts/rules-template.mjs`): anyone may add exactly 1 to one of those five fields in today's document. Only admins can read. Nobody can delete.
- The admin page shows the last 30 days beside the number of new students.
- No names, emails or other personal details. Anyone could inflate these totals on purpose, so treat them as a guide.

**Documents:** add this to `CLAUDE.md` as section 3.8, including the wording rule in section 1, and add a session to `PROGRESS.md`. The patch already does both.

## 8. Check, then hand over

1. `npm test`, `npm run test:rules`, `npm run test:browser` and `npm run build` all pass. In the browser test, check both drills on a computer and a phone, sign-in for a new and an existing student, and that the page text never says "free lesson", "trial" or "unlock".
2. Show Tonim screenshots of the first page, both drills, the results and the sign-in page.
3. Ask Tonim to approve the two paragraphs and the new privacy text (`privacy.guest`).
4. Open a pull request. **Don't publish without Tonim's yes.** Merging doesn't publish. The site updates only through "Publish Fluently" on GitHub or `npm run deploy`. Both also publish the security rules, which the counting needs.
5. After publishing, try the real Google sign-in once on a phone and once on a computer. The tests only use a pretend sign-in.
