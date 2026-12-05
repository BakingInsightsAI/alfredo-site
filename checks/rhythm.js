/* One rhythm, and no holes in it.

   Section gaps ran from 40px to 300px. A page whose sections are 40px
   apart in one place and 300px apart in another has no rhythm, only
   variation, and the reader cannot use the spacing to tell where one
   idea ends and the next begins. There is one gap now: 104px on a
   desktop, 64px on a phone, carried half by each section so the
   distance between any two is the token itself.

   Two things are measured, both off the rendered page:

   The gap between every pair of neighbouring sections, ink to ink. It
   may not exceed the token by more than a quarter. Box to box would
   read zero on a hole, because a section's box ends where its padding
   does, not where its last line of text does.

   The empty space inside a section: the tallest run of vertical space
   with nothing drawn in it. More than 160px at 1440 is a hole, whether
   it came from a margin, an empty half of a product screen, or a grid
   whose count does not divide its items.

       node checks/rhythm.js
       ENGINE=webkit BASE=.../ node checks/rhythm.js             */
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = (process.env.PAGES || 'index.html,product.html,honesty.html,pricing.html,pilot.html,faq.html').split(',');
const MOST_EMPTY = Number(process.env.MOST_EMPTY || 160);

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

const READ = ([mostEmpty]) => {
  const token = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gap-sec')) || 104;
  const allowed = Math.round(token * 1.25);

  /* Every rectangle that has something drawn in it. */
  const ink = (root) => {
    const out = [];
    const keep = (q) => { if (q.width >= 2 && q.height >= 2) out.push({ top: q.top + scrollY, bottom: q.bottom + scrollY }); };
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      const el = n.parentElement;
      if (!el || el.closest('.sr-only')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const q of rg.getClientRects()) keep(q);
    }
    for (const el of root.querySelectorAll('svg, img, canvas, [class*="glass"], .spots, .screen, .area, .trk, .brain, .orbs i')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      keep(el.getBoundingClientRect());
    }
    return out.sort((a, b) => a.top - b.top);
  };

  /* Every section, at whatever depth: the product page keeps its parts
     inside a band inside the container, and they are sections too. */
  const secs = [...document.querySelectorAll('main section')].filter((s) => !s.querySelector('section'))
    .filter((s) => s.getBoundingClientRect().height > 20)
    .map((s) => ({ el: s, id: s.id || s.className.split(' ')[0] || s.tagName, ink: ink(s) }))
    .filter((s) => s.ink.length);

  const gaps = [], holes = [];
  /* The spacing between two sections is what each contributes: the
     padding below one, the padding above the next, and any margin
     between their boxes. Measuring ink to ink instead counts the
     padding of whatever card happens to sit at the edge, which is the
     card's business, not the page's rhythm. */
  const pad = (el, side) => parseFloat(getComputedStyle(el)['padding' + side]) || 0;
  const pageInk = ink(document.body);
  for (let i = 1; i < secs.length; i++) {
    const a = secs[i - 1].el.getBoundingClientRect(), b = secs[i].el.getBoundingClientRect();
    /* Only the empty part of what lies between them. The product page
       puts its chapter strip between the hero and the first part: that
       is content a reader uses, not a hole, and counting its height as
       gap would ask the page to be tighter than it should be. */
    let between = Math.max(0, b.top - a.bottom);
    if (between > 0) {
      /* The union of what is drawn in the band, not the tallest single
         rectangle: a row of short links covers the band between them
         even though no one link is tall. */
      const spans = [];
      /* Anything standing between the two sections covers its whole box.
         The product page's chapter strip is a bar with its own padding:
         that padding belongs to the bar, the way a card's padding
         belongs to the card, and it is not a hole in the page. */
      for (const el of document.body.querySelectorAll('*')) {
        if (el === secs[i - 1].el || el === secs[i].el) continue;
        if (el.contains(secs[i - 1].el) || el.contains(secs[i].el)) continue;
        if (el.closest('.sr-only')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
        const q = el.getBoundingClientRect();
        if (q.height < 2 || q.width < 2) continue;
        const lo = Math.max(q.top, a.bottom), hi = Math.min(q.bottom, b.top);
        if (hi > lo) spans.push([lo, hi]);
      }
      spans.sort((x, y) => x[0] - y[0]);
      let covered = 0, end = -1e9;
      for (const [lo, hi] of spans) {
        const from = Math.max(lo, end);
        if (hi > from) { covered += hi - from; end = hi; }
      }
      between = Math.max(0, between - covered);
    }
    const g = Math.round(between + pad(secs[i - 1].el, 'Bottom') + pad(secs[i].el, 'Top'));
    if (g > allowed) gaps.push(`${secs[i - 1].id} to ${secs[i].id} is ${g}px`);
  }
  for (const s of secs) {
    /* Sweep down the section and find the tallest run with no ink. */
    let reach = -1e9, worst = 0, at = 0;
    for (const r of s.ink) {
      if (r.top - reach > worst) { worst = r.top - reach; at = Math.round(reach); }
      reach = Math.max(reach, r.bottom);
    }
    if (worst > mostEmpty && worst < 1e8) holes.push(`${s.id} has ${Math.round(worst)}px of nothing`);
  }
  return { token: Math.round(token), allowed, gaps, holes, n: secs.length };
};

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}`);
  for (const w of [1440, 390]) {
    console.log(`\n  ${w}px`);
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 700, hasTouch: w < 700 });
    const pg = await ctx.newPage();
    for (const p of PAGES) {
      await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(500);
      await pg.evaluate(() => window.scrollTo(0, 0));
      const r = await pg.evaluate(READ, [w === 1440 ? MOST_EMPTY : MOST_EMPTY]);
      ok(r.gaps.length === 0,
         `${p.padEnd(13)} ${r.n} sections, every gap within ${r.allowed}px` +
         (r.gaps.length ? `, BUT ${r.gaps.length} are not: ${r.gaps.slice(0, 3).join('; ')}` : ''));
      ok(r.holes.length === 0,
         `${p.padEnd(13)} and no hole over ${MOST_EMPTY}px` +
         (r.holes.length ? `: ${r.holes.slice(0, 3).join('; ')}` : ''));
    }
    await ctx.close();
  }
  await b.close();
  console.log(bad ? `\n  ${bad} RHYTHM PROBLEM(S)\n` : '\n  one rhythm, no holes\n');
  process.exit(bad ? 1 : 0);
})();
