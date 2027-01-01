// Part of npm run test:browser: the two mixed drills, as a visitor who has not signed in.
// Drill → results, twice, then sign-in, then checks that the progress was kept.
import fs from 'node:fs';
import path from 'node:path';

export async function mixedDrills({ browser, devices, BASE, OUT, ROOT, check, errors }) {
  const drillFile = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, `public/content/grammar/MIX${n}.json`), 'utf8'));
  const shot = (p, name) => p.screenshot({ path: path.join(OUT, name) });

  for (const phone of [false, true]) {
    console.log(`\nMixed drills without signing in (${phone ? 'phone' : 'computer'})`);
    const ctx = await browser.newContext(phone ? devices['iPhone 13'] : { viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    const name = (s) => `${phone ? 'mixed-phone' : 'mixed'}-${s}.png`;
    const fits = async (what) =>
      check(!(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), `no sideways scrolling: ${what}`);

    await p.goto(BASE + '/grammar/articles/warmup');
    await p.waitForSelector('.btn--google');
    check(true, 'other topics still ask for sign-in');
    await p.waitForTimeout(500); // let the first count go out before leaving the page
    await p.goto(BASE + '/');
    await p.waitForSelector('.landing__try');
    await p.waitForTimeout(300);
    await shot(p, name('1-landing'));
    check(!/free lesson|trial|unlock|upgrade/i.test(await p.innerText('#root')), 'first page: no words that suggest a trial or a payment');
    await fits('landing');
    check((await p.innerText('.landing__card')).replace(/\s+/g, ' ').includes('Start practicing No sign-in needed for the first two mixed drills. or Continue with Google'), 'the page offers practice without sign-in, or Google');
    await p.click('.landing__try .btn');

    for (const n of [1, 2]) {
      const d = drillFile(n).drills[0];
      await p.waitForURL(`**/mixed-drill-${n}/drill/1`);
      await p.waitForSelector(`.drill__title:has-text("${d.title}")`);
      check((await p.textContent('.chip--amber')) === '6 errors', `mixed drill ${n}: the chip says "6 errors"`);
      check((await p.locator('.blank__input').count()) === 3, `mixed drill ${n}: 3 blanks`);
      const hints = new Set();
      for (let i = 0; i < 6; i++) {
        await p.click('.hint__btn');
        hints.add(await p.textContent('.hint__bubble p'));
      }
      check(hints.size === 6 && (await p.isEnabled('.hint__btn')), `mixed drill ${n}: 6 clicks give 6 different hints and the button stays on`);
      await shot(p, name(`3-drill-${n}`));
      await p.click('.hint__bubble .icon-btn');
      // Drill 1: fix everything. Drill 2: fix all but the last error.
      const fixed = n === 1 ? d.errors : d.errors.slice(0, -1);
      for (const e of fixed) {
        await p.click(`[data-s="${e.sentence}"][data-i="${e.start}"]`);
        if (e.end - 1 > e.start) await p.click(`[data-s="${e.sentence}"][data-i="${e.end - 1}"]`);
        await p.keyboard.type(e.fixes[0]);
        await p.keyboard.press('Enter');
      }
      for (const b of d.blanks) await p.locator('.blank__input').nth(Number(b.token[1]) - 1).fill(b.answers[0]);
      if (n === 1) {
        await p.reload();
        await p.waitForSelector('.para');
        check((await p.locator('.tok--edit').count()) === 6, 'unfinished answers survive a page refresh');
      }
      await fits(`mixed drill ${n} drill`);
      await p.click('.drill__center .btn');
      await p.waitForSelector('.results');
      check(await p.isVisible(`.results .chip:has-text("${fixed.length + 3} of 9 correct")`), `mixed drill ${n}: ${fixed.length + 3} of 9 correct`);
      await p.waitForTimeout(300);
      await shot(p, name(`4-results-${n}`));
      check((await p.textContent('.results__foot .btn--primary')).trim() === (n === 1 ? 'Next drill' : 'See what to practice next'), `mixed drill ${n}: the next button is right`);
      check(await p.isVisible('.results__note'), `mixed drill ${n}: one quiet sign-in line in the results`);
      await p.locator('.results__note').scrollIntoViewIfNeeded();
      await shot(p, name(`4-results-${n}-end`));
      check(!/free lesson|trial|unlock|upgrade/i.test(await p.innerText('#root')), `mixed drill ${n}: no words that suggest a trial or a payment`);
      await p.click('.results__foot .btn--primary');
    }

    await p.waitForSelector('.landing__done');
    check((await p.isVisible('.btn--google')) && !(await p.isVisible('.landing__try')), 'after both drills, the page asks for Google sign-in');
    check((await p.textContent('.landing__done')) === 'You fixed 11 of 12 errors', 'the page shows the visitor their own score');
    check((await p.locator('.landing__topics li').allTextContents()).join() === 'Parallel Structure', 'it suggests the topic they missed');
    check((await p.textContent('.landing__free')) === 'Everything on Fluently is free.', 'the page says in bold that everything is free');
    check((await p.innerText('#root')).split('Sign in').length === 2, 'the page asks for sign-in only once');
    check(!/free lesson|trial|unlock|upgrade/i.test(await p.innerText('#root')), 'nothing suggests a trial or a payment');
    if (!phone) {
      const credit = await p.locator('.footer__credit').boundingBox();
      check(credit.x + credit.width > 1440 - 80, 'the "Developed by" line stays on the right');
    }
    await shot(p, name('5-sign-in'));

    // Sign in: a brand-new student keeps the progress.
    const email = `mixed-${phone ? 'p' : 'c'}-${Date.now()}@example.com`;
    await p.evaluate((em) => window.__fluentlyTestSignIn(em, 'Farah Test'), email);
    await p.waitForSelector('.setup__card');
    await p.click('.setup__card button[type=submit]');
    await p.waitForSelector('.tour');
    await p.click('.tour .btn--ghost');
    await p.reload();
    await p.waitForSelector('.progress-block');
    const stats = await p.locator('.progress-block dd').allTextContents();
    check(stats[0] === '2' && stats[1] === '92%', `after sign-in the dashboard keeps 2 drills and 92% (${stats.join(', ')})`);
    check((await p.textContent('.streak__n')) === '1', 'the streak started in the mixed drills is kept');
    check((await p.locator('.topic:has-text("Mixed drill")').count()) === 2, 'both mixed drills are on the dashboard');
    check(await p.isVisible('.dash__resume .btn:has-text("Parallel Structure")'), 'the start button points to the topic they missed');
    await p.screenshot({ path: path.join(OUT, name('6-dashboard')), fullPage: true });
    check((await p.evaluate(() => localStorage.getItem('fluently:guest'))) === '{}', 'the copy on the device is cleared');

    if (!phone) {
      // A student who already has an account tries a mixed drill signed out, then signs in again.
      const old = await browser.newContext();
      const q = await old.newPage();
      q.on('pageerror', (e) => errors.push(e.message));
      await q.goto(BASE + '/');
      await q.waitForSelector('.landing__try');
      const em2 = `old-${Date.now()}@example.com`;
      const signIn = () => q.evaluate((em) => window.__fluentlyTestSignIn(em, 'Old Student'), em2);
      await signIn();
      await q.click('.setup__card button[type=submit]');
      await q.click('.tour .btn--ghost');
      check((await q.locator('.topic').count()) === 13, 'students who never tried the mixed drills see the same dashboard as before');
      await q.click('.profile__trigger');
      await q.click('.menu__signout');
      await q.click('.landing__try .btn');
      await q.waitForSelector('.para');
      await q.locator('.blank__input').first().fill('worried');
      check(await q.isVisible('.topbar__right .btn:has-text("Sign in")'), 'visitors see a Sign in button during the drill');
      await signIn();
      await q.waitForSelector('.profile__trigger');
      check((await q.locator('.blank__input').first().inputValue()) === 'worried', 'signing in part-way keeps the unfinished answers');
      await q.click('.profile__trigger');
      await q.click('.menu__signout');
      await q.click('.landing__try .btn');
      await q.waitForSelector('.para');
      await q.click('.drill__center .btn');
      await q.click('.confirm__actions .btn--primary');
      await q.waitForSelector('.results');
      await q.keyboard.press('Escape');
      await signIn();
      await q.waitForSelector('.profile__trigger');
      await q.waitForTimeout(800);
      await q.goto(BASE + '/');
      await q.waitForSelector('.topic:has-text("Mixed drill 1")');
      check(await q.isVisible('.topic:has-text("Mixed drill 1"):has-text("Completed")'), 'an existing student keeps mixed-drill progress after signing in');
      await old.close();
    }
    await ctx.close();
  }

  // Three devices visited and finished drill 1; two of them finished drill 2. Ask the pretend database directly.
  const day = Math.floor(Date.now() / 86400000);
  const res = await fetch(`http://127.0.0.1:8080/v1/projects/demo-fluently/databases/(default)/documents/funnel/${day}`, { headers: { Authorization: 'Bearer owner' } });
  const fields = (await res.json()).fields ?? {};
  const got = ['visit', 'start1', 'finish1', 'start2', 'finish2'].map((k) => fields[k]?.integerValue);
  check(got.join() === '3,3,3,2,2', `each step is counted once per device (${got.join()})`);

  // The admin page shows the same totals.
  const adminEmail = JSON.parse(fs.readFileSync(path.join(ROOT, 'fluently.config.json'), 'utf8')).adminEmails[0];
  const actx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const a = await actx.newPage();
  a.on('pageerror', (e) => errors.push(e.message));
  await a.goto(BASE + '/');
  await a.waitForSelector('.btn--google');
  await a.evaluate((em) => window.__fluentlyTestSignIn(em, 'Admin Test'), adminEmail);
  await a.click('.setup__card button[type=submit]');
  await a.waitForSelector('.tour');
  await a.goto(BASE + '/admin');
  await a.waitForSelector('.admin__cards');
  check(await a.isVisible('tr:has-text("Finished mixed drill 1"):has-text("3")'), 'the admin page shows how many finished mixed drill 1');
  await a.screenshot({ path: path.join(OUT, 'mixed-7-admin.png') });
  await actx.close();
}
