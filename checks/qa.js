/* The Section 9 battery, run against a local copy of what is committed.
   Everything here is measured in a browser: nothing is asserted from the
   source. The homepage is the one on the new design, so it gets the whole
   battery; the other four are still on the previous design and are checked
   for the things that are site wide. */
const { chromium } = require('playwright');
const CONTENT = require('path').join(__dirname, '..', 'astro', 'src', 'lib', 'content.json');
const DATA = JSON.parse(require('fs').readFileSync(CONTENT, 'utf8')).data;
const NAV_CTA = (DATA.site.next && DATA.site.next.nav_cta_label) || DATA.site.nav_cta.label;
// the same opt in switch the repo checks use, defined once
const { stubBeacon } = require('./stub-beacon.js');
const { pages: ALL_PAGES } = require('./pages.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const EXE = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';

const ALL = ALL_PAGES();
const WIDTHS = [360, 390, 768, 1024, 1440];
let fails = 0;
const ok = (c, m) => { console.log('    ' + (c ? 'pass  ' : 'FAIL  ') + m); if (!c) fails++; };

const CONTRAST = `window.__sweep = function () {
  const parse = c => { const n = (c.match(/[\\d.]+/g) || [0,0,0]).map(Number);
    return { r: n[0], g: n[1], b: n[2], a: n.length > 3 ? n[3] : 1 }; };
  const clear = c => !c || c === 'transparent' || /^rgba\\([^)]*,\\s*0\\)$/.test(c);
  const over = (f, b) => ({ r: f.r*f.a + b.r*(1-f.a), g: f.g*f.a + b.g*(1-f.a), b: f.b*f.a + b.b*(1-f.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v/12.92 : Math.pow((v+.055)/1.055, 2.4); };
    return .2126*f(c.r) + .7152*f(c.g) + .0722*f(c.b); };
  window.__unreadable = false;
  const bgOf = el => { const st = []; let unreadable = false;
    for (let p = el; p; p = p.parentElement) { const cs = getComputedStyle(p);
      if (!clear(cs.backgroundColor)) st.push(parse(cs.backgroundColor));
      const im = cs.backgroundImage;
      if (im && im !== 'none') { const m = [...im.matchAll(/rgba?\\([^)]+\\)/g)].map(x => parse(x[0]));
        /* Only opaque stops can stand in for the ground. transparent
           serialises as rgba(0,0,0,0), and sorting by luminance alone made
           it the darkest stop every time, so a gradient that ends in
           transparent used to contribute nothing and the walk fell through
           to the body. If nothing in the gradient is opaque and the element
           has no colour of its own, the ground is genuinely unknown and the
           run goes to the pixel sweep instead of being guessed at. */
        const solid = m.filter(c => c.a >= 0.9);
        if (solid.length) st.push(solid.slice().sort((a,b) => lum(a) - lum(b))[0]);
        else if (clear(cs.backgroundColor)) unreadable = true; } }
    window.__unreadable = unreadable;
    const root = getComputedStyle(document.documentElement).backgroundColor;
    st.push(clear(root) ? { r:255,g:255,b:255,a:1 } : parse(root));
    let acc = st[st.length-1];
    for (let i = st.length-2; i >= 0; i--) acc = over(st[i], acc);
    return acc; };
  const out = [];
  document.querySelectorAll('body *').forEach(e => {
    if (e.closest('[aria-hidden="true"]')) return;
    /* Text on a scrim over a photograph cannot be measured by walking
       ancestors: this sweep finds the section colour behind the picture and
       reports a ratio of 1, which means only that it cannot see the ground.
       Those runs are handed to checks/pixels.js, which measures them off
       the rendered pixels, and they are counted here so that a run can
       never fall out of both sweeps unnoticed. The name used to be
       photo_contrast.js, which is not a file in this repository and never
       was: a deferral to a sweep that does not exist is the same as no
       sweep at all. The run below asserts the file is there. */
    const onPhoto = e.closest('.hero, .invite') ||
      (document.body.classList.contains('hero-nav') && e.closest('.nav'));
    const t = [...e.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim())
      .map(n => n.nodeValue.trim()).join(' ');
    if (!t) return;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) < .1) return;
    const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight, 10) >= 700;
    const need = (size >= 24 || (bold && size >= 18.66)) ? 3 : 4.5;
    const fg = parse(cs.color), bg = bgOf(e);
    const hi = Math.max(lum(fg), lum(bg)), lo = Math.min(lum(fg), lum(bg));
    const ratio = Math.round(((hi + .05) / (lo + .05)) * 100) / 100;
    out.push({ t: t.slice(0, 32), cls: (e.className || '').toString().split(' ')[0] || e.tagName.toLowerCase(),
      size: Math.round(size * 10) / 10, fg: cs.color, bg: 'rgb(' + [bg.r,bg.g,bg.b].map(Math.round).join(', ') + ')',
      ratio, need, deferred: !!onPhoto || window.__unreadable, pass: ratio >= need });
  });
  return out;
};`;

(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });

  /* The copy rules used to be here. They live with the site now, in
     checks/words.js, so that the rules the site is written to cannot be
     wiped with a temporary folder. checks.sh runs that one first. */

  /* -------------------------------------- layout, targets, errors ------ */
  console.log('\n  LAYOUT AND TARGETS, every page at every width');
  for (const W of WIDTHS) {
    const ctx = await b.newContext({ viewport: { width: W, height: 900 }, isMobile: W < 900, hasTouch: W < 900 });
    const pg = await ctx.newPage(); await stubBeacon(pg);
    for (const p of ALL) {
      const errs = [], dead = [];
      pg.removeAllListeners();
      pg.on('pageerror', e => errs.push(String(e).slice(0, 90)));
      pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 90)); });
      pg.on('requestfailed', r => dead.push(r.url().split('/').pop()));
      await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      await pg.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
      await pg.waitForTimeout(500);
      const r = await pg.evaluate(() => {
        const small = [];
        document.querySelectorAll('a[href], button, input, select, textarea, [role="tab"]').forEach(e => {
          const b = e.getBoundingClientRect();
          if (!b.width || !b.height) return;
          if (getComputedStyle(e).display === 'contents') return;
          /* a link inside a paragraph of text is not a control */
          const inProse = e.tagName === 'A' && e.parentElement &&
            /^(P|SPAN|LI|SMALL|FIGCAPTION)$/.test(e.parentElement.tagName) &&
            e.parentElement.textContent.trim().length > e.textContent.trim().length + 4;
          if (inProse) return;
          /* a control can carry its tap area on a transparent pseudo
             element, so that a round button keeps its drawn size without
             taking six more pixels out of a 360px row. What a thumb gets
             is the larger of the two. */
          const af = getComputedStyle(e, '::after');
          const ah = af.content !== 'none' ? parseFloat(af.height) || 0 : 0;
          const aw = af.content !== 'none' ? parseFloat(af.width) || 0 : 0;
          const H = Math.max(b.height, ah), Wd = Math.max(b.width, aw);
          if (H < 44) small.push((e.className || e.tagName).toString().split(' ')[0] + ' ' +
            Math.round(Wd) + 'x' + Math.round(H) + ' "' + e.textContent.trim().slice(0, 18) + '"');
        });
        const heads = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')];
        const hs = heads.map(h => +h.tagName[1]);
        let skips = 0;
        for (let i = 1; i < hs.length; i++) if (hs[i] > hs[i-1] + 1) skips++;
        /* v34. A heading with nothing in it is worse than no heading: a
           reader moving by headings is given a stop with no name, and the
           level still counts towards the skip rule above. Honesty had
           three of them, from fields that were empty in the data. */
        const emptyHeads = heads
          .filter(h => { const cs = getComputedStyle(h); return cs.display !== 'none' && cs.visibility !== 'hidden'; })
          .filter(h => !(h.textContent || '').trim() && !h.querySelector('img, svg'))
          .map(h => h.tagName + '.' + String(h.className || '').split(' ')[0]);
        return { over: document.documentElement.scrollWidth - innerWidth, small,
          h1: document.querySelectorAll('h1').length, skips, emptyHeads, skip: !!document.querySelector('.skip'),
          /* v30: the line was reworded in v28, when a real partner's
             mark went on the site and "no business shown is real"
             stopped being true. The old pattern matched nothing and
             this failed on every page. */
          /* v33: the line says Photographs first now, so the word
             that was capital is mid sentence and lower case. Matched
             on the part that does not move. */
          disclosure: /images are AI generated for illustration/.test(document.body.innerText) };
      });
      const line = String(W).padStart(4) + 'px ' + p.padEnd(13);
      ok(r.over <= 0, line + 'no horizontal overflow' + (r.over > 0 ? ' (' + r.over + 'px)' : ''));
      if (r.small.length) ok(false, line + 'tap targets under 44px: ' + r.small.slice(0, 3).join(' | '));
      if (errs.length) ok(false, line + 'script errors: ' + errs[0]);
      if (dead.length) ok(false, line + 'failed requests: ' + [...new Set(dead)].join(', '));
      if (W === 1440) {
        ok(r.h1 === 1 && r.skips === 0, '      ' + p.padEnd(13) + 'one h1, no heading skips');
        ok(r.emptyHeads.length === 0, '      ' + p.padEnd(13) + 'no empty heading' +
           (r.emptyHeads.length ? ': ' + r.emptyHeads.join(', ') : ''));
        ok(r.skip, '      ' + p.padEnd(13) + 'skip link present');
        ok(r.disclosure, '      ' + p.padEnd(13) + 'image disclosure present');
      }
    }
    await ctx.close();
  }

  /* ----------------------------------------------------- contrast ------ */
  console.log('\n  CONTRAST, every run of text, both key widths');
  {
    let pairs = 0, deferred = 0; const bad = [];
    for (const W of [390, 1440]) {
      const ctx = await b.newContext({ viewport: { width: W, height: 900 }, isMobile: W < 900, hasTouch: W < 900 });
      const pg = await ctx.newPage(); await stubBeacon(pg);
      await pg.addInitScript(CONTRAST);
      for (const p of ALL) {
        await pg.goto(BASE + p, { waitUntil: 'networkidle' });
        await pg.waitForTimeout(400);
        const rows = await pg.evaluate(() => window.__sweep());
        pairs += rows.length;
        deferred += rows.filter(r => r.deferred).length;
        rows.filter(r => !r.pass && !r.deferred).forEach(r => bad.push(W + 'px ' + p + ' .' + r.cls + ' "' + r.t + '" ' +
          r.size + 'px ' + r.fg + ' on ' + r.bg + ' ratio ' + r.ratio + ' needs ' + r.need));
      }
      await ctx.close();
    }
    ok(!bad.length, (pairs - deferred) + ' runs of text measured against a known background, ' + bad.length + ' below the floor');
    bad.slice(0, 8).forEach(x => console.log('          ' + x));
    console.log('    note  ' + deferred + ' further runs sit on a photograph or on a gradient whose');
    console.log('          stops this walk cannot composite. They are measured off the rendered');
    console.log('          pixels by checks/pixels.js, which is the only sweep that can read them.');
    /* v34. A deferral is only a deferral if the thing deferred to exists.
       This named pixel_sweep.js, which has never been a file here. */
    ok(require('fs').existsSync(require('path').join(__dirname, 'pixels.js')),
       'and the sweep those runs are handed to is a file in this repository');
  }

  /* --------------------------------------------------------- menu ------ */
  console.log('\n  THE MENU at 390');
  {
    /* v15: the phone menu is a glass sheet, not a list that unfolds in
       the header. Same contract, different furniture: a button that says
       whether it is open, items that are tap sized, and Escape that
       closes it and gives the focus back. */
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const pg = await ctx.newPage(); await stubBeacon(pg);
    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    await pg.waitForTimeout(600);
    const read = () => pg.evaluate(() => ({
      expanded: document.getElementById('menuT').getAttribute('aria-expanded'),
      shown: getComputedStyle(document.getElementById('sheet')).display,
      links: [...document.querySelectorAll('#sheet a')].map(a => a.textContent.trim()),
      tall: Math.min(...[...document.querySelectorAll('#sheet a')].map(a => Math.round(a.getBoundingClientRect().height)), 999),
      focused: document.activeElement.id,
    }));
    const before = await read();
    await pg.click('#menuT');
    await pg.waitForTimeout(350);
    const open = await read();
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(300);
    const closed = await read();
    ok(before.expanded === 'false' && before.shown === 'none', 'closed to start, aria-expanded false');
    ok(open.expanded === 'true' && open.shown !== 'none', 'opens on press, aria-expanded true');
    /* The order is the thing being checked, not the wording of the
       button: the label is the site's own and it changed when the form
       stopped claiming to book a time. Read it from the data, so this
       holds the sheet's composition without freezing a word that the
       YAML is entitled to change. */
    ok(open.links.join(', ') === `Product, Pricing, Why trust it, About, FAQ, Log in, ${NAV_CTA}`,
      'the story order, with Log in and the call: ' + open.links.join(', '));
    ok(open.tall >= 44, 'every item is at least 44px tall (' + open.tall + 'px)');
    ok(closed.expanded === 'false' && closed.focused === 'menuT', 'Escape closes it and gives the focus back');
    await ctx.close();
  }

  /* ------------------------------------------------ reduced motion ----- */
  console.log('\n  REDUCED MOTION');
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    const pg = await ctx.newPage(); await stubBeacon(pg);
    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    await pg.waitForTimeout(900);
    const r = await pg.evaluate(() => {
      const hidden = [...document.querySelectorAll('.reveal, .act')]
        .filter(e => parseFloat(getComputedStyle(e).opacity) < .95 ||
          getComputedStyle(e).transform !== 'none').length;
      const unlit = [...document.querySelectorAll('.act')]
        .filter(e => getComputedStyle(e, '::before').backgroundColor !== 'rgb(217, 154, 62)').length;
      return { total: document.querySelectorAll('.reveal, .act').length, hidden, unlit,
        scroll: getComputedStyle(document.documentElement).scrollBehavior };
    });
    ok(r.hidden === 0, r.total + ' animated blocks, ' + r.hidden + ' still waiting to arrive');
    ok(r.unlit === 0, 'every stage node is lit without needing a scroll');
    ok(r.scroll === 'auto', 'smooth scrolling is off');
    await ctx.close();
  }

  /* ---------------------------------------------------------- links ---- */
  console.log('\n  LINKS');
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const pg = await ctx.newPage(); await stubBeacon(pg);
    const seen = new Set(), bad = [], external = new Set();
    for (const p of ALL) {
      await pg.goto(BASE + p, { waitUntil: 'domcontentloaded' });
      const hrefs = await pg.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')));
      hrefs.forEach(h => seen.add(p + '|' + h));
    }
    for (const s of seen) {
      const [from, href] = s.split('|');
      if (/^(mailto:|tel:)/.test(href)) continue;
      if (/^https?:/.test(href)) { external.add(href); continue; }
      if (href.startsWith('#')) {
        await pg.goto(BASE + from, { waitUntil: 'domcontentloaded' });
        if (!await pg.evaluate(id => !!document.querySelector(id), href)) bad.push(s + ' (no such anchor)');
        continue;
      }
      const [file, frag] = href.split('#');
      const res = await pg.goto(BASE + file, { waitUntil: 'domcontentloaded' }).catch(() => null);
      if (!res || res.status() >= 400) { bad.push(s + ' (' + (res ? res.status() : 'no response') + ')'); continue; }
      if (frag && !await pg.evaluate(id => !!document.getElementById(id), frag)) bad.push(s + ' (#' + frag + ' missing)');
    }
    ok(!bad.length, seen.size + ' links checked, every internal one resolves' + (bad.length ? ': ' + bad.join('; ') : ''));
    console.log('      external, for Sid to click: ' + [...external].join(', '));
    await ctx.close();
  }

  console.log('\n  ' + (fails ? '  ' + fails + ' FAILED' : '  everything above passed'));
  await b.close();
  process.exit(fails ? 1 : 0);
})();
