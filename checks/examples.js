/* No example appears on two pages.

   The rule is old and was always checked by eye, which is why five of the
   home page's suggestions were also sitting in the What it does data pool
   unnoticed. This reads the built pages instead, takes the title of every
   example a reader can meet, and fails if one of them is on two pages, or
   if the same title is both a current suggestion and a past result.

   Titles come from the markup rather than the YAML on purpose: a record
   that is in a data file but rendered nowhere is not an example, and a
   title typed into a template by hand still is.

   Usage: node checks/examples.js                                        */
const { chromium } = require('playwright');
const EXE = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = (process.env.PAGES || 'index.html,product.html,honesty.html,pilot.html,pricing.html,faq.html').split(',');

/* Where a suggestion's own title is written, and whether it is something a
   reader is being offered now or something already answered for. */
/* Only the places a suggestion's own title is written. A menu item, a
   pair of dishes and an ingredient are not suggestions: the home card
   "Look again at the mushroom tart" and the cost flag for mushrooms on
   What it does are the same finding shown twice on purpose, which is
   what the deep dive is for. */
/* Suggestion titles only. The track record is deliberately the same on
   Home, What it does and Why trust it: one history of one business,
   written in record.yaml and read by all three. checks/rules.js is what
   holds that list to itself; repeating it is the point, not a fault. */
const NOW = ['.acard-title', '.panel-title', '.week-row .row-title', '.demo-head'];
const PAST = ['.ledger-what', '.section-tight .head-row h2'];

const norm = t => t.trim().replace(/\s+/g, ' ').replace(/[.。]$/, '').toLowerCase();

(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const pg = await ctx.newPage();
  const seen = new Map();      // title -> [ 'page/when', ... ]
  let total = 0;

  for (const p of PAGES) {
    const r = await pg.goto(BASE + p, { waitUntil: 'networkidle' });
    if (!r || r.status() !== 200) {
      console.log(`\n  CANNOT READ ${BASE + p}: HTTP ${r ? r.status() : 'no response'}`);
      process.exit(1);
    }
    for (const [when, sels] of [['now', NOW], ['past', PAST]]) {
      const found = await pg.evaluate(ss => {
        const out = [];
        ss.forEach(s => document.querySelectorAll(s).forEach(el => {
          // a hidden group is still a page a reader can open, and a case
          // the script swaps in carries its title as an attribute
          if (el.dataset && el.dataset.name) { out.push(el.dataset.name); return; }
          // the one line note under a record row is not part of its title
          const clone = el.cloneNode(true);
          clone.querySelectorAll('.ledger-note, small').forEach(n => n.remove());
          const t = (clone.textContent || '').trim();
          if (t) out.push(t);
        }));
        return out;
      }, sels);
      found.forEach(t => {
        total++;
        const k = norm(t);
        if (!seen.has(k)) seen.set(k, []);
        seen.get(k).push({ page: p, when, text: t });
      });
    }
  }
  await b.close();

  const faults = [];
  /* One title inside another is the same example told twice: "We took fifty
     cents off the House Lager" on one page and "Fifty cents off the house
     lager" on another are not two examples. Within a page it is allowed,
     because the film follows one suggestion from its first line to its
     answer, and that is the point of the film. */
  const keys = [...seen.keys()];
  for (const a of keys) {
    for (const b of keys) {
      if (a === b || a.split(' ').length < 4 || !b.includes(a)) continue;
      const pa = new Set(seen.get(a).map(h => h.page)), pb = new Set(seen.get(b).map(h => h.page));
      const shared = [...pa].every(p => pb.has(p)) && [...pb].every(p => pa.has(p));
      if (!shared) {
        faults.push(`the same example on two pages: "${seen.get(a)[0].text}" (${[...pa].join(', ')})`
                  + ` is inside "${seen.get(b)[0].text}" (${[...pb].join(', ')})`);
      }
    }
  }
  for (const [k, hits] of seen) {
    const pages = [...new Set(hits.map(h => h.page))];
    if (pages.length > 1) {
      faults.push(`on two pages: "${hits[0].text}"  ${pages.join(', ')}`);
    }
    const whens = new Set(hits.map(h => h.when));
    if (whens.has('now') && whens.has('past')) {
      faults.push(`a current suggestion and a past result: "${hits[0].text}"  ${pages.join(', ')}`);
    }
  }

  console.log(`\n  ${total} example title(s) read across ${PAGES.length} pages, ${seen.size} distinct`);
  [...seen].forEach(([, h]) => console.log(`    ${h[0].page.padEnd(13)} ${h[0].when.padEnd(5)} ${h[0].text}`));
  if (!faults.length) {
    console.log('\n  no example appears on two pages, and none is both a suggestion and a result');
  } else {
    console.log(`\n  ${faults.length} EXAMPLE RULE(S) BROKEN:`);
    faults.forEach(f => console.log('    ' + f));
  }
  process.exit(faults.length ? 1 : 0);
})();
