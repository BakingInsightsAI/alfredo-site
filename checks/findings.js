/* The homepage findings, and the four answers under the close.

   Two things v27 changed on this page, and neither of them is the kind
   of thing a sweep notices:

   1. The diagram used to draw the clip's trivia finding over again, so a
      reader met the same sentence twice and Reviews fed nothing. The
      swap is only correct if the word appears once on the page, the new
      sentence is there, and tapping it lights Reviews and Around you
      rather than whatever the card it replaced used to light.
   2. The four answers are a row of chips under the sentence that says
      Alfredo checks back. Four, each with its own colour, on one row
      that may wrap on a phone and may never scroll sideways.

       node checks/findings.js
       ENGINE=webkit BASE=.../ node checks/findings.js               */
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const NEW = 'Guests at places nearby complain about slow lunches. Your reviews praise your speed.';
const WORDS = ['Worked', 'No effect', 'Backfired', 'Not enough information'];

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await launch();
  console.log(`  engine: ${ENGINE}`);

  /* ------------------------------------------------- 1. the swap */
  console.log('\n  THE DIAGRAM SAYS SOMETHING THE CLIP DOES NOT');
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    await pg.waitForTimeout(400);

    /* Counting the word in the markup says nothing: the clip is an
       island, so Astro writes its props into the page as well as its
       markup and every word of it is there twice over. What matters is
       where a reader meets it, which is the clip and nowhere else. */
    const where = await pg.evaluate(() => ({
      cards: [...document.querySelectorAll('.out')].filter((o) => /trivia/i.test(o.textContent)).length,
      clip: /trivia/i.test((document.querySelector('.clip, [data-clip], .clip-wrap') || document.body).textContent),
    }));
    ok(where.cards === 0, `no finding in the diagram mentions trivia (${where.cards})`);
    ok(where.clip, 'and the clip still does');
    const text = await pg.evaluate(() => document.body.innerText);
    ok(text.includes(NEW), 'and the reviews finding is there');
    ok(text.includes('From Reviews and Around you'), 'and it says where it came from');
    /* From the card itself, not from the page's innerText. The Try this
       line is folded away until the card is picked, and WebKit leaves
       clipped text out of innerText where Chromium keeps it: reading
       the page that way asks the two engines different questions. */
    const tryLine = await pg.evaluate(() => {
      const o = [...document.querySelectorAll('.out')].find((x) => /slow lunches/.test(x.textContent));
      return o ? o.textContent.replace(/\s+/g, ' ') : '';
    });
    ok(tryLine.includes('Try this: Lead your lunch menu and your listing with it.'),
       'and what to do about it');

    /* Every one of the five sources feeds at least one finding now,
       which is the reason the swap was made. */
    const fed = await pg.evaluate(() => {
      const keys = [...document.querySelectorAll('.out')].flatMap((o) => (o.dataset.from || '').split(' '));
      const all = [...document.querySelectorAll('[data-src]')].map((n) => n.dataset.src);
      const names = all.length ? all : ['sales', 'costs', 'guests', 'reviews', 'nearby'];
      return names.filter((k) => !keys.includes(k));
    });
    ok(fed.length === 0, `and every source feeds a finding${fed.length ? ', BUT not ' + fed.join(', ') : ''}`);

    /* The tap. The card is found by its words, not by its position, so
       this still means something if the order changes. */
    const card = pg.locator('.out', { hasText: 'complain about slow lunches' });
    ok(await card.count() === 1, 'the card is on the page once');
    const lights = await card.getAttribute('data-from');
    ok(lights === 'reviews nearby' || lights === 'nearby reviews',
       `and it is wired to Reviews and Around you (${lights})`);
    await card.click();
    await pg.waitForTimeout(400);
    /* A lit source carries .on, which is what the drawing reads to
       decide which wires run amber. */
    const lit = await pg.evaluate(() => [...document.querySelectorAll('.node.on')].map((n) => n.dataset.src));
    ok(lit.length === 2, `tapping it lights two of the five (${lit.length}: ${lit.join(', ')})`);
    ok(lit.includes('reviews') && lit.includes('nearby'),
       `and they are Reviews and Around you (${lit.join(', ') || 'none'})`);
    ok(await card.getAttribute('aria-expanded') === 'true', 'and the card says it is open');
    await ctx.close();
  }

  /* ------------------------------------------- 2. the four answers */
  console.log('\n  THE FOUR ANSWERS ARE A ROW UNDER THE CLOSE');
  for (const [w, h] of [[1440, 900], [768, 1024], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500 });
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    await pg.waitForTimeout(350);
    const r = await pg.evaluate((want) => {
      const row = document.querySelector('.vchips');
      if (!row) return { none: true };
      /* Only the ones a reader can see. Counting the elements in the
         markup passed a build with one of the four hidden, which is the
         whole fault this is here to catch. */
      const chips = [...row.querySelectorAll('.vchip')].filter((c) => {
        const cs = getComputedStyle(c);
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
        const b = c.getBoundingClientRect();
        return b.width > 0 && b.height > 0;
      });
      const rb = row.getBoundingClientRect();
      const said = chips.map((c) => c.textContent.trim());
      const colours = chips.map((c) => getComputedStyle(c).color);
      const dots = chips.map((c) => {
        const i = c.querySelector('i');
        return i ? getComputedStyle(i).backgroundColor : null;
      });
      /* Where the row sits: it has to be under the sentence, not
         somewhere else on the page that happens to carry the words. */
      const sentence = document.querySelector('.close-checkback');
      const lines = new Set(chips.map((c) => Math.round(c.getBoundingClientRect().top)));
      return {
        n: chips.length, said, colours, dots,
        order: said.join(' | ') === want.join(' | '),
        after: sentence ? rb.top >= sentence.getBoundingClientRect().bottom - 1 : false,
        rows: lines.size,
        spill: Math.round(row.scrollWidth - row.clientWidth),
        inside: rb.left >= -0.5 && rb.right <= innerWidth + 0.5,
        docSpill: Math.round(document.documentElement.scrollWidth - innerWidth),
      };
    }, WORDS);
    const tag = `${String(w).padEnd(5)}`;
    if (r.none) { ok(false, `${tag} there is no row of answers at all`); await ctx.close(); continue; }
    ok(r.n === 4, `${tag} four chips (${r.n})`);
    ok(r.order, `${tag} and they read ${WORDS.join(', ')} (${r.said.join(', ')})`);
    ok(r.after, `${tag} and the row is under the sentence`);
    ok(new Set(r.colours).size === 4, `${tag} and each one has its own colour (${new Set(r.colours).size})`);
    ok(new Set(r.dots).size === 4, `${tag} and its own dot (${new Set(r.dots).size})`);
    ok(r.spill <= 1, `${tag} and the row does not scroll sideways (${r.spill}px over)`);
    ok(r.inside, `${tag} and it is inside the page`);
    ok(r.docSpill <= 0, `${tag} and the page itself has not grown sideways (${r.docSpill}px)`);
    /* One row where there is room for one, and on a phone at most two.
       The three short chips and the long one need 541px between them,
       so 768 and up is one row and 390 is two. Below about 380 the three
       short ones no longer fit a line together and it takes three rows;
       that is wrapping, not overflow, and the two checks above are the
       ones that would fail if it ever started to scroll sideways. */
    const want = w >= 768 ? 1 : w >= 380 ? 2 : 3;
    ok(r.rows <= want, `${tag} and it is at most ${want} row(s) (${r.rows})`);
    await ctx.close();
  }

  await b.close();
  console.log(bad ? `\n  ${bad} THING(S) WRONG ON THE HOME PAGE` : '\n  the swap holds and the four answers are a row');
  process.exit(bad ? 1 : 0);
})();
