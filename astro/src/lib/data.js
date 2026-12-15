/* Everything the pages are built from, exported by tools/export.py from
   build.py's own pipeline, so the YAML in src/data is the one place any word
   on this site is written: the data, with the FAQ braces resolved, plus the
   structured data and the canonical URL for each page.

   There used to be an override layer here. While this site was a preview
   under /next/ beside a published site that had to stay byte for byte, newer
   wording lived in `next:` blocks that the root build never read and these
   pages preferred. This site IS the published site now, so those blocks are
   folded back into the keys they overrode and the layer is gone: what the
   YAML says is what the page says, with nothing in between. */
import content from './content.json';

export const { site, home, product, pages, pilot, record, faq, industries } = content.data;
export const perPage = content.pages;
