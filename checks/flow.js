/* The journey a reader actually takes, driven with real presses.

   Not one control at a time: the whole way through, at both sizes and
   with motion on and off, because the faults this catches are the ones
   that only appear in sequence. A card that opens fine on its own but
   not after the clip has run. A date field that is there at 1440 and
   under the chapter strip at 390. A step that works with motion and
   waits forever for a transition that reduced motion removed.

   v15: the trial loop moved from the home page to the product page's
   This week part, and the home page now opens with the clip and the
   scene. The journey follows it.

       node checks/flow.js
       BASE=.../ node checks/flow.js                              */
const { chromium } = require('playwright');
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

/* The Reviews toggle has to change the SET OF CHIP LABELS, not merely some
   text on the page. It used to show the same eight chips for You and for
   Nearby and change one word in the line under them, so any check that only
   asked whether something had changed passed on a toggle that told the
   reader nothing. */
/* The Reviews stage's chips. Nothing on this page drives them since
   v26, when that stage came off it; kept because the stage itself is
   kept, in components/stages, and whatever drives it next will want
   this. */
const reviewChips = async (pg) => pg.evaluate(() => {
  const vis = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false; } return true; };
  return [...document.querySelectorAll('[data-chips]')].filter(vis)
    .flatMap((g) => [...g.querySelectorAll('.chip')].map((c) => c.textContent.trim())).sort();
});


(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });

  for (const motion of ['no-preference', 'reduce']) {
    for (const [w, h, phone] of [[390, 844, true], [1440, 900, false]]) {
      console.log(`\n  ${w} by ${h}, reduced motion ${motion}`);
      const ctx = await b.newContext({
        viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone,
        deviceScaleFactor: 1, reducedMotion: motion,
      });
      const pg = await ctx.newPage();
      const tap = async (sel) => {
        const el = pg.locator(sel).first();
        await el.scrollIntoViewIfNeeded();
        await pg.waitForTimeout(160);
        await el.click({ timeout: 8000 });
        await pg.waitForTimeout(motion === 'reduce' ? 160 : 380);
      };

      /* --------------------------------------------- the home page --- */
      await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
      /* The clip starts when it is on screen, and on a phone the frame
         is taller than the window, so it has to be scrolled to before
         it has seen enough of itself to begin. */
      await pg.locator('#app').scrollIntoViewIfNeeded();
      await pg.waitForTimeout(motion === 'reduce' ? 700 : 6000);

      const clip = await pg.evaluate(() => ({
        open: /is-open/.test(document.querySelector('.screen').className),
        rows: document.querySelectorAll('.alf .ar.is-in').length,
      }));
      ok(clip.open && clip.rows === 3, `the clip arrives at its three findings (${clip.rows})`);

      await tap('.out >> nth=2');
      const picked = await pg.evaluate(() => ({
        open: document.querySelectorAll('.out')[2].getAttribute('aria-expanded'),
        lit: document.querySelectorAll('.node.on').length,
        wires: document.querySelectorAll('#wires path[stroke*="amber"]').length,
      }));
      ok(picked.open === 'true', 'a finding in the scene opens when it is tapped');
      ok(picked.lit > 0, `and lights the ${picked.lit} source(s) it came from`);
      ok(picked.wires > 0, `with the wires between them drawn (${picked.wires})`);

      /* ------------------------------------------ the product page --- */
      await pg.goto(BASE + 'product.html', { waitUntil: 'networkidle' });
      await pg.waitForTimeout(500);

      /* The Reviews stage and its Yours against Nearby toggle were the
         journey's step here. That stage is off the product page since
         v26 and lives in components/stages, so the step a reader now
         takes at this point is choosing a job. */
      await pg.evaluate(() => document.querySelector('#outcomes').scrollIntoView({ block: 'center' }));
      await pg.waitForTimeout(250);
      await tap('#tab-margins');
      await pg.waitForTimeout(450);
      const onMargins = await pg.evaluate(() => [...document.querySelectorAll('.opane')]
        .filter((x) => !x.hasAttribute('hidden')).map((x) => x.id));
      ok(onMargins.length === 1 && onMargins[0] === 'pane-margins',
         `choosing a job shows that job and only that job (${onMargins.join(', ') || 'none'})`);

      await tap('#weekly-list .row >> nth=1');
      const opened = await pg.evaluate(() =>
        document.querySelectorAll('#weekly-list .row')[1].getAttribute('aria-expanded'));
      ok(opened === 'true', 'a suggestion opens on the product page');

      await tap('#weekly-list .det.open [data-try]');
      const trial = await pg.evaluate(() => {
        const det = document.querySelector('#weekly-list .det.open');
        const d = det.querySelector('input[type="date"]');
        /* The chapter strip was this page's pinned bar until v26. Where
           there is none, the top of the viewport is the line. */
        const barEl = document.querySelector('.chwrap');
        const bar = barEl ? barEl.getBoundingClientRect() : { bottom: 0 };
        const box = d ? d.getBoundingClientRect() : null;
        return { date: !!d, says: /Suggested date/.test(det.textContent),
                 clear: box ? box.top >= bar.bottom - 1 : false,
                 top: box ? Math.round(box.top) : null, under: Math.round(bar.bottom) };
      });
      ok(trial.date, 'Try this offers a date to check back on');
      ok(trial.says, 'and says it is a suggestion you can change');
      ok(trial.clear, `the date sits clear of the chapter strip (${trial.top} against ${trial.under})`);

      await tap('#weekly-list .det.open [data-file]');
      const filed = await pg.evaluate(() =>
        /track record/i.test(document.querySelector('#weekly-list .det.open').textContent));
      ok(filed, 'filing it says it is on the track record');

      /* The other live examples, each driven once, each reached through
         its own tab. Costs, Reviews and Ask were driven here too; those
         stages are off the page since v26 and their components are in
         components/stages with nothing on this page importing them. */
      await tap('#tab-margins');
      await pg.waitForTimeout(350);
      await tap('#pane-margins [data-rows="many"] .row >> nth=2');
      ok(await pg.evaluate(() => [...document.querySelectorAll('#pane-margins .det')].some(d => d.classList.contains('open'))),
         'a discount line opens');

      await tap('#tab-sales');
      await pg.waitForTimeout(350);
      await tap('#mn .mi >> nth=2');
      await tap('#mnOk');
      ok(await pg.evaluate(() => /menu draft|Approved/i.test(document.getElementById('mnMsg').textContent)),
         'a menu change can be approved');

      await tap('#tab-works');
      await pg.waitForTimeout(350);
      await tap('#a4 .a4 >> nth=2');
      ok(await pg.evaluate(() => document.querySelectorAll('#a4 .a4')[2].getAttribute('aria-pressed') === 'true'),
         'one of the four answers can be chosen');

      await tap('#tab-guests-in');
      await pg.waitForTimeout(350);
      ok(await pg.evaluate(() => {
        const s = document.querySelector('#areaStage .area');
        return !!s && s.getBoundingClientRect().height > 40;
      }), 'and the chart of what is busy around you is drawn');

      /* --------------------------------- a deep link lands on its part */
      /* #pairings was a part of its own and is an id inside the tab set
         now, so what has to land is the section that answers it. */
      await pg.goto(BASE + 'product.html#pairings', { waitUntil: 'networkidle' });
      await pg.waitForTimeout(600);
      const deep = await pg.evaluate(() => {
        const part = document.getElementById('pairings').closest('.ch, .ch-full').getBoundingClientRect();
        /* The chapter strip was this page's pinned bar until v26. Where
           there is none, the top of the viewport is the line. */
        const barEl = document.querySelector('.chwrap');
        const bar = barEl ? barEl.getBoundingClientRect() : { bottom: 0 };
        return { top: Math.round(part.top), under: Math.round(bar.bottom) };
      });
      ok(deep.top >= -60 && deep.top < 400,
         `a deep link lands on its part, under the strip (${deep.top} against ${deep.under})`);

      await ctx.close();
    }
  }

  await b.close();
  console.log(bad ? `\n  ${bad} STEP(S) OF THE JOURNEY BROKE` : '\n  the whole journey works at both sizes, with motion on and off');
  process.exit(bad ? 1 : 0);
})();
