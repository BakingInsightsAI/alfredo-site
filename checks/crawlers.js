/* The two files nobody reads and everybody obeys, and the links in them.

   robots.txt. Production names thirteen crawlers one by one. A bare
   "User-agent: *  Allow: /" already permits every one of them, so this is
   not about access: several of them look for their own name and treat its
   absence as a reason to be careful, and this fails if any of the names
   Sid listed has gone missing from the file, or if the Sitemap line has.

   Staging is the opposite rule and the more important one. It must stay
   exactly two lines, disallowing everything, naming no sitemap, and every
   staging page must carry the noindex meta. A staging site that is
   indexable competes with the real one for the same words, and nobody
   notices for months.

   The links. Every address in sitemap.xml and every link in llms.txt has
   to be a page that exists. Both files are written with the live origin
   in them, so each address is mapped onto whatever is being served here
   and fetched from this build: fetching the live site instead would say
   nothing about the build about to be pushed.

   And the six industry links in the footer sentence, on every page, since
   those six pages are reachable from the chrome nowhere else.

       node checks/crawlers.js
       PROD_ROOT=checks/.work/pagesroot/alfredo-prod node checks/crawlers.js  */
const fs = require('fs');
const path = require('path');
const { ENGINE, launch } = require('./engine.js');
const { INDUSTRY, pages: ALL_PAGES } = require('./pages.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const REPO = path.resolve(__dirname, '..');
/* The production shaped copy checks/prodshape.sh builds. Without it the
   production half of this check is skipped, and saying so is the point:
   a skip that prints nothing is a pass nobody earned. */
const PROD_ROOT = process.env.PROD_ROOT || path.join(REPO, 'checks/.work/prodshape');
const LIVE = 'https://bakinginsightsai.com/';

const WANT_AGENTS = [
  'Googlebot', 'Bingbot',
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User',
  'ClaudeBot', 'Claude-User', 'Claude-SearchBot',
  'PerplexityBot', 'Perplexity-User',
  'Google-Extended', 'Applebot', 'Applebot-Extended',
];

let bad = 0;
const ok = (good, words) => { if (!good) bad++; console.log(`    ${good ? 'pass' : 'FAIL'}  ${words}`); };

/* Every address in the two machine files, as a path under this build. */
function linksIn(root) {
  const out = [];
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  for (const m of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) out.push(['sitemap.xml', m[1]]);
  const llms = fs.readFileSync(path.join(root, 'llms.txt'), 'utf8');
  for (const m of llms.matchAll(/\((https?:\/\/[^)]+)\)/g)) out.push(['llms.txt', m[1]]);
  for (const m of llms.matchAll(/^- (?:Request a demo|Email|Instagram|Facebook): (https?:\/\/\S+)/gm)) out.push(['llms.txt', m[1]]);
  return out;
}

(async () => {
  console.log(`\n  engine: ${ENGINE}\n\n  ROBOTS.TXT`);
  const staging = fs.readFileSync(path.join(REPO, 'robots.txt'), 'utf8');
  ok(staging.trim() === 'User-agent: *\nDisallow: /',
     `staging robots disallows everything and says nothing else: ${JSON.stringify(staging.trim())}`);
  ok(!/Sitemap:/i.test(staging), 'staging robots names no sitemap');

  const prodRobots = path.join(PROD_ROOT, 'robots.txt');
  if (!fs.existsSync(prodRobots)) {
    bad++;
    console.log(`    FAIL  no production robots.txt at ${prodRobots}. Run checks/prodshape.sh first.`);
  } else {
    const prod = fs.readFileSync(prodRobots, 'utf8');
    const missing = WANT_AGENTS.filter((a) => !new RegExp(`^User-agent: ${a}$`, 'm').test(prod));
    ok(missing.length === 0,
       `production robots names all ${WANT_AGENTS.length} crawlers` + (missing.length ? `, MISSING: ${missing.join(', ')}` : ''));
    /* Named and then disallowed would be worse than not named at all. */
    const denied = WANT_AGENTS.filter((a) => {
      const m = prod.match(new RegExp(`^User-agent: ${a}\\n([^\\n]*)`, 'm'));
      return !m || m[1].trim() !== 'Allow: /';
    });
    ok(denied.length === 0, 'every named crawler is allowed' + (denied.length ? `, NOT: ${denied.join(', ')}` : ''));
    ok(/^Sitemap: https:\/\/\S+\/sitemap\.xml$/m.test(prod), 'production robots keeps its Sitemap line');
    ok(!/^Disallow: \/$/m.test(prod), 'production robots disallows nothing');
  }

  const b = await launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const pg = await ctx.newPage();

  console.log('\n  STAGING STAYS OUT OF SEARCH');
  let noindexed = 0;
  for (const p of ALL_PAGES()) {
    await pg.goto(BASE + p, { waitUntil: 'domcontentloaded' });
    const has = await pg.evaluate(() => {
      const m = document.querySelector('meta[name="robots"]');
      return m ? m.getAttribute('content') : null;
    });
    if (has && /noindex/.test(has)) noindexed++;
  }
  ok(noindexed === ALL_PAGES().length,
     `every staging page carries noindex (${noindexed} of ${ALL_PAGES().length})`);

  console.log('\n  EVERY ADDRESS IN THE MACHINE FILES IS A PAGE');
  const links = linksIn(REPO);
  ok(links.length > 0, `addresses found: ${links.length}`);
  let checked = 0;
  for (const [file, url] of links) {
    if (!url.startsWith(LIVE)) continue;        // mail and the social sites are not this build's
    const local = BASE + url.slice(LIVE.length);
    const r = await pg.goto(local, { waitUntil: 'domcontentloaded' });
    const code = r ? r.status() : 0;
    checked++;
    ok(code === 200, `${file.padEnd(12)} ${url.slice(LIVE.length) || '/'} is ${code}`);
  }
  ok(checked === links.filter(([, u]) => u.startsWith(LIVE)).length && checked > 0,
     `${checked} address(es) actually fetched`);

  console.log('\n  THE SIX INDUSTRY LINKS IN THE FOOTER');
  await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
  const hrefs = await pg.evaluate(() =>
    [...document.querySelectorAll('footer a')].map((a) => a.getAttribute('href')));
  for (const want of INDUSTRY) {
    ok(hrefs.includes(want), `the footer links to ${want}`);
  }

  await ctx.close();
  await b.close();
  console.log(bad ? `\n  ${bad} PROBLEM(S) IN WHAT A CRAWLER IS TOLD\n` : '\n  the crawlers are told the right thing and every address is a page\n');
  process.exit(bad ? 1 : 0);
})();
