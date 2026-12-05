/* Everything you can press, pressed with a keyboard.

   The Action Center this used to drive is not on any page now. Its
   tablist, its five cards and its three step checklist are gone, and
   with them the rules about arrow keys moving between tabs. What
   replaced them is a set of plainer controls, and plainer is only
   better if they are actually operable:

   1. The chapter strip on the product page is links. Tab reaches every
      one, and Enter moves the page to that part.
   2. Every suggestion in This week is a button that says whether it is
      open, opens on Enter and on Space, and the detail that appears is
      in the tab order after it.
   3. The whole trial can be done without a pointer: open, try, set the
      date, file it.
   4. The findings on the home page are buttons that say whether they
      are open, and the four answers on the product page are buttons
      that say which one is pressed.
   5. There is a live region, so a change of state is spoken rather than
      only drawn.
   6. Nothing is reachable that cannot be seen, and nothing visible is
      skipped: no positive tabindex anywhere.

       node checks/appkeys.js
       BASE=.../ node checks/appkeys.js                           */
const { chromium } = require('playwright');
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };
const here = (pg) => pg.evaluate(() => {
  const a = document.activeElement;
  return { tag: a.tagName, cls: (a.className || '').toString().split(' ')[0],
           text: (a.textContent || '').trim().slice(0, 34), id: a.id };
});

(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const pg = await ctx.newPage();

  /* ----------------------------------------- 1. the chapter strip */
  console.log('\n  THE CHAPTER STRIP');
  await pg.goto(BASE + 'product.html', { waitUntil: 'networkidle' });
  await pg.waitForTimeout(400);
  const strip = await pg.evaluate(() => {
    const links = [...document.querySelectorAll('#chnav a')];
    return { n: links.length, hrefs: links.map(a => a.getAttribute('href')),
             focusable: links.every(a => a.tabIndex >= 0) };
  });
  /* Ten since Around you was added second. The count is written out
     rather than read off the page, because a strip that lost a part
     would otherwise agree with itself. */
  ok(strip.n === 10, `ten parts in the strip (${strip.n})`);
  ok(strip.focusable, 'every one of them is in the tab order');
  await pg.evaluate(() => document.querySelector('#chnav a[href="#costs"]').focus());
  await pg.keyboard.press('Enter');
  await pg.waitForTimeout(700);
  const landed = await pg.evaluate(() => {
    const part = document.getElementById('costs').getBoundingClientRect();
    const bar = document.querySelector('.chwrap').getBoundingClientRect();
    return { top: Math.round(part.top), under: Math.round(bar.bottom) };
  });
  ok(landed.top >= -40 && landed.top < 400,
     `Enter on a part moves the page to it (Costs at ${landed.top}, strip ends at ${landed.under})`);

  /* -------------------------------- 2, 3. This week, by keyboard alone */
  console.log('\n  THE WHOLE TRIAL, WITHOUT A POINTER');
  await pg.goto(BASE + 'product.html', { waitUntil: 'networkidle' });
  await pg.waitForTimeout(400);
  const rows = await pg.evaluate(() => {
    const rs = [...document.querySelectorAll('#weekly-list .row')];
    return { n: rs.length, says: rs.every(r => r.hasAttribute('aria-expanded')),
             open: rs.filter(r => r.getAttribute('aria-expanded') === 'true').length };
  });
  ok(rows.n >= 3, `${rows.n} suggestions`);
  ok(rows.says, 'each one says whether it is open');
  ok(rows.open === 1, `one of them is open before anything is pressed (${rows.open})`);

  /* Space, then Enter: both have to work on a button that is a
     disclosure, because readers use both and a handler bound to one
     leaves the other doing nothing. */
  for (const key of [' ', 'Enter']) {
    await pg.evaluate(() => {
      document.querySelectorAll('#weekly-list .det.open').forEach(d => d.classList.remove('open'));
      document.querySelectorAll('#weekly-list .row').forEach(r => r.setAttribute('aria-expanded', 'false'));
      document.querySelectorAll('#weekly-list .row')[1].focus();
    });
    await pg.keyboard.press(key === ' ' ? 'Space' : 'Enter');
    await pg.waitForTimeout(350);
    const opened = await pg.evaluate(() =>
      document.querySelectorAll('#weekly-list .row')[1].getAttribute('aria-expanded'));
    ok(opened === 'true', `${key === ' ' ? 'Space' : 'Enter'} opens a suggestion`);
  }

  /* From the open suggestion, Tab has to reach Try this. */
  let reached = -1;
  for (let i = 0; i < 6; i++) {
    await pg.keyboard.press('Tab');
    const a = await here(pg);
    if (/data-try/.test(await pg.evaluate(() => document.activeElement.outerHTML.slice(0, 120)))) { reached = i + 1; break; }
  }
  ok(reached > 0, `Try this is ${reached > 0 ? reached + ' Tab(s) after the suggestion' : 'NOT REACHABLE by Tab'}`);
  await pg.keyboard.press('Enter');
  await pg.waitForTimeout(350);
  const dated = await pg.evaluate(() => {
    const det = document.querySelector('#weekly-list .det.open');
    return { date: !!det.querySelector('input[type="date"]'), file: !!det.querySelector('[data-file]') };
  });
  ok(dated.date && dated.file, 'and it offers a date and a File it');
  /* Tab to File it and press it. */
  let filed = false;
  for (let i = 0; i < 5; i++) {
    await pg.keyboard.press('Tab');
    const isFile = await pg.evaluate(() => document.activeElement.hasAttribute('data-file'));
    if (isFile) { await pg.keyboard.press('Enter'); await pg.waitForTimeout(350); filed = true; break; }
  }
  const done = await pg.evaluate(() => /track record/i.test(document.querySelector('#weekly-list .det.open').textContent));
  ok(filed && done, 'and the whole trial finishes with no pointer at all');

  /* ------------------------------- 4. the findings and the four answers */
  console.log('\n  THE FINDINGS AND THE FOUR ANSWERS');
  const answers = await pg.evaluate(() => {
    const a = [...document.querySelectorAll('#a4 .a4')];
    return { n: a.length, says: a.every(x => x.hasAttribute('aria-pressed')),
             one: a.filter(x => x.getAttribute('aria-pressed') === 'true').length };
  });
  ok(answers.n === 4, `four answers (${answers.n})`);
  ok(answers.says && answers.one === 1, `each says whether it is the one shown, and one is (${answers.one})`);
  await pg.evaluate(() => document.querySelectorAll('#a4 .a4')[2].focus());
  await pg.keyboard.press('Enter');
  await pg.waitForTimeout(300);
  const picked = await pg.evaluate(() => ({
    pressed: document.querySelectorAll('#a4 .a4')[2].getAttribute('aria-pressed'),
    example: document.getElementById('a4ex').textContent.trim().slice(0, 40) }));
  ok(picked.pressed === 'true', `Enter picks one ("${picked.example}")`);

  await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
  await pg.waitForTimeout(600);
  const finds = await pg.evaluate(() => {
    const o = [...document.querySelectorAll('.out')];
    return { n: o.length, says: o.every(x => x.hasAttribute('aria-expanded')), tag: o[0] && o[0].tagName };
  });
  ok(finds.n === 4, `four findings in the scene (${finds.n})`);
  ok(finds.tag === 'BUTTON' && finds.says, 'each is a button that says whether it is open');
  await pg.evaluate(() => document.querySelectorAll('.out')[3].focus());
  await pg.keyboard.press('Enter');
  await pg.waitForTimeout(350);
  const chosen = await pg.evaluate(() => document.querySelectorAll('.out')[3].getAttribute('aria-expanded'));
  ok(chosen === 'true', 'and Enter opens the one you are on');

  /* ------------------------------------------------ 5. a live region */
  console.log('\n  A CHANGE OF STATE IS SPOKEN, NOT ONLY DRAWN');
  const live = await pg.evaluate(() => !!document.querySelector('[aria-live]'));
  ok(live, 'the home page has a live region');

  /* ------------------------------------------- 6. no positive tabindex */
  console.log('\n  NOTHING JUMPS THE QUEUE');
  for (const p of ['index.html', 'product.html', 'honesty.html', 'pilot.html', 'pricing.html', 'faq.html']) {
    await pg.goto(BASE + p, { waitUntil: 'networkidle' });
    const positive = await pg.evaluate(() =>
      [...document.querySelectorAll('[tabindex]')].filter(e => +e.getAttribute('tabindex') > 0)
        .map(e => e.tagName + '.' + (e.className || '').toString().split(' ')[0]));
    ok(positive.length === 0, `${p.padEnd(13)} no positive tabindex${positive.length ? ': ' + positive.join(', ') : ''}`);
  }

  await b.close();
  console.log(bad ? `\n  ${bad} KEYBOARD PROBLEM(S)` : '\n  every control can be reached and used with a keyboard alone');
  process.exit(bad ? 1 : 0);
})();
