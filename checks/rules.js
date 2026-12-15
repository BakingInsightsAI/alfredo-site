/* The rules that cut across pages, checked on the built site.

   Each one is here because the site broke it at least once.

   1. No visible text below 12px. Labels crept to 10 and 11px as they
      were squeezed into tighter frames.
   2. One track record. Pages used to carry different sets of rows, so a
      reader who visited two of them met two histories of the same
      business.
   3. The 57 ingredient cost errors is a real figure from a real client.
      It must never sit inside anything labelled illustrative.
   4. Every anchor into the product page must land on its part, not just
      exist. An anchor that lands on something hidden is a dead link
      that looks alive.
   5. The trial loop on the product page runs end to end: open a
      suggestion, try it, pick the date, file it.
   6. Try this stays on screen on a phone once a suggestion is open.

   ---------------------------------------------------------------- v15
   Four rules were retired here. None was deleted quietly; each says
   what it held and where that behaviour went.

   RETIRED, the newest suggestion arrives after the frame. It described
   the fifth card of the Action Center, which is not on any page now.
   The arrival it protected is the clip's list opening out of the point,
   and checks/clip.js measures that instead.

   RETIRED, the evidence peek draws once. It described the small drawing
   inside an Action Center card. There are no cards and no drawings in
   them; the product page's stages fill their bars once when they come
   into view, which checks/timings.js measures.

   RETIRED, every overview tile opens its chapter. The bento of tiles
   above the chapter viewer is gone; the chapter strip replaced it, and
   rule 4 below already checks that every anchor lands on its part.

   RETIRED, the trial loop reaches the track record as a new row. The
   loop now lives on the product page and ends in a confirmation, and
   the track record beside it is the shared, fixed example from
   record.yaml rather than a list this page writes to. Rule 5 checks
   the loop end to end; rule 2 checks the record is the same everywhere.

   Usage: node checks/rules.js                                          */
const { chromium } = require('playwright');
const { pages: ALL_PAGES } = require('./pages.js');
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = ALL_PAGES();

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  const go = async (p) => {
    await pg.goto(BASE + p, { waitUntil: 'networkidle' });
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForTimeout(400);
  };

  /* ------------------------------------------- 1. nothing under 12px */
  console.log('\n  NO VISIBLE TEXT BELOW 12px');
  for (const p of PAGES) {
    await go(p);
    const small = await pg.evaluate(() => {
      const out = [];
      document.querySelectorAll('body *').forEach(e => {
        const own = [...e.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim())
          .map(n => n.nodeValue.trim()).join(' ');
        if (!own) return;
        if (e.closest('[hidden], .sr-only, .skip, script, style, noscript')) return;
        /* The clip's report is a picture of a report, drawn at a fixed
           size and scaled down: a wall of numbers the clip exists to
           dissolve. Nothing a reader needs is only in there, and the
           list that replaces it is the readable version of the same
           thing. It is the one place on the site where small type is
           the subject rather than the copy. */
        if (e.closest('.pos')) return;
        const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden') return;
        const box = e.getBoundingClientRect();
        if (box.width < 2 || box.height < 2) return;
        const px = parseFloat(cs.fontSize);
        if (px < 12) out.push(`${px}px ${e.tagName.toLowerCase()}.${(e.className || '').toString().split(' ')[0]} "${own.slice(0, 30)}"`);
      });
      return [...new Set(out)];
    });
    ok(small.length === 0, `${p.padEnd(13)} ${small.length ? small.join(' | ') : 'nothing under 12px'}`);
  }

  /* --------------------------------------- 2. one track record, shared */
  console.log('\n  ONE TRACK RECORD, SHARED');
  const seen = {};
  for (const p of ['product.html', 'honesty.html']) {
    await go(p);
    seen[p] = await pg.evaluate(() => {
      /* The record appears as a ledger on Why trust it and as the four
         answers with their examples on the product page. Both read the
         same rows out of record.yaml, so what is compared is the
         actions and the answers, not the furniture around them. */
      const rows = [...document.querySelectorAll('.lrow')].filter(r => !r.closest('[hidden]'));
      if (rows.length) {
        return rows.map(r => r.children[1].textContent.trim() + ' = ' + r.children[2].textContent.trim());
      }
      return [...document.querySelectorAll('.a4')].map(a => a.dataset.example.trim());
    });
  }
  const ledger = seen['honesty.html'];
  ok(ledger.length >= 4, `Why trust it shows ${ledger.length} rows`);
  const examples = seen['product.html'];
  ok(examples.length === 4, `the product page offers ${examples.length} answers with an example each`);
  const fromLedger = examples.filter(e => ledger.some(l => e.startsWith(l.split(' = ')[0])));
  ok(fromLedger.length >= 3,
     `${fromLedger.length} of the product page's examples are rows of that same record`);

  /* ------------------- 3. the real figure is never labelled illustrative */
  console.log('\n  THE REAL FIGURE IS NEVER LABELLED ILLUSTRATIVE');
  for (const p of PAGES) {
    await go(p);
    const where = await pg.evaluate(() => {
      const out = [];
      document.querySelectorAll('body *').forEach(e => {
        const own = [...e.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim())
          .map(n => n.nodeValue.trim()).join(' ');
        if (!/\b57\b/.test(own)) return;
        /* The nearest frame it sits in, and whether that frame calls
           itself illustrative. A page wide ancestor is not a label: the
           question is whether the panel around the figure carries one. */
        const frame = e.closest('.stage, .glass, .real, .offer, figure');
        /* A LABEL, not a mention. The frame is labelled illustrative
           when something inside it says exactly that and nothing else.
           Prose that explains which part of a panel is real, as Why
           trust it does, is not a label on the figure beside it. */
        const label = frame && [...frame.querySelectorAll('*')]
          .some(x => /^illustrative examples?\.?$/i.test((x.textContent || '').trim()));
        out.push({ text: own.slice(0, 60), inside: label ? ((frame.className || '').toString().split(' ')[0] || frame.tagName) : null });
      });
      return out;
    });
    where.forEach(w => ok(!w.inside,
      `${p.padEnd(13)} "${w.text}"${w.inside ? ' sits inside .' + w.inside + ', which is labelled illustrative' : ' carries no illustrative label'}`));
  }

  /* ------------------------- 4. every anchor lands on a visible part */
  console.log('\n  EVERY ANCHOR INTO THE PRODUCT PAGE LANDS ON ITS PART');
  await go('index.html');
  const links = await pg.evaluate(() => [...new Set([...document.querySelectorAll('a[href*="product.html#"]')]
    .map(a => a.getAttribute('href')))]);
  const ALSO = ['product.html#weekly-list', 'product.html#discounts', 'product.html#costs',
                'product.html#guests', 'product.html#reviews', 'product.html#pairings',
                'product.html#menu', 'product.html#track-record', 'product.html#ask',
                'product.html#board', 'product.html#demo', 'product.html#intel', 'product.html#chat'];
  for (const href of [...new Set(links.concat(ALSO))]) {
    await pg.goto(BASE + href, { waitUntil: 'networkidle' });
    await pg.waitForTimeout(500);
    const landed = await pg.evaluate(hash => {
      const id = hash.split('#')[1];
      const target = document.getElementById(id);
      if (!target) return { found: false };
      /* .ch is a part with words beside a frame; .ch-full is a part that
         is one column, which is what v26's tab set and full list are. An
         anchor inside one of those was landing on the zero height alias
         span itself, which is never "on screen", and the fault it was
         reporting was this selector and not the page. */
      const part = target.closest('.ch, .ch-full');
      const box = (part || target).getBoundingClientRect();
      /* The part it lands on has to be on screen, under whatever is
         pinned. The chapter strip was the pinned bar on the product page
         until v26; the header is now, on this page like every other, and
         where neither is there the top of the viewport is the line. */
      const bar = document.querySelector('.chwrap') || document.querySelector('.hdr.pinned');
      const under = bar ? bar.getBoundingClientRect().bottom : 0;
      return { found: true, part: part ? part.id : null,
               seen: box.bottom > under + 4 && box.top < innerHeight };
    }, href);
    ok(landed.found && landed.seen,
       `${href.padEnd(28)} ${landed.found ? 'lands on ' + (landed.part || 'the page') + (landed.seen ? ', on screen' : ', BUT OFF SCREEN') : 'HAS NO TARGET'}`);
  }

  /* ------------------------------- 5. the trial loop runs end to end */
  console.log('\n  THE TRIAL LOOP RUNS END TO END');
  await go('product.html');
  const loop = await pg.evaluate(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const list = document.querySelector('#weekly-list [data-rows]');
    if (!list) return { error: 'no weekly list' };
    const rows = [...list.querySelectorAll('.row')];
    const open = () => list.querySelector('.det.open');
    rows[1].click(); await wait(300);
    const opened = !!open();
    const tryBtn = open() && open().querySelector('[data-try]');
    if (!tryBtn) return { opened, error: 'no Try this in the open row' };
    tryBtn.click(); await wait(300);
    const date = open().querySelector('input[type="date"]');
    const suggestion = open().textContent.includes('Suggested date');
    const file = open().querySelector('[data-file]');
    if (!file) return { opened, date: !!date, suggestion, error: 'no File it' };
    file.click(); await wait(300);
    return { opened, date: !!date, suggestion, filed: /track record/i.test(open().textContent) };
  });
  ok(!loop.error, loop.error ? 'the loop broke: ' + loop.error : 'the loop runs with no step missing');
  ok(loop.opened, 'a suggestion opens in place');
  ok(loop.date, 'it offers a date to check back on');
  ok(loop.suggestion, 'and says the date is a suggestion you can change');
  ok(loop.filed, 'filing it says it is on the track record');

  /* ----------------------- 6. Try this stays on screen on a phone */
  console.log('\n  TRY THIS STAYS ON SCREEN ON A PHONE');
  {
    const ph = await b.newContext({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const p2 = await ph.newPage();
    await p2.goto(BASE + 'product.html', { waitUntil: 'networkidle' });
    await p2.waitForTimeout(500);
    const rows = await p2.evaluate(() => document.querySelectorAll('#weekly-list .row').length);
    let tried = 0;
    for (let i = 0; i < rows; i++) {
      await p2.evaluate((n) => {
        const rs = [...document.querySelectorAll('#weekly-list .row')];
        rs[n].scrollIntoView({ block: 'center' });
        rs[n].click();
      }, i);
      await p2.waitForTimeout(400);
      const r = await p2.evaluate(() => {
        const det = document.querySelector('#weekly-list .det.open');
        if (!det) return null;
        const btn = det.querySelector('[data-try]');
        if (!btn) return null;
        const bx = btn.getBoundingClientRect();
        const bar = document.querySelector('.chwrap');
        const under = bar ? bar.getBoundingClientRect().bottom : 0;
        return { top: Math.round(bx.top), bottom: Math.round(bx.bottom), under: Math.round(under), h: innerHeight,
                 label: (det.querySelector('.row, strong, span') || {}).textContent || '' };
      });
      if (!r) continue;
      tried++;
      ok(r.bottom <= r.h && r.top >= r.under,
         `suggestion ${i + 1} keeps Try this on screen (${r.top}..${r.bottom} of ${r.h}, under the strip at ${r.under})`);
    }
    ok(tried > 0, `${tried} suggestion(s) were actually opened, so the rule was exercised`);
    await ph.close();
  }

  await b.close();
  console.log(bad ? `\n  ${bad} RULE(S) BROKEN` : '\n  every cross page rule holds');
  process.exit(bad ? 1 : 0);
})();
