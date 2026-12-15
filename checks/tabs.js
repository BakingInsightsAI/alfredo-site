/* The four jobs behind four tabs on the product page.

   The whole set is in the markup before any script runs: four tabs, four
   panes, four stages inside them, and the first pane already shown. The
   script only moves `hidden` and `aria-selected` about. So the first
   thing here is that the page is whole and correct with nothing pressed,
   and the rest is what pressing does.

   One pane at a time is the rule a tab set exists for. Two panes open is
   not a tab set, it is a long page with buttons above it, and every
   check that walks the document reads text a reader cannot see.

   The stages are the ones that were on the long page, mounted unchanged.
   A pane that shows the frame but whose controls do nothing is the
   failure this catches: the frames size themselves from their own box,
   and a box that was display:none has none, so a stage that is only ever
   measured while its pane was open from the start can look fine and be
   broken in the three that were not.

       node checks/tabs.js
       ENGINE=webkit BASE=.../ node checks/tabs.js                     */
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGE = 'product.html';
const KEYS = ['guests-in', 'sales', 'margins', 'works'];
const WIDTHS = [[1440, 900, false], [768, 1024, false], [390, 844, true]];

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

/* How many panes are shown, and which. */
const shownIn = (pg) => pg.evaluate(() =>
  [...document.querySelectorAll('.opane')].filter((x) => !x.hasAttribute('hidden')).map((x) => x.id));

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}`);

  for (const theme of ['light', 'dark']) {
    for (const [w, h, phone] of WIDTHS) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone });
      await ctx.addInitScript(`try { localStorage.setItem('alfredo-theme', '${theme}'); } catch (e) {}`);
      const pg = await ctx.newPage();
      const at = `${theme.padEnd(5)} ${String(w).padStart(4)}px`;
      await pg.goto(BASE + PAGE, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(400);

      /* ------------------------------------------- what it looks like */
      const start = await pg.evaluate(() => {
        const tabs = [...document.querySelectorAll('.otab')];
        const panes = [...document.querySelectorAll('.opane')];
        return {
          tabs: tabs.length, panes: panes.length,
          selected: tabs.filter((x) => x.getAttribute('aria-selected') === 'true').map((x) => x.id),
          shown: panes.filter((x) => !x.hasAttribute('hidden')).map((x) => x.id),
          /* Every stage is in the document from the first paint, open or
             not, which is what makes the layout shift on this page zero. */
          stages: document.querySelectorAll('.opane .stage').length,
        };
      });
      ok(start.tabs === 4 && start.panes === 4, `${at}  four tabs and four panes (${start.tabs}, ${start.panes})`);
      ok(start.stages === 4, `${at}  four stages in the markup before anything is pressed (${start.stages})`);
      ok(start.selected.length === 1 && start.selected[0] === 'tab-guests-in',
         `${at}  the first tab is chosen on load (${start.selected.join(', ') || 'none'})`);
      ok(start.shown.length === 1 && start.shown[0] === 'pane-guests-in',
         `${at}  and only its pane is shown (${start.shown.join(', ') || 'none'})`);

      /* ------------------------------------- the row does not scroll */
      const row = await pg.evaluate(() => {
        const r = document.querySelector('.otabs');
        const tabs = [...document.querySelectorAll('.otab')];
        const box = r.getBoundingClientRect();
        /* Overlap, pair by pair, in the laid out order. Two pills on top
           of each other is the fault a wrapping row has at a width
           nobody tried. */
        let overlap = 0;
        for (let i = 0; i < tabs.length; i++) {
          for (let j = i + 1; j < tabs.length; j++) {
            const a = tabs[i].getBoundingClientRect(), c = tabs[j].getBoundingClientRect();
            if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) overlap++;
          }
        }
        return {
          scrolls: r.scrollWidth > r.clientWidth + 1,
          inside: tabs.every((t) => { const x = t.getBoundingClientRect(); return x.left >= -1 && x.right <= innerWidth + 1; }),
          rows: new Set(tabs.map((t) => Math.round(t.getBoundingClientRect().top))).size,
          overlap,
          short: tabs.filter((t) => t.getBoundingClientRect().height < 44).length,
        };
      });
      ok(!row.scrolls, `${at}  the tab row does not scroll sideways`);
      ok(row.inside, `${at}  every tab is inside the page`);
      ok(row.overlap === 0, `${at}  no two tabs overlap (${row.overlap})`);
      ok(row.short === 0, `${at}  every tab clears 44px (${row.short} under)`);
      /* One row on a laptop, two on a phone, and never four stacked. */
      ok(row.rows <= 2, `${at}  the row wraps to ${row.rows}, not more`);

      /* ------------------------------------------- pressing and arrows */
      for (let i = 0; i < KEYS.length; i++) {
        await pg.click(`#tab-${KEYS[i]}`);
        await pg.waitForTimeout(350);
        const shown = await shownIn(pg);
        ok(shown.length === 1 && shown[0] === `pane-${KEYS[i]}`,
           `${at}  clicking ${KEYS[i]} shows its pane and only its pane (${shown.join(', ') || 'none'})`);
      }
      await pg.evaluate(() => document.getElementById('tab-guests-in').focus());
      for (let i = 1; i < KEYS.length; i++) {
        await pg.keyboard.press('ArrowRight');
        await pg.waitForTimeout(300);
        const shown = await shownIn(pg);
        ok(shown.length === 1 && shown[0] === `pane-${KEYS[i]}`,
           `${at}  the right arrow reaches ${KEYS[i]} (${shown.join(', ') || 'none'})`);
      }
      /* Round the end, which is what a tab set does and a row of links
         does not. */
      await pg.keyboard.press('ArrowRight');
      await pg.waitForTimeout(300);
      const wrapped = await shownIn(pg);
      ok(wrapped.length === 1 && wrapped[0] === 'pane-guests-in',
         `${at}  and past the last one it comes round (${wrapped.join(', ') || 'none'})`);

      /* ------------------------------- every stage still does its work */
      /* Opened from a pane that was hidden, which is the state the long
         page never had. */
      await pg.click('#tab-margins');
      await pg.waitForTimeout(400);
      const before = await pg.evaluate(() => document.querySelectorAll('#pane-margins .det.open').length);
      await pg.locator('#pane-margins [data-rows="many"] .row').nth(1).click();
      await pg.waitForTimeout(450);
      const after = await pg.evaluate(() => document.querySelectorAll('#pane-margins .det.open').length);
      ok(after > before, `${at}  a Discounts row opens (${before} to ${after})`);

      await pg.click('#tab-works');
      await pg.waitForTimeout(400);
      await pg.locator('#a4 .a4').nth(2).click();
      await pg.waitForTimeout(400);
      const answer = await pg.evaluate(() => ({
        pressed: document.querySelectorAll('#a4 .a4')[2].getAttribute('aria-pressed'),
        example: document.getElementById('a4ex').textContent.trim().slice(0, 36),
      }));
      ok(answer.pressed === 'true', `${at}  a Track record answer selects ("${answer.example}")`);

      await pg.click('#tab-sales');
      await pg.waitForTimeout(400);
      const idle = await pg.evaluate(() => document.getElementById('mnMsg').textContent.trim());
      await pg.click('#mnOk');
      await pg.waitForTimeout(450);
      const said = await pg.evaluate(() => document.getElementById('mnMsg').textContent.trim());
      ok(said !== idle && said.length > 0, `${at}  the Menu Approve responds ("${said.slice(0, 36)}")`);

      await ctx.close();
    }
  }

  await b.close();
  console.log(bad ? `\n  ${bad} PROBLEM(S) IN THE TABS\n` : '\n  one pane at a time, by pointer and by keyboard, and every stage still works\n');
  process.exit(bad ? 1 : 0);
})();
