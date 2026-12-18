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
/* ------------------------------------------------------- the spec ----
   v34. The scale, written as the roles it is made of rather than as a
   row of twelve numbers. Two bands of transcribed figures cannot say
   what any of them is for, and a number anyone can read out of the
   stylesheet and paste here is not a check of the stylesheet: it is a
   copy of it that agrees with it by construction. These are the sizes
   the design asks for. The stylesheet is held to them; it is never read
   for them, here or anywhere below. [desktop, phone] */
const ROLE = {
  display:       [80, 48],  // the closing band's own line, once on the site
  h1:            [64, 40],  // a page title
  price:         [64, 48],  // a price is the page title size
  h2:            [44, 30],  // a section title
  h3:            [28, 22],  // a card title
  find:          [26, 22],  // a finding's observation
  proposition:   [24, 20],  // the home page's one sentence of SEO
  'footer title':[22, 20],
  lead:          [21, 18],  // the paragraph under an h1 or an h2
  body:          [17, 16],
  button:        [16, 16],
  supporting:    [15, 14],  // a note, a caption, a source line
  label:         [13, 13],  // an eyebrow, a chip, a date, a tag
};
const SIZES = (i) => [...new Set(Object.values(ROLE).map((r) => r[i]))].sort((a, b) => b - a);
const SETS = { 1440: SIZES(0), 390: SIZES(1) };
const FLOOR = 12;

/* ---------------------------------------------------- EXCEPTIONS -----
   Every departure from the rules in this file, in one place, each with
   the reason it is allowed. Nothing else is exempt, and a rule with no
   entry here admits none. */
const EXCEPTIONS = [
  { rule: 'serif headings descend', page: 'index.html', sel: null,
    why: 'the home h1 is the SEO proposition line, set at proposition size by decision v23, and the wordmark above it is drawn, not set' },
  { rule: 'heading sized paragraph', page: 'pricing.html', sel: 'p.compare-gold',
    why: 'the one line summing up the comparison: it reads at card size and is a sentence, not a title' },
  { rule: 'heading sized paragraph', page: 'honesty.html', sel: '.vis-record p.t-h3',
    why: 'a suggestion written on the record drawing: an example row, not a heading of the page' },
  { rule: 'heading sized paragraph', page: 'honesty.html', sel: 'blockquote p.t-h3',
    why: 'the quoted line inside a rule in practice card, which the label above it introduces' },
  { rule: 'heading sized paragraph', page: 'pilot.html', sel: 'p.story-line',
    why: 'the brand statement, which CLAUDE.md names a serif statement and not a headline' },
  { rule: 'heading sized paragraph', page: 'INDUSTRY', sel: '.ixcard p.t-h3',
    why: 'the finding on an example card: making it a heading would put an h3 under an h1 with no h2 on the page' },
];
/* An industry page is any of the six; they are one template. */
const INDUSTRY = ['restaurants.html', 'bars.html', 'breweries.html', 'cafes.html', 'bakeries.html', 'food-trucks.html'];
const forPage = (rule, page) => EXCEPTIONS.filter((e) =>
  e.rule === rule && (e.page === page || (e.page === 'INDUSTRY' && INDUSTRY.includes(page))));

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

      /* ------------------------------------------------------ v31 ---
         Four things the scale is only a scale if they hold. */
      await pg.evaluate((sels) => { window.__WAIVED = sels; window.__UNUSED = []; },
                       forPage('heading sized paragraph', p).map((e) => e.sel));
      const v31 = await pg.evaluate(() => {
        const seen = (e) => {
          const cs = getComputedStyle(e);
          if (cs.display === 'none' || cs.visibility === 'hidden') return false;
          return e.getClientRects().length > 0;
        };
        /* One size per heading level. An element that should look
           smaller changes tag, not size. */
        const levels = {};
        for (const tag of ['h1', 'h2', 'h3']) {
          const sizes = [...document.querySelectorAll(tag)].filter(seen)
            /* The display line is its own role in the scale, written
               once on the site, and it is a heading because that is
               what it is to a reader using headings to move. Its size
               is a decision, not drift, so it is not counted here. The
               rule this enforces is that nothing else on a page quietly
               picks a second size for a level.

               The two footer group titles are left out for the same
               reason, and for one more: they were made h4 in v31 to
               give them a level of their own, and that put an h2 next
               to an h4 on the two pages with no h3 before the footer,
               which is a heading skip. A footer group title is a
               heading at the level it reads at; the scale gives it its
               own size on purpose. checks/qa.js holds the skip rule. */
            .filter((e) => !e.closest('.back') && !e.closest('.foot'))
            .map((e) => Math.round(parseFloat(getComputedStyle(e).fontSize)));
          levels[tag] = [...new Set(sizes)];
        }
        /* The serif floor. The two footer group titles are the
           smallest serif the site draws. */
        const serif = [];
        /* Inter at 700 belongs inside a product visual, where it is a
           data figure, and nowhere else. */
        const heavy = [];
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          if (!n.nodeValue.trim()) continue;
          const e = n.parentElement;
          if (!e || e.closest('.sr-only, .skip, script, style') || !seen(e)) continue;
          const cs = getComputedStyle(e);
          const px = parseFloat(cs.fontSize);
          const text = n.nodeValue.trim().slice(0, 28);
          if (/newsreader/i.test(cs.fontFamily) && px < 16) {
            serif.push(`${e.className || e.tagName} "${text}" at ${px}px`);
          }
          if (/inter/i.test(cs.fontFamily) && parseFloat(cs.fontWeight) >= 700
              && !e.closest('.pos, .alf, .vis-real, .trk, .area, .clip')) {
            heavy.push(`${e.className || e.tagName} "${text}"`);
          }
        }
        /* The lines the audit named: substantive sentences that were
           set at 13px and are not classifications. */
        const SUBSTANTIVE = [
          'Request a call and we will walk through',
          'of 10 spots open',
          'More than ten locations',
          'We reply within one business day',
        ];
        const small = [];
        for (const want of SUBSTANTIVE) {
          const el = [...document.querySelectorAll('p, li, span, b, div')].filter(seen)
            .find((e) => e.textContent.includes(want) && e.children.length <= 3);
          if (!el) continue;
          const px = Math.round(parseFloat(getComputedStyle(el).fontSize));
          if (px <= 13) small.push(`"${want}" at ${px}px`);
        }
        /* v34. Two rules the twelve numbers cannot hold on their own.

           One: the levels descend as they are read. A reader moving by
           size has to find h1 at least as large as h2 and h2 larger than
           h3, and a page where two levels share a size has no hierarchy
           at that point, only two rows of the same thing. Serif only: the
           sans headings on this site are the home proposition and the
           drawn wordmark, which are their own roles. The footer group
           title is left out, as above: it is a level of its own that the
           scale gives its own size on purpose.

           Two: a thing set at a heading's size is a heading. t-h2 and
           t-h3 on a paragraph give a reader using sizes a title that a
           reader using headings never hears. */
        const descend = {};
        for (const tag of ['h1', 'h2', 'h3']) {
          const sizes = [...document.querySelectorAll(tag)].filter(seen)
            .filter((e) => /newsreader/i.test(getComputedStyle(e).fontFamily))
            .filter((e) => !e.closest('.foot'))
            .map((e) => Math.round(parseFloat(getComputedStyle(e).fontSize)));
          if (sizes.length) descend[tag] = Math.max(...sizes);
        }
        const waived = new Set();
        for (const sel of (window.__WAIVED || [])) {
          let found = [];
          try { found = [...document.querySelectorAll(sel)]; } catch (_) { found = []; }
          for (const e of found) waived.add(e);
          if (!found.length) window.__UNUSED = (window.__UNUSED || []).concat(sel);
        }
        const headingP = [...document.querySelectorAll('p.t-h2, p.t-h3')].filter(seen)
          .filter((e) => !waived.has(e))
          .map((e) => ({ cls: e.className, text: (e.textContent || '').trim().slice(0, 30) }));
        const unusedWaivers = window.__UNUSED || [];
        return { levels, serif: serif.slice(0, 4), heavy: heavy.slice(0, 4), small, descend, headingP, unusedWaivers };
      });
      for (const tag of ['h1', 'h2', 'h3']) {
        const got = v31.levels[tag];
        ok(got.length <= 1, `${p.padEnd(13)} every ${tag} is one size${got.length > 1 ? `, BUT ${got.length}: ${got.join(', ')}px` : got.length ? ` (${got[0]}px)` : ' (none on this page)'}`);
      }
      ok(v31.serif.length === 0, `${p.padEnd(13)} no serif under 16px${v31.serif.length ? ': ' + v31.serif.join('; ') : ''}`);
      ok(v31.heavy.length === 0, `${p.padEnd(13)} no Inter 700 outside a product visual${v31.heavy.length ? ': ' + v31.heavy.join('; ') : ''}`);
      ok(v31.small.length === 0, `${p.padEnd(13)} no substantive line left at 13px${v31.small.length ? ': ' + v31.small.join('; ') : ''}`);

      /* --------------------------------------------------- v34 ---- */
      {
        const d = v31.descend;
        const order = ['h1', 'h2', 'h3'].filter((t) => d[t] !== undefined);
        let fault = '';
        for (let i = 1; i < order.length; i++) {
          const a = order[i - 1], c = order[i];
          const needsBigger = a === 'h1' ? d[a] >= d[c] : d[a] > d[c];
          if (!needsBigger) fault = `${a} ${d[a]}px, ${c} ${d[c]}px`;
        }
        const waiver = forPage('serif headings descend', p)[0];
        ok(!fault || waiver,
           `${p.padEnd(13)} the serif levels descend` +
           (fault ? (waiver ? ` (waived: ${waiver.why})` : `, BUT ${fault}`) : '') +
           (order.length ? ` [${order.map((t) => `${t} ${d[t]}`).join(', ')}]` : ''));

        ok(v31.headingP.length === 0,
           `${p.padEnd(13)} nothing styled as a heading is a paragraph` +
           (v31.headingP.length ? `, BUT ${v31.headingP.length}: ${v31.headingP.map((h) => `${h.cls} "${h.text}"`).join('; ')}` : ''));
        /* A waiver that matches nothing is a waiver somebody forgot to
           take out, and it hides the next fault at that spot. */
        ok(v31.unusedWaivers.length === 0,
           `${p.padEnd(13)} every waiver on this page still matches something` +
           (v31.unusedWaivers.length ? `, BUT these match nothing: ${v31.unusedWaivers.join(', ')}` : ''));
      }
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
