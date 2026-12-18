/* How long the island's motion actually takes, measured in the browser.

   checks/motion.js reads transition and animation durations off the
   computed styles, which is the whole truth for CSS and none of it for
   an island: Motion drives transform, opacity and height from
   JavaScript, and a stylesheet sweep cannot see any of it. The
   durations were declared in one object at the top of the component
   and nothing checked them. Declared is not checked.

   This measures them. For each interaction it arms a sampler inside
   the page, fires the interaction, and watches one property every
   frame until it has been still for a tenth of a second.

   Two numbers come back, because they answer different questions. The
   delay is how long after the press anything started moving: the light
   on a filed row goes out 1.7 seconds after the row lands, and a
   sampler that gave up after a tenth of a second of stillness reported
   that as nothing moving at all. The duration is how long the movement
   itself took, and that is what the ceiling is about.

   Each interaction has a band, not just a ceiling. A ceiling alone
   cannot tell a fast animation from a missing one: before this run the
   card opening reported 0ms and passed, because the body was toggled
   with the hidden attribute and never animated at all. A floor turns
   that into the failure it is.

   The ceiling is the brief's: nothing over 320ms. The arrivals allowed
   to run longer are named below with a reason each, and printed on
   every run, so an exception cannot be added quietly.

   With reduced motion on, every one of them must be instant. Two frames
   of slack, because "instant" still has to be painted, and two frames of
   this sampler, not of a 60Hz screen: see the note on INSTANT.

       node checks/timings.js
       BASE=http://127.0.0.1:8806/alfredo-site-staging/ node checks/timings.js
*/
const { chromium } = require('playwright');
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const CEILING = 320;
/* Two frames of slack, as the comment above says, and the frames are the
   sampler's. This was 34, which is two frames at 60Hz, and the note on
   SLACK below already says why that is the wrong clock: headless Chromium
   here paints at about 30 frames a second, so a change that is genuinely
   instant is still first seen one sample later, 33 to 50ms on.

   It showed. Measured over four runs on an idle machine, the ten instant
   interactions read 0, 0, 0, 0, 0, 16, 16, 16, 17 and, at 1440, the press
   of a button: 38, 39, 43, 48. Nine of them nowhere near the line and one
   sitting on it, failing about half the time and passing the other half,
   which is a gate nobody can read. It is two frames of the sampler now.

   It still catches what it is for: the shortest thing this site animates
   is the press at 100ms, which fails this by half as much again, and with
   the reduced motion rule removed the press measures 101ms against 67. */
const INSTANT = 67;          // two frames of a 30fps sampler
/* One frame of slack against the ceiling, and only against the ceiling.
   The sampler can only see a change on a frame boundary, and headless
   Chromium here paints at about 30 frames a second, not 60: the gaps
   between samples in a trace of the filing run are 30 to 50ms. So a
   320ms animation measures anywhere from about 310 to about 345ms from
   the same build on the same machine. Without this the row arriving
   failed at 1440 and passed at 390, for no reason but where the frames
   happened to fall. */
const SLACK = 34;

/* What each interaction is declared to take, and so the band it has to
   land in. The floor is half the declared duration: enough slack for a
   frame boundary and a slow machine, tight enough that an interaction
   with no animation at all cannot pass. */
const BAND = {
  'press a button':        [50,  CEILING, 'section 2: a button squeezes to 0.97 over 100ms'],
  'hover a button':        [50,  CEILING, 'section 2: a button brightens over 150ms'],
  'open a suggestion':     [100, CEILING, 'section 2: a body grows to its height over 200ms'],
  'open a discount line':  [100, CEILING, 'the same, on the other list that opens in place'],
  /* The Reviews stage's own toggle. Nothing on the product page drives
     it since v26, when that stage came off; the band stays, because the
     stage is kept and whatever shows it next is held to the same 150ms. */
  'change the review side':[50,  CEILING, 'section 2: a tab changes state over 150ms'],
  'change the job':        [50,  CEILING, 'section 2: a tab changes state over 150ms'],
  'the bars filling':      [120, CEILING, 'section 2: a panel changes over 250ms'],
  'the clip':              [1500, 6000,   'the one named sequence, measured from the dissolve to the last finding'],
};
/* Anything above 320ms is an exception and has to be named here. */
const LONGER = Object.entries(BAND).filter(([, v]) => v[1] > CEILING);

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

/* Runs in the page. Every sampler is armed BEFORE the trigger fires,
   which is the whole point of measuring them together: the earlier
   version ran one evaluate per sampler, so the row's arrival was armed
   after the press that caused it had already finished, and 320ms of
   movement was reported as 16ms. */
const WATCH = `async ({ specs, how, maxMs }) => {
  /* The element is looked up every frame, never held. A row filed onto
     the track record is a NEW node inserted above the old first one,
     so a handle taken at the start watches the wrong row. */
  const read = (sel, prop) => {
    const el = document.querySelector(sel);
    if (!el) return 'gone';
    const b = el.getBoundingClientRect();
    return prop === 'box' ? Math.round(b.height) + 'x' + Math.round(b.top) : getComputedStyle(el)[prop];
  };
  for (const s of specs) {
    if (!document.querySelector(s.sel)) return { error: 'no element matches ' + s.sel };
  }
  /* How long a property has to sit still before the movement counts as
     over. A tenth of a second suits a 100 to 320ms animation. It does
     not suit a slow one that leaves on an ease-in curve: the 1.2s fade
     on a filed row spends its first 135ms changing by less than the
     third decimal of an alpha, and a sampler that gave up after 110ms
     of that reported the whole fade as 0ms of movement. */
  const st = specs.map(s => ({ sel: s.sel, prop: s.prop, name: s.name, still: s.still || 110,
                               last: read(s.sel, s.prop), first: 0, lastc: 0, done: false }));

  const target = how.on ? document.querySelector(how.on) : null;
  if (how.kind === 'click') target.click();
  else if (how.kind === 'pointerdown') {
    target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, isPrimary: true }));
  }
  /* kind "none": the caller moves a real pointer, because a dispatched
     pointerover does not make the CSS :hover state true. Dispatching
     one reported 0ms on every run, which is what a check measuring
     nothing looks like. */

  const t0 = performance.now();
  return await new Promise((resolve) => {
    const tick = () => {
      const now = performance.now();
      st.forEach(s => {
        if (s.done) return;
        const v = read(s.sel, s.prop);
        if (v !== s.last) { s.last = v; if (!s.first) s.first = now; s.lastc = now; }
        if (s.first && now - s.lastc > s.still) s.done = true;
      });
      if (st.every(s => s.done) || now - t0 > maxMs) {
        resolve({ out: st.map(s => ({
          name: s.name,
          ms: s.first ? Math.round(s.lastc - s.first) : 0,
          delay: s.first ? Math.round(s.first - t0) : 0,
          moved: !!s.first,
        })) });
      } else { requestAnimationFrame(tick); }
    };
    requestAnimationFrame(tick);
  });
}`;

(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });

  console.log('\n  THE ARRIVALS THAT MAY RUN LONGER, EACH ON PURPOSE');
  LONGER.forEach(([k, v]) => console.log(`    up to ${v[1]}ms  ${k}  (${v[2]})`));

  for (const motion of ['no-preference', 'reduce']) {
    for (const [w, h] of [[390, 700], [1440, 900]]) {
      console.log(`\n  ${w} by ${h}, reduced motion ${motion}`);
      const ctx = await b.newContext({
        viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900,
        deviceScaleFactor: 1, reducedMotion: motion,
      });
      const pg = await ctx.newPage();

      /* The load sequence has to be watched from before the page runs,
         not after it has settled, so the sampler is planted in the
         document rather than armed around a tap. It records the frame
         and the last staggered card, and the sequence is the span from
         the first of them to move to the last of them to stop. */
      await pg.addInitScript(`
        window.__seq = [];
        (function () {
          const t0 = performance.now();
          /* Each of these is watched on the properties the clip itself
             animates, and on nothing else. The list is watched without
             its transform on purpose: that transform is how the list is
             fitted to the screen it is drawn on, it is written once
             when the island mounts, about 190ms into the page, and
             counting it started the sequence there instead of at the
             dissolve. The clip had not got slower; the clock had been
             started early. */
          const watch = [
            ['screen',  '.screen',             (cs, el) => el.className],
            ['list',    '.alf',                (cs, el) => cs.clipPath + '|' + cs.opacity + '|' + el.className],
            ['lastRow', '.alf .ar:last-child', (cs, el) => cs.transform + '|' + cs.opacity + '|' + el.className],
          ];
          const seen = {};
          const tick = () => {
            watch.forEach(([k, sel, read]) => {
              const el = document.querySelector(sel);
              if (!el) return;
              const t = read(getComputedStyle(el), el);
              if (seen[k] !== t) { seen[k] = t; window.__seq.push([k, performance.now(), t]); }
            });
            if (performance.now() - t0 < 9000) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        })();
      `);

      const r = await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
      if (!r || r.status() !== 200) {
        console.log(`  CANNOT READ ${BASE}index.html: HTTP ${r ? r.status() : 'no response'}`);
        process.exit(1);
      }
      /* The clip is on screen only once the hero has been scrolled to
         on a phone, and it runs for about four seconds. */
      await pg.locator('#app').scrollIntoViewIfNeeded();
      await pg.waitForTimeout(7500);


      /* Every interaction below is one the brief says is animated, so
         "nothing moved" is a failure, not a pass. */
      const judge = (m) => {
        const band = BAND[m.name];
        if (motion === 'reduce') {
          ok(m.ms <= INSTANT,
             `${m.name.padEnd(24)} ${String(m.ms).padStart(4)}ms, and must be instant (${INSTANT}ms of slack)`);
        } else if (!m.moved) {
          ok(false, `${m.name.padEnd(24)} NOTHING MOVED, so there is no animation here to measure`);
        } else {
          /* The slack is the sampler's own resolution and it applies at
             both ends. Opening a discount line measures 83 to 129ms over
             five runs of the same build: a short transition's last frames
             change by less than a frame's worth, so the duration reads
             short, and the floor was catching that rather than catching a
             missing animation. "Nothing moved" is still a failure, which
             is the thing the floor was for. */
          ok(m.ms >= band[0] - SLACK && m.ms <= band[1] + SLACK,
             `${m.name.padEnd(24)} ${String(m.ms).padStart(4)}ms, wanted ${band[0]} to ${band[1]}ms`
             + (m.ms > band[1] ? ` (inside the ${SLACK}ms of sampling slack)` : '')
             + (m.delay > 40 ? `, starting ${m.delay}ms after ${m.from || 'the press'}` : ''));
        }
      };
      const run = async (args) => {
        const got = await pg.evaluate(eval('(' + WATCH + ')'), { maxMs: 2500, ...args });
        if (got.error) { ok(false, `${args.specs[0].name.padEnd(24)} ${got.error}`); return; }
        if (process.env.RAW) console.log("      RAW " + JSON.stringify(got.out));
        got.out.forEach(judge);
      };

      /* ------------------------------------------------- the clip ----
         The one sequence that is allowed to be long. It is measured end
         to end: from the first thing that moves to the last, which is
         the reader's four seconds. */
      if (motion === 'reduce') {
        /* Nothing to time: with reduced motion the clip does not play,
           it is simply at its list. What is left is two React commits a
           few frames apart, which is settling rather than movement.
           checks/clip.js is what holds that it never animates. */
        console.log(`    pass  ${'the clip'.padEnd(24)} does not play at all, which checks/clip.js holds`);
      } else {
        const seq = await pg.evaluate(() => window.__seq || []);
        const firstOf = {};
        const moves = seq.filter(([k, t]) => { if (firstOf[k] === undefined) { firstOf[k] = t; return false; } return true; });
        const m = moves.length
          ? { name: 'the clip', moved: true, from: 'the page started',
              ms: Math.round(moves[moves.length - 1][1] - moves[0][1]),
              delay: Math.round(moves[0][1]) }
          : { name: 'the clip', moved: false, ms: 0, delay: 0 };
        judge(m);
      }

      /* ------------------------------------------- the product page --- */
      await pg.goto(BASE + 'product.html', { waitUntil: 'networkidle' });
      await pg.waitForTimeout(600);

      /* press: a real mouse down, because :active is a real press and a
         dispatched pointerdown does not make it true. Measured on the
         Approve in the Menu stage, which is a button and not a link:
         pressing a link navigates, and the first version of this walked
         itself off the page it was about to measure. It was the Dismiss
         in the Costs stage until v26, which took that stage off this
         page; Approve is the same kind of control in a stage that is on
         it, behind the Grow sales tab. */
      {
        const PRESS = '#mnOk';
        await pg.click('#tab-sales');
        await pg.waitForTimeout(400);
        await pg.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: 'center' }), PRESS);
        await pg.waitForTimeout(400);
        const box = await pg.evaluate((sel) => {
          const r = document.querySelector(sel).getBoundingClientRect();
          return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
        }, PRESS);
        await pg.mouse.move(box.x, box.y);
        await pg.waitForTimeout(250);
        const armed = pg.evaluate(eval('(' + WATCH + ')'),
          { specs: [{ name: 'press a button', sel: PRESS, prop: 'transform' }],
            how: { kind: 'none' }, maxMs: 1500 });
        await pg.mouse.down();
        judge((await armed).out[0]);
        await pg.mouse.up();
        await pg.mouse.move(0, 0);
      }

      /* hover: a real pointer onto a suggestion row, whose cue is a
         colour rather than a gradient. A gradient between two gradients
         does interpolate, but reading it back frame by frame is reading
         a string that changes shape, and a colour is simply a colour. */
      {
        const HOVER = '#weekly-list .row';
        const box = await pg.evaluate((sel) => {
          document.querySelector(sel).scrollIntoView({ block: 'center' });
          const r = document.querySelector(sel).getBoundingClientRect();
          return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
        }, HOVER);
        await pg.waitForTimeout(350);
        await pg.mouse.move(0, 0);
        const armed = pg.evaluate(eval('(' + WATCH + ')'),
          { specs: [{ name: 'hover a button', sel: HOVER, prop: 'backgroundColor' }],
            how: { kind: 'none' }, maxMs: 2000 });
        await pg.mouse.move(box.x, box.y);
        const hv = (await armed).out[0];
        /* The cue sits inside @media (hover: hover) on purpose, so on a
           touch phone nothing moving IS the right answer. */
        if (w < 900) ok(!hv.moved, `${'hover a button'.padEnd(24)} nothing, which is right: this width has no fine pointer`);
        else judge(hv);
        await pg.mouse.move(0, 0);
      }

      await run({ specs: [{ name: 'open a suggestion', sel: '#weekly-list .row:not([aria-expanded="true"]) + .det', prop: 'box' }],
                  how: { kind: 'click', on: '#weekly-list .row:not([aria-expanded="true"])' } });

      /* The Discounts stage is behind the Protect margins tab since v26,
         so the tab is opened first and the rows are addressed inside the
         pane rather than by a section id that is now an alias span. */
      await pg.click('#tab-margins');
      await pg.waitForTimeout(400);
      await pg.evaluate(() => document.getElementById('pane-margins').scrollIntoView({ block: 'center' }));
      await pg.waitForTimeout(350);
      await run({ specs: [{ name: 'open a discount line', sel: '#pane-margins .row + .det', prop: 'box' }],
                  how: { kind: 'click', on: '#pane-margins [data-rows="many"] .row' } });

      /* Changing the review side was measured here. That stage is off
         this page since v26; what a reader changes in its place is the
         job, so the tab change is what is measured. It is a panel change,
         which the tokens put at 250ms. */
      await pg.evaluate(() => document.getElementById('outcomes').scrollIntoView({ block: 'center' }));
      await pg.waitForTimeout(350);
      await run({ specs: [{ name: 'change the job', sel: '#tab-works', prop: 'backgroundColor' }],
                  how: { kind: 'click', on: '#tab-works' } });

      /* the bars, which fill once when their stage is seen.

         The Costs stage held these until v26 and is off the page now.
         The Discounts stage has the same bars, behind a tab, and the
         moment that stage is seen is the moment the tab opens: a pane
         that was display:none never got the observer that starts the
         fill, so it used to open with its bars already full and this
         read 0ms. v15.js starts the fill when a pane opens, and this is
         armed before the click so the click is what it watches. */
      {
        await pg.goto(BASE + 'product.html', { waitUntil: 'networkidle' });
        await pg.waitForTimeout(400);
        const armed = pg.evaluate(eval('(' + WATCH + ')'),
          { specs: [{ name: 'the bars filling', sel: '#pane-margins .trk i', prop: 'transform' }],
            how: { kind: 'none' }, maxMs: 2500 });
        await pg.waitForTimeout(120);
        await pg.evaluate(() => document.getElementById('outcomes').scrollIntoView({ block: 'center' }));
        await pg.click('#tab-margins');
        const bars = await armed;
        if (bars.error) { ok(false, `${'the bars filling'.padEnd(24)} ${bars.error}`); }
        else { judge(bars.out[0]); }
      }

      await ctx.close();
    }
  }
  await b.close();
  console.log(bad ? `\n  ${bad} TIMING(S) OUTSIDE THEIR BAND` : '\n  every measured timing lands in its band');
  process.exit(bad ? 1 : 0);
})();
