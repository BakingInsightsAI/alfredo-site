/* The pages this site serves, in one place.

   Every check that sweeps "every page" used to carry its own copy of the
   list, which meant adding a page meant finding every copy. The six
   industry pages were added in v23 and the first sweep after that said
   "all 6 pages clean" while six pages went unread: a check that measures
   nothing reports a pass, and a hard coded list is how that happens
   quietly.

   STORY is the five chapters and the questions page, in the order a
   reader walks them. INDUSTRY is the six landing pages, which are not
   chapters. ALL is what a sweep should read unless it has a reason not
   to, and PAGES env still overrides it for a one page run.            */
const STORY = ['index.html', 'product.html', 'honesty.html', 'pricing.html', 'pilot.html', 'faq.html'];
const INDUSTRY = ['restaurants.html', 'bars.html', 'breweries.html', 'cafes.html', 'bakeries.html', 'food-trucks.html'];
const ALL = [...STORY, ...INDUSTRY];

/* The list a check should sweep: PAGES if the caller set it, else all. */
const pages = () => (process.env.PAGES ? process.env.PAGES.split(',') : ALL);

module.exports = { STORY, INDUSTRY, ALL, pages };
