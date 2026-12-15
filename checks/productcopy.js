/* What the product page must and must not say after v26.

   Three strings that have to be gone. "Request a demo" was the closing
   button, and every other call on the site asks for a 30 minute call.
   "fish tacos" and "Monday discount" are the two weekly rows v26 takes
   off, and each of them was said twice on this page: once as a row and
   once inside a stage, as the Menu stage's Try this and the Discounts
   stage's "Also this week". Removing a row and leaving the stage that
   repeats it is how a page ends up pointing at something a reader cannot
   see, so the strings are checked rather than the rows.

   One label per stage. Every invented frame on this site carries a
   visible "Illustrative example", and a pane whose stage lost its label
   is an invented example presented as a real one.

   One h1, which qa.js and meta.js also hold, repeated here because this
   page's heading changed in v26 and this is the check that would be read
   if it changed again.

       node checks/productcopy.js
       BASE=.../ node checks/productcopy.js                           */
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const GONE = ['Request a demo', 'fish tacos', 'Monday discount'];

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const pg = await ctx.newPage();
  console.log(`\n  engine: ${ENGINE}\n\n  THE PRODUCT PAGE`);

  const r = await pg.goto(BASE + 'product.html', { waitUntil: 'networkidle' });
  if (!r || r.status() !== 200) { console.log(`    CANNOT READ ${BASE}product.html`); process.exit(1); }
  await pg.waitForTimeout(400);

  /* Everything the page carries, open or not: a pane that is hidden is
     still in the document, and a retired example hiding in one is still
     on the page. Read from the markup for that reason, not from
     innerText, which would only see the pane that happens to be open. */
  const html = await pg.content();
  for (const s of GONE) {
    ok(!html.includes(s), `does not say "${s}"`);
  }

  const counts = await pg.evaluate(() => ({
    h1: document.querySelectorAll('h1').length,
    stages: [...document.querySelectorAll('.stage')].length,
    labelled: [...document.querySelectorAll('.stage')]
      .filter((s) => /illustrative/i.test(s.textContent)).length,
    unlabelled: [...document.querySelectorAll('.stage')]
      .filter((s) => !/illustrative/i.test(s.textContent))
      .map((s) => (s.closest('[id]') || {}).id || '(no id)'),
  }));
  ok(counts.h1 === 1, `exactly one h1 (${counts.h1})`);
  ok(counts.stages >= 5, `every stage on the page is read (${counts.stages})`);
  ok(counts.labelled === counts.stages,
     `each one says Illustrative (${counts.labelled} of ${counts.stages})`
     + (counts.unlabelled.length ? `, MISSING on: ${counts.unlabelled.join(', ')}` : ''));

  /* The sections the page is, and the ids every old link still needs. */
  const ids = await pg.evaluate(() =>
    [...document.querySelectorAll('[id]')].map((e) => e.id));
  const NEEDED = ['weekly-list', 'board', 'demo', 'outcomes', 'close',
                  'around', 'intel', 'track-record', 'discounts', 'menu',
                  'costs', 'guests', 'reviews', 'pairings', 'ask', 'chat'];
  const missing = NEEDED.filter((i) => !ids.includes(i));
  ok(missing.length === 0,
     `every id an old link may ask for is on the page` + (missing.length ? `, MISSING: ${missing.join(', ')}` : ` (${NEEDED.length})`));

  await ctx.close();
  await b.close();
  console.log(bad ? `\n  ${bad} PROBLEM(S) ON THE PRODUCT PAGE\n` : '\n  the product page says what it should and nothing it should not\n');
  process.exit(bad ? 1 : 0);
})();
