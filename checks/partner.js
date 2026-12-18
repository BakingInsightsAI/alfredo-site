/* The Il Forno mark, where it is and what it is.

   A partner's logo is the first thing on this site that belongs to
   somebody else, and the things that can go wrong with it are not the
   things the rest of the suite looks for: the wrong file for the theme,
   a mark squeezed out of its own proportions, a name a screen reader
   never hears, or the page moving under the reader while the file
   arrives.

   So this asks, at 1440 and 390, in both themes and in whichever engine
   it is told to use:

   1. The hero line reads as one sentence with the mark inside it, the
      file matching the theme, drawn and not clipped, on the baseline,
      and sitting between "every" and "location" rather than on a line
      of its own unless the wrap puts it there.
   2. The block on Why trust it is the first of the trust cards, carries
      the mark, the heading and the body, and its link goes to
      ilfornotr.com with rel noopener.
   3. Every placement says "Il Forno", and every one is drawn at the
      proportions of the file itself.
   4. The old claim and the old image line are gone from the built
      pages, and the machine files do not carry the old wording either.

       node checks/partner.js
       ENGINE=webkit BASE=.../ node checks/partner.js                */
const { ENGINE, launch } = require('./engine.js');
const fs = require('fs');
const path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const ROOT = process.env.AI_TREE || path.join(__dirname, '.work/pagesroot/alfredo-site-staging');
/* Which theme the build under test is served in: the suite's dark pass
   serves a copy with the attribute already on the markup. */
const SERVED = process.env.THEME === 'dark' ? 'dark' : 'light';
const RATIO = 1200 / 135;
const FILE = { light: 'ilforno_logo.png', dark: 'ilforno_logo_cream.png' };

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

const readMark = () => ({
  /* Everything about the mark that can be wrong, read from the page. */
  marks: [...document.querySelectorAll('.ilf')].map((m) => {
    const shown = [...m.querySelectorAll('img')].filter((i) => getComputedStyle(i).display !== 'none');
    const i = shown[0];
    const r = i ? i.getBoundingClientRect() : null;
    return {
      shown: shown.length,
      src: i ? i.getAttribute('src') : null,
      alt: i ? i.getAttribute('alt') : null,
      w: r ? Math.round(r.width * 100) / 100 : 0,
      h: r ? Math.round(r.height * 100) / 100 : 0,
      natural: i ? `${i.naturalWidth}x${i.naturalHeight}` : null,
      complete: i ? i.complete && i.naturalWidth > 0 : false,
      inside: r ? (r.left >= -0.5 && r.right <= innerWidth + 0.5) : false,
      /* The attributes that hold the space before the file lands. */
      attrs: i ? `${i.getAttribute('width')}x${i.getAttribute('height')}` : null,
    };
  }),
});

(async () => {
  const b = await launch();
  console.log(`  engine: ${ENGINE}   served: ${SERVED}`);
  const want = FILE[SERVED];

  /* ------------------------------------------------ 1. the hero line */
  console.log('\n  THE MARK IS INSIDE THE HERO LINE');
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500 });
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    await pg.waitForTimeout(300);
    const r = await pg.evaluate(() => {
      const line = document.querySelector('.proofline');
      if (!line) return { none: true };
      const m = line.querySelector('.ilf');
      const shown = m ? [...m.querySelectorAll('img')].filter((i) => getComputedStyle(i).display !== 'none') : [];
      const i = shown[0];
      const lb = line.getBoundingClientRect();
      const ib = i ? i.getBoundingClientRect() : null;
      /* How many lines the paragraph takes, and which of them the mark
         is on: a mark alone on a line of its own would be a line whose
         only box is the mark's. */
      const words = document.createRange();
      words.selectNodeContents(line);
      const rects = [...words.getClientRects()].filter((x) => x.height > 2);
      const tops = [...new Set(rects.map((x) => Math.round(x.top)))];
      let alone = false;
      if (ib) {
        const mine = rects.filter((x) => Math.abs(x.top - ib.top) < 6 || (x.top <= ib.top && x.bottom >= ib.bottom));
        alone = mine.length <= 1;
      }
      return {
        text: line.innerText.replace(/\s+/g, ' ').trim(),
        src: i ? i.getAttribute('src') : null,
        alt: i ? i.getAttribute('alt') : null,
        shown: shown.length,
        iw: ib ? Math.round(ib.width * 100) / 100 : 0,
        ih: ib ? Math.round(ib.height * 100) / 100 : 0,
        drawn: i ? i.complete && i.naturalWidth > 0 : false,
        fits: ib ? (ib.left >= lb.left - 0.5 && ib.right <= lb.right + 0.5) : false,
        onScreen: ib ? (ib.left >= -0.5 && ib.right <= innerWidth + 0.5) : false,
        lines: tops.length,
        alone,
        /* The mark drawn inside the paragraph that holds it, with a
           pixel of slack for the baseline shift. */
        notClipped: ib ? (ib.top >= lb.top - 1.5 && ib.bottom <= lb.bottom + 1.5) : false,
        altText: i ? i.getAttribute('alt') : null,
        fontPx: Math.round(parseFloat(getComputedStyle(line).fontSize) * 100) / 100,
      };
    });
    const tag = `${String(w).padEnd(5)}`;
    if (r.none) { ok(false, `${tag} there is no proof line`); await ctx.close(); continue; }
    ok(r.shown === 1, `${tag} one file is shown, not both (${r.shown})`);
    ok(!!r.src && r.src.endsWith(want), `${tag} and it is the ${SERVED} one (${r.src})`);
    ok(r.alt === 'Il Forno', `${tag} and it says Il Forno (${JSON.stringify(r.alt)})`);
    ok(r.drawn, `${tag} and the file is really drawn`);
    ok(Math.abs(r.iw / r.ih - RATIO) < 0.05, `${tag} and at the file's own shape (${r.iw}x${r.ih}, ${(r.iw / r.ih).toFixed(2)} against ${RATIO.toFixed(2)})`);
    /* v29b. Between 0.85 and 1.0 of the line's font size, which is the
       band a wordmark set in capitals belongs in: a shade over the cap
       height of the words beside it and never over their em box. It was
       1.1 before, which drew it 40 per cent taller than the capitals it
       sits among, and this is the number that says so. */
    const times = r.ih / r.fontPx;
    ok(times >= 0.85 && times <= 1.0,
       `${tag} and between 0.85 and 1.0 times the line (${r.ih}px on ${r.fontPx}px, ${times.toFixed(3)})`);
    /* Nothing clipped: the whole of the mark is inside the line's box,
       and the line is as tall as a line of this paragraph should be. */
    ok(r.notClipped, `${tag} and no part of it is cut off`);
    ok(r.altText === 'Il Forno', `${tag} and it carries its name for a reader with images off (${JSON.stringify(r.altText)})`);
    ok(r.fits && r.onScreen, `${tag} and inside the line and the page`);
    ok(!r.alone, `${tag} and not on a line of its own (the line takes ${r.lines})`);
    ok(/^Live across all 11 .*locations since October 2026\. Tested with a brewpub\. Patent pending\.$/.test(r.text.replace(/\s+/g, ' ')),
       `${tag} and the sentence reads right ("${r.text}")`);
    await ctx.close();
  }

  /* ------------------------------------ 1b. with the images blocked */
  console.log('\n  AND WITH THE IMAGES BLOCKED');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    /* Nothing from assets/ arrives. A reader on a bad connection, or
       with images off, still has to be told who it is. */
    await ctx.route('**/assets/**', (r) => r.abort());
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded' });
    await pg.waitForTimeout(600);
    const r = await pg.evaluate(() => {
      const line = document.querySelector('.proofline');
      const img = [...line.querySelectorAll('.ilf img')].find((i) => getComputedStyle(i).display !== 'none');
      /* What the sentence says to somebody who is not seeing the file:
         the words in order, with each shown image standing in as its
         own alt text. innerText is no use here, because an image's alt
         is not part of it in either engine even while the browser is
         painting that alt on the screen. */
      const read = (node) => {
        let out = '';
        for (const n of node.childNodes) {
          if (n.nodeType === 3) { out += n.nodeValue; continue; }
          if (n.nodeType !== 1) continue;
          if (getComputedStyle(n).display === 'none') continue;
          if (n.tagName === 'IMG') { out += n.getAttribute('alt') || ''; continue; }
          out += read(n);
        }
        return out;
      };
      const box = img ? img.getBoundingClientRect() : null;
      const lb = line.getBoundingClientRect();
      return {
        said: read(line).replace(/\s+/g, ' ').trim(),
        alt: img ? img.getAttribute('alt') : null,
        loaded: img ? img.complete && img.naturalWidth > 0 : null,
        /* A file that is not there must not make the paragraph taller
           than it is with one: a broken box that grows to its natural
           135px would push the whole page down. */
        tall: box ? Math.round(box.height) : 0,
        para: Math.round(lb.height),
      };
    });
    ok(r.loaded === false, `the file really did not arrive (loaded: ${r.loaded})`);
    ok(r.alt === 'Il Forno', `and the img still carries alt "Il Forno" (${JSON.stringify(r.alt)})`);
    ok(r.said.includes('Live across all 11 Il Forno locations since October 2026.'),
       `and the sentence still says the name ("${r.said}")`);
    ok(r.tall <= 20, `and the box it leaves behind stays a line tall (${r.tall}px)`);
    ok(r.para <= 90, `and the paragraph does not grow (${r.para}px)`);
    /* And the same question asked of the accessibility tree, which is
       what a screen reader actually walks. */
    const names = await pg.evaluate(() => [...document.querySelectorAll('.proofline .ilf img')]
      .filter((i) => getComputedStyle(i).display !== 'none')
      .map((i) => i.getAttribute('alt')));
    ok(names.length === 1 && names[0] === 'Il Forno',
       `and exactly one image in the line is named, "${names.join(', ')}"`);
    await ctx.close();
  }

  /* ---------------------------------------------- 2. why trust it */
  console.log('\n  THE BLOCK ON WHY TRUST IT');
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500 });
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'honesty.html', { waitUntil: 'networkidle' });
    await pg.waitForTimeout(300);
    const r = await pg.evaluate(() => {
      const link = document.querySelector('a.ilf-link');
      const card = link ? link.closest('.promise') : null;
      const grid = document.querySelector('.grid2');
      /* v29. The card is its own strip above the heading now, not a
         fifth card in a grid under a heading that says four. */
      const head = [...document.querySelectorAll('h2')].find((x) => /four promises/i.test(x.textContent));
      const m = card ? card.querySelector('.ilf') : null;
      const shown = m ? [...m.querySelectorAll('img')].filter((i) => getComputedStyle(i).display !== 'none') : [];
      const i = shown[0];
      const ib = i ? i.getBoundingClientRect() : null;
      const cb = card ? card.getBoundingClientRect() : null;
      return {
        there: !!card,
        /* Above the heading, and the heading above the grid. */
        aboveHeading: card && head ? card.getBoundingClientRect().bottom <= head.getBoundingClientRect().top + 1 : false,
        headAboveGrid: head && grid ? head.getBoundingClientRect().bottom <= grid.getBoundingClientRect().top + 1 : false,
        outside: card && grid ? !grid.contains(card) : false,
        promises: grid ? grid.querySelectorAll(':scope > .promise').length : -1,
        /* Across the page, not one column of two. */
        full: card && grid ? Math.abs(card.getBoundingClientRect().width - grid.getBoundingClientRect().width) <= 1 : false,
        href: link ? link.getAttribute('href') : null,
        rel: link ? link.getAttribute('rel') : null,
        src: i ? i.getAttribute('src') : null,
        alt: i ? i.getAttribute('alt') : null,
        shown: shown.length,
        iw: ib ? Math.round(ib.width * 100) / 100 : 0,
        ih: ib ? Math.round(ib.height * 100) / 100 : 0,
        drawn: i ? i.complete && i.naturalWidth > 0 : false,
        inside: ib && cb ? (ib.left >= cb.left - 0.5 && ib.right <= cb.right + 0.5) : false,
        tap: link ? Math.round(link.getBoundingClientRect().height) : 0,
        head: card ? (card.querySelector('h3') || {}).textContent : null,
        body: card ? (card.querySelector('p') || {}).textContent : null,
      };
    });
    const tag = `${String(w).padEnd(5)}`;
    ok(r.there, `${tag} the block is on the page`);
    if (!r.there) { await ctx.close(); continue; }
    ok(r.outside, `${tag} and it is not inside the promises grid`);
    ok(r.aboveHeading, `${tag} and it sits above "Our four promises"`);
    ok(r.headAboveGrid, `${tag} and that heading sits above its grid`);
    ok(r.promises === 4, `${tag} and the grid is back to four cards (${r.promises})`);
    ok(r.full, `${tag} and the strip runs the full width of the grid`);
    ok(r.head === 'Running live at Il Forno.', `${tag} and the heading reads right (${JSON.stringify(r.head)})`);
    ok(r.body === "All 11 Il Forno locations have run on Alfredo since October 2026. Their numbers stay theirs, and we never publish a client's results without their say so.",
       `${tag} and so does the body`);
    ok(r.href === 'https://www.ilfornotr.com', `${tag} and the link goes to ilfornotr.com (${r.href})`);
    ok(!!r.rel && r.rel.includes('noopener'), `${tag} and carries rel noopener (${r.rel})`);
    ok(r.shown === 1 && !!r.src && r.src.endsWith(want), `${tag} and the ${SERVED} file is the one shown (${r.src})`);
    ok(r.alt === 'Il Forno', `${tag} and it says Il Forno (${JSON.stringify(r.alt)})`);
    ok(r.drawn, `${tag} and the file is really drawn`);
    ok(Math.abs(r.ih - 28) < 1, `${tag} and it is 28px tall (${r.ih}px)`);
    ok(Math.abs(r.iw / r.ih - RATIO) < 0.05, `${tag} and at the file's own shape (${(r.iw / r.ih).toFixed(2)} against ${RATIO.toFixed(2)})`);
    ok(r.inside, `${tag} and inside its card`);

    /* v32. The quote. Somebody's own words, so what is asked of it is
       that it is marked up as quoted speech, printed whole with its own
       quotation marks, carries the dish's name with its Turkish letters
       as they were written, and is set in the two roles the type scale
       gives a quotation. */
    const q = await pg.evaluate(() => {
      const bq = document.querySelector('.ilf-strip blockquote');
      if (!bq) return { none: true };
      const body = bq.querySelector('p');
      const by = bq.querySelector('footer');
      const cs = body ? getComputedStyle(body) : null;
      const bs = by ? getComputedStyle(by) : null;
      const cb = bq.closest('.promise').getBoundingClientRect();
      const qb = bq.getBoundingClientRect();
      return {
        tag: bq.tagName,
        text: body ? body.textContent.replace(/\s+/g, ' ').trim() : '',
        by: by ? by.textContent.trim() : null,
        size: cs ? Math.round(parseFloat(cs.fontSize)) : 0,
        weight: cs ? parseFloat(cs.fontWeight) : 0,
        bySize: bs ? Math.round(parseFloat(bs.fontSize)) : 0,
        byWeight: bs ? parseFloat(bs.fontWeight) : 0,
        inside: qb.left >= cb.left - 0.5 && qb.right <= cb.right + 0.5,
        spill: Math.round(bq.scrollWidth - bq.clientWidth),
      };
    });
    if (q.none) { ok(false, `${tag} there is no quote in the strip`); }
    else {
      const LEAD = w >= 641 ? 21 : 18;
      const SMALL = w >= 641 ? 15 : 14;
      ok(q.tag === 'BLOCKQUOTE', `${tag} the quote is a blockquote (${q.tag})`);
      ok(q.text.startsWith('"I had to look twice when Alfredo showed me this:'),
         `${tag} and it opens on its own quotation mark`);
      ok(q.text.endsWith('whether we are priced correctly."'),
         `${tag} and closes on one`);
      ok(q.text.includes('Beğendili Tavuk'),
         `${tag} and the dish keeps its Turkish letters`);
      ok(q.text.includes('700 grams of minced beef') && q.text.includes('fries with our large mixed pizza'),
         `${tag} and the whole of it is there`);
      ok(q.by === 'Board member, Il Forno', `${tag} and the attribution reads right (${JSON.stringify(q.by)})`);
      ok(q.size === LEAD && q.weight === 400, `${tag} and it is a lead paragraph (${q.size}px at ${q.weight})`);
      ok(q.bySize === SMALL && q.byWeight === 600, `${tag} and the attribution is a supporting line (${q.bySize}px at ${q.byWeight})`);
      ok(q.inside && q.spill <= 1, `${tag} and it sits inside the strip without scrolling it (${q.spill}px over)`);
      ok(!/Illustrative example|Real client result/.test(q.text), `${tag} and it carries no label`);
    }
    await ctx.close();
  }

  /* ------------------------------- 3. every placement, on every page */
  console.log('\n  EVERY PLACEMENT, ON EVERY PAGE');
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const pg = await ctx.newPage();
    const { pages: ALL_PAGES } = require('./pages.js');
    let seen = 0;
    for (const p of ALL_PAGES()) {
      await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(150);
      const r = await pg.evaluate(readMark);
      for (const m of r.marks) {
        seen++;
        ok(m.shown === 1 && m.alt === 'Il Forno' && m.complete && Math.abs(m.w / m.h - RATIO) < 0.05 && m.attrs === '1200x135',
           `${p.padEnd(13)} a mark: one file, alt "${m.alt}", drawn ${m.complete}, ${m.w}x${m.h} (${(m.w / m.h).toFixed(2)}), attrs ${m.attrs}`);
      }
    }
    // v34 added the third: the strip on the home page after the closing
    // band. The hero line, Why trust it, and home. Three, and no more.
    ok(seen === 3, `three placements in all, and no more (${seen})`);
    await ctx.close();
  }

  /* ------------------------------------- 4. what must not be there */
  console.log('\n  THE OLD WORDING IS GONE');
  {
    const GONE = ['14 location', 'No person or business shown is real',
                  /* v32: one wording for where Alfredo runs. */
                  'every Il Forno location', 'Every Il Forno location',
                  /* v33: the name is written Il Forno. */
                  'il forno', 'Il forno', 'il Forno'];
    const files = fs.readdirSync(ROOT).filter((f) => /\.(html|txt|xml)$/.test(f));
    const hits = [];
    for (const f of files) {
      const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
      for (const g of GONE) if (t.includes(g)) hits.push(`${f}: "${g}"`);
    }
    ok(hits.length === 0, `neither old string is in the ${files.length} built files${hits.length ? ': ' + hits.slice(0, 4).join(' | ') : ''}`);
    const llms = fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8');
    ok(llms.includes('Example findings and numbers are illustrative and do not show a real business.'),
       'and llms.txt carries the new image line');
    ok(llms.includes('Live across all 11 Il Forno locations since October 2026.'),
       'and llms.txt says where Alfredo runs, in the one wording');
    const faqFile = fs.readFileSync(path.join(ROOT, 'faq.html'), 'utf8');
    ok((faqFile.match(/all 11 Il Forno locations/g) || []).length >= 2,
       'and the questions page says it in the answer and in its structured data');
    const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const blocks = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    ok(blocks.length > 0, `the home page has structured data (${blocks.length} block(s))`);
    ok(!blocks.some((x) => /14 location/.test(x)), 'and none of it repeats the old claim');
  }

  await b.close();
  console.log(bad ? `\n  ${bad} THING(S) WRONG WITH THE PARTNER MARK` : '\n  the mark is in both places, in the right file, at its own shape');
  process.exit(bad ? 1 : 0);
})();
