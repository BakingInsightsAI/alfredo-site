/* The phone first screen is 700px tall.

   The home page is the Action Center now, so the rule is about reaching
   it rather than about reading a hero. Above 700, at 320, 360, 390 and
   430, after the fonts have loaded and with the staging banner in place:

     - the founding pill;
     - the headline;
     - the top edge of the Action Center frame;
     - the whole of its first suggestion, which is the thing the page
       asks the visitor to tap.

   A measurement that cannot find its element is a failure, not a skip:
   a renamed class used to make this check quietly measure nothing.      */
const { chromium } = require('playwright');
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = (process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/') + 'index.html';

/* name, selector, which edge has to clear the fold, and whether it must.

   v15: the first screen is the hero, not the Action Center. What has to
   be there before anything is touched is what the page is introducing
   and how to act on it: the word Introducing, the wordmark, the lede,
   the call, and the top of the frame the clip plays in. The clip's own
   list arrives later and is not expected to fit. */
const PHONE = [
  ['introducing', '.intro-word',        'bottom', true],
  ['wordmark',    '.word',              'bottom', true],
  ['lede',        '.hero .lede',        'bottom', false],
  /* The quieter second line, which says what Alfredo does and who it is
     for. It sits between the lede and the call, so the call clearing the
     fold already proves it fits; it is named here so that losing it, or
     renaming its class, is a failure rather than a silent skip. */
  ['lede-sub',    '.hero .lede-sub',    'bottom', false],
  ['the call',    '.hero .cta .btn.pri', 'bottom', true],
  ['frame top',   '.dev .lid',          'top',    true],
];

/* On a laptop the proof line under the buttons has to be there too:
   it is the one claim on the page and it belongs with the call. */
const LAPTOP = [
  ['wordmark',    '.word',              'bottom', true],
  ['lede',        '.hero .lede',        'bottom', true],
  ['lede-sub',    '.hero .lede-sub',    'bottom', true],
  ['the call',    '.hero .cta .btn.pri', 'bottom', true],
  ['proof line',  '.proofline',         'bottom', false],
  ['frame top',   '.dev .lid',          'top',    true],
];

/* The other heroes have to be readable on the first screen too. */
/* v15: the other pages lead with a hero that is words, not words beside
   a picture. The rule that each one has something worth looking at on
   the right no longer describes the design, so what is checked instead
   is that each page says what it is before anything is scrolled: its
   one heading and its opening line. */
const OTHERS = [
  ['product.html', '.phero .lede'],
  ['honesty.html', '.phero .lede'],
  ['pilot.html',   '.phero .lede'],
  ['pricing.html', '.phero .lede'],
  ['faq.html',     '.phero .lede'],
  /* The six industry pages lead with the same hero, so each one has to
     say what it is before anything is scrolled, same as the chapters. */
  ['restaurants.html',  '.phero .lede'],
  ['bars.html',         '.phero .lede'],
  ['breweries.html',    '.phero .lede'],
  ['cafes.html',        '.phero .lede'],
  ['bakeries.html',     '.phero .lede'],
  ['food-trucks.html',  '.phero .lede'],
];

const ROOT = (process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/');

(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });
  let worst = 0;
  const sizes = [[320, 700, true], [360, 700, true], [390, 700, true], [430, 700, true],
                 [1301, 793, false], [1440, 900, false]];
  for (const [w, h, phone] of sizes) {
    const WANT = phone ? PHONE : LAPTOP;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 1 });
    const pg = await ctx.newPage();
    await pg.goto(BASE, { waitUntil: 'networkidle' });
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForTimeout(500);
    /* The staging banner is about 40px of bar that production does not
       have, and it pushes everything below it down. Measuring a fold with
       it counted asks whether the page fits a screen no reader is looking
       at, so it comes off before anything is judged, which is what rule 1
       of CLAUDE.md says to do. On a production build there is no banner,
       the height is 0, and nothing here changes. */
    const banner = await pg.evaluate(() => {
      const bar = document.querySelector('.staging-bar');
      return bar ? Math.round(bar.getBoundingClientRect().height) : 0;
    });
    const r = await pg.evaluate(([want, banner]) => want.map(([name, sel, edge, must]) => {
      const e = document.querySelector(sel);
      if (!e) return { name, must, missing: true };
      const box = e.getBoundingClientRect();
      const raw = Math.round((edge === 'top' ? box.top : box.bottom) + scrollY);
      return { name, must, edge, raw, at: raw - banner,
               text: (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) };
    }), [WANT, banner]);
    console.log(`\n  ${w} by ${h}, the first screen`
      + (banner ? `  (${banner}px of staging banner taken off; production has none)` : ''));
    r.forEach(x => {
      if (x.missing) {
        worst++;
        console.log(`    ${x.name.padEnd(11)} MISSING, so nothing was measured`);
        return;
      }
      const ok = x.at <= h;
      if (x.must && !ok) worst++;
      console.log(`    ${x.name.padEnd(11)} ${x.edge.padEnd(6)} ${String(x.at).padStart(4)}  `
        + `${ok ? 'above the fold' : 'BELOW THE FOLD'}${x.must ? ' (required)' : ''}  "${x.text}"`);
    });
    await ctx.close();
  }

  /* the other heroes, on a laptop: each one's visual is in the screen */
  for (const [w, h] of [[1301, 793], [1440, 900]]) {
    console.log(`\n  ${w} by ${h}, the other heroes`);
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const pg = await ctx.newPage();
    for (const [page, sel] of OTHERS) {
      await pg.goto(ROOT + page, { waitUntil: 'networkidle' });
      await pg.evaluate(() => document.fonts.ready);
      await pg.waitForTimeout(400);
      const r = await pg.evaluate(s => {
        const e = document.querySelector(s);
        if (!e) return null;
        const b = e.getBoundingClientRect();
        return { top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY),
                 right: Math.round(b.right) };
      }, sel);
      if (!r) { worst++; console.log(`    ${page.padEnd(13)} MISSING ${sel}`); continue; }
      const ok = r.top <= h;
      if (!ok) worst++;
      console.log(`    ${page.padEnd(13)} ${sel.padEnd(28)} top ${String(r.top).padStart(4)}  `
        + `${ok ? 'above the fold' : 'BELOW THE FOLD'}, right edge at ${r.right}`);
    }
    await ctx.close();
  }

  await b.close();
  console.log(worst
    ? `\n  ${worst} REQUIRED THING(S) BELOW THE FOLD`
    : '\n  every first screen holds what it has to, on a phone and on a laptop');
  process.exit(worst ? 1 : 0);
})();
