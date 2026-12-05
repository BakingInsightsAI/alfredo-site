/* Focus states, tested the way a person meets them: by pressing Tab.
   Programmatic .focus() does not reliably match :focus-visible, and it
   also reaches controls that are display:none or visually hidden, so the
   first version of this check reported nine faults that were all its own.

   For each stop in the real tab order: is there a visible ring on the
   focused element, or on the element the stylesheet draws it for. A
   visually hidden control is drawn for by something near it, and which
   one depends on how the markup is written: the sibling it labels
   (<input><span>), or the label wrapped around it
   (<label><input><span></label>). Both count, because a reader sees a
   ring either way, and the first version of this looked only at the
   sibling and so called a real amber ring on a wrapping label a
   fault. */
const { chromium } = require('playwright');
const EXE = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const PAGES = ['index.html', 'product.html', 'honesty.html', 'pricing.html', 'pilot.html', 'faq.html'];

(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });
  let stops = 0, bad = 0;
  for (const W of [1440, 390]) {
    const ctx = await b.newContext({ viewport: { width: W, height: 900 }, isMobile: W < 900, hasTouch: W < 900 });
    const pg = await ctx.newPage();
    for (const p of PAGES) {
      await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      await pg.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.body.focus(); });
      const misses = [];
      /* Stop when the tab order comes back round. The first version of
         this compared stops by a string built from tag, class and text,
         and four form fields with no class and no text of their own all
         made the same string: three of them were counted as the same
         stop and the walk ended at the fourth, so the rest of the page
         was never pressed at all. The browser can tell elements apart,
         so let it: mark each one as it is reached. */
      await pg.evaluate(() => {
        document.querySelectorAll('[data-tabseen]').forEach(e => e.removeAttribute('data-tabseen'));
      });
      for (let i = 0; i < 90; i++) {
        await pg.keyboard.press('Tab');
        const r = await pg.evaluate(() => {
          const e = document.activeElement;
          if (!e || e === document.body) return null;
          if (e.hasAttribute('data-tabseen')) return { seen: true };
          e.setAttribute('data-tabseen', '');
          const ring = el => {
            const cs = getComputedStyle(el);
            const ow = parseFloat(cs.outlineWidth) || 0;
            return (cs.outlineStyle !== 'none' && ow >= 1.5) || (cs.boxShadow && cs.boxShadow !== 'none');
          };
          /* The stylesheet may draw the ring on a sibling the control
             labels, or on a label wrapped around it. Look at both, and
             no further: a ring on some distant ancestor is a background,
             not a focus cue. */
          const partner = e.nextElementSibling;
          const wrapper = e.parentElement && e.parentElement.closest('label');
          const cs = getComputedStyle(e);
          const hiddenControl = parseFloat(cs.opacity) === 0 || cs.clip === 'rect(0px, 0px, 0px, 0px)';
          const ok = ring(e) || (partner && ring(partner)) || (wrapper && ring(wrapper));
          const id = (e.tagName + (e.type ? '[' + e.type + (e.name ? ' ' + e.name : '') + ']' : '')
                      + '.' + ((e.className || '').toString().split(' ')[0] || '')
                      + ':' + (e.textContent || '').trim().slice(0, 18));
          return { id, ok, hiddenControl, tag: e.tagName,
                   outline: cs.outlineWidth + ' ' + cs.outlineStyle,
                   partnerOutline: partner ? getComputedStyle(partner).outlineWidth + ' ' + getComputedStyle(partner).outlineStyle : 'none',
                   wrapperOutline: wrapper ? getComputedStyle(wrapper).outlineWidth + ' ' + getComputedStyle(wrapper).outlineStyle : 'none' };
        });
        if (!r) break;
        if (r.seen) break;                    // wrapped around
        stops++;
        if (!r.ok) { misses.push(r); bad++; }
      }
      if (misses.length) {
        console.log(`    ${W}px ${p}: ${misses.length} tab stop(s) with no visible ring`);
        misses.slice(0, 4).forEach(m => console.log(`      ${m.id}  self[${m.outline}] sibling[${m.partnerOutline}] label[${m.wrapperOutline}]`));
      }
    }
    await ctx.close();
  }
  console.log(`  ${stops} real tab stops checked at 1440 and 390, ${bad} without a visible focus ring`);
  await b.close();
  /* This check used to print its findings and exit 0, so a control with
     no ring was a line in the log that nothing acted on. It gates now. */
  if (!stops) { console.log('\n  NO TAB STOPS WERE REACHED AT ALL'); process.exit(1); }
  console.log(bad ? `\n  ${bad} CONTROL(S) CAN BE TABBED TO WITH NOTHING TO SEE`
                  : '\n  every control that can be tabbed to shows where the focus is');
  process.exit(bad ? 1 : 0);
})();
