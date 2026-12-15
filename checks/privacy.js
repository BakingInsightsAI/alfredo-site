/* What the site says about a customer's own numbers, and what it must
   never say.

   One promise, in three places. The questions page, the trust card on Why
   trust it and the line under the five sources all have to say the same
   three things: never sold, never shared, never used to train AI. Three
   pages saying three slightly different things about data is how a reader
   decides none of them is load bearing, and it is how a sentence nobody
   checked ends up being the one a lawyer reads.

   The retired sentence. "Only you and the Alfredo team can see it" was
   the whole promise until v25. It is both narrower than the truth and
   vaguer about it, and it must not come back anywhere, in copy, in a
   machine file or in structured data.

   The claims nobody has confirmed. Encryption, SOC, GDPR, HIPAA, a
   certification: none of these is established, and each is the kind of
   word that gets added to a privacy paragraph because it sounds like it
   belongs there. This fails on all of them, on every page and in the
   machine files, so adding one is a decision somebody has to make on
   purpose rather than a sentence that slipped in.

       node checks/privacy.js
       BASE=http://127.0.0.1:8806/alfredo-site-staging/ node checks/privacy.js  */
const fs = require('fs');
const path = require('path');
const { ENGINE, launch } = require('./engine.js');
const { pages: ALL_PAGES } = require('./pages.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const REPO = path.resolve(__dirname, '..');

const RETIRED = 'Only you and the Alfredo team';
/* Word stems, matched case insensitively. "encrypt" catches encrypted
   and encryption; "certif" catches certified and certification. */
const UNCONFIRMED = ['encrypt', 'SOC 2', 'SOC2', 'GDPR', 'HIPAA', 'certified', 'certification'];
/* The three things the promise says, wherever it is made. */
const PROMISE = [/never sold/i, /never shared/i, /never used to train AI/i];

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const pg = await ctx.newPage();
  const PAGES = ALL_PAGES();

  console.log(`\n  engine: ${ENGINE}\n\n  THE RETIRED SENTENCE, AND CLAIMS NOBODY HAS CONFIRMED`);
  let read = 0;
  for (const p of PAGES) {
    const r = await pg.goto(BASE + p, { waitUntil: 'networkidle' });
    if (!r || r.status() !== 200) { console.log(`    CANNOT READ ${BASE + p}`); process.exit(1); }
    /* Everything a reader meets, alt text included, and the structured
       data too: a claim in markup nobody sees is still a claim. */
    const hay = await pg.evaluate(() => {
      const alt = [...document.querySelectorAll('img[alt], [aria-label]')]
        .map((e) => e.getAttribute('alt') || e.getAttribute('aria-label')).filter(Boolean).join(' . ');
      const ld = [...document.querySelectorAll('script[type="application/ld+json"]')]
        .map((s) => s.textContent).join(' . ');
      return [document.body.innerText, alt, ld].join(' . ');
    });
    read++;
    ok(!hay.includes(RETIRED), `${p.padEnd(18)} does not say "${RETIRED}"`);
    const found = UNCONFIRMED.filter((w) => new RegExp(w.replace(/ /g, '\\s*'), 'i').test(hay));
    ok(found.length === 0, `${p.padEnd(18)} claims nothing unconfirmed` + (found.length ? `: ${found.join(', ')}` : ''));
  }
  /* Both assertions above pass by doing nothing if the sweep read no
     pages, which is the one way this check could lie about the site. */
  ok(read === PAGES.length && read > 0, `${String(read).padEnd(18)} page(s) actually read, of ${PAGES.length}`);

  console.log('\n  THE MACHINE FILES');
  for (const name of ['llms.txt', 'robots.txt', 'sitemap.xml']) {
    const text = fs.readFileSync(path.join(REPO, name), 'utf8');
    ok(!text.includes(RETIRED), `${name.padEnd(18)} does not say "${RETIRED}"`);
    const found = UNCONFIRMED.filter((w) => new RegExp(w.replace(/ /g, '\\s*'), 'i').test(text));
    ok(found.length === 0, `${name.padEnd(18)} claims nothing unconfirmed` + (found.length ? `: ${found.join(', ')}` : ''));
  }
  const llms = fs.readFileSync(path.join(REPO, 'llms.txt'), 'utf8');
  ok(PROMISE.every((re) => re.test(llms)), 'llms.txt           makes the promise in full');

  console.log('\n  ONE PROMISE, IN THE THREE PLACES IT IS MADE');
  const where = [
    ['faq.html', 'the privacy answer', () => {
      const s = [...document.querySelectorAll('summary')]
        .find((x) => /private and secure/i.test(x.textContent));
      return s ? s.parentElement.querySelector('.ans').textContent : null;
    }],
    ['honesty.html', 'the trust card', () => {
      const h = [...document.querySelectorAll('h3')].find((x) => /stays yours/i.test(x.textContent));
      return h ? h.closest('.promise').textContent : null;
    }],
    ['index.html', 'the line under the sources', () => {
      const e = document.querySelector('.srcs-note');
      return e ? e.textContent : null;
    }],
  ];
  for (const [page, label, read] of where) {
    await pg.goto(BASE + page, { waitUntil: 'networkidle' });
    const text = await pg.evaluate(read);
    ok(!!text, `${label.padEnd(26)} is on ${page}`);
    if (!text) continue;
    for (const re of PROMISE) {
      ok(re.test(text), `${label.padEnd(26)} says ${String(re).replace(/\/i?|\\/g, '')}`);
    }
  }

  await ctx.close();

  /* The new line, at the three widths the brief names, in both themes.
     The sweeps already hold the whole page to its rhythm and to its
     widths; this holds the one line that was added: that it is drawn at
     all, that it sits inside the page rather than pushing a scrollbar
     sideways, and that it is not set under the floor for running text on
     a phone. A line that is in the markup and not on the screen is the
     failure this exists to catch. */
  console.log('\n  THE NEW LINE, AT EVERY WIDTH AND IN BOTH THEMES');
  for (const theme of ['dark', 'light']) {
    for (const [w, h] of [[390, 844], [768, 1024], [1440, 900]]) {
      const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 });
      const page = await c.newPage();
      await page.addInitScript((t) => { try { localStorage.setItem('alfredo-theme', t); } catch (e) {} }, theme);
      await page.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => {
        const e = document.querySelector('.srcs-note');
        if (!e) return null;
        const box = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        return {
          drawn: box.width > 4 && box.height > 4 && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.9,
          right: Math.round(box.right), left: Math.round(box.left),
          px: parseFloat(cs.fontSize),
          over: document.documentElement.scrollWidth > innerWidth + 1,
          /* Characters a line, which is what "readable" means here and
             what does not change when the line is moved. It first
             shipped as a grid item one column of six wide: 52px and 291px
             tall at 390, about seven characters a line, one word at a
             time, while every assertion about it being drawn and inside
             the page passed. Measuring the share of its parent would
             have caught that and would fail now for a good reason, since
             the line is held to a reading measure and its parent is the
             whole section. Characters a line is the thing itself. */
          lines: Math.round(box.height / (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4)),
          text: e.textContent.trim(),
        };
      });
      const at = `${theme} ${String(w).padStart(4)}px`;
      ok(r && r.drawn, `${at}  the line is drawn`);
      if (r) {
        ok(r.left >= 0 && r.right <= w, `${at}  it sits inside the page (${r.left} to ${r.right} of ${w})`);
        ok(!r.over, `${at}  it pushes no sideways scroll`);
        ok(r.px >= 14, `${at}  it is ${r.px}px, at or over the 14px floor`);
        const perLine = r.lines > 0 ? Math.round(r.text.length / r.lines) : 0;
        ok(perLine >= 30, `${at}  ${perLine} characters a line, not a stack of single words`);
        ok(r.lines > 0 && r.lines <= 4, `${at}  it is ${r.lines} line(s)`);
      }
      await c.close();
    }
  }

  await b.close();
  console.log(bad ? `\n  ${bad} PROBLEM(S) IN WHAT THE SITE PROMISES ABOUT DATA\n`
                  : '\n  one promise about a business own numbers, in every place it is made\n');
  process.exit(bad ? 1 : 0);
})();
