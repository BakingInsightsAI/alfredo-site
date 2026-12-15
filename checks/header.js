/* The header, at the sizes people actually hold.

   This exists because a plainly broken header got past thirty one other
   checks. At 390 the five desktop navigation links were still on, laid
   over the wordmark, and Book a call wrapped onto three lines. Every
   check that could have caught it was looking elsewhere: widths.js
   exempts the header from the gutter rule, qa.js only asks whether a tap
   target is big enough, and a wrapped button is bigger, not smaller.

   So this asks the three things a person would notice in a second:

   1. Nothing in the header sits on top of anything else in it.
   2. No label is wider than the box holding it. The first version of
      this check looked only for overlapping boxes and passed the broken
      header, because flex items never overlap: they are squeezed
      instead, and the words spill out of them. A wordmark in a 42px box
      that needs 77px is the fault, and that is what is measured.
   3. Nothing in the header has grown a second line. A wrapped control is
      still centred on the row, so comparing centres says nothing; its
      height does. One row is 44px here, so anything over 56px has
      wrapped.

   Both at 390 and at 1440, in both themes, on every page, because the
   product page carries a different header state from the rest.

       node checks/header.js
       BASE=.../ node checks/header.js                            */
const { ENGINE, launch } = require('./engine.js');
const { pages: ALL_PAGES } = require('./pages.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = ALL_PAGES();

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await launch();
  console.log(`  engine: ${ENGINE}`);
  /* v27. Four phone widths rather than one. The header is three things
     in a row now, one of them a word in a pill, and 390 is the widest of
     the four phones this site is actually opened on: a label that fits
     at 390 can still be the thing that pushes the row apart at 320. */
  for (const [w, h, phone] of [[320, 700, true], [360, 780, true], [390, 844, true], [430, 932, true], [1440, 900, false]]) {
    console.log(`\n  ${w} BY ${h}`);
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone });
    const pg = await ctx.newPage();
    for (const p of PAGES) {
      await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(350);
      const r = await pg.evaluate(() => {
        const hdr = document.querySelector('.hdr');
        if (!hdr) return { none: true };
        /* Everything a person can see and press, plus the wordmark. A
           control the stylesheet has hidden is not in the header as far
           as anyone looking at it is concerned, so it is left out. */
        const items = [...hdr.querySelectorAll('a, button')].filter((e) => {
          const cs = getComputedStyle(e);
          if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
          const b = e.getBoundingClientRect();
          return b.width > 0 && b.height > 0;
        });
        const box = (e) => { const b = e.getBoundingClientRect();
          return { l: b.left, r: b.right, t: b.top, b: b.bottom, h: b.height,
                   spill: e.scrollWidth - e.clientWidth, w: Math.round(b.width), need: e.scrollWidth,
                   name: (e.textContent || '').trim().slice(0, 16) || e.className.toString().split(' ')[0] || e.tagName }; };
        const bs = items.map(box);
        const over = [];
        for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
          const a = bs[i], c = bs[j];
          /* A real overlap, not two boxes that share an edge. */
          const x = Math.min(a.r, c.r) - Math.max(a.l, c.l);
          const y = Math.min(a.b, c.b) - Math.max(a.t, c.t);
          if (x > 1 && y > 1) over.push(`${a.name} over ${c.name}`);
        }
        /* Anything above the header in the stacking order that sits
           over the top of it. The banner is the one that does this. */
        let covered = null;
        const hz = +getComputedStyle(hdr).zIndex || 0;
        const hTop = Math.min(...bs.map((x) => x.t), hdr.getBoundingClientRect().top);
        for (const el of document.querySelectorAll('body > *')) {
          if (el === hdr || el.contains(hdr)) continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const z = +cs.zIndex || 0;
          if (z <= hz) continue;
          const b = el.getBoundingClientRect();
          if (b.height < 1 || b.width < 1) continue;
          /* On screen, and actually over the header rather than merely
             at the same height somewhere else. The skip to content
             link is parked at left -999px until it is focused, and a
             test that only compared vertical edges called that a
             covered header. */
          if (b.right <= 0 || b.left >= innerWidth) continue;
          const hBox = hdr.getBoundingClientRect();
          const across = Math.min(b.right, hBox.right) - Math.max(b.left, hBox.left);
          if (across <= 1) continue;
          if (b.bottom > hTop + 1 && b.top < hTop + 1) {
            covered = `.${(el.className || el.tagName).toString().split(' ')[0]} reaches ${Math.round(b.bottom)}px, over a header that starts at ${Math.round(hTop)}px`;
            break;
          }
        }
        const spilled = bs.filter((x) => x.spill > 1).map((x) => `${x.name} needs ${x.need}px in ${x.w}px`);
        const tall = bs.filter((x) => x.h > 56).map((x) => `${x.name} is ${Math.round(x.h)}px tall`);
        return { n: bs.length, over, spilled, tall, covered };
      });
      if (r.none) { ok(false, `${p.padEnd(13)} has no header at all`); continue; }
      ok(r.over.length === 0,
         `${p.padEnd(13)} ${r.n} things in the header, none on top of another${r.over.length ? ': ' + r.over.slice(0, 3).join(' | ') : ''}`);
      ok(r.spilled.length === 0,
         `${p.padEnd(13)} and every label fits the box holding it${r.spilled.length ? ', BUT: ' + r.spilled.slice(0, 4).join(' | ') : ''}`);
      ok(r.tall.length === 0,
         `${p.padEnd(13)} and nothing has wrapped onto a second line${r.tall.length ? ', BUT: ' + r.tall.slice(0, 4).join(' | ') : ''}`);
      /* At rest, nothing else may be drawn over the header. The staging
         banner is at the top of the document with a higher stacking
         order than the header, so if the header is not moved clear of
         it the banner covers the wordmark and half the navigation. That
         happened, and no check saw it: pin.js only judges a bar that
         has pinned, and at the top of the page this one has not. */
      ok(!r.covered,
         `${p.padEnd(13)} and nothing is drawn over it at rest${r.covered ? ', BUT ' + r.covered : ''}`);
    }
    await ctx.close();
  }
  await b.close();
  console.log(bad ? `\n  ${bad} HEADER FAULT(S)` : '\n  the header is one clean row at every size, on every page');
  process.exit(bad ? 1 : 0);
})();
