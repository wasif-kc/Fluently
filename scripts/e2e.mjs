// npm run test:browser
// A scripted browser test against the local pretend Firebase (emulators):
// signs in with a test account, reads rules, finishes the warm-up and one drill, checks the results,
// then checks a phone-sized screen and dark mode. Screenshots go to test-results/.
//
// It needs the emulators running (npm run test:browser starts them for you).

import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mixedDrills } from './e2e-mixed.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'test-results');
fs.mkdirSync(OUT, { recursive: true });

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = require('/opt/node-tools/node_modules/playwright');
}
const { chromium, devices } = playwright;

const PORT = 5174;
const BASE = process.env.E2E_URL || `http://localhost:${PORT}`;

let failures = 0;
function check(ok, msg) {
  console.log(`${ok ? '  ✓' : '  ✗'} ${msg}`);
  if (!ok) failures += 1;
}

async function waitForServer(url, ms = 60000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`The website did not start at ${url}`);
}

const unit = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/content/grammar/SVA.json'), 'utf8'));
const drill1 = unit.drills[0];

let server;
if (!process.env.E2E_URL) {
  server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, VITE_USE_EMULATORS: 'true' } });
}

const browser = await chromium.launch();
const errors = [];
try {
  await waitForServer(BASE);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));

  await mixedDrills({ browser, devices, BASE, OUT, ROOT, check, errors });

  console.log('\nSign-in and first visit');
  await page.goto(BASE + '/');
  await page.waitForSelector('.btn--google');
  check(await page.isVisible('text=Continue with Google'), 'landing page shows "Continue with Google"');
  check(!(await page.isVisible('text=Prepare for IELTS like never before')), 'no tagline under the logo');
  const email = `e2e-${Date.now()}@example.com`;
  await page.evaluate((em) => window.__fluentlyTestSignIn(em, 'Esha Test'), email);
  await page.waitForSelector('.setup__card');
  check((await page.inputValue('#setup-name')) === 'Esha', 'name is pre-filled with the Google first name');
  check(!(await page.isChecked('.checkbox input')), 'email box is unticked by default');
  await page.check('.checkbox input');
  await page.click('.setup__card button[type=submit]');
  await page.waitForSelector('.tour');
  check(await page.isVisible('text=Welcome to Fluently'), 'welcome tour appears');
  await page.click('.tour .btn--primary');
  await page.click('.tour .btn--primary');
  check(await page.isVisible('text=Get started'), 'tour reaches its last step');
  await page.click('.tour .btn--primary');
  check(await page.isVisible('h1:has-text("Welcome, Esha")'), 'first visit says "Welcome, Esha"');
  check((await page.locator('.topic').count()) === 13, '12 topic cards plus the Coming Soon card');
  check(!(await page.content()).includes('>SVA<'), 'unit tags are not shown');
  await page.screenshot({ path: path.join(OUT, '01-dashboard.png'), fullPage: true });

  console.log('\nRule page');
  await page.locator('.topic').first().click();
  await page.waitForSelector('.rules__title');
  check((await page.textContent('.rules__title')) === 'Subject–Verb Agreement', 'rule page opens on the Introduction');
  await page.click('.rules__next');
  await page.waitForTimeout(200);
  check(await page.isVisible('.toc__item--read'), 'Introduction is ticked after pressing Next rule');
  await page.screenshot({ path: path.join(OUT, '02-rules.png') });

  console.log('\nWarm-up');
  await page.goto(BASE + '/grammar/subject-verb-agreement/warmup');
  await page.waitForSelector('.fc');
  check(await page.isDisabled('.warm__start .btn'), 'Start drills is locked at first');
  const cards = page.locator('.fc');
  for (let i = 0; i < 10; i++) await cards.nth(i).click();
  await page.waitForTimeout(300);
  check(await page.isVisible('text=10 of 10 cards turned'), 'counter shows 10 of 10');
  check(!(await page.isDisabled('.warm__start .btn')), 'Start drills unlocks after all 10 cards');
  await page.screenshot({ path: path.join(OUT, '03-warmup.png') });
  await page.click('.warm__start .btn');
  await page.waitForURL('**/drill/1');

  console.log('\nDrill 1');
  await page.waitForSelector('.para');
  const [e1, e2] = drill1.errors;
  const s1 = drill1.sentences.find((s) => s.no === e1.sentence);
  // Select the wrong words by clicking the first and last word.
  await page.click(`[data-s="${e1.sentence}"][data-i="${e1.start}"]`);
  if (e1.end - 1 > e1.start) await page.click(`[data-s="${e1.sentence}"][data-i="${e1.end - 1}"]`);
  check(await page.isVisible('.cbox'), 'correction box opens under the selected words');
  await page.keyboard.type(e1.fixes[0]);
  await page.screenshot({ path: path.join(OUT, '04-drill-correction.png') });
  await page.keyboard.press('Enter');
  check((await page.textContent('.tok--edit')) === e1.fixes[0], `the saved edit shows "${e1.fixes[0]}"`);
  await page.locator('.blank__input').first().fill(drill1.blanks[0].answers[0]);
  await page.locator('.blank__help').first().click();
  check((await page.textContent('.tooltip--blank'))?.startsWith('first letter:'), 'the (?) tip shows the guided hint');
  await page.click('.hint__btn');
  check((await page.textContent('.hint__bubble p')) === e2.hint, 'the hint is for the first error not yet fixed');
  check(await page.isVisible('text=1 hint left'), 'hint counter goes down to 1');
  const clock1 = await page.textContent('.clock__time');
  await page.waitForTimeout(2200);
  check((await page.textContent('.clock__time')) !== clock1, 'the clock counts up');
  await page.screenshot({ path: path.join(OUT, '05-drill-hint.png') });
  await page.click('.drill__center .btn');
  check(await page.isVisible('text=You have 1 empty blank(s). Check anyway?'), 'empty-blank note appears');
  await page.click('.confirm__actions .btn--primary');
  await page.waitForSelector('.results');
  check(await page.isVisible('.results .chip:has-text("2 of 4 correct")'), 'results show 2 of 4 correct');
  check((await page.locator('.res-row').count()) === 4, 'one results row per error and blank');
  check((await page.locator('.res-why').count()) === 2, 'every error has a "Why" line');
  check(await page.isVisible(`.res-line:has-text("You did not change")`), 'the missed error is explained');
  void s1;
  await page.waitForTimeout(400); // let the pop-up finish fading in
  await page.screenshot({ path: path.join(OUT, '06-results.png') });
  await page.click('.results__foot .btn--outline');
  check(await page.isVisible('.mark--ok') && await page.isVisible('.mark--bad'), 'review shows fixed (green) and missed (red) errors');
  check(await page.isVisible('text=Next drill'), 'the button becomes Next drill');
  await page.screenshot({ path: path.join(OUT, '07-review.png') });

  console.log('\nSaved progress');
  await page.goto(BASE + '/');
  await page.waitForSelector('.progress-block');
  await page.reload();
  await page.waitForSelector('.progress-block');
  const stats = await page.locator('.progress-block dd').allTextContents();
  check(stats[0] === '1', 'Drills completed is 1 after a reload');
  check(stats[1] === '50%', 'Errors fixed is 50% (1 of 2)');
  check(stats[2] === 'Subject–Verb Agreement', 'Weakest area is Subject–Verb Agreement');
  check((await page.textContent('.streak__n')) === '1', 'streak shows 1');
  check(await page.isVisible('.topic--current:has-text("1 of 10 drills")'), 'the unit card shows "1 of 10 drills" with a teal border');
  check(await page.isVisible('text=Subject–Verb Agreement, Drill 2'), '"Pick up where you left off" points to Drill 2');

  console.log('\nDark mode and profile menu');
  await page.click('.profile__trigger');
  await page.click('#menu-dark');
  check((await page.getAttribute('html', 'data-theme')) === 'dark', 'dark mode switches on');
  await page.click('.font-btn:has-text("Georgia")');
  check((await page.getAttribute('html', 'data-font')) === 'georgia', 'reading font changes');
  await page.click('.size-btn >> nth=1');
  check(await page.isVisible('text=Text size 110%'), 'text size goes up to 110%');
  await page.screenshot({ path: path.join(OUT, '08-dark-menu.png') });
  await page.keyboard.press('Escape');
  await page.screenshot({ path: path.join(OUT, '09-dark-dashboard.png'), fullPage: true });
  await page.goto(BASE + '/grammar/subject-verb-agreement/drill/1');
  await page.waitForSelector('.para');
  await page.screenshot({ path: path.join(OUT, '10-dark-drill.png') });

  console.log('\nPhone size');
  const phone = await browser.newContext({ ...devices['iPhone 13'], storageState: await ctx.storageState() });
  const p2 = await phone.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  // Signed-in state is kept in IndexedDB, so sign in again on the phone.
  await p2.goto(BASE + '/');
  await p2.waitForSelector('.btn--google, .dash');
  if (await p2.isVisible('.btn--google')) await p2.evaluate((em) => window.__fluentlyTestSignIn(em, 'Esha Test'), email);
  await p2.waitForSelector('.dash');
  await p2.screenshot({ path: path.join(OUT, '11-phone-dashboard.png'), fullPage: true });
  await p2.goto(BASE + '/grammar/subject-verb-agreement/drill/2');
  await p2.waitForSelector('.para');
  check(!(await p2.isVisible('.dpanel')), 'drill list starts hidden on phones');
  const d2 = unit.drills[1];
  await p2.tap(`[data-s="${d2.errors[0].sentence}"][data-i="${d2.errors[0].start}"]`);
  const box = await p2.locator('.cbox').boundingBox();
  const vw = p2.viewportSize().width;
  check(box && box.x >= 0 && box.x + box.width <= vw, 'correction box fits on a phone screen');
  await p2.screenshot({ path: path.join(OUT, '12-phone-drill.png') });
  await p2.tap('.cbox__btn--alt');
  check(await p2.isVisible('.tok__removed'), 'a word can be deleted (bin button)');
  await p2.tap('.tok--edit');
  await p2.tap('.cbox__btn--alt');
  check(!(await p2.isVisible('.tok__removed')), 'a deletion can be undone');
  await p2.locator('.blank__help').last().tap();
  const tipBox = await p2.locator('.tooltip--blank').boundingBox();
  check(tipBox && tipBox.x >= 0 && tipBox.x + tipBox.width <= vw, 'the (?) tip stays inside a phone screen');
  await p2.screenshot({ path: path.join(OUT, '12b-phone-tip.png') });
  const hasHScroll = await p2.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check(!hasHScroll, 'no sideways scrolling on the phone');
  await p2.click('.dpanel__show');
  check(await p2.isVisible('.dpanel'), 'drill list opens as a drawer');
  await p2.screenshot({ path: path.join(OUT, '13-phone-drawer.png') });
  await p2.goto(BASE + '/grammar/subject-verb-agreement/rules');
  await p2.waitForSelector('.rules__title');
  check(await p2.isVisible('.rules__mobile-nav select'), 'rule page shows a Sections dropdown on phones');
  await p2.screenshot({ path: path.join(OUT, '14-phone-rules.png') });

  console.log('\nStreak across days (the date is faked)');
  {
    const DAY = 24 * 60 * 60 * 1000;
    const base = new Date();
    base.setHours(10, 0, 0, 0);
    const day = (offset) => new Date(base.getTime() + offset * DAY);
    const sctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const sp = await sctx.newPage();
    sp.on('pageerror', (e) => errors.push(e.message));
    const streakNow = async () => {
      await sp.goto(BASE + '/');
      await sp.waitForSelector('.streak__n');
      return sp.textContent('.streak__n');
    };
    const finishDrill = async (n) => {
      await sp.goto(BASE + `/grammar/articles/drill/${n}`);
      await sp.waitForSelector('.drill__center .btn');
      await sp.click('.drill__center .btn');
      await sp.click('.confirm__actions .btn--primary');
      await sp.waitForSelector('.results');
    };
    // Dates are in the past so sign-in tokens stay valid.
    await sp.clock.setFixedTime(day(-6));
    await sp.goto(BASE + '/');
    await sp.waitForSelector('.btn--google');
    await sp.evaluate((em) => window.__fluentlyTestSignIn(em, 'Streak Test'), `streak-${Date.now()}@example.com`);
    await sp.waitForSelector('.setup__card');
    await sp.click('.setup__card button[type=submit]');
    await sp.waitForSelector('.tour');
    await sp.click('.tour .btn--ghost');
    check((await sp.textContent('.streak__n')) === '0', 'a new student starts with a 0 day streak');
    await sp.goto(BASE + '/grammar/articles/warmup');
    await sp.waitForSelector('.fc');
    for (let i = 0; i < 10; i++) await sp.locator('.fc').nth(i).click();
    await sp.waitForTimeout(2500); // cards are saved together after about 2 seconds
    await finishDrill(1);
    check((await streakNow()) === '1', 'day 1: finishing a drill gives a 1 day streak');
    await finishDrill(2);
    check((await streakNow()) === '1', 'day 1: a second drill on the same day changes nothing');
    await sp.clock.setFixedTime(day(-5));
    check((await streakNow()) === '1', 'day 2, before any drill: still shows 1 (yesterday counts)');
    await finishDrill(3);
    check((await streakNow()) === '2', 'day 2: finishing a drill makes it 2');
    await sp.clock.setFixedTime(day(-4));
    await finishDrill(4);
    check((await streakNow()) === '3', 'day 3: 3 days in a row');
    await sp.clock.setFixedTime(day(-1));
    check((await streakNow()) === '0', 'after missing days: shows 0');
    await finishDrill(5);
    check((await streakNow()) === '1', 'after a gap: finishing a drill starts again at 1');
    await sp.goto(BASE + '/grammar/articles/rules');
    await sp.waitForSelector('.rules__title');
    check(!(await sp.isVisible('.streak')), 'streak is not shown on other pages');
    await sctx.close();
  }

  console.log('\nReset a topic');
  {
    await page.goto(BASE + '/grammar/subject-verb-agreement/drill/1');
    await page.waitForSelector('.dpanel__reset');
    await page.click('.dpanel__reset');
    check(await page.isVisible('text=Start Subject–Verb Agreement again?'), 'the drill page has a "Reset this topic" link with a confirm box');
    await page.click('.reset .btn--outline');
    check(!(await page.isVisible('.reset')), 'Cancel closes the box without resetting');
    await page.goto(BASE + '/');
    await page.waitForSelector('.dash');
    const sva = page.locator('.topic-item', { hasText: 'Subject–Verb Agreement' });
    const art = page.locator('.topic-item', { hasText: 'Articles' });
    check(await sva.locator('.topic__reset').isVisible(), 'a topic with progress has a ↺ reset button');
    check(!(await art.locator('.topic__reset').isVisible()), 'a topic with no progress has no reset button');
    const streakBefore = await page.textContent('.streak__n');
    await sva.locator('.topic__reset').click();
    await page.screenshot({ path: path.join(OUT, '15-reset-confirm.png') });
    await page.click('.reset .btn--danger');
    await page.waitForURL('**/grammar/subject-verb-agreement/rules');
    await page.waitForSelector('.rules__title');
    check((await page.textContent('.rules__title')) === 'Subject–Verb Agreement', 'after the reset, the topic opens at the start of its rules');
    check(!(await page.isVisible('.toc__item--read')), 'no rule sections are ticked any more');
    await page.goto(BASE + '/grammar/subject-verb-agreement/warmup');
    await page.waitForSelector('.fc');
    check(await page.isVisible('text=0 of 10 cards turned'), 'warm-up cards are back to 0 of 10');
    check(await page.isDisabled('.warm__start .btn'), 'drills are locked again');
    await page.goto(BASE + '/grammar/subject-verb-agreement/drill/1');
    await page.waitForSelector('.locked-card');
    check(true, 'drill 1 shows the "turn all 10 cards" lock');
    await page.goto(BASE + '/');
    await page.reload();
    await page.waitForSelector('.progress-block');
    const after = await page.locator('.progress-block dd').allTextContents();
    check(after[0] === '0' && after[1] === '—', 'after a reload, drills completed is 0 and errors fixed is "—"');
    check((await page.textContent('.streak__n')) === streakBefore, 'the streak is kept');
    check(
      await page.locator('.topic-item', { hasText: 'Subject–Verb Agreement' }).locator('text=Start with the rules').isVisible(),
      'the topic card says "Start with the rules"',
    );
    await page.screenshot({ path: path.join(OUT, '16-after-reset.png'), fullPage: true });
  }

  console.log('\nSign out');
  await page.goto(BASE + '/');
  await page.waitForSelector('.dash');
  await page.click('.profile__trigger');
  await page.click('.menu__signout');
  await page.waitForSelector('.btn--google');
  check(true, 'signing out returns to the landing page');

  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
} catch (e) {
  console.error('\nThe browser test stopped early:', e.message);
  failures += 1;
} finally {
  await browser.close();
  server?.kill();
}

console.log(failures ? `\n✗ ${failures} check(s) failed. Screenshots are in test-results/.\n` : '\n✓ All browser checks passed. Screenshots are in test-results/.\n');
process.exit(failures ? 1 : 0);
