/* One type scale, used everywhere.

   The site had thirty one different sizes between 11.5px and 140px.
   Most of them were nobody's decision: a card wanted to be a little
   smaller than its neighbour, a label a little smaller than that, and
   after thirty of those the page had no hierarchy left, only a range.
   A reader cannot tell what matters when everything is almost the same
   size as everything else.

   So there are eight sizes and no others:

     display 96 / 56    the close only
     h1      64 / 40
     h2      44 / 30
     h3      28 / 22
     lead    21 / 18    the paragraph under an h1 or h2
     body    17 / 16
     small   15 / 14    supporting lines, chips, source labels, notes
     label   13 / 13    eyebrows, tags, table headers

   This reads every text node on every page at 1440 and at 390 and fails
   on any computed size that is not in the set for that width. It also
   holds two things the set alone cannot:

   Nothing renders under 12px. The Alfredo screen inside the clip is
   drawn at one size and scaled to its frame, so its text can be on a
   token and still reach the reader smaller than the token says. This
   multiplies every element's size by the scale actually applied to it
   and judges what lands on the glass.

   Nothing that carries meaning is muted. Grey is for support: a source,
   a note, a caption. A price, a finding, a Try this or a verdict is the
   thing the reader came for, and it is never set in the colour the page
   uses for the things they can skip.

       node checks/type.js
       ENGINE=webkit BASE=.../ node checks/type.js                */
const { ENGINE, launch } = require('./engine.js');
const { pages: ALL_PAGES } = require('./pages.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = ALL_PAGES();
const SETS = { 1440: [96, 64, 44, 28, 21, 17, 15, 13], 390: [56, 40, 30, 22, 18, 16, 14, 13] };
const FLOOR = 12;

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

const READ = ([allowed, floor]) => {
  const offToken = {}, tooSmall = [], mutedMeaning = [];
  /* The colour the page uses for text a reader may skip. */
  const muteOf = getComputedStyle(document.documentElement).getPropertyValue('--mute').trim();
  const norm = (c) => c.replace(/\s/g, '').toLowerCase();
  const mute = (() => { const d = document.createElement('i'); d.style.color = muteOf; document.body.appendChild(d); const v = norm(getComputedStyle(d).color); d.remove(); return v; })();
  /* What a reader carries away: a price, a figure, a finding, a Try
     this, a verdict, the strong line in a card. */
  const MEANS = '.price, .figure, .tip, .verdict b, .out strong, .a4 b, .kp b, .vis-price, .t-strong, .ar strong, strong';

  const scaleOf = (el) => {
    let s = 1;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const t = getComputedStyle(e).transform;
      if (!t || t === 'none') continue;
      const m = t.match(/matrix\(([^)]+)\)/);
      if (m) { const p = m[1].split(',').map(Number); s *= Math.sqrt(Math.abs(p[0] * p[3] - p[1] * p[2])) || 1; }
    }
    return s;
  };

  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (!el || el.closest('.sr-only') || el.closest('[hidden]')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    /* v27. A span inside a parent the stylesheet has hidden still reports
       its own display as inline, so reading the parent's is not enough:
       the menu pill's label was judged at 1440, where the pill is not on
       the page at all. An element in a hidden subtree has no boxes, and
       that is the thing to ask. Text scrolled off the page still has
       them, so nothing a reader can reach is let through by this. */
    if (!el.getClientRects().length) continue;
    const px = Math.round(parseFloat(cs.fontSize) * 10) / 10;
    const text = n.nodeValue.trim().slice(0, 34);
    /* The product screens inside the clip are laid out at a fixed size
       and scaled to their frame, so their type is written as the token
       divided by that scale: what the reader sees is the token itself.
       Judge them by what lands on the glass, not by what is computed. */
    const scaled = el.closest('.pos, .alf');
    const judged = scaled ? Math.round(px * scaleOf(el) * 10) / 10 : px;
    if (!allowed.some((a) => Math.abs(a - judged) <= 0.6)) {
      offToken[judged] = offToken[judged] || []; const bucket = offToken[judged];
      if (bucket.length < 3) bucket.push(`${el.className || el.tagName} "${text}"`);
    }
    const drawn = px * scaleOf(el);
    if (drawn < floor) tooSmall.push(`${el.className || el.tagName} "${text}" draws at ${drawn.toFixed(1)}px`);
    /* A unit beside a figure ("a month", "a day") is support, not the
       meaning: the number is what the reader carries away. */
    const isUnit = el.tagName === 'SMALL' || el.closest('small');
    if (!isUnit && el.closest(MEANS) && norm(cs.color) === mute) mutedMeaning.push(`${el.className || el.tagName} "${text}"`);
  }
  return { offToken, tooSmall: tooSmall.slice(0, 5), mutedMeaning: mutedMeaning.slice(0, 5) };
};

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}`);
  for (const w of [1440, 390]) {
    const allowed = SETS[w];
    console.log(`\n  ${w}px   allowed: ${allowed.join(', ')}`);
    const ctx = await b.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, isMobile: w < 700, hasTouch: w < 700 });
    const pg = await ctx.newPage();
    for (const p of PAGES) {
      await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(450);
      const r = await pg.evaluate(READ, [allowed, FLOOR]);
      const sizes = Object.keys(r.offToken);
      ok(sizes.length === 0,
         `${p.padEnd(13)} every size is on the scale` +
         (sizes.length ? `, BUT ${sizes.length} are not: ${sizes.map((s) => `${s}px (${r.offToken[s][0]})`).join('; ')}` : ''));
      ok(r.tooSmall.length === 0,
         `${p.padEnd(13)} nothing draws under ${FLOOR}px` + (r.tooSmall.length ? `: ${r.tooSmall.join('; ')}` : ''));
      ok(r.mutedMeaning.length === 0,
         `${p.padEnd(13)} nothing that carries meaning is muted` + (r.mutedMeaning.length ? `: ${r.mutedMeaning.join('; ')}` : ''));
      /* An h1 is set in display type, so every line of it costs the reader
         64px of height before the page has said anything. Four lines of it,
         which is what About's h1 ran to while every other page's ran to two,
         is a wall. Three is the ceiling at either width. */
      const h1 = await pg.evaluate(() => {
        const h = document.querySelector('h1');
        if (!h) return null;
        const cs = getComputedStyle(h);
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.1;
        const box = h.getBoundingClientRect();
        /* Kept for a heading drawn rather than set, which has no line box
           to count. The home page used to be one: its h1 was the wordmark.
           Since v23 the home page's h1 is the sentence under the wordmark,
           so it counts like every other. */
        if (!box.height || !lh || parseFloat(cs.fontSize) < 2) return { lines: 1, text: 'logo' };
        return { lines: Math.round(box.height / lh), text: (h.textContent || '').trim().slice(0, 48) };
      });
      ok(h1 && h1.lines <= 3,
         `${p.padEnd(13)} the h1 is ${h1 ? h1.lines : '?'} line(s)` + (h1 && h1.lines > 3 ? `, over 3: "${h1.text}"` : ''));
    }
    await ctx.close();
  }
  await b.close();
  console.log(bad ? `\n  ${bad} TYPE PROBLEM(S)\n` : '\n  one scale, used everywhere\n');
  process.exit(bad ? 1 : 0);
})();
