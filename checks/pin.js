/* What is pinned to the top of the window, as a reader meets it.

   1. Never two pinned bars at once.
   2. A pinned bar is FLUSH to the top edge, plus the safe area inset on
      a phone. A bar that pins with a gap above it shows a stripe of the
      page sliding past over the top of it.

   The second rule is why this was rewritten. It used to read the bar's
   own getBoundingClientRect().top, and for the header that is always 0:
   the header is a fixed box that starts at the top edge and pushes its
   glass down with padding. With the staging banner present that padding
   was 54px and the painted strip began 40px down, so the bar a reader
   sees floated about a hundred pixels below the top with the page
   sliding past above it, and the check called it flush.

   So it measures the PAINTED top: the highest edge of anything that
   actually draws, the bar's own background and its ::before and
   ::after, whichever of them is visible. That is the edge a reader
   sees.

   It runs at five scroll positions on every page, in both themes, at
   390 and 1440, and against both builds: the staging one with the
   banner and the production shaped one without it. The banner may
   scroll away with the page; it may never push a pinned bar down.

       node checks/pin.js
       ENGINE=webkit BASE=.../ node checks/pin.js                 */
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = (process.env.PAGES || 'index.html,product.html,honesty.html,pricing.html,pilot.html,faq.html').split(',');
const THEMES = (process.env.PIN_THEMES || 'dark,light').split(',');

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

/* Runs in the page. Everything pinned near the top, with the edge that
   is actually painted rather than the edge of the box. */
const LOOK = () => {
  const paints = (cs) => {
    if (cs.content === 'none') return false;
    if (+cs.opacity === 0 || cs.visibility === 'hidden' || cs.display === 'none') return false;
    if (cs.backgroundImage && cs.backgroundImage !== 'none') return true;
    const m = (cs.backgroundColor || '').match(/rgba?\(([^)]+)\)/);
    if (m) { const p = m[1].split(',').map(Number); if (p.length < 4 || p[3] > 0.02) return true; }
    return parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0;
  };
  /* A pseudo element's own top edge, in page coordinates. For the
     absolutely positioned ones used here getComputedStyle gives used
     pixel values, so this is measured and not guessed. */
  const pseudoTop = (el, which) => {
    const cs = getComputedStyle(el, which);
    if (!paints(cs)) return null;
    if (cs.position !== 'absolute' && cs.position !== 'fixed') return null;
    const t = parseFloat(cs.top);
    if (!isFinite(t)) return null;
    const base = el.getBoundingClientRect();
    return base.top + t;
  };
  const out = [];
  for (const el of document.querySelectorAll('header, .hdr, .chwrap, [data-pinned]')) {
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
    const r = el.getBoundingClientRect();
    if (r.bottom < 0) continue;                        // scrolled past
    if (r.height < 8) continue;                        // not a bar
    /* Is it actually pinned yet? A fixed bar always is. A sticky one is
       only pinned once the page has carried it up to the offset it
       sticks at; before that it is an ordinary thing in the flow that
       happens to be near the top, and asking it to be flush is asking
       the wrong question. The first version of this used "within 160px
       of the top", and so called the product page's chapter strip a
       floating pinned bar while it was still 127px down the page on its
       way up. */
    const stickAt = parseFloat(cs.top) || 0;
    const pinned = cs.position === 'fixed' ? true : r.top <= stickAt + 1;
    if (!pinned) continue;
    const edges = [];
    if (paints(cs)) edges.push(r.top);
    for (const w of ['::before', '::after']) { const t = pseudoTop(el, w); if (t !== null) edges.push(t); }
    /* Nothing of this element paints at all, so a reader sees no bar
       here and there is nothing to be flush with. */
    if (!edges.length) continue;
    out.push({ name: (el.className || el.tagName).toString().split(' ')[0],
               boxTop: Math.round(r.top), paintedTop: Math.round(Math.min(...edges)) });
  }
  return out;
};

(async () => {
  const b = await launch();
  console.log(`\n  engine: ${ENGINE}   base: ${BASE}`);
  for (const theme of THEMES) {
    for (const [w, h, phone] of [[390, 844, true], [1440, 900, false]]) {
      console.log(`\n  ${theme.toUpperCase()}, ${w} BY ${h}`);
      const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone });
      await ctx.addInitScript(`try { localStorage.setItem('alfredo-theme', '${theme}'); } catch (e) {}`);
      const pg = await ctx.newPage();
      for (const p of PAGES) {
        await pg.goto(BASE + p, { waitUntil: 'networkidle' });
        await pg.waitForTimeout(350);
        /* The chapter strip says which part the reader is in. At the top of
           the page that is the first part, and it was saying Ask, which is
           the last one: the observer's first batch arrives before the page
           has its heights, every part reports as intersecting at once, and
           whichever entry came last won. A reader landing on the page was
           told they were at the end of it. */
        const strip = await pg.evaluate(() => {
          const nav = document.getElementById('chnav');
          if (!nav) return null;
          const first = document.querySelector('.ch');
          const live = nav.querySelector('a[aria-current="true"]');
          return { want: first ? '#' + first.id : null,
                   got: live ? live.getAttribute('href') : '(nothing)',
                   name: live ? live.textContent.trim() : '(nothing)' };
        });
        if (strip && strip.want) {
          ok(strip.got === strip.want,
             `${p.padEnd(13)} ${w}px ${theme.padEnd(5)} the strip points at the first part at the top of the page` +
             (strip.got === strip.want ? ` (${strip.name})` : `, BUT it points at ${strip.name}`));
        }
        const inset = await pg.evaluate(() => {
          const d = document.createElement('div');
          d.style.cssText = 'position:fixed;top:env(safe-area-inset-top,0px)';
          document.body.appendChild(d);
          const v = d.getBoundingClientRect().top; d.remove(); return v;
        });
        const two = [], floating = [];
        /* Five positions, not one: a bar can be flush at one depth and
           not at the next, which is exactly what the banner did. */
        const height = await pg.evaluate(() => document.body.scrollHeight);
        const stops = [300, 700, 1200, Math.round(height * 0.5), Math.max(300, height - h - 10)];
        for (const y of stops) {
          /* Jump, do not glide. The site scrolls smoothly, and a check
             that reads the page part way through a glide measures a bar
             that is still on its way: in WebKit that reported a header
             27px down which was simply mid flight. Wait for the scroll
             to stop moving before reading anything. */
          await pg.evaluate((d) => {
            document.documentElement.style.scrollBehavior = 'auto';
            scrollTo(0, d);
          }, y);
          /* And make sure it went. A scroll that does not take leaves
             the page at the top with its header floating by design,
             and measuring that reports a floating pinned bar which is
             really a bar that was never asked to pin. It happened on
             one page per run in WebKit, a different page each time.
             So: ask, check where we landed, ask again if we are not
             there, and only then measure. */
          let landed = 0;
          for (let tries = 0; tries < 5; tries++) {
            await pg.waitForTimeout(120);
            landed = await pg.evaluate(() => Math.round(scrollY));
            if (Math.abs(landed - y) <= 2) break;
            await pg.evaluate((d) => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, d); }, y);
          }
          const reach = await pg.evaluate(() => Math.round(document.body.scrollHeight - innerHeight));
          if (Math.abs(landed - y) > 2 && landed < reach - 2) {
            ok(false, `${p.padEnd(13)} would not scroll to ${y}px (stopped at ${landed}, the page allows ${reach})`);
            continue;
          }
          /* Wait for the bar to stop moving rather than for a fixed
             number of milliseconds. The header crossfades its glass
             over 250ms when it pins, and a flat 420ms sleep was enough
             on an idle machine and not enough with six browsers
             running: the check read the floating pill mid change and
             called a header that was about to be flush a header that
             was not. Two readings that agree is the thing it is
             actually waiting for. */
          let bars = await pg.evaluate(LOOK);
          for (let n = 0; n < 20; n++) {
            await pg.waitForTimeout(120);
            const again = await pg.evaluate(LOOK);
            if (JSON.stringify(again) === JSON.stringify(bars)) break;
            bars = again;
          }
          if (bars.length > 1) two.push(`${y}px: ` + bars.map((x) => `.${x.name}`).join(' and '));
          bars.filter((x) => x.paintedTop > inset + 1)
              .forEach((x) => floating.push(`${y}px: .${x.name} painted ${x.paintedTop}px down (box says ${x.boxTop})`));
        }
        ok(two.length === 0, `${p.padEnd(13)} never two pinned bars${two.length ? ': ' + two.slice(0, 2).join(' | ') : ''}`);
        ok(floating.length === 0,
           `${p.padEnd(13)} flush to the top edge at ${stops.length} depths${floating.length ? ', BUT ' + floating.slice(0, 3).join(' | ') : ''}`);
      }
      await ctx.close();
    }
  }
  await b.close();
  console.log(bad ? `\n  ${bad} PINNED BAR PROBLEM(S)` : '\n  one bar at a time, always flush to the top edge');
  process.exit(bad ? 1 : 0);
})();
