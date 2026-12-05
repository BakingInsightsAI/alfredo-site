/* No hero is half empty.

   Four pages opened on a headline in the left half of the window and
   nothing at all in the right, then a gap before the first section. On
   a 1440 screen that is about half the width carrying nothing, which is
   not restraint, it is an unfinished page.

   Measuring it needs care. A paragraph's BOX is the full width of its
   column even when the words stop halfway, so comparing boxes says
   every hero is full and means nothing. What matters is where the ink
   stops: the right edge of the last run of text that is really drawn,
   and of anything drawn that is not text. Text clipped away by an
   ancestor does not count, and neither does anything visually hidden.

       node checks/heroes.js
       ENGINE=webkit BASE=.../ node checks/heroes.js              */
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = (process.env.PAGES || 'index.html,product.html,honesty.html,pricing.html,pilot.html,faq.html').split(',');
const MOST_EMPTY = Number(process.env.HERO_EMPTY || 30);

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

const INK = () => {
  const hero = document.querySelector('.hero, .phero');
  if (!hero) return { none: true };
  const wrap = hero.querySelector('.wrap') || hero;
  const wb = wrap.getBoundingClientRect();
  const clipRight = (el) => {
    let r = Infinity;
    for (let a = el.parentElement; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (!/hidden|clip|auto|scroll/.test(cs.overflow + cs.overflowX + cs.overflowY)) continue;
      r = Math.min(r, a.getBoundingClientRect().right);
    }
    return r;
  };
  let right = wb.left, furthest = '';
  const note = (v, what) => { if (v > right) { right = v; furthest = what; } };

  const walk = document.createTreeWalker(hero, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    const host = n.parentElement;
    const cs = getComputedStyle(host);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    if (host.closest('.sr-only, [aria-hidden="true"] .sr-only')) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    const lim = clipRight(host);
    for (const q of rg.getClientRects()) {
      if (q.width < 1) continue;
      note(Math.min(q.right, lim), '"' + n.nodeValue.trim().slice(0, 24) + '"');
    }
  }
  for (const e of hero.querySelectorAll('svg, img, canvas, [class*="glass"], .spots, .chipset')) {
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    if (e.closest('.sr-only')) continue;
    const q = e.getBoundingClientRect();
    if (q.width < 2 || q.height < 2) continue;
    note(Math.min(q.right, clipRight(e)), '<' + e.tagName.toLowerCase() + '>');
  }

  /* The gap below the hero, measured the same way as the gap beside it:
     between the ink, not the boxes. The hero's box ends exactly where
     its last line of text does, because its bottom padding is zero, so
     box to box read 0px on a pricing page that opened with a hundred
     and forty pixels of nothing under the lede. Boxes said there was no
     gap at all while the reader was looking straight at one. */
  const inkEdge = (root, which) => {
    let v = which === 'bottom' ? -1e9 : 1e9;
    let at = null;
    const keep = (q, el) => {
      if (q.width < 1 || q.height < 1) return;
      const better = which === 'bottom' ? q.bottom > v : q.top < v;
      if (!better) return;
      v = which === 'bottom' ? q.bottom : q.top;
      at = el;
    };
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      const par = n.parentElement;
      if (!par || par.closest('.sr-only') || par.getAttribute('aria-hidden') === 'true') continue;
      const cs = getComputedStyle(par);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      for (const q of rg.getClientRects()) keep(q, par);
    }
    for (const e of root.querySelectorAll('svg, img, canvas, [class*="glass"], .spots, .chipset')) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      if (e.closest('.sr-only')) continue;
      keep(e.getBoundingClientRect(), e);
    }
    return { px: v, at };
  };

  const next = hero.nextElementSibling;
  const padOf = (el, side) => (el ? parseFloat(getComputedStyle(el)['padding' + side]) || 0 : 0);
  const heroInk = inkEdge(hero, 'bottom');
  const nextInk = next ? inkEdge(next, 'top') : heroInk;
  /* One section's worth of spacing, and no more. .sec is the page's
     normal at 104px; a section that asks for more (the homepage scene
     asks for 128) is taken at its word. Sixteen on top is the first
     line's leading, since ink starts below the top of its line box.
     Anything past that came from somewhere other than the page's
     spacing scale, which is what the pricing hole was: a margin meant
     to clear a heading that was not there, 36px laid on top of the
     section's own 104. */
  const budget = padOf(hero, 'Bottom') + Math.max(padOf(next, 'Top'), 104) + 16;
  return {
    wrapW: Math.round(wb.width), inkW: Math.round(right - wb.left),
    emptyPct: Math.round((1 - (right - wb.left) / wb.width) * 100),
    gapToNext: next && Math.abs(nextInk.px) < 1e8 ? Math.round(nextInk.px - heroInk.px) : 0,
    gapBudget: Math.round(budget),
    furthest,
  };
};

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}`);
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const pg = await ctx.newPage();
  for (const p of PAGES) {
    await pg.goto(BASE + p, { waitUntil: 'networkidle' });
    await pg.waitForTimeout(450);
    const r = await pg.evaluate(INK);
    if (r.none) { ok(false, `${p.padEnd(13)} has no hero`); continue; }
    ok(r.emptyPct <= MOST_EMPTY,
       `${p.padEnd(13)} the hero fills its width: ${r.inkW} of ${r.wrapW}px, ${r.emptyPct}% empty against ${MOST_EMPTY}% allowed${r.emptyPct > MOST_EMPTY ? `, and the last thing drawn is ${r.furthest}` : ''}`);
    /* And no trench between the hero and whatever comes next. One
       section's worth of spacing is the page's normal; more than that
       is a hole. .sec tops out at 104px, so that plus a little for a
       first line's leading is the whole allowance. */
    ok(r.gapToNext <= r.gapBudget,
       `${p.padEnd(13)} and runs into the page below it: ${r.gapToNext}px against the ${r.gapBudget}px one section's spacing accounts for${r.gapToNext > r.gapBudget ? `, so ${r.gapToNext - r.gapBudget}px of it is a hole` : ''}`);
  }
  await ctx.close();
  await b.close();
  console.log(bad ? `\n  ${bad} HERO PROBLEM(S)` : '\n  every hero fills its width and runs into the page below it');
  process.exit(bad ? 1 : 0);
})();
