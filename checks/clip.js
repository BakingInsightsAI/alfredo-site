/* The clip in the homepage hero.

   Four things, and the first is the one that matters most:

   1. The final list is in the SERVER HTML. Not built by the island when
      it finishes, not fetched: there in the document that came off the
      server, so a reader with no script still gets the three findings.
      That is read out of the raw bytes, with no browser involved.
   2. It plays once when it comes into view, and once only. A clip that
      restarts every time it scrolls past is a clip nobody can read past.
   3. Skip ends it where it would have ended. Replay starts it again.
   4. Reduced motion goes straight to the list and never animates.

       node checks/clip.js
       BASE=.../ node checks/clip.js                              */
const { chromium } = require('playwright');
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

/* What the list says, read from the DOM, with the markup stripped. */
const LIST = `() => [...document.querySelectorAll('.alf .ar strong')].map(e => e.textContent.trim())`;

(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });

  /* ------------------------------- 1. the list is in the server HTML */
  console.log('\n  THE FINAL LIST IS IN THE DOCUMENT THAT CAME OFF THE SERVER');
  const html = await fetch(BASE + 'index.html').then((r) => r.text());
  const strong = [...html.matchAll(/<strong>([^<]{10,})<\/strong>/g)].map((m) => m[1].trim());
  ok(strong.length >= 3, `${strong.length} finding(s) are in the raw HTML, before any script runs`);
  strong.slice(0, 3).forEach((s) => console.log(`          "${s.slice(0, 64)}"`));
  ok(/Not right now/.test(html), 'and the Not right now button is there with them');

  /* With scripting off, that list has to be visible, not clipped away:
     the stylesheet only hides it once the document says it is scripted. */
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false });
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded' });
    await pg.waitForTimeout(400);
    const seen = await pg.evaluate(() => {
      const list = document.querySelector('.alf');
      if (!list) return null;
      const cs = getComputedStyle(list);
      const rows = [...document.querySelectorAll('.alf .ar')].map((r) => {
        const s = getComputedStyle(r);
        return { op: s.opacity, box: r.getBoundingClientRect().height };
      });
      return { clip: cs.clipPath, rows };
    });
    ok(seen && seen.clip === 'none', `with no script the list is not clipped away (clip-path: ${seen ? seen.clip : 'no list'})`);
    ok(seen && seen.rows.every((r) => parseFloat(r.op) > 0.95 && r.box > 10),
       'and every finding in it is at full opacity and has height');
    await ctx.close();
  }

  /* ------------------------------------- 2, 3. it plays, skips, replays */
  console.log('\n  IT PLAYS ONCE ON VIEW, AND SKIP AND REPLAY WORK');
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });

    /* Watch the screen's classes from the start. The clip moves through
       report, pull, lit and open, and the only way to know it played is
       to have seen it pass through them. */
    await pg.evaluate(() => {
      window.__seen = new Set();
      const tick = () => {
        const s = document.querySelector('.screen');
        if (s) s.className.split(' ').forEach((c) => window.__seen.add(c));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await pg.waitForTimeout(6500);
    const went = await pg.evaluate(() => [...window.__seen]);
    ok(went.includes('is-pull'), 'the report is pulled into the point');
    ok(went.includes('is-lit'), 'the point lights');
    ok(went.includes('is-open'), 'and the list opens out of it');

    const ended = await pg.evaluate(eval('(' + LIST + ')'));
    ok(ended.length === 3, `it ends on ${ended.length} findings`);
    const firstOpen = await pg.evaluate(() => !!document.querySelector('.alf .ar.is-ex'));
    ok(firstOpen, 'with the first one open');

    /* It must not start again on its own. Scroll it away and back. */
    await pg.evaluate(() => { window.__seen.clear(); scrollTo(0, 3000); });
    await pg.waitForTimeout(700);
    await pg.evaluate(() => scrollTo(0, 0));
    await pg.waitForTimeout(2500);
    const again = await pg.evaluate(() => [...window.__seen]);
    ok(!again.includes('is-report') && again.includes('is-open'),
       'and it does not start again when it scrolls back into view');

    /* Replay, then Skip part way through it. */
    await pg.evaluate(() => {
      const r = [...document.querySelectorAll('.clipbtn')].find((x) => /replay/i.test(x.textContent));
      r.click();
    });
    await pg.waitForTimeout(900);
    const midway = await pg.evaluate(() => document.querySelector('.screen').className);
    ok(!/is-open/.test(midway), `Replay starts it again from the report (${midway.trim()})`);

    await pg.evaluate(() => {
      const s = [...document.querySelectorAll('.clipbtn')].find((x) => /skip/i.test(x.textContent));
      s.click();
    });
    await pg.waitForTimeout(500);
    const skipped = await pg.evaluate(() => ({
      cls: document.querySelector('.screen').className,
      rows: [...document.querySelectorAll('.alf .ar.is-in')].length,
      caption: (document.querySelector('.cap-text') || {}).textContent,
    }));
    ok(/is-open/.test(skipped.cls) && skipped.rows === 3,
       `Skip ends it where it would have ended (${skipped.rows} findings showing)`);
    ok(/Monday/.test(skipped.caption || ''), `and on the last caption ("${(skipped.caption || '').trim()}")`);
    await ctx.close();
  }

  /* --------------------------------------------- 4. reduced motion */
  console.log('\n  REDUCED MOTION GOES STRAIGHT TO THE LIST');
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    const pg = await ctx.newPage();
    await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    await pg.evaluate(() => {
      window.__moved = 0;
      let last = '';
      const tick = () => {
        const s = document.querySelector('.screen');
        if (s && s.className !== last) { last = s.className; window.__moved++; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await pg.waitForTimeout(3000);
    const r = await pg.evaluate(() => ({
      moved: window.__moved,
      cls: document.querySelector('.screen').className,
      rows: [...document.querySelectorAll('.alf .ar.is-in')].length,
    }));
    ok(/is-open/.test(r.cls), 'it is at the list');
    ok(r.rows === 3, `with all ${r.rows} findings showing`);
    ok(r.moved <= 2, `and it got there without playing (${r.moved} change(s) of state)`);
    await ctx.close();
  }

  await b.close();
  console.log(bad ? `\n  ${bad} THING(S) WRONG WITH THE CLIP` : '\n  the clip plays once, skips, replays, and its list is in the server HTML');
  process.exit(bad ? 1 : 0);
})();
