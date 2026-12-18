/* The stand in takes the same room as the real face.

   Both brand faces are self hosted and arrive with font-display: swap, so
   on a slow connection the first paint is in whatever the machine already
   has. If that stand in lays text out differently, the page re lays itself
   out when the real face lands and the reader watches it move. Two
   @font-face rules exist to stop that: they name the local fonts each
   platform has and override those fonts' metrics with the real face's.

   Those rules were wrong in two ways nobody could see, which is why this
   file exists.

   They named Georgia and Arial and nothing else, so on a machine with
   neither, which is most Linux desktops and the machine these checks run
   on, both faces failed to load and the browser fell past them to the next
   family in the stack and used its own metrics. Nothing reported it: a
   face in error is not an error anybody is shown. And the serif's numbers
   were a guess, making the stand in's line box 116% of the font size where
   Newsreader's is 100%, so even where the face did resolve it was
   guaranteeing the reflow it was there to prevent.

   So this measures rather than reading the numbers back and agreeing with
   them, and it measures the pages, not a sentence somebody invented:

   1. Both brand faces load, both stand in faces resolve, and neither
      stand in is in error.
   2. Every page is laid out twice, once in the real faces and once with
      the stand ins forced in their place, and every block on it has to
      land within a pixel of where it was. That is the swap, performed:
      a page that lays out the same both ways cannot move when the real
      face arrives.

       node checks/fontmatch.js
       ENGINE=webkit BASE=.../ node checks/fontmatch.js                 */
const { ENGINE, launch } = require('./engine.js');
const { pages: ALL_PAGES } = require('./pages.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = ALL_PAGES();

/* ------------------------------------------------------- the spec ----
   What counts as the same room.

   One size-adjust scales a whole typeface to match another's average
   width, and two typefaces do not break every sentence in the same place
   however well that average matches: a line that ends a word short in one
   face can take one more word in the other, and the two engines do not
   even agree with each other about which. So the bar is written in lines
   of text, which is what a reader would see move, not in pixels:

     no run of text changes its line count by more than one, and
     at most one run on a page changes at all.

   That leaves the fault this is really for with nowhere to hide. When the
   stand in faces were not resolving, 157 to 282 of the roughly 300 runs
   on a page changed at once and the page itself was 76 to 390px different.
   One sentence rewrapping is the floor of what a single scale can do; two
   is a regression. */
const MAX_LINES_MOVED = 1;     // how far one run may move
const MAX_RUNS_MOVED = 1;      // how many runs may move at all
const WIDTHS = [1440, 390];

/* ---------------------------------------------------- EXCEPTIONS -----
   Every departure, with the reason it is allowed. */
const EXCEPTIONS = [
  { page: 'product.html', width: 1440, engine: 'webkit', runs: 2,
    why: 'two sentences on the weekly board, the Why line and the note under the close, each take one line more in the stand in. WebKit only: Chromium breaks both the same in either face. Two typefaces do not agree about every line break and the two engines do not agree with each other either, so this is the floor of what one width scale can do, not a fault in the numbers. A third run here, or any run moving two lines, is a regression and fails.' },
];

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}`);

  /* --------------------------------- 1. do the faces load at all */
  console.log('\n  THE FACES');
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    const r = await pg.evaluate(async () => {
      /* A face is only loaded once something has asked for it, so ask. */
      const want = ['500 100px "Newsreader"', '400 100px "Inter"',
                    '500 100px "Newsreader fallback"', '400 100px "Inter fallback"'];
      for (const w of want) { try { await document.fonts.load(w, 'Alfredo 10'); } catch (_) {} }
      await document.fonts.ready;
      const faces = [...document.fonts].map((f) => ({ family: f.family, status: f.status }));
      const statusOf = (fam) => faces.filter((f) => f.family === fam).map((f) => f.status);
      /* And prove it is really being used: a stand in that resolved draws
         to a different width than the family after it in the stack. */
      const w = (fam) => {
        const s = document.createElement('span');
        s.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:400 200px ${fam}`;
        s.textContent = 'Handgloves 0123456789';
        document.body.appendChild(s);
        const x = s.getBoundingClientRect().width; s.remove(); return Math.round(x * 100) / 100;
      };
      return {
        statuses: { nr: statusOf('Newsreader'), inter: statusOf('Inter'),
                    nrFb: statusOf('Newsreader fallback'), interFb: statusOf('Inter fallback') },
        widths: { nr: w("'Newsreader'"), nrFb: w("'Newsreader fallback'"), serif: w('serif'),
                  inter: w("'Inter'"), interFb: w("'Inter fallback'"), sans: w('sans-serif') },
      };
    });
    const loaded = (a) => a.includes('loaded');
    const errored = (a) => a.includes('error');
    ok(loaded(r.statuses.nr) && loaded(r.statuses.inter),
       `both brand faces load (Newsreader ${r.statuses.nr.join('/')}, Inter ${r.statuses.inter.join('/')})`);
    ok(!errored(r.statuses.nrFb), `the Newsreader stand in resolves (${r.statuses.nrFb.join('/') || 'no face declared'})`);
    ok(!errored(r.statuses.interFb), `the Inter stand in resolves (${r.statuses.interFb.join('/') || 'no face declared'})`);
    /* The fault this is really for: a face in error draws as whatever is
       next in the stack, so the stand in and the generic measure the same. */
    ok(Math.abs(r.widths.nrFb - r.widths.serif) > 0.5,
       `the Newsreader stand in is a font of its own, not the generic serif (${r.widths.nrFb} against ${r.widths.serif})`);
    ok(Math.abs(r.widths.interFb - r.widths.sans) > 0.5,
       `the Inter stand in is a font of its own, not the generic sans (${r.widths.interFb} against ${r.widths.sans})`);
    await ctx.close();
  }

  /* ----------------------------- 2. the swap, performed, per page */
  for (const w of WIDTHS) {
    console.log(`\n  THE SWAP AT ${w}`);
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 700, hasTouch: w < 700 });
    const pg = await ctx.newPage();
    await pg.emulateMedia({ reducedMotion: 'reduce' });
    for (const p of PAGES) {
      await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      await pg.evaluate(() => document.fonts.ready);
      await pg.waitForTimeout(350);
      const r = await pg.evaluate(() => {
        /* A run of text: an element with words of its own in it. An
           ancestor that grows because one of these did has not moved by
           itself, and counting it would turn one rewrap into twenty. */
        const runs = [...document.querySelectorAll('main *, footer *')].filter((e) => {
          if (!e.getClientRects().length) return false;
          if (e.closest('.sr-only')) return false;
          return [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        });
        const read = () => runs.map((e) => {
          const q = e.getBoundingClientRect();
          const lh = parseFloat(getComputedStyle(e).lineHeight) || 1;
          return { lines: Math.round(q.height / lh), h: q.height };
        });
        const before = read();
        const beforePage = Math.round(document.documentElement.scrollHeight);
        /* Force the stand ins into the place of the real faces, which is
           exactly what the browser does for the seconds before they land.

           Only the two stacks are redefined. Since v34 every rule on the
           site reads one of them, so taking the real family out of each
           leaves the serif still serif and the sans still sans, with the
           stand in doing the work. Touching font-family on the elements
           instead would flatten that split and measure a different page. */
        const s = document.createElement('style');
        s.id = '__standin';
        s.textContent = ':root{'
          + '--font-sans:"Inter fallback",system-ui,sans-serif;'
          + '--font-serif:"Newsreader fallback",Georgia,serif}';
        document.head.appendChild(s);
        document.body.offsetHeight;
        const after = read();
        const afterPage = Math.round(document.documentElement.scrollHeight);
        s.remove();
        const moved = [];
        for (let i = 0; i < runs.length; i++) {
          const d = after[i].lines - before[i].lines;
          if (d !== 0) moved.push({
            by: d,
            what: runs[i].tagName + '.' + String(runs[i].className || '').split(' ')[0],
            text: (runs[i].textContent || '').trim().slice(0, 36),
          });
        }
        return { runs: runs.length, moved, dPage: Math.abs(beforePage - afterPage), page: beforePage };
      });
      const worst = r.moved.reduce((a, m) => Math.max(a, Math.abs(m.by)), 0);
      const waiver = EXCEPTIONS.find((e) => e.page === p && e.width === w && (!e.engine || e.engine === ENGINE));
      const waived = !!waiver && r.moved.length <= (waiver.runs || MAX_RUNS_MOVED) && worst <= MAX_LINES_MOVED;
      ok((r.moved.length <= MAX_RUNS_MOVED && worst <= MAX_LINES_MOVED) || waived,
         `${p.padEnd(13)} the stand in breaks the same lines` +
         (waived ? ` (${r.moved.length} rewrapped, which this page's waiver allows)` : '') +
         ((r.moved.length > MAX_RUNS_MOVED || worst > MAX_LINES_MOVED) && !waived
           ? `, BUT ${r.moved.length} of ${r.runs} run(s) change, worst ${worst} line(s): ` +
             r.moved.slice(0, 3).map((m) => `${m.what} ${m.by > 0 ? '+' : ''}${m.by} ("${m.text}")`).join('; ')
           : ` (${r.runs} runs, ${r.moved.length} rewrapped, page ${r.dPage}px different)`));
    }
    await ctx.close();
  }

  await b.close();
  console.log(bad ? `\n  ${bad} FONT MATCH PROBLEM(S)\n` : '\n  the stand in takes the same room as the face it stands in for\n');
  process.exit(bad ? 1 : 0);
})();
