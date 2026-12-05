/* The stylesheet parses, and the browser keeps what is in it.

   A comment that closes twice is not an error anybody sees. The file
   still loads, the pages still render, and one rule in the middle of it
   is quietly dropped: the browser reads the stray prose as a selector
   and swallows what follows. That is exactly what happened to the rule
   that moves the header clear of the staging banner, and the whole
   suite stayed green, because every check downstream was measuring a
   page in which the rule had never existed.

   Two things, then:

   1. Every comment in the source opens once and closes once. This is
      read off the file, because by the time the browser has it the
      evidence is gone.
   2. The browser kept roughly as many rules as the file declares. A
      swallowed rule shows up as a count that is short.

       node checks/css.js                                             */
const fs = require('fs');
const path = require('path');
const { ENGINE, launch } = require('./engine.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const FILE = process.env.CSS_FILE || path.join(__dirname, '..', 'astro', 'public', 'v15.css');
const CSS_URL = process.env.CSS_URL || 'v15.css';

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const src = fs.readFileSync(FILE, 'utf8');

  /* ------------------------------------------- 1. comments are balanced */
  const trouble = [];
  let depth = 0;
  for (const m of src.matchAll(/\/\*|\*\//g)) {
    const line = src.slice(0, m.index).split('\n').length;
    if (m[0] === '/*') { if (depth) trouble.push(`line ${line}: a comment opens inside another`); depth++; }
    else { if (!depth) trouble.push(`line ${line}: a comment closes with none open`); else depth--; }
  }
  if (depth) trouble.push(`the file ends with ${depth} comment(s) still open`);
  ok(trouble.length === 0,
     `every comment opens once and closes once${trouble.length ? ', BUT ' + trouble.slice(0, 3).join(' | ') : ''}`);

  /* --------------------------------- 2. the browser kept what it was given */
  /* Count the blocks at the top level of the file, with comments taken
     out first, and compare that with what the browser ended up holding.
     A stray close swallows the rules after it, so the browser's count
     comes up short. Top level only, because counting what is nested
     means re-implementing the cascade. */
  const bare = src.replace(/\/\*[\s\S]*?\*\//g, '');
  let level = 0, declared = 0;
  for (const ch of bare) {
    if (ch === '{') { if (level === 0) declared++; level++; }
    else if (ch === '}') level = Math.max(0, level - 1);
  }

  const b = await launch();
  const pg = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
  const kept = await pg.evaluate((url) => {
    const sheet = [...document.styleSheets].find((s) => s.href && s.href.includes(url));
    if (!sheet) return -1;
    try { return sheet.cssRules.length; } catch (e) { return -2; }
  }, CSS_URL);
  await b.close();

  ok(kept > 0, `the browser parsed ${CSS_URL} at all (${kept} rule(s) at the top level)`);
  ok(kept === declared,
     `and kept all ${declared} of the blocks the file declares at the top level${kept === declared ? '' : `, BUT it has ${kept}: ${declared - kept} WERE SWALLOWED`}`);

  console.log(bad ? `\n  ${bad} THING(S) WRONG WITH THE STYLESHEET` : '\n  the stylesheet parses and the browser kept every rule in it');
  process.exit(bad ? 1 : 0);
})();
