/* One container, one left edge.

   Some sections ran the full width of the container and others were a
   narrow column centred inside it, so the left edge moved as you
   scrolled: the FAQ list, Getting started, Request a demo, Built with
   the people and Still have a question all started further in than the
   section above them. A reader reads down an edge. When the edge moves,
   the page stops looking composed and starts looking assembled.

   Narrow content is allowed, and wanted: a form, a list of questions, a
   reading column. It aligns to the same left edge and takes 7 or 8 of
   12 columns, and the columns it does not use carry something. What is
   not allowed is a narrow column floating in the middle.

   For every section on every page, at 1440, 1024 and 390: the leftmost
   thing drawn in it starts on the container's left edge, within a few
   pixels. A section whose content is deliberately centred says so with
   a class this check knows (.endcta, .close, .staging-bar).

       node checks/grid.js
       ENGINE=webkit BASE=.../ node checks/grid.js               */
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = (process.env.PAGES || 'index.html,product.html,honesty.html,pricing.html,pilot.html,faq.html').split(',');
const SLACK = 4;

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

const READ = (slack) => {
  /* Where the container's left edge is on this page. */
  const wraps = [...document.querySelectorAll('.wrap')].filter((w) => w.getBoundingClientRect().width > 0);
  if (!wraps.length) return { none: true };
  const edge = Math.min(...wraps.map((w) => w.getBoundingClientRect().left));
  const CENTRED = '.endcta, .close, .staging-bar, .foot-foot';
  const out = [];
  for (const sec of document.querySelectorAll('main > section, main > div > section, main > div')) {
    if (sec.matches(CENTRED) || sec.closest(CENTRED)) continue;
    const r = sec.getBoundingClientRect();
    if (r.width < 50 || r.height < 20) continue;
    /* The leftmost BOX in the section, not the leftmost letter. A card
       that starts on the edge and insets its own text by its padding is
       doing what a card does; a column that starts 190px in is not. */
    let left = 1e9, who = '';
    for (const el of sec.querySelectorAll('*')) {
      if (el.closest('.sr-only')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      if (cs.position === 'absolute' || cs.position === 'fixed') continue;
      if (cs.textAlign === 'center') continue;
      const q = el.getBoundingClientRect();
      if (q.width < 8 || q.height < 8) continue;
      if (q.left < left) { left = q.left; who = el.className || el.tagName; }
    }
    if (left > 1e8) continue;
    out.push({ id: sec.id || sec.className.split(' ')[0] || sec.tagName, off: Math.round(left - edge), who });
  }
  return { edge: Math.round(edge), bad: out.filter((o) => o.off > slack) };
};

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}`);
  for (const w of [1440, 1024, 390]) {
    console.log(`\n  ${w}px`);
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 700, hasTouch: w < 700 });
    const pg = await ctx.newPage();
    for (const p of PAGES) {
      await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(450);
      const r = await pg.evaluate(READ, SLACK);
      if (r.none) { ok(false, `${p.padEnd(13)} has no container`); continue; }
      ok(r.bad.length === 0,
         `${p.padEnd(13)} every section starts on the container's left edge (${r.edge}px)` +
         (r.bad.length ? `, BUT ${r.bad.length} do not: ` + r.bad.slice(0, 3).map((o) => `${o.id} is ${o.off}px in (${o.who})`).join('; ') : ''));
    }
    await ctx.close();
  }
  await b.close();
  console.log(bad ? `\n  ${bad} SECTION(S) OFF THE EDGE\n` : '\n  one container, one left edge\n');
  process.exit(bad ? 1 : 0);
})();
