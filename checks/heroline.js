/* No decoration drawn across the words.

   The hero had a full width hairline sitting at a fixed percentage of
   its height. Wherever that percentage happened to land it drew a line
   straight through whatever text was there: the proof line under the
   buttons at 1440, the clip caption and its Skip and Replay at 1024,
   the findings inside the frame at 390. Nothing in the suite looked at
   it, because every check that knows about text asks whether it can be
   READ, and a one pixel rule over a word does not change its contrast
   enough to fail a ratio.

   So this asks the question directly: does anything decorative cross a
   box that has words in it. Decorative means a thing a reader cannot
   select or press that is drawn as a line: an element or a ::before or
   ::after no more than 4px thick in one direction. A soft glow is not a
   line and is left alone, because a warm light behind the words is the
   design; a hairline over them is not.

       node checks/heroline.js
       ENGINE=webkit BASE=.../ node checks/heroline.js            */
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = (process.env.PAGES || 'index.html,product.html,honesty.html,pricing.html,pilot.html,faq.html').split(',');
const WIDTHS = (process.env.WIDTHS || '390,768,1024,1440').split(',').map(Number);
const THIN = 4;

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

const LOOK = (THIN) => {
  const hero = document.querySelector('.hero, .phero');
  if (!hero) return { none: true };

  const paints = (cs) => {
    if (cs.content === 'none') return false;
    if (+cs.opacity === 0 || cs.visibility === 'hidden' || cs.display === 'none') return false;
    if (cs.backgroundImage && cs.backgroundImage !== 'none') return true;
    const m = (cs.backgroundColor || '').match(/rgba?\(([^)]+)\)/);
    if (m) { const p = m[1].split(',').map(Number); if (p.length < 4 || p[3] > 0.02) return true; }
    return false;
  };
  /* The box of a pseudo element, in page coordinates. Only the
     absolutely positioned ones, which is what decoration is. */
  const pseudoBox = (el, which) => {
    const cs = getComputedStyle(el, which);
    if (!paints(cs)) return null;
    if (cs.position !== 'absolute' && cs.position !== 'fixed') return null;
    const b = el.getBoundingClientRect();
    const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : null; };
    const t = num(cs.top), l = num(cs.left), r = num(cs.right), bo = num(cs.bottom);
    const w = num(cs.width), h = num(cs.height);
    if (h === null || w === null) return null;
    const top = t !== null ? b.top + t : (bo !== null ? b.bottom - bo - h : null);
    const left = l !== null ? b.left + l : (r !== null ? b.right - r - w : null);
    if (top === null || left === null) return null;
    return { top, left, bottom: top + h, right: left + w, w, h, what: which };
  };

  /* What is left of a box once every ancestor that clips has had its
     say. Text inside the laptop screen that has overflowed the screen
     is not on top of anything: it is not drawn at all. Counting it
     would be reporting geometry rather than what a reader sees. */
  const visiblePart = (el) => {
    let r = el.getBoundingClientRect();
    let top = r.top, bottom = r.bottom, left = r.left, right = r.right;
    for (let a = el.parentElement; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (!/hidden|clip|auto|scroll/.test(cs.overflow + cs.overflowX + cs.overflowY)) continue;
      const b = a.getBoundingClientRect();
      top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom);
      left = Math.max(left, b.left); right = Math.min(right, b.right);
    }
    return { top, bottom, left, right };
  };

  /* Every box with words of its own, in the hero. */
  const texts = [...hero.querySelectorAll('h1,h2,p,span,a,small,b,strong,em,button,li,td,th')]
    .filter((e) => e.textContent.trim().length > 1)
    .filter((e) => ![...e.children].some((c) => c.textContent.trim() === e.textContent.trim()))
    .filter((e) => { const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0; })
    .map((e) => { const r = visiblePart(e);
      return { t: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 34), top: r.top, bottom: r.bottom, left: r.left, right: r.right }; })
    .filter((x) => x.bottom > x.top && x.right > x.left);

  /* Everything decorative that is drawn as a line. */
  const lines = [];
  const consider = [hero, ...hero.querySelectorAll('*')];
  for (const el of consider) {
    const cs = getComputedStyle(el);
    for (const which of ['::before', '::after']) {
      const box = pseudoBox(el, which);
      if (box && (box.h <= THIN || box.w <= THIN) && box.h > 0 && box.w > 0) {
        lines.push({ ...box, name: (el.className || el.tagName).toString().split(' ')[0] + which });
      }
    }
    /* A real element can be a rule too: a thin box with a background
       that nobody can press or select. */
    if (el.getAttribute('aria-hidden') === 'true' || cs.pointerEvents === 'none') {
      const r = el.getBoundingClientRect();
      if (paints(cs) && r.width > 0 && r.height > 0 && (r.height <= THIN || r.width <= THIN) && !el.textContent.trim()) {
        lines.push({ top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height, w: r.width,
                     name: (el.className || el.tagName).toString().split(' ')[0] });
      }
    }
  }

  /* The hero logo against the two runs of text it sits between, and
     against its own box: a drawing that has overflowed its container
     is as wrong as one that lands on a word. */
  const logo = hero.querySelector('.word .lg');
  const logoTrouble = [];
  if (logo) {
    const lb = logo.getBoundingClientRect();
    const vis = visiblePart(logo);
    if (Math.round(vis.bottom - vis.top) < Math.round(lb.height) - 1 ||
        Math.round(vis.right - vis.left) < Math.round(lb.width) - 1) {
      logoTrouble.push(`the logo is cut off: ${Math.round(lb.width)}x${Math.round(lb.height)} but only ${Math.round(vis.right - vis.left)}x${Math.round(vis.bottom - vis.top)} is drawn`);
    }
    for (const sel of ['.intro-word', '.lede']) {
      const el = hero.querySelector(sel);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const x = Math.min(lb.right, r.right) - Math.max(lb.left, r.left);
      const y = Math.min(lb.bottom, r.bottom) - Math.max(lb.top, r.top);
      if (x > 1 && y > 1) {
        logoTrouble.push(`the logo overlaps ${sel} by ${Math.round(y)}px`);
      }
    }
  }

  const hits = [];
  for (const L of lines) for (const t of texts) {
    const x = Math.min(L.right, t.right) - Math.max(L.left, t.left);
    const y = Math.min(L.bottom, t.bottom) - Math.max(L.top, t.top);
    if (x > 1 && y > 0) hits.push(`${L.name} (${Math.round(L.w)}x${Math.round(L.h)} at y ${Math.round(L.top)}) crosses "${t.t}"`);
  }
  return { lines: lines.length, texts: texts.length, hits, logo: !!logo, logoTrouble };
};

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}`);
  for (const w of WIDTHS) {
    console.log(`\n  ${w}px`);
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 700, hasTouch: w < 700 });
    const pg = await ctx.newPage();
    for (const p of PAGES) {
      await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(500);
      /* The home page hero holds the clip, so settle it: the final
         state is the one a reader looks at longest. */
      await pg.evaluate(() => { const s = [...document.querySelectorAll('button')].find((x) => /^skip$/i.test(x.textContent.trim())); if (s) s.click(); });
      await pg.waitForTimeout(700);
      const r = await pg.evaluate(LOOK, THIN);
      if (r.none) { console.log(`    ----  ${p.padEnd(13)} has no hero`); continue; }
      ok(r.hits.length === 0,
         `${p.padEnd(13)} ${r.lines} line(s) over ${r.texts} runs of text, none crossing${r.hits.length ? ': ' + r.hits.slice(0, 3).join(' | ') : ''}`);
      if (p === 'index.html') {
        ok(r.logo, `${p.padEnd(13)} the hero carries the logo`);
        ok(r.logoTrouble.length === 0,
           `${p.padEnd(13)} and it is clear of Introducing and the lede, and none of it is cut off${r.logoTrouble.length ? ', BUT ' + r.logoTrouble.join(' | ') : ''}`);
        /* The same logo again, in the circle at the middle of the diagram.
           It is sized in pixels no longer: it was 30px tall whatever the
           circle was, which on a phone made it as wide as the circle it sits
           in and put the dot after it on the stroke.
           A circle is not a box. The corners of the wordmark are its closest
           points to the curve, and the line underneath pushes the wordmark
           above the middle, so a gap measured to the widest point of the
           circle flatters it: at 390 the box had 19px of room and the corners
           had 8. This measures corner to curve. */
        const core = await pg.evaluate(() => {
          const circle = document.querySelector('.brain');
          const logo = document.querySelector('.brain svg');
          if (!circle || !logo) return null;
          const c = circle.getBoundingClientRect(), l = logo.getBoundingClientRect();
          const R = c.width / 2, cx = (c.left + c.right) / 2, cy = (c.top + c.bottom) / 2;
          const corners = [[l.left, l.top], [l.right, l.top], [l.left, l.bottom], [l.right, l.bottom]];
          const worst = Math.max(...corners.map(([x, y]) => Math.hypot(x - cx, y - cy)));
          return { off: ((l.left + l.right) / 2) - cx, clear: R - worst,
                   circle: Math.round(c.width), logo: Math.round(l.width) };
        });
        ok(core !== null, `${p.padEnd(13)} the diagram has a circle with the logo in it`);
        if (core) {
          ok(Math.abs(core.off) <= 2,
             `${p.padEnd(13)} the logo is centred in the circle (${core.off.toFixed(2)}px off, 2px allowed)`);
          ok(core.clear >= 16,
             `${p.padEnd(13)} and no corner of it comes within 16px of the curve (${core.clear.toFixed(1)}px, circle ${core.circle}, logo ${core.logo})`);
        }
      }
    }
    await ctx.close();
  }
  await b.close();
  console.log(bad ? `\n  ${bad} PLACE(S) WHERE DECORATION CROSSES WORDS` : '\n  nothing decorative is drawn across any words in a hero');
  process.exit(bad ? 1 : 0);
})();
