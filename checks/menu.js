/* The phone menu: the pill in the header, the panel it opens, and the
   theme choice that moved into it.

   Before v27 the header at phone widths carried a round button with
   three lines in it and a round sun beside it, and the only thing any
   check asked of either was whether the boxes overlapped. None of this
   was measured: not that the panel traps focus, not that Escape gives
   focus back, not that the choice made inside it survives a reload.

   So this asks, at the four phone widths, in whichever engine it is
   told to use:

   1. The header is three things: the logo, Menu, and the call. The sun
      is not one of them, and the Menu pill is a real tap target with a
      word in it rather than a symbol.
   2. A tap opens the panel, the label becomes Close, and the two lines
      cross. A second tap closes it and the word comes back.
   3. The keyboard alone can do the same, Tab stays inside the open
      panel, and Escape closes it and puts focus back on the pill.
   4. A tap on the ground outside the panel closes it.
   5. Appearance switches the theme, writes the choice down, and the
      choice is still there after a reload.

       node checks/menu.js
       ENGINE=webkit BASE=.../ node checks/menu.js                   */
const { ENGINE, launch } = require('./engine.js');
const { pages: ALL_PAGES } = require('./pages.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
/* Which theme the build under test is served in. The suite runs twice,
   and in the dark pass the copy carries the attribute already, so the
   "other" theme is the one to switch to. */
const SERVED = process.env.THEME === 'dark' ? 'dark' : 'light';
const OTHER = SERVED === 'dark' ? 'light' : 'dark';
const WIDTHS = [320, 360, 390, 430];
const PAGES = ALL_PAGES();

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await launch();
  console.log(`  engine: ${ENGINE}   served: ${SERVED}`);

  /* ------------------------------------------- 1. the row, every page */
  console.log('\n  THE HEADER IS THE LOGO, MENU AND THE CALL');
  for (const w of WIDTHS) {
    const ctx = await b.newContext({ viewport: { width: w, height: 760 }, isMobile: true, hasTouch: true });
    const pg = await ctx.newPage();
    for (const p of PAGES) {
      await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(250);
      const r = await pg.evaluate(() => {
        const seen = (e) => {
          if (!e) return false;
          const cs = getComputedStyle(e);
          if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
          const b = e.getBoundingClientRect();
          return b.width > 0 && b.height > 0;
        };
        const hdr = document.querySelector('.hdr');
        const pill = document.getElementById('menuT');
        const sun = document.getElementById('themeT');
        const box = pill ? pill.getBoundingClientRect() : null;
        const label = pill ? pill.querySelector('.menuT-label') : null;
        const bars = pill ? [...pill.querySelectorAll('.menuT-bars b')] : [];
        const barBox = bars.map((x) => {
          const r = x.getBoundingClientRect();
          return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 };
        });
        return {
          shown: [...hdr.querySelectorAll('a, button')].filter(seen).length,
          pill: seen(pill), sun: seen(sun),
          word: label ? label.textContent.trim() : null,
          size: label ? Math.round(parseFloat(getComputedStyle(label).fontSize)) : null,
          h: box ? Math.round(box.height) : 0, wdt: box ? Math.round(box.width) : 0,
          bars: barBox,
          expanded: pill ? pill.getAttribute('aria-expanded') : null,
          controls: pill ? pill.getAttribute('aria-controls') : null,
          inside: box ? (box.left >= -0.5 && box.right <= innerWidth + 0.5) : false,
        };
      });
      const tag = `${String(w).padEnd(4)}${p.padEnd(13)}`;
      ok(r.pill && r.word === 'Menu', `${tag} the pill says Menu (${r.word})`);
      ok(!r.sun, `${tag} and the sun is not in the header${r.sun ? ', BUT it is' : ''}`);
      ok(r.shown === 3, `${tag} and the row is three things (${r.shown})`);
      ok(r.h >= 44, `${tag} and it clears 44px (${r.h}px)`);
      ok(r.inside, `${tag} and it is inside the page`);
      ok(r.size === 14, `${tag} and the label is 14px (${r.size}px)`);
      ok(r.bars.length === 2 && r.bars.every((x) => x.w === 16 && x.h === 1.6),
         `${tag} and the icon is two lines, 16 by 1.6 (${JSON.stringify(r.bars)})`);
      ok(r.expanded === 'false' && r.controls === 'sheet',
         `${tag} and it says what it controls and that it is shut`);
    }
    await ctx.close();
  }

  /* --------------------------------------------- 2 to 5. the behaviour */
  console.log('\n  THE PANEL OPENS, TRAPS AND CLOSES');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const pg = await ctx.newPage();
    const read = () => pg.evaluate(() => {
      const pill = document.getElementById('menuT');
      const sheet = document.getElementById('sheet');
      const bars = [...pill.querySelectorAll('.menuT-bars b')];
      return {
        open: sheet.hasAttribute('open'),
        expanded: pill.getAttribute('aria-expanded'),
        word: pill.querySelector('.menuT-label').textContent.trim(),
        shown: getComputedStyle(sheet).display !== 'none',
        crossed: bars.map((x) => getComputedStyle(x).transform).every((t) => t && t !== 'none'),
        focusInside: sheet.contains(document.activeElement),
        onPill: document.activeElement === pill,
      };
    });

    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    await pg.waitForTimeout(250);
    ok(!(await read()).open, 'it starts shut');

    await pg.tap('#menuT');
    await pg.waitForTimeout(260);
    let r = await read();
    ok(r.open && r.shown && r.expanded === 'true', 'a tap opens it');
    ok(r.word === 'Close', `and the word is Close (${r.word})`);
    ok(r.crossed, 'and the two lines have crossed');
    ok(r.focusInside, 'and focus is inside the panel');

    await pg.tap('#menuT');
    await pg.waitForTimeout(260);
    r = await read();
    ok(!r.open && r.expanded === 'false' && r.word === 'Menu', 'a second tap shuts it and the word comes back');

    /* The keyboard alone. */
    await pg.focus('#menuT');
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(260);
    ok((await read()).open, 'Enter opens it');

    /* Tab all the way round. The count is the panel's own controls plus
       one, so a trap that leaks puts focus outside before the end. */
    const n = await pg.evaluate(() => document.querySelectorAll('#sheet a[href], #sheet button:not([disabled])').length);
    let leaked = false;
    for (let i = 0; i <= n; i++) {
      await pg.keyboard.press('Tab');
      if (!(await pg.evaluate(() => document.getElementById('sheet').contains(document.activeElement)))) { leaked = true; break; }
    }
    ok(!leaked, `Tab stays inside all ${n + 1} presses`);
    await pg.keyboard.press('Shift+Tab');
    ok(await pg.evaluate(() => document.getElementById('sheet').contains(document.activeElement)),
       'and so does Shift and Tab');

    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(260);
    r = await read();
    ok(!r.open, 'Escape closes it');
    ok(r.onPill, 'and focus is back on the pill');

    /* A tap on the ground outside. */
    await pg.tap('#menuT');
    await pg.waitForTimeout(260);
    await pg.mouse.click(8, 820);
    await pg.waitForTimeout(260);
    ok(!(await read()).open, 'a tap outside closes it');

    /* ------------------------------------------------ 5. appearance */
    console.log('\n  APPEARANCE IS IN THE PANEL AND IT KEEPS');
    await pg.tap('#menuT');
    await pg.waitForTimeout(260);
    const marked = await pg.evaluate(() => {
      const on = [...document.querySelectorAll('#sheet [data-theme-set]')]
        .filter((e) => e.getAttribute('aria-pressed') === 'true')
        .map((e) => e.getAttribute('data-theme-set'));
      return { on, count: document.querySelectorAll('#sheet [data-theme-set]').length };
    });
    ok(marked.count === 2, `there are two choices (${marked.count})`);
    ok(marked.on.length === 1 && marked.on[0] === SERVED,
       `and the one in use is marked (${marked.on.join(',') || 'none'})`);

    await pg.tap(`#sheet [data-theme-set="${OTHER}"]`);
    await pg.waitForTimeout(300);
    const after = await pg.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      saved: (() => { try { return localStorage.getItem('alfredo-theme'); } catch (e) { return 'threw'; } })(),
      meta: (document.querySelector('meta[name="theme-color"]') || {}).content,
      pressed: [...document.querySelectorAll('#sheet [data-theme-set]')]
        .filter((e) => e.getAttribute('aria-pressed') === 'true')
        .map((e) => e.getAttribute('data-theme-set')).join(','),
    }));
    ok(after.theme === OTHER, `pressing ${OTHER} switches the page (${after.theme})`);
    ok(after.saved === OTHER, `and writes it down (${after.saved})`);
    ok(after.pressed === OTHER, `and moves the mark (${after.pressed})`);
    ok(after.meta === (OTHER === 'dark' ? '#000000' : '#f3efe9'),
       `and the phone chrome colour follows (${after.meta})`);

    await pg.reload({ waitUntil: 'networkidle' });
    await pg.waitForTimeout(250);
    const kept = await pg.evaluate(() => document.documentElement.dataset.theme);
    ok(kept === OTHER, `and it is still ${OTHER} after a reload (${kept})`);
    await ctx.close();
  }

  await b.close();
  console.log(bad ? `\n  ${bad} THING(S) WRONG WITH THE MENU` : '\n  the menu is a pill, a panel, and a choice that keeps');
  process.exit(bad ? 1 : 0);
})();
