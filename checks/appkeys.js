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
const { pages: ALL_PAGES } = require('./pages.js');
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

  /* -------------------------------------------- 1. the outcome tabs */
  /* This was the chapter strip, ten links down a page of eleven parts.
     v26 made the page four jobs behind four tabs, and a tab set has a
     keyboard contract a row of links does not: one stop on the way
     through the page, then the arrows move between the tabs. Tabbing
     through four tabs to reach the panel is not navigation. */
  console.log('\n  THE OUTCOME TABS');
  await pg.goto(BASE + 'product.html', { waitUntil: 'networkidle' });
  await pg.waitForTimeout(400);
  const tabs = await pg.evaluate(() => {
    const t = [...document.querySelectorAll('.otab')];
    return {
      n: t.length,
      roles: t.every((x) => x.getAttribute('role') === 'tab'),
      listed: !!document.querySelector('[role="tablist"]'),
      /* Exactly one stop: the chosen tab. The other three are reached
         with the arrows, which is what tabindex -1 means here. */
      stops: t.filter((x) => x.tabIndex >= 0).length,
      selected: t.filter((x) => x.getAttribute('aria-selected') === 'true').length,
      first: t[0] && t[0].getAttribute('aria-selected') === 'true',
      panes: t.length === [...document.querySelectorAll('.opane')].length,
      shown: [...document.querySelectorAll('.opane')].filter((x) => !x.hasAttribute('hidden')).length,
    };
  });
  /* Four, written out rather than read off the page, because a set that
     lost a tab would otherwise agree with itself. */
  ok(tabs.n === 4, `four tabs (${tabs.n})`);
  ok(tabs.roles && tabs.listed, 'in a tablist, each one a tab');
  ok(tabs.panes, 'one pane for each');
  ok(tabs.first && tabs.selected === 1, `the first is chosen on load, and only it (${tabs.selected} selected)`);
  ok(tabs.shown === 1, `one pane is shown (${tabs.shown})`);
  ok(tabs.stops === 1, `one tab stop for the whole set (${tabs.stops})`);

  /* The arrows, from the keyboard alone. */
  await pg.evaluate(() => document.querySelector('.otab').focus());
  await pg.keyboard.press('ArrowRight');
  await pg.waitForTimeout(400);
  const moved = await pg.evaluate(() => ({
    focused: document.activeElement.id,
    selected: [...document.querySelectorAll('.otab')].findIndex((x) => x.getAttribute('aria-selected') === 'true'),
    shown: [...document.querySelectorAll('.opane')].filter((x) => !x.hasAttribute('hidden')).map((x) => x.id),
  }));
  ok(moved.selected === 1 && moved.shown.length === 1 && moved.shown[0] === 'pane-sales',
     `right arrow moves to the second tab and its pane (${moved.shown.join(', ')})`);
  ok(moved.focused === 'tab-sales', `and the focus goes with it (${moved.focused})`);
  await pg.keyboard.press('ArrowLeft');
  await pg.waitForTimeout(400);
  const back = await pg.evaluate(() => [...document.querySelectorAll('.opane')]
    .filter((x) => !x.hasAttribute('hidden')).map((x) => x.id));
  ok(back.length === 1 && back[0] === 'pane-guests-in', `left arrow comes back (${back.join(', ')})`);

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
  /* Behind the fourth tab since v26, so it is opened first, by keyboard,
     which is also the point: a stage inside a pane has to be reachable
     the same way the rest of the page is. */
  console.log('\n  THE FINDINGS AND THE FOUR ANSWERS');
  await pg.evaluate(() => document.getElementById('tab-works').focus());
  await pg.keyboard.press('Enter');
  await pg.waitForTimeout(400);
  const opened = await pg.evaluate(() => !document.getElementById('pane-works').hasAttribute('hidden'));
  ok(opened, 'Know what works opens from the keyboard');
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
  for (const p of ALL_PAGES()) {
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
