/* Every link into another page's anchor lands on something.

   The home page's Action Center is mostly a set of doors into What it
   does: every suggestion and every section preview carries a "See more
   details" that points at an id over there. A renamed section would
   break all of them silently, because a browser given an anchor it
   cannot find simply stays at the top of the page and says nothing.

   So this walks every link on every built page whose href carries a
   fragment, loads the page it points at, and fails if the id is not
   there. Same page fragments count too. The redirect stubs are read
   from their own markup, so board.html, menu.html and intel.html are
   checked by the same rule as everything else.

   Usage: node checks/anchors.js                                       */
const { chromium } = require('playwright');
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = (process.env.PAGES || 'index.html,product.html,honesty.html,pilot.html,pricing.html,faq.html').split(',');
const STUBS = ['board.html', 'menu.html', 'intel.html'];

/* Anchors that must exist whether or not anything on this site links to
   them. These were sent out by hand before the pages were rebuilt, and a
   link in somebody's inbox does not stop working because we stopped
   using it. CLAUDE.md lists the same set. */
const REQUIRED = [
  'index.html#main', 'index.html#app',
  'product.html#board', 'product.html#menu', 'product.html#intel',
  'product.html#chat', 'product.html#demo',
  'pilot.html#pilot', 'pricing.html#foundingOffer',
];

(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const pg = await ctx.newPage();

  // which ids each page has, read once
  const idsOf = {};
  const haveIds = async (page) => {
    if (idsOf[page]) return idsOf[page];
    const r = await pg.goto(BASE + page, { waitUntil: 'domcontentloaded' });
    if (!r || r.status() !== 200) {
      console.log(`\n  CANNOT READ ${BASE + page}: HTTP ${r ? r.status() : 'no response'}`);
      process.exit(1);
    }
    idsOf[page] = new Set(await pg.evaluate(() => [...document.querySelectorAll('[id]')].map(e => e.id)));
    return idsOf[page];
  };

  const wanted = [];       // { from, page, id }
  for (const p of PAGES) {
    const r = await pg.goto(BASE + p, { waitUntil: 'domcontentloaded' });
    if (!r || r.status() !== 200) {
      console.log(`\n  CANNOT READ ${BASE + p}: HTTP ${r ? r.status() : 'no response'}`);
      process.exit(1);
    }
    const links = await pg.evaluate(() => [...document.querySelectorAll('a[href]')]
      .map(a => a.getAttribute('href'))
      .filter(h => h && h.includes('#') && !/^https?:/i.test(h)));
    links.forEach(h => {
      const [page, id] = h.split('#');
      if (!id) return;                       // a bare # is a no-op, not a target
      wanted.push({ from: p, page: page || p, id });
    });
  }

  /* The redirect stubs say where they go in their own markup, and they
     mean it: their refresh is immediate and their script replaces the
     location, so opening one in a browser lands on the target before
     anything can read the stub. They are fetched as text instead. */
  await pg.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded' });
  for (const s of STUBS) {
    const body = await pg.evaluate(async (url) => {
      const r = await fetch(url);
      return r.ok ? await r.text() : null;
    }, BASE + s);
    if (body === null) { console.log(`\n  CANNOT READ ${BASE + s}`); process.exit(1); }
    const m = body.match(/url=([^"'>\s]+)/i);
    if (m && m[1].includes('#')) {
      const [page, id] = m[1].split('#');
      wanted.push({ from: s + ' (redirect)', page, id });
    } else {
      console.log(`\n  ${s} CANNOT be read as a redirect to an anchor`);
      process.exit(1);
    }
  }

  REQUIRED.forEach(t => {
    const [page, id] = t.split('#');
    wanted.push({ from: 'the list of anchors that must keep working', page, id });
  });

  const faults = [];
  for (const wish of wanted) {
    const ids = await haveIds(wish.page);
    if (!ids.has(wish.id)) {
      faults.push(`${wish.from} points at ${wish.page}#${wish.id}, and there is no #${wish.id} on ${wish.page}`);
    }
  }
  await b.close();

  const pairs = [...new Set(wanted.map(w => `${w.page}#${w.id}`))].sort();
  console.log(`\n  ${wanted.length} link(s) with a fragment, ${pairs.length} distinct target(s)`);
  pairs.forEach(t => console.log('    ' + t));
  if (!faults.length) {
    console.log('\n  every anchor a link points at exists on the page it points at');
  } else {
    console.log(`\n  ${faults.length} ANCHOR(S) MISSING:`);
    [...new Set(faults)].forEach(f => console.log('    ' + f));
  }
  process.exit(faults.length ? 1 : 0);
})();
