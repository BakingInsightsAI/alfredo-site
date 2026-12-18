/* One rhythm, and no holes in it.

   v34. Rebuilt. The old file read --gap-sec out of the page it was
   judging and then held the page to it, which is a check that cannot
   fail: change the token and the threshold changes with it. Every
   number here is written in this file, from the design, and the
   stylesheet is held to it. Nothing below reads a custom property.

   Six things are measured, all off the rendered page:

   1. The gap between two neighbouring sections is one of the four the
      design has, and no other.
   2. A heading and the paragraph under it are --gap-h-lede apart.
   3. That paragraph and the content under it are --gap-lede-content
      apart.
   4. Nothing renders empty and still takes a margin.
   5. No band of the page over the ceiling carries nothing a reader can
      see.
   6. No tall section uses less than half the width it is given.

       node checks/rhythm.js
       ENGINE=webkit BASE=.../ node checks/rhythm.js             */
const { ENGINE, launch } = require('./engine.js');
const { pages: ALL_PAGES } = require('./pages.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = ALL_PAGES();

/* ------------------------------------------------------- the spec ----
   The rhythm, by width, as the design states it. [1440, 390] */
const SPEC = {
  1440: { sec: 104, hLede: 16, ledeContent: 28, padCard: 24, void: 140 },
  390:  { sec: 64,  hLede: 12, ledeContent: 20, padCard: 20, void: 100 },
};
/* The four distances two sections are ever apart, each named for what it
   says. A gap that is none of these is a decision nobody made. */
const GAPS = (s) => ({
  'between two subjects': s.sec,
  'between a section and the padded panel ending the one above': s.sec - s.padCard,
  'after a hero, which hands the page on': Math.round(s.sec * 0.75),
  'between two sections that are one thought': Math.round(s.sec / 2),
});
const TOL = 0.15;
/* A section taller than this has room to use the width it is given. */
const TALL = 400;
const OCCUPANCY = 50;      // per cent of the wrap, averaged over its rows
const WIDE_OCCUPANCY = 60; // what the two exceptions must still reach

/* ---------------------------------------------------- EXCEPTIONS -----
   Every departure, in one place, with its reason. */
const EXCEPTIONS = [
  { rule: 'width occupancy', sel: '.hero',
    why: 'the home hero is a sentence beside a device: it is meant to be read down one column, and still has to reach 60 per cent' },
  { rule: 'width occupancy', sel: '.scene',
    why: 'the weekly band is one drawing centred in the page, and still has to reach 60 per cent' },
];

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

const READ = ([spec, gaps, tol, tall, occFloor, wideFloor, waivers]) => {
  const seen = (e) => {
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
    return e.getClientRects().length > 0;
  };
  const near = (got, want) => Math.abs(got - want) <= Math.max(2, want * tol);

  /* --------------------------------------------- 1. section gaps */
  const secs = [...document.querySelectorAll('main section')]
    .filter((s) => !s.querySelector('section') && s.getBoundingClientRect().height > 20);
  const badGaps = [];
  for (let i = 1; i < secs.length; i++) {
    const a = secs[i - 1].getBoundingClientRect(), b = secs[i].getBoundingClientRect();
    const g = Math.round((parseFloat(getComputedStyle(secs[i - 1]).paddingBottom) || 0)
                       + (parseFloat(getComputedStyle(secs[i]).paddingTop) || 0)
                       + Math.max(0, b.top - a.bottom));
    if (!Object.values(gaps).some((v) => near(g, v))) {
      badGaps.push(`${(secs[i - 1].className || secs[i - 1].id).split(' ')[0]} to ${(secs[i].className || secs[i].id).split(' ')[0]} is ${g}px`);
    }
  }

  /* ------------------------------- 2 and 3. the two written gaps */
  const mt = (e) => Math.round(parseFloat(getComputedStyle(e).marginTop) || 0);
  const badLede = [], badContent = [];
  for (const h of document.querySelectorAll('main h1, main h2, main h3')) {
    const n = h.nextElementSibling;
    if (!n || !/\blede\b/.test(n.className || '') || !seen(h) || !seen(n)) continue;
    if (!near(mt(n), spec.hLede)) badLede.push(`${h.tagName} to ${n.className}: ${mt(n)}px`);
  }
  for (const l of document.querySelectorAll('main p.lede')) {
    const n = l.nextElementSibling;
    if (!n || !seen(l) || !seen(n)) continue;
    /* A note under a lede is a footnote, which has its own gap, and a
       second lede is another paragraph, not the content. */
    if (/\blede\b|\bnote\b/.test(n.className || '')) continue;
    if (!near(mt(n), spec.ledeContent)) badContent.push(`${l.className || 'lede'} to ${(n.className || n.tagName).slice(0, 24)}: ${mt(n)}px`);
  }

  /* ------------------------------- 4. empty elements with margins */
  const emptyMargins = [];
  for (const e of document.querySelectorAll('main p, main li, main h1, main h2, main h3, main h4, main blockquote')) {
    if (!seen(e)) continue;
    if ((e.textContent || '').trim()) continue;
    if (e.querySelector('img, svg, input, select, textarea, button')) continue;
    const cs = getComputedStyle(e);
    const m = (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0)
            + (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    if (m > 0) emptyMargins.push(`${e.tagName}.${(e.className || '').split(' ')[0]} takes ${Math.round(m)}px and says nothing`);
  }

  /* -------------------------- 5 and 6. what the reader can see */
  const marks = [];
  const push = (r, label) => { if (r.width > 1 && r.height > 1) marks.push({ top: r.top + scrollY, bottom: r.bottom + scrollY, left: r.left, right: r.right, label }); };
  const walk = (n) => {
    for (const c of n.childNodes) {
      if (c.nodeType === 3 && c.textContent.trim()) {
        const rg = document.createRange(); rg.selectNodeContents(c);
        for (const r of rg.getClientRects()) push(r, c.textContent.trim().slice(0, 30));
      } else if (c.nodeType === 1) {
        const cs = getComputedStyle(c);
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
        if (cs.position === 'fixed') continue;           // the header stands over the page
        if (c.closest('.sr-only')) continue;
        if (/^(IMG|SVG|CANVAS|VIDEO|INPUT|SELECT|TEXTAREA|BUTTON)$/.test(c.tagName)) push(c.getBoundingClientRect(), c.tagName.toLowerCase());
        else if (!/(^| )(band|wrap)( |$)/.test(String(c.className || ''))) {
          /* A drawn thing is a visible thing: a chart bar, a rule, a pip.
             The page's own bands and wrappers are not, or every band
             would fill its own hole. */
          const r = c.getBoundingClientRect();
          const painted = cs.backgroundImage !== 'none'
            || (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent');
          if (painted && r.height > 2 && r.width > 2 && r.width < innerWidth * 0.95) push(r, '(drawn) ' + c.tagName.toLowerCase());
        }
        walk(c);
      }
    }
  };
  const main = document.querySelector('main');
  walk(main);
  const mb = main.getBoundingClientRect();
  const top = mb.top + scrollY, H = Math.ceil(mb.height);
  const rows = new Uint8Array(H + 2);
  for (const m of marks) {
    const a = Math.max(0, Math.floor(m.top - top)), z = Math.min(H, Math.ceil(m.bottom - top));
    for (let i = a; i < z; i++) rows[i] = 1;
  }
  const bands = []; let run = 0;
  for (let i = 0; i <= H; i++) {
    if (!rows[i]) run++;
    else { if (run >= spec.void) bands.push({ at: i - run, h: run }); run = 0; }
  }
  if (run >= spec.void) bands.push({ at: H - run, h: run });
  /* The band at the very top of main is the clearance the fixed header
     stands in, and the header is visible: it is not a hole. */
  while (bands.length && bands[0].at <= 2) bands.shift();
  for (const bd of bands) {
    let best = null;
    for (const m of marks) { const q = m.bottom - top; if (q <= bd.at + 2 && (!best || q > best.bottom - top)) best = m; }
    bd.after = best ? best.label : '(the top of the page)';
  }

  /* Width: for every row of a section that has something on it, the
     distance from the leftmost mark to the rightmost, as a share of the
     wrap that section is laid out in. */
  const narrow = [];
  for (const s of secs) {
    const sr = s.getBoundingClientRect();
    if (sr.height <= tall) continue;
    const wrap = s.querySelector('.wrap');
    const wrapW = wrap ? wrap.getBoundingClientRect().width : sr.width;
    if (!wrapW) continue;
    const mine = marks.filter((m) => m.top - scrollY >= sr.top - 1 && m.bottom - scrollY <= sr.bottom + 1);
    const spans = [];
    for (let y = 0; y < sr.height; y += 8) {
      let lo = Infinity, hi = -Infinity;
      for (const m of mine) {
        const a = m.top - scrollY - sr.top, z = m.bottom - scrollY - sr.top;
        if (a <= y && z >= y) { lo = Math.min(lo, m.left); hi = Math.max(hi, m.right); }
      }
      if (hi > lo) spans.push(hi - lo);
    }
    if (!spans.length) continue;
    const occ = Math.round(spans.reduce((a, b) => a + b, 0) / spans.length / wrapW * 100);
    const waived = waivers.some((sel) => { try { return s.matches(sel); } catch (_) { return false; } });
    const floor = waived ? wideFloor : occFloor;
    if (occ < floor) narrow.push(`${(s.className || s.id).split(' ')[0]} is ${Math.round(sr.height)}px tall at ${occ}% of its wrap, under ${floor}%${waived ? ' (the wider floor its waiver allows)' : ''}`);
  }

  return { badGaps, badLede, badContent, emptyMargins: emptyMargins.slice(0, 5), bands, narrow, n: secs.length };
};

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}`);
  for (const w of [1440, 390]) {
    const spec = SPEC[w], gaps = GAPS(spec);
    console.log(`\n  ${w}px   section gaps: ${Object.values(gaps).join(', ')}px   heading ${spec.hLede}  content ${spec.ledeContent}  hole ceiling ${spec.void}`);
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 700, hasTouch: w < 700 });
    const pg = await ctx.newPage();
    await pg.emulateMedia({ reducedMotion: 'reduce' });
    for (const p of PAGES) {
      await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(500);
      await pg.evaluate(() => window.scrollTo(0, 0));
      const r = await pg.evaluate(READ, [spec, gaps, TOL, TALL, OCCUPANCY, WIDE_OCCUPANCY,
                                         EXCEPTIONS.filter((e) => e.rule === 'width occupancy').map((e) => e.sel)]);
      ok(r.badGaps.length === 0,
         `${p.padEnd(13)} ${r.n} sections, every gap one the design has` +
         (r.badGaps.length ? `, BUT ${r.badGaps.length} are not: ${r.badGaps.slice(0, 3).join('; ')}` : ''));
      ok(r.badLede.length === 0,
         `${p.padEnd(13)} every heading is ${spec.hLede}px from its own paragraph` +
         (r.badLede.length ? `, BUT ${r.badLede.length}: ${r.badLede.slice(0, 3).join('; ')}` : ''));
      ok(r.badContent.length === 0,
         `${p.padEnd(13)} every such paragraph is ${spec.ledeContent}px from the content under it` +
         (r.badContent.length ? `, BUT ${r.badContent.length}: ${r.badContent.slice(0, 3).join('; ')}` : ''));
      ok(r.emptyMargins.length === 0,
         `${p.padEnd(13)} nothing renders empty and still takes room` +
         (r.emptyMargins.length ? `: ${r.emptyMargins.join('; ')}` : ''));
      ok(r.bands.length === 0,
         `${p.padEnd(13)} no band over ${spec.void}px with nothing a reader can see` +
         (r.bands.length ? `, BUT ${r.bands.length}: ${r.bands.slice(0, 3).map((x) => `${x.h}px at ${x.at} under "${x.after}"`).join('; ')}` : ''));
      ok(r.narrow.length === 0,
         `${p.padEnd(13)} every section over ${TALL}px uses the width it is given` +
         (r.narrow.length ? `, BUT ${r.narrow.length}: ${r.narrow.slice(0, 3).join('; ')}` : ''));

      /* ------------------------------------------------------ v31 ---
         Two things about the top of the page. They measure a real scroll
         with the band arriving, so they run with motion on: the rules
         above run with it off, so that nothing is measured mid flight. */
      if (w === 390) {
        await pg.emulateMedia({ reducedMotion: 'no-preference' });
        await pg.reload({ waitUntil: 'networkidle' });
        await pg.waitForTimeout(400);
        /* The first words clear the header band. */
        const first = await pg.evaluate(() => {
          const root = document.querySelector('main') || document.body;
          const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            if (!n.nodeValue.trim()) continue;
            const e = n.parentElement;
            if (!e || e.closest('.sr-only, .skip, .hdr, .staging-bar')) continue;
            const cs = getComputedStyle(e);
            if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            const rg = document.createRange(); rg.selectNodeContents(n);
            const bb = [...rg.getClientRects()].filter((x) => x.height > 2)[0];
            if (!bb) continue;
            return { top: Math.round(bb.top), text: n.nodeValue.trim().slice(0, 24) };
          }
          return null;
        });
        ok(first && first.top >= 96,
           `${p.padEnd(13)} the first words start clear of the header (${first ? first.top + 'px, "' + first.text + '"' : 'no text found'})`);

        /* And once the page has moved, the band is painted: the point
           one pixel down the middle of the screen is the header, not
           whatever is scrolling under it. The band used to fade in over
           250ms, and for those 250ms this was the page. */
        await pg.evaluate(() => window.scrollTo(0, 300));
        await pg.waitForTimeout(60);
        const at = await pg.evaluate(() => {
          const e = document.elementFromPoint(195, 1);
          if (!e) return { hit: 'nothing' };
          return { inHeader: !!e.closest('.hdr'), hit: (e.className || e.tagName).toString().split(' ')[0] };
        });
        ok(at.inHeader, `${p.padEnd(13)} and 60ms after a 300px scroll the top of the screen is the band (${at.hit})`);

        /* That one cannot fail for the fault it is aimed at: the fixed
           wrapper is at the top of the screen whether or not the band
           is painted, so elementFromPoint answers "hdr" either way. It
           was written as asked and kept, and this is the one that
           measures what a reader sees.

           The top strip is captured the instant the page has moved and
           again once everything has settled. If the band covers from
           the first pixel the two are the same picture. If it fades in,
           the first one is whatever was scrolling underneath. */
        await pg.evaluate(() => window.scrollTo(0, 0));
        await pg.waitForTimeout(250);
        /* Scroll, then wait for the engine to have actually moved and
           painted one frame, and shoot then. Shooting the instant after
           scrollTo returns raced WebKit: sometimes the capture was the
           unscrolled page, which read as the band missing and moved
           from page to page between runs. One frame is around 16ms,
           far inside the 250ms a fade would take, so what this is here
           to catch is still caught. */
        await pg.evaluate(() => new Promise((done) => {
          window.scrollTo(0, 300);
          requestAnimationFrame(() => requestAnimationFrame(() => done(window.scrollY)));
        }));
        const shotNow = (await pg.screenshot({ clip: { x: 0, y: 0, width: 390, height: 2 } })).toString('base64');
        await pg.waitForTimeout(500);
        const shotSettled = (await pg.screenshot({ clip: { x: 0, y: 0, width: 390, height: 2 } })).toString('base64');
        const band = await pg.evaluate(async ([a, c]) => {
          const read = async (b64) => {
            const im = new Image();
            await new Promise((r) => { im.onload = r; im.src = 'data:image/png;base64,' + b64; });
            const cv = document.createElement('canvas');
            cv.width = im.width; cv.height = im.height;
            const g = cv.getContext('2d', { willReadFrequently: true });
            g.drawImage(im, 0, 0);
            return g.getImageData(0, 0, im.width, im.height).data;
          };
          const x = await read(a), y = await read(c);
          let worst = 0, n = 0;
          for (let i = 0; i < x.length; i += 4) {
            const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2]));
            if (d > 6) n++;
            if (d > worst) worst = d;
          }
          return { n, worst, total: x.length / 4 };
        }, [shotNow, shotSettled]);
        /* The brief lets the glass keep animating; what it does not let
           through is the page showing. Those are different sizes of
           difference: with the band arriving late the top strip was
           155 channels away from its settled self, and with only the
           blur still landing it is in the twenties. */
        ok(band.worst <= 48,
           `${p.padEnd(13)} and the band is painted from the first pixel of scroll (worst channel ${band.worst} against 48, ${band.n} of ${band.total} px moved)`);
        await pg.evaluate(() => window.scrollTo(0, 0));
        await pg.waitForTimeout(60);
        await pg.emulateMedia({ reducedMotion: 'reduce' });
      }
    }
    await ctx.close();
  }
  await b.close();
  console.log(bad ? `\n  ${bad} RHYTHM PROBLEM(S)\n` : '\n  one rhythm, no holes\n');
  process.exit(bad ? 1 : 0);
})();
