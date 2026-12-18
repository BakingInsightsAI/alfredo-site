/* The words in the YAML that must still be on the page.

   The old version of this compared the rebuild against the site at the
   root, string for string. That question died with v15: the two are
   different sites now, and a diff between them would be noise.

   The idea behind it is the one worth keeping. The content lives in
   src/data/*.yaml, the pages are supposed to render it, and the way a
   rebuild loses something is quietly: a key stops being read and the
   sentence it held is simply gone, with nothing failing.

   So this takes the YAML, through the same export the pages read, and
   asks each page for the text it is supposed to be showing. Every
   entry below is a path into that content and the page that has to
   carry it. A path that resolves to a list means every item in the
   list has to be there.

       node checks/parity.js
       BASE=.../ node checks/parity.js                            */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const EXE = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const CONTENT = process.env.CONTENT ||
  path.join(__dirname, '..', 'astro', 'src', 'lib', 'content.json');

/* Which of the YAML's words each page is responsible for. */
const MUST = {
  'index.html': [
    'home.v15.intro_word', 'home.v15.lede', 'home.v15.cta_call', 'home.v15.cta_think',
    /* v28: the proof line is in two halves now, with the partner's
       mark between them, so both halves are asked for. */
    'home.proof.claim_before', 'home.proof.claim_after',
    'home.v15.scene_heading', 'home.v15.scene_say',
    'home.v15.brain_line', 'home.v15.close_lead', 'home.v15.price_line',
    'home.v15.sources[].name', 'home.v15.sources[].line',
    'site.founding.body', 'site.founding.audience',
  ],
  /* v26: the page is five sections, not a walk through eleven parts.
     What it carries is the hero, the weekly list's own chapter, the four
     jobs, the full list and the close. The chapters whose stages are
     behind a tab do not show their own name, heading and body any more,
     and the five whose stages came off the page show nothing at all:
     their copy is still in product.yaml and their components are still
     in components/stages, which is what the README there is for, but a
     string this page does not show is not this page's to carry. */
  'product.html': [
    'product.intro.heading', 'product.intro.lede', 'product.demo_note',
    'product.hero_sources_label', 'product.week_intro',
    'product.outcomes.eyebrow', 'product.outcomes.heading',
    'product.outcomes.tabs[].name', 'product.outcomes.tabs[].lede', 'product.outcomes.tabs[].also',
    'product.full_list.eyebrow', 'product.full_list.heading', 'product.full_list.foot',
    'product.full_list.items[].name', 'product.full_list.items[].line',
    'product.close.heading', 'product.close.body',
    'pages.honesty.verdicts[].word', 'pages.honesty.verdicts[].meaning',
  ],
  'honesty.html': [
    'pages.honesty.heading', 'pages.honesty.subline', 'pages.honesty.promises_heading',
    'pages.honesty.promises[].name', 'pages.honesty.promises[].body',
    'pages.honesty.verdicts[].word', 'pages.honesty.verdicts_close',
    'pages.honesty.real.heading', 'pages.honesty.real.body', 'pages.honesty.real.note',
    'pages.honesty.bridge_heading', 'pages.honesty.bridge',
    'pages.honesty.quotes[].quote', 'pages.honesty.examples_note',
    'record.heading', 'record.intro', 'record.rows[].action', 'record.rows[].note',
  ],
  'pricing.html': [
    'pages.pricing.heading', 'pages.pricing.lede', 'pages.pricing.heading_note',
    'pages.pricing.tiers[].name', 'pages.pricing.tiers[].who', 'pages.pricing.tiers[].price',
    'pages.pricing.tiers[].features[]',
    'pages.pricing.compare_heading', 'pages.pricing.compare_rows[]',
    'pages.pricing.compare_note', 'pages.pricing.compare_soft', 'pages.pricing.compare_gold',
    'pages.pricing.faq[].q', 'pages.pricing.faq[].a',
    'pages.pricing.cta_heading', 'pages.pricing.cta_body',
    /* the price lock line lives on this page and no other */
    'site.founding.support',
  ],
  'pilot.html': [
    'pilot.subhead', 'pilot.hero_line', 'pilot.brand_line',
    'pilot.built_heading', 'pilot.built_body', 'pilot.how_heading', 'pilot.how_body',
    'pilot.how_close', 'pilot.where_heading', 'pilot.where[]',
    'pilot.form_heading', 'pilot.form_lede', 'pilot.form_pos_note',
    'pilot.form_locations.legend', 'pilot.form_locations.choices[]',
    // v33 made the food truck the fifth photographed tile, so places.trucks,
    // which was the drawing's own caption, no longer exists in the YAML.
    // This list kept asking for it and parity.js has failed since.
    'pilot.places.heading', 'pilot.places.cards[].label',
    'site.getting_started.heading', 'site.getting_started.steps[].name', 'site.getting_started.steps[].body',
  ],
  'faq.html': [
    'faq.heading', 'faq.lede', 'faq.sections[].heading',
    'faq.entries[].q', 'faq.entries[].a',
    'faq.cta_heading', 'faq.cta_body',
  ],
};

/* Every page carries these. */
const EVERYWHERE = ['site.footer_line', 'site.plain_sentence', 'site.contact.email'];

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };
const flat = (s) => String(s).replace(/\s+/g, ' ').trim();

/* Resolve a path like a.b[].c into every string it names. */
function pick(root, spec) {
  let nodes = [root];
  for (const step of spec.split('.')) {
    const list = step.endsWith('[]');
    const key = list ? step.slice(0, -2) : step;
    const next = [];
    for (const n of nodes) {
      if (n === undefined || n === null) continue;
      const v = key ? n[key] : n;
      if (v === undefined || v === null) continue;
      if (list && Array.isArray(v)) next.push(...v); else next.push(v);
    }
    nodes = next;
  }
  return nodes.flat(9).filter((x) => typeof x === 'string' && x.trim().length > 2).map(flat);
}

(async () => {
  if (!fs.existsSync(CONTENT)) {
    console.log(`\n  CANNOT READ ${CONTENT}. Run astro/tools/export.py first.`);
    process.exit(1);
  }
  const data = JSON.parse(fs.readFileSync(CONTENT, 'utf8')).data;
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--headless=new'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const pg = await ctx.newPage();

  let checked = 0;
  for (const [page, specs] of Object.entries(MUST)) {
    const r = await pg.goto(BASE + page, { waitUntil: 'networkidle' });
    if (!r || r.status() !== 200) {
      console.log(`\n  CANNOT READ ${BASE}${page}: HTTP ${r ? r.status() : 'no response'}`);
      process.exit(1);
    }
    await pg.waitForTimeout(400);
    /* Everything the page says, including what is behind a disclosure
       or a tab: a question whose answer is in a closed details, or a job
       behind a pane a reader has not pressed yet, is still on the page,
       and innerText alone would not see either. Both are opened rather
       than read out of the markup, so what is counted is still text that
       renders, not a string that happens to be in the document. */
    const text = flat(await pg.evaluate(() => {
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      document.querySelectorAll('.opane[hidden]').forEach((x) => x.removeAttribute('hidden'));
      return document.body.innerText;
    }));

    /* The published site at the root and the rebuild under /next/ are
       built from one set of YAML files, and the root is frozen byte for
       byte, so copy that has moved on in the rebuild lives in a `next`
       block rather than over the top of what the live site still says.
       Where a string has been superseded that way, the page is expected
       to carry the new wording, not the old: this check would otherwise
       demand that /next/ keep saying something it deliberately stopped
       saying. Each pair names the reason. */
    const SUPERSEDED = {
      /* Every entry that pointed at a `next.*` path is gone. Those paths were
         the override layer that let a preview say something newer than the
         published site beside it; the preview is the site and the values are
         folded back into the keys they overrode, so the YAML path IS what the
         page says and there is nothing to redirect.
         What is left is the other kind: a line still in the YAML that the
         page deliberately stopped saying. null means exactly that, and each
         one names why, so no line can quietly fall off a page unexplained. */
      'home.proof.day_one': [null, 'the 57 card left the product hero: it is the Costs part\'s own result and was on the page twice'],
      'pages.honesty.bridge': ['pages.honesty.bridge_teaser', 'the origin story is About\'s; this page links to it'],
      'pages.pricing.heading_note': [null, 'said once, under the prices, instead of twice'],
      'pages.pricing.compare_rows[]': ['pages.pricing.compare_consultant', 'the rows are a scale now; the figures are in the bars'],
      'pages.pricing.compare_soft': [null, 'the consultant row says it already'],
      'pages.pricing.compare_note': [null, 'the checked date is on the scale itself'],
    };

    const missing = [];
    let n = 0;
    for (const spec of specs.concat(EVERYWHERE)) {
      const wanted = pick(data, spec);
      if (!wanted.length) { missing.push(`${spec} resolves to nothing in the YAML`); continue; }
      const sup = SUPERSEDED[spec];
      for (const w of wanted) {
        n++;
        if (text.includes(w)) continue;
        if (sup) {
          /* Superseded: the replacement has to be on the page instead,
             so this is still a check and not an exemption. */
          if (sup[0] === null) continue;
          const subs = pick(data, sup[0]);
          if (subs.some((x) => text.includes(x))) continue;
          missing.push(`${spec} is superseded by ${sup[0]}, which is not on the page either`);
          continue;
        }
        missing.push(`${spec}: "${w.slice(0, 56)}"`);
      }
    }
    checked += n;
    ok(missing.length === 0,
       `${page.padEnd(13)} ${n} string(s) from the YAML${missing.length ? ', MISSING ' + missing.length + ': ' + missing.slice(0, 3).join(' | ') : ', every one of them on the page'}`);
  }

  await b.close();
  console.log(`\n  ${checked} strings checked against the YAML the pages are built from`);
  console.log(bad ? `\n  ${bad} PAGE(S) ARE MISSING WORDS THEY SHOULD CARRY` : '\n  every page still says what its YAML says');
  process.exit(bad ? 1 : 0);
})();
