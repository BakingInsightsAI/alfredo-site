/* The phone, at 390 by 844, driven the way a reader drives it.
 *
 * The rest of the suite measures the phone at 390 by 700 or 900 and mostly
 * measures what is drawn. This one presses things: the menu, every control on
 * the product page, and the whole page again with reduced motion on. It runs
 * against whatever BASE it is given, so the light theme copy is the same run
 * with a different BASE and nothing here knows the difference.
 *
 * A control that does nothing is the failure this is looking for. Pressing it
 * and seeing the page unchanged is the only way to find that; a check that only
 * confirms the control exists would pass on a dead button.
 */
/* checks/engine.js is the one place that says how each browser is launched.
   Naming the WebKit path here instead got EACCES: that path is the bundle's
   directory, not the binary inside it, and Playwright finds the binary
   itself when it is not told. */
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const VP = { width: 390, height: 844 };

/* The Reviews toggle has to change the SET OF CHIP LABELS, not merely some
   text on the page. It used to show the same eight chips for You and for
   Nearby and change one word in the line under them, so any check that only
   asked whether something on the page had changed passed on a toggle that
   told the reader nothing. */
const reviewChips = async (pg) => pg.evaluate(() => {
  const vis = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false; } return true; };
  return [...document.querySelectorAll('[data-chips]')].filter(vis)
    .flatMap((g) => [...g.querySelectorAll('.chip')].map((c) => c.textContent.trim())).sort();
});
const reviewToggle = async (pg, ok, where) => {
  const near = await pg.$('[data-side="near"]');
  if (!near) return;
  await pg.evaluate(() => document.querySelector('#reviews').scrollIntoView({ block: 'center' }));
  /* Start from You. This check runs after every control on the page has been
     pressed once, which leaves Nearby already chosen, and pressing the option
     that is already chosen changes nothing: the check reported both sides
     showing the nearby chips and called the toggle broken when it was not. */
  const you0 = await pg.$('[data-side="you"]');
  if (you0) { await you0.click(); await pg.waitForTimeout(450); }
  const before = await reviewChips(pg);
  await near.click();
  await pg.waitForTimeout(450);
  const after = await reviewChips(pg);
  ok(before.length > 0 && after.length > 0 && before.join('|') !== after.join('|'),
     `${where} pressing Nearby changes the set of chips` +
     (before.join('|') === after.join('|') ? `, BUT both sides show: ${before.join(', ')}` : ` (${before.join(', ')} to ${after.join(', ')})`));
  const you = await pg.$('[data-side="you"]');
  if (you) { await you.click(); await pg.waitForTimeout(450); }
};

let fails = 0;
const ok = (c, m) => { console.log('    ' + (c ? 'pass  ' : 'FAIL  ') + m); if (!c) fails++; };

/* The whole observable state of a page as one string: every word a reader can
   read, plus the attributes that carry state without changing any words. Two of
   these either side of a press say whether the press did anything at all.
   It has to be this wide. A list of element classes missed the Ask part
   answering a question, because answering adds a line of text and changes no
   attribute anywhere, and reported four live controls as dead. */
const STATE = () => {
  const bits = [document.body.innerText];
  for (const el of document.querySelectorAll('[aria-pressed],[aria-expanded],[hidden],[class]')) {
    bits.push(el.className + '|' + el.getAttribute('aria-pressed') + '|'
      + el.getAttribute('aria-expanded') + '|' + (el.hidden ? 'h' : 'v'));
  }
  return bits.join('\n');
};

const widest = () => document.documentElement.scrollWidth;

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}`);

  /* ---------------------------------------------------------- the menu --- */
  console.log('\n  the menu, 390 by 844');
  {
    const ctx = await b.newContext({ viewport: VP, isMobile: true, hasTouch: true });
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    await pg.waitForTimeout(400);

    const btn = await pg.$('#menuT');
    ok(!!btn, 'there is a menu button on the phone');
    if (btn) {
      const before = await pg.evaluate(STATE);
      await btn.click();
      await pg.waitForTimeout(450);
      const open = await pg.evaluate(() => {
        const s = document.querySelector('#sheet');
        if (!s) return null;
        const r = s.getBoundingClientRect(); const cs = getComputedStyle(s);
        const links = [...s.querySelectorAll('a,button')].map(a => a.getBoundingClientRect().height);
        return { w: r.width, h: r.height, vis: cs.visibility !== 'hidden' && cs.opacity !== '0' && cs.display !== 'none',
                 links: links.length, small: links.filter(h => h < 44).length };
      });
      ok(!!open, 'the button opens a sheet');
      if (open) {
        ok(open.vis && open.h > 100, 'the sheet is really drawn (' + Math.round(open.w) + ' by ' + Math.round(open.h) + ')');
        ok(open.links >= 5, 'every nav destination is in it (' + open.links + ')');
        ok(open.small === 0, 'nothing in it is under 44px to press (' + open.small + ' under)');
      }
      ok((await pg.evaluate(STATE)) !== before, 'the page state changed when the menu opened');
      ok(await pg.evaluate(widest) <= VP.width + 1, 'the open menu does not widen the page');
      await pg.keyboard.press('Escape');
      await pg.waitForTimeout(400);
      const closed = await pg.evaluate(() => {
        const s = document.querySelector('#sheet');
        if (!s) return true; const cs = getComputedStyle(s);
        return cs.visibility === 'hidden' || cs.opacity === '0' || cs.display === 'none' || !s.getClientRects().length;
      });
      ok(closed, 'Escape closes it');
      const back = await pg.evaluate(() => document.activeElement && (document.activeElement.className || document.activeElement.tagName));
      ok(!!back, 'focus is somewhere after it closes (' + back + ')');
    }
    await ctx.close();
  }

  /* ------------------------------------------- the product page's parts --- */
  console.log('\n  every control on the product page, 390 by 844');
  {
    const ctx = await b.newContext({ viewport: VP, isMobile: true, hasTouch: true });
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'product.html', { waitUntil: 'networkidle' });
    await pg.waitForTimeout(900);

    /* Every control the page offers, found the same way a reader finds them:
       by being a button inside a stage. */
    const sel = '.stage button, [data-rows] button, .acts button, .sides button, .mi, .a4';
    const n = await pg.$$eval(sel, els => els.length);
    ok(n >= 10, 'the page has its controls (' + n + ' found)');

    /* Handles, taken once. Pressing a control can add and take away elements,
       so an index into a live NodeList points at a different button by the
       time the next press comes round, and past the end of it on the last. */
    const handles = await pg.$$(sel);
    let dead = [], offs = [], gone = 0, already = 0, folded = 0;
    for (const h of handles) {
      let label = '', skip = '';
      try {
        const info = await h.evaluate((el) => {
          el.scrollIntoView({ block: 'center' });
          const r = el.getBoundingClientRect();
          return {
            t: (el.textContent || el.className || '').trim(),
            /* Pressing the option that is already chosen is meant to do
               nothing, so it is not evidence of a dead control. */
            on: el.getAttribute('aria-pressed') === 'true',
            /* A control inside a panel the reader has not opened is not on
               the page yet. focus.js is what holds those to being unreachable
               by keyboard; here they are simply not pressed. */
            hid: r.width < 2 || r.height < 2 || !!el.closest('.det:not(.open)'),
          };
        });
        label = info.t.slice(0, 34);
        if (info.on) skip = 'already';
        else if (info.hid) skip = 'folded';
      } catch (e) { gone++; continue; }     /* no longer on the page after an earlier press */
      if (skip === 'already') { already++; continue; }
      if (skip === 'folded') { folded++; continue; }
      const before = await pg.evaluate(STATE);
      try { await h.evaluate((el) => el.click()); } catch (e) { gone++; continue; }
      await pg.waitForTimeout(240);
      const after = await pg.evaluate(STATE);
      if (after === before) dead.push('"' + label + '"');
      const w = await pg.evaluate(widest);
      if (w > VP.width + 1) offs.push('"' + label + '" -> ' + w + 'px');
    }
    ok(gone <= 2, 'at most a couple of controls are replaced by what they reveal (' + gone + ')');
    console.log('    note  ' + already + ' already chosen and ' + folded + ' inside a folded panel, not pressed');
    ok(dead.length === 0, 'every control changes something when pressed' + (dead.length ? ': DEAD ' + dead.join(', ') : ''));
    ok(offs.length === 0, 'no control makes the page scroll sideways' + (offs.length ? ': ' + offs.join(', ') : ''));

    await reviewToggle(pg, ok, '390px ');
    /* The named ones, by what they are supposed to say afterwards, each
       inside its own tab since v26. The sweep above presses every control
       on the page, tabs included, so whichever job it finished on is the
       one that is open: each of these opens its own rather than trusting
       that. The Costs stage was named here and is off the page now; what
       stands in its place is the Track record line, which is on it. */
    await pg.click('#tab-sales').catch(() => {});
    await pg.waitForTimeout(350);
    await pg.click('#mnOk').catch(() => {});
    await pg.waitForTimeout(350);
    await pg.click('#tab-works').catch(() => {});
    await pg.waitForTimeout(350);
    await pg.click('#a4 .a4:nth-of-type(3)').catch(() => {});
    await pg.waitForTimeout(350);
    const say = await pg.evaluate(() => {
      const t = (id) => { const e = document.getElementById(id); return e ? (e.textContent || '').trim() : null; };
      return { record: t('a4ex'), menu: t('mnMsg') };
    });
    ok(!!say.record && say.record.length > 8, 'the track record line answers the press: "' + (say.record || '').slice(0, 40) + '"');
    ok(!!say.menu && say.menu.length > 8, 'the menu line answers the press: "' + (say.menu || '') + '"');
    await ctx.close();
  }

  /* ------------------------------------------------- with reduced motion --- */
  console.log('\n  reduced motion, 390 by 844');
  {
    const ctx = await b.newContext({ viewport: VP, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const pg = await ctx.newPage();
    for (const page of ['index.html', 'product.html', 'restaurants.html']) {
      await pg.goto(BASE + page, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(900);
      const r = await pg.evaluate(() => {
        const hidden = [], moved = [], still = [];
        for (const el of document.querySelectorAll('body *')) {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]')) continue;
          const text = (el.textContent || '').trim();
          if (text && el.children.length === 0) {
            if (+cs.opacity === 0) hidden.push(el.className || el.tagName);
            const m = cs.transform;
            if (m && m !== 'none' && !/matrix\(1, 0, 0, 1, 0, 0\)/.test(m) && /matrix/.test(m)) {
              const p = m.match(/-?[\d.]+/g).map(Number);
              if (Math.abs(p[4]) > 2 || Math.abs(p[5]) > 2 || Math.abs(p[0] - 1) > .05) moved.push((el.className || el.tagName) + ' ' + m);
            }
          }
          if (cs.animationName !== 'none' && cs.animationPlayState === 'running' && cs.animationIterationCount === 'infinite') still.push(el.className || el.tagName);
        }
        return { hidden: hidden.slice(0, 6), moved: moved.slice(0, 6), still: still.slice(0, 6) };
      });
      ok(r.hidden.length === 0, page + ': nothing with words is left at opacity 0' + (r.hidden.length ? ': ' + r.hidden.join(', ') : ''));
      ok(r.moved.length === 0, page + ': nothing with words is left mid animation' + (r.moved.length ? ': ' + r.moved.join(', ') : ''));
      ok(r.still.length === 0, page + ': nothing is still looping' + (r.still.length ? ': ' + r.still.join(', ') : ''));
    }
    await ctx.close();
  }

  await b.close();
  console.log('');
  if (fails) console.log('  ' + fails + ' THING(S) WRONG WITH THE PHONE');
  else console.log('  the phone does everything it should');
  process.exit(fails ? 1 : 0);
})();
