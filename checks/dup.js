/* Nothing is said twice on the same page.

   Several pages told the reader the same thing in two places: the hero
   repeated the section directly below it, a note under a list repeated
   the note above it, a part's paragraph was also its stage footer, and
   Why trust it told About's origin story word for word. Repetition
   reads as padding, and it costs the reader the one thing a page can
   give them, which is the sense that every line is worth reading.

   Any run of visible text longer than 40 characters that appears twice
   on a page is a failure. Navigation is excluded: the header, the menu
   sheet, the footer and the chapter strip repeat by design, and so are
   the two halves of a control that swaps its own label.

       node checks/dup.js
       ENGINE=webkit BASE=.../ node checks/dup.js                */
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = (process.env.PAGES || 'index.html,product.html,honesty.html,pricing.html,pilot.html,faq.html').split(',');
const LONGER_THAN = 40;
/* Short enough to be a card title, long enough not to be a bare number or a
   word like Costs that the page uses as a name in several places. */
const SHORT_FLOOR = 12;
const SET_OF = 3;

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

const READ = (min) => {
  const SKIP = 'header, .sheet, footer, .chnav, .skip, .staging-bar, .sr-only, [hidden], [aria-hidden="true"]';
  const seen = new Map();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.nodeValue.replace(/\s+/g, ' ').trim();
    if (t.length <= min) continue;
    const el = n.parentElement;
    if (!el || el.closest(SKIP)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    seen.set(t, (seen.get(t) || 0) + 1);
  }
  return [...seen.entries()].filter(([, c]) => c > 1).map(([t, c]) => `${c}x "${t.slice(0, 60)}"`);
};

/* The 40 character floor misses a whole block repeated as a set.
   The product hero showed the three cards of the This week part directly
   below it, title for title. Each title is short, so each one on its own
   looked like a label that may well appear twice, and the page passed with
   the same three findings on it in two places.
   A short line repeated is ordinary: a verdict word in a legend and again in
   a table, a label under two cards. Three or more of them repeated TOGETHER
   is not a coincidence, it is a block that was pasted. That is what this
   counts, and it names the set so whoever reads the failure can see it. */
const READ_SET = ([floor, ceiling, need]) => {
  /* aria-hidden is NOT skipped here, and that is the point. The hero block
     this rule was written for sat inside an aria-hidden aside, so the rule
     passed on the very page it was meant to catch: the words were hidden
     from a screen reader and read perfectly well by everyone else, which is
     what repetition costs you. Only things nobody can see are skipped. */
  const SKIP = 'header, .sheet, footer, .chnav, .skip, .staging-bar, .sr-only, [hidden]';
  const seen = new Map();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.nodeValue.replace(/\s+/g, ' ').trim();
    if (t.length < floor || t.length > ceiling) continue;
    const el = n.parentElement;
    if (!el || el.closest(SKIP)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    /* The labels the copy rules require on every illustrative thing and on
       the one real result. They are meant to appear wherever such a thing
       appears, so counting them as pasted copy would punish the page for
       obeying the rule, and would make the count trip on any page carrying
       three labelled examples. */
    if (/^(illustrative examples?|real client result)$/i.test(t)) continue;
    /* Where on the page it is, so a line repeated inside one part is not
       counted the same as a line repeated in two different parts. */
    const where = el.closest('section, .ch, .sec, .band') || document.body;
    const at = seen.get(t) || new Set();
    at.add(where); seen.set(t, at);
  }
  const repeated = [...seen.entries()].filter(([, at]) => at.size > 1).map(([t]) => t);
  return repeated.length >= need ? repeated : [];
};

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}`);
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const pg = await ctx.newPage();
  for (const p of PAGES) {
    await pg.goto(BASE + p, { waitUntil: 'networkidle' });
    await pg.waitForTimeout(450);
    const dups = await pg.evaluate(READ, LONGER_THAN);
    ok(dups.length === 0,
       `${p.padEnd(13)} says nothing twice` + (dups.length ? `, BUT ${dups.length}: ${dups.slice(0, 3).join(' | ')}` : ''));
    const set = await pg.evaluate(READ_SET, [SHORT_FLOOR, LONGER_THAN, SET_OF]);
    ok(set.length === 0,
       `${p.padEnd(13)} no block of short titles appears in two places` +
       (set.length ? `, BUT ${set.length} do, as a set: ${set.slice(0, 4).map((t) => '"' + t + '"').join(', ')}` : ''));
  }
  await ctx.close();
  await b.close();
  console.log(bad ? `\n  ${bad} PAGE(S) REPEAT THEMSELVES\n` : '\n  every page says each thing once\n');
  process.exit(bad ? 1 : 0);
})();
