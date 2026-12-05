/* Does anything leave this site's own origin?

   The answer has to be no, with one exception the brief names: the
   analytics beacon on static.cloudflareinsights.com, which the staging
   build does not carry at all and which stub-beacon.js answers locally
   when a check wants to measure the page as it will be in the world.

   Every request the page makes is recorded, including the ones a script
   makes after load, and every one that is not same origin is a failure
   unless it is that host. Fonts count: they are self hosted and must
   stay that way, so a CDN creeping back in is exactly what this is for.

       node checks/external.js
       BASE=http://127.0.0.1:8806/alfredo-site-staging/ node checks/external.js
*/
const { chromium } = require('playwright');
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = (process.env.PAGES || 'index.html,product.html,honesty.html,pilot.html,pricing.html,faq.html').split(',');
const ALLOWED = ['static.cloudflareinsights.com'];

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const origin = new URL(BASE).origin;
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();

  for (const p of PAGES) {
    const away = new Set();
    const all = new Set();
    const watch = (req) => {
      const url = req.url();
      if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('about:')) return;
      all.add(url);
      let host;
      try { host = new URL(url).host; } catch (e) { return; }
      if (new URL(url).origin === origin) return;
      if (ALLOWED.includes(host)) return;
      away.add(host + ' <- ' + url.slice(0, 110));
    };
    pg.on('request', watch);
    const r = await pg.goto(BASE + p, { waitUntil: 'networkidle' });
    if (!r || r.status() !== 200) { console.log(`\n  CANNOT READ ${BASE + p}`); process.exit(1); }
    /* exercise the page, so a request made on interaction is caught too */
    await pg.evaluate(() => {
      document.querySelectorAll('.acard-head, .chapter-tab, .appnav-btn, summary, .itemrow-head')
        .forEach((el) => { try { el.click(); } catch (e) {} });
    });
    await pg.waitForTimeout(1500);
    pg.removeAllListeners('request');
    ok(away.size === 0,
       `${p.padEnd(13)} ${all.size} requests, all to this origin${away.size ? '. LEFT IT: ' + [...away].join(' | ') : ''}`);
  }

  await b.close();
  console.log(bad ? `\n  ${bad} PAGE(S) REACH OFF SITE` : '\n  nothing leaves this origin, on any page');
  process.exit(bad ? 1 : 0);
})();
