/* The four answers, wherever they are drawn.

   Worked, No effect, Backfired and Not enough information carry a
   colour each, and each one is shown as a dot beside the word. Three of
   them were drawn and the fourth was not: the kinds in the YAML are
   worked, none, back and unclear, and the page looked its colour up
   under "backfired", so that one came back undefined, --c was never
   set, and Backfired had a dot with no fill and a word in the default
   ink. Nothing failed. A missing colour is invisible to a contrast
   sweep, because what it measures is the text that IS drawn.

   So: every verdict, everywhere it appears, has a dot a reader can see
   and a word in its own colour, in both themes.

   The fourth is a ring rather than a disc on purpose, which is how "not
   enough information" is said without a colour filling it in. A ring
   counts, as long as it has a border to be a ring with.

       node checks/answers.js
       ENGINE=webkit BASE=.../ node checks/answers.js             */
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
/* Where the four are drawn: the cards and the hero chips on Why trust
   it, and the four buttons in the product page's Track record part. */
const PLACES = [
  ['honesty.html', '.verdict', 'b i', 'b'],
  /* The four answers used to be drawn in the Why trust it hero as well
     as in full directly below it, which was the same thing said twice,
     and the hero now carries one real row from the record instead. The
     surface is gone, not weakened: the four answers are still checked
     on this page through .verdict above, and on the product page
     through .a4 below. Were the hero to show them again, this line
     comes back. */
  /* Behind the fourth tab since v26, so `open` says what to press
     before the four answers are on the screen to be measured: a dot
     inside a pane that is display:none has no size and no colour, and
     this would have reported the stage as broken when it is shut. */
  ['product.html', '.a4', 'b i', 'b', '#tab-works'],
];
const CLEAR = /rgba\(0, 0, 0, 0\)|transparent/;

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}`);
  for (const theme of ['dark', 'light']) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(`try { localStorage.setItem('alfredo-theme', '${theme}'); } catch (e) {}`);
    const pg = await ctx.newPage();
    let at = '';
    for (const [page, host, dotSel, wordSel, open] of PLACES) {
      if (at !== page) { await pg.goto(BASE + page, { waitUntil: 'networkidle' }); await pg.waitForTimeout(400); at = page; }
      if (open) { await pg.click(open).catch(() => {}); await pg.waitForTimeout(400); }
      const r = await pg.evaluate(([host, dotSel, wordSel]) => {
        const out = [];
        for (const e of document.querySelectorAll(host)) {
          const dot = e.querySelector(dotSel), word = e.querySelector(wordSel);
          if (!dot || !word) { out.push({ word: (e.textContent || '').trim().slice(0, 24), missing: true }); continue; }
          const d = getComputedStyle(dot), w = getComputedStyle(word);
          const box = dot.getBoundingClientRect();
          out.push({
            word: (word.textContent || '').trim().slice(0, 26),
            fill: d.backgroundColor, ring: d.borderTopColor,
            ringW: parseFloat(d.borderTopWidth) || 0,
            size: Math.round(box.width), ink: w.color,
            bodyInk: getComputedStyle(document.body).color,
          });
        }
        return out;
      }, [host, dotSel, wordSel]);

      ok(r.length === 4, `${theme.padEnd(5)} ${page.padEnd(13)} ${host.padEnd(12)} four answers (${r.length})`);
      const noDot = r.filter((x) => x.missing || x.size < 4 ||
        (CLEAR.test(x.fill) && (x.ringW < 1 || CLEAR.test(x.ring))));
      ok(noDot.length === 0,
         `${theme.padEnd(5)} ${page.padEnd(13)} ${host.padEnd(12)} every one draws its dot${noDot.length ? ', BUT ' + noDot.map((x) => `"${x.word}" has none`).join(' | ') : ''}`);
      /* and the word is in its own colour, not the page's default ink */
      const plain = r.filter((x) => !x.missing && x.ink === x.bodyInk);
      ok(plain.length === 0,
         `${theme.padEnd(5)} ${page.padEnd(13)} ${host.padEnd(12)} and its word in its own colour${plain.length ? ', BUT ' + plain.map((x) => `"${x.word}" is the default ink`).join(' | ') : ''}`);
    }
    await ctx.close();
  }
  await b.close();
  console.log(bad ? `\n  ${bad} THING(S) WRONG WITH THE FOUR ANSWERS` : '\n  every answer draws its dot and its word in its own colour, in both themes');
  process.exit(bad ? 1 : 0);
})();
