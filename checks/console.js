/* Zero console errors and zero hydration warnings, on every page.

   A hydration mismatch is the failure mode this exists for. React will
   quietly repair a server rendering that does not match what it would
   have produced, and the page looks right while the markup a reader
   first met was replaced underneath them. It says so in the console and
   nowhere else, so the console is where it has to be caught.

   Warnings are read as well as errors, and anything that mentions
   hydration is a failure whichever level it came in at.

       node checks/console.js
       BASE=http://127.0.0.1:8806/alfredo-site-staging/ node checks/console.js
*/
const { chromium } = require('playwright');
const { stubBeacon } = require('./stub-beacon.js');
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = (process.env.PAGES || 'index.html,product.html,honesty.html,pilot.html,pricing.html,faq.html').split(',');

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });

  for (const motion of ['no-preference', 'reduce']) {
    console.log(`\n  reduced motion ${motion}`);
    for (const p of PAGES) {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: motion });
      const pg = await ctx.newPage();
      const errors = [], hydration = [], failed = [];
      pg.on('console', (m) => {
        const t = m.text();
        if (/hydrat|did not match|mismatch/i.test(t)) hydration.push(t.slice(0, 150));
        else if (m.type() === 'error') errors.push(t.slice(0, 150));
      });
      pg.on('pageerror', (e) => errors.push(String(e).slice(0, 150)));
      pg.on('requestfailed', (req) => failed.push(req.url().slice(0, 110)));
      /* The analytics beacon only exists on a production build, and this
         machine refuses the host it is served from, so without the switch
         every production page reports one failed request and this check
         reports the machine rather than the site. The switch is opt in:
         with STUB_BEACON unset nothing is intercepted and the staging
         build, which carries no beacon, is unaffected either way. It
         answers that one host with an empty script and nothing else, so a
         real console error, a hydration mismatch or any other failed
         request still fails this. */
      await stubBeacon(pg);

      const r = await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      if (!r || r.status() !== 200) { console.log(`    CANNOT READ ${BASE + p}`); process.exit(1); }
      await pg.evaluate(() => {
        document.querySelectorAll('.acard-head, .chapter-tab, .appnav-btn, summary, .itemrow-head')
          .forEach((el) => { try { el.click(); } catch (e) {} });
      });
      await pg.waitForTimeout(1200);

      ok(errors.length === 0 && hydration.length === 0 && failed.length === 0,
         `${p.padEnd(13)} ${errors.length} errors, ${hydration.length} hydration warnings, ${failed.length} failed requests`
         + (errors.length ? '\n          ' + errors.join('\n          ') : '')
         + (hydration.length ? '\n          ' + hydration.join('\n          ') : '')
         + (failed.length ? '\n          ' + failed.join('\n          ') : ''));
      await ctx.close();
    }
  }

  await b.close();
  console.log(bad ? `\n  ${bad} PAGE(S) WITH SOMETHING IN THE CONSOLE` : '\n  every page is silent, with motion on and off');
  process.exit(bad ? 1 : 0);
})();
