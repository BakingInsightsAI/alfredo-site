/* Every chart that fills is actually drawn.

   motion.js knew the Around you chart's bars by name: it holds them in
   its list of allowed arrivals, with a duration and an easing. The
   chart still drew nothing. Every bar sat at scaleY(0) and zero height,
   at 1440 and at 390, in both themes, whether you scrolled to the part
   or landed on #around, because the stage that holds them was never
   given data-fill and so the observer in v15.js never put is-seen on
   it. A declared animation is not a drawn chart. motion.js reads the
   stylesheet; nothing read the page.

   This check reads the page. For each chart it scrolls the part into
   view, waits for the bars to settle, and measures what is on screen.
   A bar that fills must end up bigger than 20px. It runs it three ways,
   because a chart that only draws under one of them is still a chart
   that does not draw:

     motion      the bars grow when the part comes into view
     reduced     the bars are already at full size, no growing
     no script   the bars are at full size, because nothing can add a
                 class to make them appear

   The last two are the ones that fail silently in the wild: there is no
   console error, no missing file, just an empty box where a chart was.

       node checks/charts.js
       ENGINE=webkit BASE=.../ node checks/charts.js              */
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const WIDTHS = (process.env.WIDTHS || '390,1440').split(',').map(Number);
const FLOOR = 20;

/* page, the part to bring into view, the bars, and which way they grow. */
/* page, the part to bring into view, the bars, which way they grow, and
   the tab to open first where the chart is inside one. Since v26 #around
   is a zero height alias span rather than the section, and the stage it
   named is in the first pane: #areaStage is the frame itself and is what
   these have to read. */
const CHARTS = [
  { page: 'product.html', part: '#areaStage', hash: '#around', bars: '#areaStage .area .a', axis: 'height', name: 'Around you, the area behind' },
  { page: 'product.html', part: '#areaStage', hash: '#around', bars: '#areaStage .area .y', axis: 'height', name: 'Around you, your own hours' },
  { page: 'product.html', part: '.trk', hash: '', bars: '.trk i', axis: 'width', name: 'the track bars', tab: 'tab-margins' },
];

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

/* The biggest bar on screen, read twice the same before it is believed.
   A bar mid transition reads small and would pass or fail by luck. */
async function settled(pg, sel, axis) {
  let last = -1;
  for (let i = 0; i < 40; i++) {
    const now = await pg.evaluate(([s, a]) => {
      const bars = [...document.querySelectorAll(s)];
      if (!bars.length) return -2;
      return Math.max(...bars.map((e) => e.getBoundingClientRect()[a]));
    }, [sel, axis]);
    if (now === -2) return { missing: true, px: 0 };
    if (Math.abs(now - last) < 0.5 && i > 1) return { missing: false, px: now };
    last = now;
    await pg.waitForTimeout(120);
  }
  return { missing: false, px: last };
}

async function measure(b, c, w, mode) {
  const ctx = await b.newContext({
    viewport: { width: w, height: 900 },
    isMobile: w < 700, hasTouch: w < 700,
    reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference',
    javaScriptEnabled: mode !== 'no script',
  });
  const pg = await ctx.newPage();
  /* With motion on, land on the hash as a reader would; the bars must
     grow from there too, not only when scrolled past. */
  await pg.goto(BASE + c.page + (mode === 'motion' ? c.hash : ''), { waitUntil: 'load' });
  await pg.waitForTimeout(500);
  /* A chart inside a tab has to be opened first. With no script there is
     nothing to press and nothing to open: every pane is shown, which is
     what the stylesheet does when the bootstrap never ran. */
  if (c.tab && mode !== 'no script') {
    await pg.click('#' + c.tab).catch(() => {});
    await pg.waitForTimeout(400);
  }
  const found = await pg.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return false;
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    return true;
  }, c.part);
  if (!found) { await ctx.close(); return { gone: true }; }
  await pg.waitForTimeout(300);
  const r = await settled(pg, c.bars, c.axis);
  await ctx.close();
  return r;
}

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}   base: ${BASE}`);
  for (const w of WIDTHS) {
    console.log(`\n  ${w}px`);
    for (const c of CHARTS) {
      for (const mode of ['motion', 'reduced', 'no script']) {
        const r = await measure(b, c, w, mode);
        if (r.gone) { ok(false, `${c.name}: the part ${c.part} is not on ${c.page}`); continue; }
        if (r.missing) { ok(false, `${c.name}: no bar matches ${c.bars}`); continue; }
        ok(r.px > FLOOR,
           `${c.name}, ${mode}: the biggest bar is ${r.px.toFixed(1)}px ${c.axis === 'height' ? 'tall' : 'wide'}` +
           (r.px > FLOOR ? '' : `, which is not a drawn chart (it must clear ${FLOOR}px)`));
      }
    }
  }
  await b.close();
  console.log(bad ? `\n  ${bad} failed\n` : '\n  all drawn\n');
  process.exit(bad ? 1 : 0);
})();
