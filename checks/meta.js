/* What a search result and an answer engine read, measured on the built
   pages rather than on the source.

   Five things, none of which a reader ever sees and all of which decide
   how the site is quoted:

   One h1 per page, and it is not the logo. A page whose only heading is
   a drawing of the brand tells a machine that the page is about the word
   "alfredo" and nothing else. qa.js already counts headings; this one
   says the h1 has to be a sentence with words in it.

   One description per page, under 160 characters, with the og and the
   twitter copies saying exactly the same thing. Over 160 the end is cut
   off mid word in a result; three different strings is three different
   claims about the same page depending on where the link was shared.

   No banned word in any of them. The copy rules apply to a description
   a reader meets in a search result exactly as they apply to the page.

   Every ld+json block parses. A block that does not parse is not partly
   read, it is skipped whole, and nothing on the page says so.

   The prices in the structured data are the prices on the pricing page.
   Not the prices in the data the markup was built from, which would only
   prove the build is self consistent: the ones rendered on the page a
   reader is sent to, read out of the browser.

       node checks/meta.js
       BASE=http://127.0.0.1:8806/alfredo-site-staging/ node checks/meta.js   */
const { ENGINE, launch } = require('./engine.js');
const { pages: ALL_PAGES } = require('./pages.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const LIMIT = 160;

/* The same list words.js holds the visible copy to. Kept here as the
   words, not as a reference into that file, because a description is not
   on the page and words.js only reads what is rendered. */
const BANNED = ['intelligence', 'segments', 'dayparts', 'margin bleed', 'repricing queue',
  'till', 'A/B', 'upload', 'photograph', 'confidence score', 'loop', 'venue', 'venues',
  'operators', 'dwell', 'avg', 'tracked revenue', 'proactive'];

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const pg = await ctx.newPage();
  const PAGES = ALL_PAGES();
  console.log(`\n  engine: ${ENGINE}\n\n  HEADINGS AND DESCRIPTIONS`);

  let measured = 0;
  for (const p of PAGES) {
    const r = await pg.goto(BASE + p, { waitUntil: 'networkidle' });
    if (!r || r.status() !== 200) { console.log(`    CANNOT READ ${BASE + p}`); process.exit(1); }
    const d = await pg.evaluate(() => {
      const meta = (sel) => { const e = document.querySelector(sel); return e ? e.getAttribute('content') : null; };
      const hs = [...document.querySelectorAll('h1')];
      return {
        h1count: hs.length,
        h1text: hs.length ? hs[0].textContent.replace(/\s+/g, ' ').trim() : '',
        desc: meta('meta[name="description"]'),
        og: meta('meta[property="og:description"]'),
        tw: meta('meta[name="twitter:description"]'),
        canonical: (document.querySelector('link[rel="canonical"]') || {}).href || null,
        ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent),
      };
    });
    measured++;
    const name = p.padEnd(18);
    ok(d.h1count === 1, `${name} exactly one h1 (${d.h1count})`);
    /* Three words is not a threshold anyone tuned: it is the difference
       between a heading that is a sentence and a heading that is a name. */
    ok(d.h1text.split(/\s+/).filter(Boolean).length >= 3,
       `${name} the h1 is a sentence, not a name: "${d.h1text.slice(0, 60)}"`);
    ok(!!d.desc && d.desc.length <= LIMIT,
       `${name} description is ${d.desc ? d.desc.length : 'MISSING'} of ${LIMIT} characters`);
    ok(d.og === d.desc && d.tw === d.desc,
       `${name} og and twitter say the same thing`
       + (d.og === d.desc && d.tw === d.desc ? '' : `: og ${d.og === d.desc ? 'same' : 'DIFFERS'}, twitter ${d.tw === d.desc ? 'same' : 'DIFFERS'}`));
    const hits = BANNED.filter((w) => new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(d.desc || ''));
    ok(hits.length === 0, `${name} no banned word in the description` + (hits.length ? `: ${hits.join(', ')}` : ''));
    ok(!!d.canonical && d.canonical.startsWith('https://'),
       `${name} canonical is absolute: ${d.canonical || 'MISSING'}`);
    let parsed = 0, broke = null;
    for (const text of d.ld) {
      try { JSON.parse(text); parsed++; } catch (e) { broke = e.message.slice(0, 60); }
    }
    ok(d.ld.length > 0 && broke === null,
       `${name} ${parsed} of ${d.ld.length} structured data block(s) parse` + (broke ? `: ${broke}` : ''));
  }
  /* A sweep that read nothing passes every assertion above by doing none
     of them, which is the one way this check could lie. */
  ok(measured === PAGES.length && measured > 0,
     `${String(measured).padEnd(18)} page(s) actually read, of ${PAGES.length}`);

  console.log('\n  THE PRICES IN THE MARKUP ARE THE PRICES ON THE PAGE');
  await pg.goto(BASE + 'pricing.html', { waitUntil: 'networkidle' });
  const shown = await pg.evaluate(() =>
    [...document.querySelectorAll('.price')].map((e) => e.textContent.replace(/\s+/g, '')));
  const offers = await pg.evaluate(() => {
    const out = [];
    for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
      const d = JSON.parse(s.textContent);
      for (const item of (Array.isArray(d) ? d : [d])) {
        if (item['@type'] !== 'SoftwareApplication') continue;
        for (const o of item.offers || []) out.push({ name: o.name, price: o.price, cur: o.priceCurrency });
      }
    }
    return out;
  });
  ok(offers.length > 0, `offers found in the markup: ${offers.length}`);
  for (const o of offers) {
    const wanted = '$' + o.price;
    const found = shown.some((t) => t.includes(wanted));
    ok(found, `${o.name.padEnd(10)} ${wanted} ${o.cur} is on the pricing page` + (found ? '' : `, which shows ${shown.join(' ')}`));
  }

  await ctx.close();
  await b.close();
  console.log(bad ? `\n  ${bad} PROBLEM(S) IN WHAT A SEARCH RESULT READS\n` : '\n  every page says the same thing to a reader and to a machine\n');
  process.exit(bad ? 1 : 0);
})();
