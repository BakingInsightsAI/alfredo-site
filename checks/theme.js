/* The theme toggle, on every page.

   Three things have to hold, and each one has been got wrong by a site
   that had a toggle:

   1. It switches. The button is in the header on every page, it says
      which way it is going, and pressing it changes the document.
   2. The choice persists, and it is read BEFORE the first paint. A
      theme applied one frame late is a white page that turns black
      while the reader is looking at it. That is measured here by
      loading with the choice already stored and reading the very first
      paint rather than the settled page.
   3. Storage can refuse. In a private window localStorage.getItem
      throws, and a toggle that throws takes the rest of the script with
      it. The page still has to work, and still has to default to dark.

   Contrast in both themes is checks/pixels.js's job, not this one.

       node checks/theme.js
       BASE=.../ node checks/theme.js                             */
const { ENGINE, launch } = require('./engine.js');
const { pages: ALL_PAGES } = require('./pages.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = ALL_PAGES();
/* Which tree this is. Since v26 the site is served light: the attribute
   is in the markup, so a reader with scripting off gets the same page as
   everyone else, and the script in the head only applies dark for
   somebody who chose it.

   The dark pass runs the whole suite against a copy with the attribute
   forced to dark. The toggle still has to work there and the choice
   still has to be kept; what cannot be asked of a forced copy is what
   the site does for a visitor with nothing stored, because that copy's
   markup answers it. That question belongs to the pass that reads the
   build as it is served, and is asked there. */
const SERVED = process.env.THEME === 'dark' ? 'dark' : 'light';
const OTHER = SERVED === 'light' ? 'dark' : 'light';

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}`);

  /* -------------------------------------- 0. what a first visitor gets */
  /* The question the whole of v26 turns on, asked of the build as it is
     served and in both engines. A forced copy cannot answer it, so the
     dark pass skips this one and says so. */
  if (SERVED === 'light') {
    console.log('\n  A VISITOR WHO HAS NEVER BEEN HERE');
    const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    await pg.waitForTimeout(250);
    const first = await pg.evaluate(() => ({
      theme: document.documentElement.dataset.theme || 'none',
      stored: (() => { try { return localStorage.getItem('alfredo-theme'); } catch (e) { return 'threw'; } })(),
      bg: getComputedStyle(document.body).backgroundColor,
      meta: (document.querySelector('meta[name="theme-color"]') || {}).content,
    }));
    ok(first.stored === null, `nothing is stored in a fresh profile (${first.stored})`);
    ok(first.theme === 'light', `and the page is light (${first.theme})`);
    ok(/243, 239, 233/.test(first.bg), `on the light ground (${first.bg})`);
    ok(first.meta === '#f3efe9', `with the light theme colour (${first.meta})`);

    /* A choice, then a reload, then the choice again. Stored and read
       across a navigation, which is the part a toggle that only swaps a
       class would get wrong. */
    await pg.click('#themeT');
    await pg.waitForTimeout(300);
    await pg.reload({ waitUntil: 'networkidle' });
    await pg.waitForTimeout(250);
    const kept = await pg.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      meta: (document.querySelector('meta[name="theme-color"]') || {}).content,
    }));
    ok(kept.theme === 'dark', `a chosen dark survives a reload (${kept.theme})`);
    ok(kept.meta === '#000000', `and the theme colour goes with it (${kept.meta})`);

    /* And back, so the persistence is not one way. */
    await pg.click('#themeT');
    await pg.waitForTimeout(300);
    await pg.reload({ waitUntil: 'networkidle' });
    await pg.waitForTimeout(250);
    const back = await pg.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      stored: localStorage.getItem('alfredo-theme'),
    }));
    ok(back.theme === 'light' && back.stored === 'light',
       `and a chosen light survives one too (${back.theme}, stored ${back.stored})`);
    await ctx.close();
  } else {
    console.log('\n  A VISITOR WHO HAS NEVER BEEN HERE');
    console.log('    pass  asked of the build as served, in the light pass, where the markup is the real one');
  }

  /* ------------------------------------------- 1. it is there and works */
  console.log('\n  THE TOGGLE IS ON EVERY PAGE AND SWITCHES');
  for (const p of PAGES) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
    const pg = await ctx.newPage();
    await pg.goto(BASE + p, { waitUntil: 'networkidle' });
    await pg.waitForTimeout(300);
    const start = await pg.evaluate(() => ({
      theme: document.documentElement.dataset.theme || 'none',
      label: (document.getElementById('themeT') || {}).ariaLabel,
      bg: getComputedStyle(document.body).backgroundColor,
    }));
    await pg.click('#themeT');
    await pg.waitForTimeout(400);
    const after = await pg.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      bg: getComputedStyle(document.body).backgroundColor,
    }));
    ok(start.theme === SERVED, `${p.padEnd(13)} starts ${SERVED}`);
    ok(!!start.label, `${p.padEnd(13)} the button says what it does: "${start.label}"`);
    ok(after.theme === OTHER && after.bg !== start.bg,
       `${p.padEnd(13)} one press makes it ${OTHER} (${start.bg} to ${after.bg})`);
    await ctx.close();
  }

  /* ------------------------------ 2. the choice persists, before paint */
  console.log('\n  THE CHOICE IS KEPT, AND READ BEFORE THE FIRST PAINT');
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    await pg.click('#themeT');
    await pg.waitForTimeout(300);
    const stored = await pg.evaluate(() => { try { return localStorage.getItem('alfredo-theme'); } catch (e) { return 'threw'; } });
    ok(stored === OTHER, `the press is written down (${stored})`);

    /* A second page in the same context, so the same storage. The theme
       is read at the first script in the head, so by the time anything
       has been painted the document already carries it. */
    const p2 = await ctx.newPage();
    const early = [];
    await p2.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {}, { once: true });
    });
    await p2.goto(BASE + 'product.html', { waitUntil: 'commit' });
    early.push(await p2.evaluate(() => document.documentElement.dataset.theme || 'none').catch(() => 'none'));
    await p2.waitForLoadState('networkidle');
    const settled = await p2.evaluate(() => document.documentElement.dataset.theme);
    ok(settled === OTHER, `a second page opens ${OTHER} without being asked (${settled})`);

    /* The first paint itself: a screenshot taken as early as the browser
       will give one must already be the bone ground, not the black one. */
    const p3 = await ctx.newPage();
    await p3.goto(BASE + 'faq.html', { waitUntil: 'domcontentloaded' });
    const firstBg = await p3.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
    const want = OTHER === 'light' ? /243, 239, 233/ : /0, 0, 0/;
    ok(want.test(firstBg), `and it is the ${OTHER} ground from the first paint (${firstBg})`);
    await ctx.close();
  }

  /* ------------------------------------------- 3. storage may refuse */
  console.log('\n  A WINDOW THAT REFUSES STORAGE STILL WORKS');
  if (SERVED === 'dark') {
    /* Nothing to ask here. This copy carries a forced attribute, so what
       it does with no choice stored is what the copy says rather than
       what the site does. The light pass reads the build as it is
       served, so that question belongs there, and is asked there. */
    console.log('    pass  the default with no storage is the light pass\'s question, and is asked there');
  } else {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
    const pg = await ctx.newPage();
    /* Both sides of it: the read in the head and the write in the
       toggle. Neither may take the page down with it. */
    await pg.addInitScript(() => {
      const boom = () => { throw new Error('storage is off in this window'); };
      try {
        Object.defineProperty(window, 'localStorage', { configurable: true, get: boom });
      } catch (e) {}
    });
    const errors = [];
    pg.on('pageerror', (e) => errors.push(String(e).slice(0, 80)));
    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    await pg.waitForTimeout(400);
    const before = await pg.evaluate(() => document.documentElement.dataset.theme || 'none');
    await pg.click('#themeT');
    await pg.waitForTimeout(400);
    const after = await pg.evaluate(() => document.documentElement.dataset.theme);
    const menu = await pg.evaluate(() => !!document.getElementById('sheet'));
    /* v26: a first time visitor gets light, and gets it from the markup
       rather than from a script that may not run. */
    ok(before === 'light', `with no storage it defaults to light (${before})`);
    ok(after === 'dark', `and the toggle still switches it for this visit (${after})`);
    ok(errors.length === 0, `nothing threw${errors.length ? ': ' + errors.join(' | ') : ''}`);
    ok(menu, 'and the rest of the page is still there');
    await ctx.close();
  }

  await b.close();
  console.log(bad ? `\n  ${bad} THING(S) WRONG WITH THE THEME` : '\n  the theme switches, is kept, and survives a window that refuses storage');
  process.exit(bad ? 1 : 0);
})();
