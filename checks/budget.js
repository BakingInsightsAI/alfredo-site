/* What the browser actually downloads to run each page.

   Two rules from the v14 brief: the home page's JavaScript is at most
   150KB gzipped in total, and a page with no island ships no React at
   all.

   It measures what is fetched, not what is on disk. Astro emits its
   React runtime whether or not a page uses it, so a check that weighed
   the output directory would report a page as carrying React when no
   reader ever asks for it.

       node checks/budget.js
       BASE=http://127.0.0.1:8806/alfredo-site-staging/ node checks/budget.js
*/
const { chromium } = require('playwright');
const zlib = require('node:zlib');
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = (process.env.PAGES || 'index.html,product.html,honesty.html,pilot.html,pricing.html,faq.html').split(',');
const CAP = 150 * 1024;
const ISLANDS = ['index.html'];      // the only page with a React island

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();

  for (const p of PAGES) {
    const seen = new Map();
    pg.on('response', async (res) => {
      const url = res.url();
      const type = (res.headers()['content-type'] || '');
      if (!/javascript|ecmascript/.test(type) && !/\.m?js(\?|$)/.test(url)) return;
      if (seen.has(url)) return;
      try {
        const body = await res.body();
        seen.set(url, { raw: body.length, gz: zlib.gzipSync(body, { level: 9 }).length });
      } catch (e) { /* a redirect or a cached response has no body */ }
    });
    const r = await pg.goto(BASE + p, { waitUntil: 'networkidle' });
    if (!r || r.status() !== 200) { console.log(`\n  CANNOT READ ${BASE + p}`); process.exit(1); }
    await pg.waitForTimeout(1200);
    pg.removeAllListeners('response');

    let raw = 0, gz = 0;
    const react = [];
    for (const [url, n] of seen) {
      raw += n.raw; gz += n.gz;
      if (/client|react|astro-assets/.test(url)) react.push(url.split('/').pop());
    }
    console.log(`\n  ${p}`);
    for (const [url, n] of seen) {
      console.log(`      ${String(n.gz).padStart(7)} gz  ${String(n.raw).padStart(7)} raw  ${url.replace(BASE, '')}`);
    }
    if (ISLANDS.includes(p)) {
      ok(gz <= CAP, `      total ${gz} bytes gzipped against ${CAP}`);
      ok(react.length > 0, `      and the island's runtime is fetched (${react.join(', ') || 'none'})`);
    } else {
      ok(react.length === 0, `      no React fetched${react.length ? ': ' + react.join(', ') : ''} (${gz} bytes gzipped in total)`);
    }
  }

  await b.close();
  console.log(bad ? `\n  ${bad} BUDGET RULE(S) BROKEN` : '\n  every page is inside its budget');
  process.exit(bad ? 1 : 0);
})();
