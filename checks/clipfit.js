/* The final list fits inside the screen it is drawn on.

   The clip ends with Alfredo's three findings inside the laptop, or
   inside a phone frame on a phone. The screen has a fixed shape and its
   height follows the width of the column it sits in, so between a
   narrow laptop and a wide one it changes by a factor of two. The list
   was laid out at one fixed size whatever that height was, so the third
   finding fell off the bottom and the screen, which hides what
   overflows it, simply cut it off.

   Nothing in the suite saw it. visible.js looks for text left at
   opacity zero, fold.js looks at the first screen of a phone, and
   pixels.js reads contrast off what IS drawn, so text that was never
   drawn is invisible to all three. Clipping is its own fault and this
   is its own check.

   For every finding, at several widths and in both frames: is its
   bottom edge inside the screen's box. Nothing may be cut off.

       node checks/clipfit.js
       ENGINE=webkit BASE=.../ node checks/clipfit.js             */
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const WIDTHS = (process.env.WIDTHS || '390,480,768,1024,1280,1440,1920').split(',').map(Number);

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}`);
  for (const w of WIDTHS) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 700, hasTouch: w < 700 });
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    await pg.waitForTimeout(600);
    /* Skip to the end: the final list is what this is about. */
    await pg.evaluate(() => { const s = [...document.querySelectorAll('button')].find((x) => /^skip$/i.test(x.textContent.trim())); if (s) s.click(); });
    await pg.waitForTimeout(900);
    const r = await pg.evaluate(() => {
      const screen = document.querySelector('.screen');
      const alf = document.querySelector('.alf');
      if (!screen || !alf) return { none: true };
      const s = screen.getBoundingClientRect();
      const rows = [...alf.querySelectorAll('.ar')].map((e) => {
        const x = e.getBoundingClientRect();
        return { t: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30), top: x.top, bottom: x.bottom };
      });
      /* The footer line is part of the list and is cut off just as
         easily, so it counts too. */
      const foot = alf.querySelector('.afoot');
      if (foot) { const x = foot.getBoundingClientRect(); rows.push({ t: 'the footer line', top: x.top, bottom: x.bottom }); }
      const a = alf.getBoundingClientRect();
      /* The bottom edge is not the only one a box can be cut off on. The
         list used to be laid out at the report's design size, 900px wide,
         inside a screen 489px wide at 1024, so the findings ran up to 385px
         past the RIGHT edge and the Try this button was cut in half, while
         every bottom edge was still inside and this check still passed.
         So: every text box the reader can see inside the screen, measured on
         all four sides, not the findings on one.
         Only what the reader can see. Mid clip the report's rows are
         translated to the pull point, which puts some of them above the top
         of the screen, and the stylesheet hides the whole report while the
         list is open. Hidden things cannot be cut off. */
      const seen = (e) => {
        for (let n = e; n && n !== document.body; n = n.parentElement) {
          const cs = getComputedStyle(n);
          if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false;
        }
        return true;
      };
      const sides = [];
      let lowest = s.top;
      for (const e of screen.querySelectorAll('*')) {
        const t = (e.textContent || '').trim();
        if (!t || e.children.length) continue;          /* leaves only: the boxes that hold words */
        const x = e.getBoundingClientRect();
        if (!x.width || !x.height || !seen(e)) continue;
        lowest = Math.max(lowest, x.bottom);
        const out = [];
        if (x.right > s.right + 1) out.push(`${Math.round(x.right - s.right)}px past the right`);
        if (x.left < s.left - 1) out.push(`${Math.round(s.left - x.left)}px past the left`);
        if (x.bottom > s.bottom + 1) out.push(`${Math.round(x.bottom - s.bottom)}px past the bottom`);
        if (x.top < s.top - 1) out.push(`${Math.round(s.top - x.top)}px past the top`);
        if (out.length) sides.push(`"${t.slice(0, 24)}" ${out.join(' and ')}`);
      }
      /* The clip's last screen is the hero's picture of the product. Half a
         screen of empty glass under the words reads as something that failed
         to load. The footer line is pinned to the bottom edge, so what is
         left under the lowest words is the list's own padding. */
      const emptyBelow = Math.round(s.bottom - lowest);
      /* The page reserves the clip's height on #app, because the clip is in
         an island and #app is not: the markup inside it arrives after the
         hero text has already been laid out, and without the reservation the
         row grows when it lands and drops the hero. A reserve is only worth
         having if it is the right number, and it is written in the
         stylesheet by hand, so it drifts the moment anything in the frame
         changes size. Raising the caption from label to small drifted it by
         14px and put 0.0028 of layout shift back on the homepage. */
      const app = document.querySelector('#app');
      const dev = document.querySelector('.dev');
      const reserve = app ? parseFloat(getComputedStyle(app).minHeight) || 0 : 0;
      const devH = dev ? dev.getBoundingClientRect().height : 0;
      return { reserve, devH, sides, emptyBelow, boxes: screen.querySelectorAll('*').length,
               screen: { top: s.top, bottom: s.bottom, h: s.height },
               alf: { top: a.top, bottom: a.bottom, h: a.height },
               /* Which frame the stylesheet chose, read from the stage
                  size it set rather than guessed from the width. */
               rows, frame: parseFloat(getComputedStyle(screen).getPropertyValue('--dw')) < 600 ? 'phone' : 'laptop' };
    });
    if (r.none) { ok(false, `${String(w).padStart(4)}px  there is no clip on the page at all`); continue; }
    const over = r.rows.filter((x) => x.bottom > r.screen.bottom + 1)
                       .map((x) => `"${x.t}" ends ${Math.round(x.bottom - r.screen.bottom)}px past the screen`);
    ok(over.length === 0,
       `${String(w).padStart(4)}px  ${r.frame} frame, screen ${Math.round(r.screen.h)}px tall, ${r.rows.length} thing(s) in the list, all inside${over.length ? ', BUT ' + over.slice(0, 3).join(' | ') : ''}`);
    ok(r.sides.length === 0,
       `${String(w).padStart(4)}px  every box of words on the screen is inside it on all four sides` +
       (r.sides.length ? `, BUT ${r.sides.length} are not: ${r.sides.slice(0, 3).join(' | ')}` : ''));
    /* A quarter of the screen is the line. The list filled it to within its
       own padding at every width once it stopped being laid out for a box
       twice the screen's size. */
    const roomFor = Math.round(r.screen.h / 4);
    ok(r.emptyBelow <= roomFor,
       `${String(w).padStart(4)}px  the list fills the screen, ${r.emptyBelow}px of its own padding under the lowest words` +
       (r.emptyBelow > roomFor ? `, OVER the ${roomFor}px allowed` : ''));
    /* Zero means this width stacks the hero and reserves nothing, which is
       right: on the phone the clip is under the text and has nothing above
       it to push. */
    if (r.reserve > 0) {
      const off = Math.abs(r.reserve - r.devH);
      ok(off <= 2,
         `${String(w).padStart(4)}px  the height reserved for the clip is the height it takes` +
         (off > 2 ? `, BUT it reserves ${Math.round(r.reserve)}px for something ${Math.round(r.devH)}px tall, ${Math.round(off)}px out` : ` (${Math.round(r.devH)}px)`));
    }
    await ctx.close();
  }
  await b.close();
  console.log(bad ? `\n  ${bad} WIDTH(S) WHERE THE LIST IS CUT OFF` : '\n  the final list fits inside the screen at every width, in both frames');
  process.exit(bad ? 1 : 0);
})();
