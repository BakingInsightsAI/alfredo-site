/* The six industry words, in the hero sentence and in one answer.

   The six pages written for restaurants, bars, breweries, cafes,
   bakeries and food trucks were reachable from the footer, the sitemap
   and llms.txt, and from nowhere a reader looks. Now the words
   themselves lead there, in two sentences that already named them.

   The thing that can go wrong here is not the link. It is the sentence:
   a split that drops a comma, doubles a word, links the wrong page, or
   turns one line of prose into a list of six buttons. So this reads the
   rendered sentence back and holds it to the string in the YAML,
   character for character, and then asks of each link that it goes
   where its word says, that the file is really there, and that it is
   still a word in a line rather than a thing on its own.

       node checks/industrylinks.js
       ENGINE=webkit BASE=.../ node checks/industrylinks.js          */
const { ENGINE, launch } = require('./engine.js');
const fs = require('fs');
const path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const ROOT = process.env.AI_TREE || path.join(__dirname, '.work/pagesroot/alfredo-site-staging');

/* The six, and the page each one belongs to, read from the data rather
   than written here: a seventh page, or a renamed one, is then this
   check's business without anybody remembering to come back. */
const yaml = fs.readFileSync(path.join(__dirname, '../src/data/industries.yaml'), 'utf8');
const WORDS = [];
{
  let out = null;
  for (const line of yaml.split('\n')) {
    const w = line.match(/^\s*footer_word:\s*"(.+)"\s*$/);
    const o = line.match(/^\s*output:\s*"?([a-z0-9-]+\.html)"?\s*$/);
    if (o) out = o[1];
    if (w) WORDS.push({ word: w[1], href: out });
  }
}

/* The two sentences, as the YAML writes them, with the folded line
   breaks YAML allows turned back into the single spaces a browser
   renders them as. */
const flat = (t) => t.replace(/\s+/g, ' ').trim();
const home = fs.readFileSync(path.join(__dirname, '../src/data/home.yaml'), 'utf8');
const faqSrc = fs.readFileSync(path.join(__dirname, '../src/data/faq.yaml'), 'utf8');
const HERO = flat((home.match(/\n  lede: >-\n([\s\S]*?)\n  #/) || [])[1] || '');
const ANSWER = flat((faqSrc.match(/\n    a: "(Alfredo is for independent[^"]+)"/) || [])[1] || '');

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

(async () => {
  const b = await launch();
  console.log(`  engine: ${ENGINE}`);
  ok(WORDS.length === 6, `six industry words in the data (${WORDS.length}: ${WORDS.map((w) => w.word).join(', ')})`);
  ok(!!HERO && !!ANSWER, 'and both sentences were read out of the YAML');

  const places = [
    ['index.html', '.lede-sub', HERO, 'the hero sentence'],
    ['faq.html', '.ans', ANSWER, 'the answer about who it is for'],
  ];

  for (const [w, h] of [[1440, 900], [390, 844]]) {
    console.log(`\n  ${w} BY ${h}`);
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500 });
    const pg = await ctx.newPage();
    for (const [page, sel, sentence, what] of places) {
      await pg.goto(BASE + page, { waitUntil: 'networkidle' });
      /* The questions page keeps its answers folded away, and a folded
         box has no size to measure. */
      await pg.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
      await pg.waitForTimeout(250);
      const r = await pg.evaluate(([s, want]) => {
        const nodes = [...document.querySelectorAll(s)];
        const el = nodes.find((n) => n.querySelector('.ind-link')) || nodes[0];
        if (!el) return { none: true };
        const links = [...el.querySelectorAll('.ind-link')];
        const box = el.getBoundingClientRect();
        const own = getComputedStyle(el).color;
        return {
          text: (el.textContent || '').replace(/\s+/g, ' ').trim(),
          n: links.length,
          links: links.map((a) => {
            const lb = a.getBoundingClientRect();
            const cs = getComputedStyle(a);
            return {
              word: (a.textContent || '').trim(),
              href: a.getAttribute('href'),
              colour: cs.color,
              line: cs.textDecorationLine,
              offset: cs.textUnderlineOffset,
              h: Math.round(lb.height),
              inside: lb.left >= box.left - 0.5 && lb.right <= box.right + 0.5,
              /* A word in a line, not a block of its own: its box is a
                 part of the paragraph's width, never the whole of it. */
              part: lb.width < box.width - 1,
            };
          }),
          own,
        };
      }, [sel, sentence]);
      const tag = `${what.padEnd(28)}`;
      if (r.none) { ok(false, `${tag} is not on ${page}`); continue; }
      ok(r.text === sentence, `${tag} reads exactly as the YAML writes it`);
      if (r.text !== sentence) console.log(`        page: ${r.text}\n        yaml: ${sentence}`);
      ok(r.n === 6, `${tag} carries six links (${r.n})`);
      for (const want of WORDS) {
        const got = r.links.find((l) => l.word === want.word);
        ok(!!got && got.href === want.href,
           `${tag} ${want.word} goes to ${want.href}${got ? (got.href === want.href ? '' : ', BUT to ' + got.href) : ', BUT the word is not a link'}`);
      }
      ok(r.links.every((l) => l.colour === r.own),
         `${tag} every link is the colour of the words around it`);
      ok(r.links.every((l) => l.line.includes('underline')),
         `${tag} and each one is underlined`);
      ok(r.links.every((l) => l.h >= 44),
         `${tag} and each is at least 44px to press (${r.links.map((l) => l.h).join(', ')})`);
      ok(r.links.every((l) => l.inside && l.part),
         `${tag} and each is a word inside the sentence, not a block`);
    }
    await ctx.close();
  }

  /* Every page a word points at really answers, and really is that
     page. Asked for over HTTP rather than looked up on disk: a file
     that exists and a link that works are not the same claim. */
  console.log('\n  AND THE PAGES THEMSELVES');
  {
    const ctx = await b.newContext();
    const pg = await ctx.newPage();
    for (const w of WORDS) {
      const res = await pg.goto(BASE + w.href, { waitUntil: 'domcontentloaded' }).catch(() => null);
      const code = res ? res.status() : 0;
      const h1 = res ? await pg.evaluate(() => {
        const h = document.querySelector('h1');
        return h ? h.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) : null;
      }) : null;
      ok(code === 200 && !!h1, `${w.word.padEnd(12)} ${w.href.padEnd(20)} ${code}${h1 ? `  "${h1}"` : '  no heading'}`);
    }
    await ctx.close();
  }

  await b.close();
  console.log(bad ? `\n  ${bad} THING(S) WRONG WITH THE INDUSTRY LINKS` : '\n  both sentences are themselves, and all twelve words lead somewhere');
  process.exit(bad ? 1 : 0);
})();
