/* Every copy rule, measured in a browser on the built pages.

   These are the rules in CLAUDE.md section 3: the banned words, the banned
   phrases, no contractions, no em or en dashes, no arrows, and no capitals
   except the two shapes the design calls for. They used to live in the
   scratch harness beside the contrast sweep, which meant the rules the site
   is written to could be wiped with a temporary folder. They live with the
   site now.

   Everything a reader sees is read as rendered, alt text included, so a
   rule cannot be slipped past by putting the words in an attribute or by
   setting them in capitals from the stylesheet.

   Usage: node checks/words.js [page ...]                                 */
const { chromium } = require('playwright');
const { pages: ALL_PAGES } = require('./pages.js');
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const ARGS = process.argv.slice(2).filter(a => a.endsWith('.html'));
const ALL = ARGS.length ? ARGS
  : ALL_PAGES();

let fails = 0;
const ok = (c, m) => { console.log('    ' + (c ? 'pass  ' : 'FAIL  ') + m); if (!c) fails++; };

const BANNED = ['intelligence', 'segments', 'dayparts', 'margin bleed', 'repricing queue',
  'till', 'A/B', 'upload', 'photograph', 'confidence score', 'loop', 'venue', 'operators',
  'dwell', 'avg', 'tracked revenue', 'proactive'];

/* Phrases, not words. These are the shapes mechanism talk takes when it
   slips back in: how long Alfredo looks at, what it treats as the point to
   measure from, and how it counts and compares. A reader is told what they
   see and what they decide; how the answer is arrived at is not this site's
   subject. Written as phrases because each word in them is innocent on its
   own. */
const BANNED_PHRASES = [
  // the film, which must never say how Alfredo compares or counts
  'starting point', 'baseline', 'four weeks before', 'counts the',
  // claims the site does not make about itself or about anyone else
  'does the homework', 'you run the restaurant', 'you run the room',
  'the only', 'nobody else', 'no one else',
  /* The POS, everywhere, is "the POS system you already use". The short
     form reads the same to a person and is a different promise to a
     reader deciding whether their own till is covered, and once one page
     says it the next one copies it. The full phrase does not contain the
     short one, so this fails on the short form only. */
  'the POS you already use',
  // three answers, before there were four. Both the count and the two
  // lines that were retired with it.
  'three words', 'one of three', 'three ways',
  'alfredo watches the numbers',
  'we could not find one that suggested',
  'a report tells you what happened',
];

/* "proactive" is banned as a claim of difference, not as a word. It is on
   the single word list below rather than here, because the rule is that it
   never appears in visible copy at all. */

/* No AI product and no AI company is named anywhere a reader can see.
   The site answers the chatbot objection by saying what a chatbot is
   given and what Alfredo is connected to, which is true of every one of
   them, and which does not date the moment a name changes hands. A name
   would also read as a comparison the site has not run.

   "AI" itself is not on this list and must not be: the image disclosure
   on every page says the pictures are AI generated, and the privacy
   answer promises your data is never used to train AI models. It is the
   names that are banned, not the two letters.

   Matched whole word and case insensitively, so "Copilot", "copilot"
   and "CoPilot" are one rule. */
const AI_NAMES = [
  'ChatGPT', 'GPT', 'OpenAI', 'Anthropic', 'Claude', 'Gemini', 'Bard',
  'Copilot', 'Llama', 'Mistral', 'Perplexity', 'Grok', 'DeepSeek',
  'Midjourney', 'Sora', 'Siri', 'Alexa', 'Watson', 'Cortana',
];

(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });
  console.log('\n  WORDS, in everything a reader sees, alt text included');
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const pg = await ctx.newPage();
    const found = { banned: [], phrase: [], contraction: [], dash: [], arrow: [], caps: [] , braces: [], ai: [] };
    for (const p of ALL) {
      await pg.goto(BASE + p, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(400);
      const r = await pg.evaluate(() => {
        const alt = [...document.querySelectorAll('img[alt], [aria-label]')]
          .map(e => e.getAttribute('alt') || e.getAttribute('aria-label')).filter(Boolean).join(' . ');
        /* No capitals, anywhere, by either route: typed into the
           copy, or made by the stylesheet.

           This used to let through anything small and tracked, on the
           grounds that the brief asked for an uppercase eyebrow label.
           Nothing on the site is built that way any more, and the one
           thing that was, the pricing badge, was 12px with .08em of
           tracking: exactly the shape of the exemption, so THE FULL
           PICTURE sat on the pricing page and this check called it
           house style. The exemption is gone. If a capitalised label is
           ever wanted again it goes in the YAML as capitals, where the
           reader of the YAML can see it. */
        const caps = [];
        const braces = [];
        document.querySelectorAll('body *').forEach(e => {
          /* Script and style source is not copy. Every other text check
             in this suite already says so; this one did not, and the
             only reason it never mattered is that the site had one
             inline script of one line with no capitals in it. Against a
             build that inlines a hydration script it read URL and JSON
             out of minified JavaScript and called them a copy fault.
             The rule is unchanged: what it reads is. */
          if (e.closest('script, style, noscript, template')) return;
          const t = [...e.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim())
            .map(n => n.nodeValue.trim()).join(' ');
          if (!t) return;
          const cs = getComputedStyle(e);
          if (/[{}]/.test(t)) braces.push('"' + t.slice(0, 60) + '"');
          if (cs.textTransform === 'uppercase') {
            caps.push('[set in caps by the stylesheet, ' + parseFloat(cs.fontSize) + 'px] "' + t.slice(0, 40) + '"');
          }
          const words = t.match(/\b[A-Z]{3,}\b/g) || [];
          words.filter(w => !['POS', 'FAQ', 'USPTO', 'IPA'].includes(w)).forEach(w => caps.push('typed: ' + w));
        });
        /* innerText is what is laid out, so script and style never
           reach it; the walk above needed telling. */
        return { text: document.body.innerText, alt, caps , braces };
      });
      const hay = (r.text + ' . ' + r.alt);
      BANNED.forEach(w => {
        const re = new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
        if (re.test(hay)) found.banned.push(p + ': ' + w);
      });
      AI_NAMES.forEach(w => {
        const re = new RegExp('\\b' + w + '\\b', 'i');
        const m = hay.match(re);
        if (m) { found.ai.push(p + ': ' + m[0]); }
      });
      BANNED_PHRASES.forEach(w => {
        const re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        const m = hay.match(re);
        if (m) {
          const at = hay.toLowerCase().indexOf(m[0].toLowerCase());
          found.phrase.push(p + ': "' + hay.slice(Math.max(0, at - 24), at + m[0].length + 24).replace(/\s+/g, ' ').trim() + '"');
        }
      });
      (hay.match(/\b\w+['’](?:t|re|ve|ll|m)\b/g) || []).forEach(x => found.contraction.push(p + ': ' + x));
      (hay.match(/[–—]/g) || []).forEach(() => found.dash.push(p));
      (hay.match(/[→←↓↑➤➜]/g) || []).forEach(x => found.arrow.push(p + ': ' + x));
      r.caps.forEach(x => found.caps.push(p + ': ' + x));
      r.braces.forEach(x => found.braces.push(p + ': ' + x));
    }
    ok(!found.banned.length, 'no banned word on any page' + (found.banned.length ? ': ' + found.banned.join(', ') : ''));
    ok(!found.phrase.length, 'no banned phrase on any page, so no starting point, baseline, fixed number of weeks or counting'
      + (found.phrase.length ? ': ' + found.phrase.join(' | ') : ''));
    ok(!found.ai.length, 'no AI product or company is named on any page'
      + (found.ai.length ? ': ' + found.ai.join(', ') : ''));
    ok(!found.contraction.length, 'no contractions' + (found.contraction.length ? ': ' + found.contraction.join(', ') : ''));
    ok(!found.dash.length, 'no em or en dashes' + (found.dash.length ? ': ' + [...new Set(found.dash)].join(', ') : ''));
    ok(!found.arrow.length, 'no arrows' + (found.arrow.length ? ': ' + found.arrow.join(', ') : ''));
    /* A brace on the page means a token the build was supposed to fill
       and did not. build.py used to walk faq.yaml alone, so {prices} in
       pages.yaml reached the reader as the word. */
    ok(!found.braces.length, 'no page shows a placeholder the build should have filled' + (found.braces.length ? ': ' + [...new Set(found.braces)].slice(0, 5).join(' | ') : ''));
    ok(!found.caps.length, 'nothing is set in capitals, by the copy or by the stylesheet' + (found.caps.length ? ': ' + [...new Set(found.caps)].slice(0,5).join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fails ? `\n  ${fails} COPY RULE(S) BROKEN` : '\n  every copy rule holds on every page');
  process.exit(fails ? 1 : 0);
})();
