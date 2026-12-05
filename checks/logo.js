/* The logo on the page is the logo in the repository.

   There are two files at the root, alfredo_logo_ember.svg for dark and
   alfredo_logo_ink.svg for light. The pages do not link to either: the
   drawing is read at build time and inlined once per page as a symbol,
   with the letters taking currentColor and the dot taking --dot, so one
   drawing follows whichever theme it is used in.

   That is a convenience with a risk attached. A symbol pasted into the
   source once is a copy, and a copy drifts: somebody updates the file
   at the root and the site keeps shipping last year's drawing, and
   nothing says a word, because a wrong logo renders exactly as well as
   a right one. So this compares the two, character by character.

   It also checks what a reader and a search engine get. The drawing is
   aria-hidden everywhere, which is right, and it only stays right while
   the name is next to it as text.

       node checks/logo.js
       ENGINE=webkit BASE=.../ node checks/logo.js                */
const fs = require('fs');
const path = require('path');
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const ROOT = process.env.REPO_ROOT || path.join(__dirname, '..');
const PAGES = (process.env.PAGES || 'index.html,product.html,honesty.html,pricing.html,pilot.html,faq.html').split(',');

/* The colours each file paints with. They are the whole difference
   between the two drawings. */
const EMBER = { letters: '#F7F8FB', dot: '#F4A340' };
const INK = { letters: '#241A1D', dot: '#D9A441' };
const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };
/* Geometry only: the path data, the dot's position and size, and the
   transforms that place them. Colour is deliberately left out, because
   colour is the one thing that is SUPPOSED to differ: the file paints
   its own two colours and the page paints currentColor and --dot. The
   first version of this compared whole elements and reported eleven
   characters of drift that were nothing but that substitution. */
const shapes = (svg) =>
  (svg.match(/\s(?:d|cx|cy|r|transform)="[^"]*"/g) || []).join('|');

(async () => {
  /* ------------------------------------- 1. the two files are one drawing */
  console.log('\n  THE TWO FILES');
  const ember = fs.readFileSync(path.join(ROOT, 'alfredo_logo_ember.svg'), 'utf8');
  const ink = fs.readFileSync(path.join(ROOT, 'alfredo_logo_ink.svg'), 'utf8');
  const norm = (s, c) => s.split(c.letters).join('@L@').split(c.dot).join('@D@');
  ok(norm(ember, EMBER) === norm(ink, INK),
     'ember and ink are the same drawing, differing only in their two colours');
  ok(shapes(ember).length > 500, `and it is a real drawing (${(ember.match(/<path/g) || []).length} paths and a dot)`);

  const b = await launch();
  console.log(`\n  ON THE PAGE   engine: ${ENGINE}`);
  for (const theme of ['dark', 'light']) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(`try { localStorage.setItem('alfredo-theme', '${theme}'); } catch (e) {}`);
    const pg = await ctx.newPage();

    for (const p of PAGES) {
      await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(300);
      const r = await pg.evaluate(() => {
        const sym = document.getElementById('alfLogo');
        const uses = [...document.querySelectorAll('svg.lg')];
        return {
          symbols: document.querySelectorAll('#alfLogo').length,
          symbolMarkup: sym ? sym.innerHTML : '',
          uses: uses.length,
          allPointAtIt: uses.every((u) => {
            const use = u.querySelector('use');
            return use && (use.getAttribute('href') || use.getAttribute('xlink:href')) === '#alfLogo';
          }),
          allHidden: uses.every((u) => u.getAttribute('aria-hidden') === 'true'),
          /* every logo has the name in text beside it, as the link's
             own label or as visually hidden words */
          allNamed: uses.every((u) => {
            const host = u.closest('a, h1, div, span') || u.parentElement;
            if (!host) return false;
            if ((host.getAttribute('aria-label') || '').toLowerCase().includes('alfredo')) return true;
            return /alfredo/i.test(host.textContent || '');
          }),
          typedLeft: /alfredo<b>\.<\/b>|alfredo<i>\.<\/i>/.test(document.body.innerHTML),
        };
      });

      /* 2. one drawing per page, every instance pointing at it */
      const faults = [];
      if (r.symbols !== 1) faults.push(`${r.symbols} copies of the drawing`);
      if (!r.uses) faults.push('no logo on the page at all');
      if (!r.allPointAtIt) faults.push('an instance does not point at the symbol');
      if (!r.allHidden) faults.push('an instance is not hidden from a screen reader');
      if (!r.allNamed) faults.push('a logo has no readable name beside it');
      if (r.typedLeft) faults.push('the wordmark is still typed somewhere');
      ok(faults.length === 0,
         `${theme.padEnd(5)} ${p.padEnd(13)} ${r.uses} logo(s), one drawing, each named in text${faults.length ? ', BUT ' + faults.join(' | ') : ''}`);

      /* 3. and the drawing is the file's, shape for shape */
      if (p === 'index.html') {
        const want = shapes(ember);
        const got = shapes(r.symbolMarkup);
        let where = '';
        if (got !== want) {
          /* Name the first piece that differs. Two drawings can be the
             same length and a different shape, and saying "3531
             characters against 3531" helps nobody. */
            const a = want.split('|'), c = got.split('|');
            const i = a.findIndex((x, n) => x !== c[n]);
            where = i < 0
              ? `, BUT IT HAS DRIFTED (the page has ${c.length} pieces, the file ${a.length})`
              : `, BUT IT HAS DRIFTED at piece ${i + 1} of ${a.length}: the file has ${(a[i] || '').trim().slice(0, 40)} and the page has ${(c[i] || 'nothing').trim().slice(0, 40)}`;
        }
        ok(got === want,
           `${theme.padEnd(5)} the drawing on the page is the one in alfredo_logo_ember.svg${where}`);

        /* 4. and it paints what the matching file paints */
        const painted = await pg.evaluate(() => {
          const pick = (sel) => { const e = document.querySelector(sel); if (!e) return null;
            const cs = getComputedStyle(e); return { letters: cs.color, dot: cs.getPropertyValue('--dot').trim() }; };
          return { header: pick('.wordmark .lg'), hero: pick('.word .lg'), screen: pick('.ah .lg') };
        });
        const file = theme === 'light' ? INK : EMBER;
        const want2 = `${rgb(file.letters)} / ${file.dot}`;
        for (const where of ['header', 'hero']) {
          const got2 = painted[where] ? `${painted[where].letters} / ${painted[where].dot}` : 'nothing';
          ok(got2.toLowerCase() === want2.toLowerCase(),
             `${theme.padEnd(5)} the ${where} logo paints what alfredo_logo_${theme === 'light' ? 'ink' : 'ember'}.svg paints (${got2})`);
        }
        /* The screens inside the product stay dark ember in both
           themes, which is the brief, so this one does not follow. */
        const scr = painted.screen;
        ok(scr && scr.letters.toLowerCase() === rgb(EMBER.letters).toLowerCase(),
           `${theme.padEnd(5)} and the logo inside the product screen stays ember (${scr ? scr.letters : 'nothing'})`);
      }
    }
    await ctx.close();
  }

  await b.close();
  console.log(bad ? `\n  ${bad} THING(S) WRONG WITH THE LOGO` : '\n  the logo on every page is the drawing in the repository, and it is named in text');
  process.exit(bad ? 1 : 0);
})();
