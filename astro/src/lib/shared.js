/* Where the files both builds share actually sit.

   This build was once a preview at /alfredo-site-staging/next/, beside the
   site at /alfredo-site-staging/, and it pointed one level up at the
   photographs, fonts and logos that were already there rather than
   committing a second set of forty images.

   It is the site now and sits in the same folder as them, so the prefix is
   empty. The same change was made in v15.css, where the four @font-face
   rules pointed at '../fonts/'. */
export const SHARED = '';

export const asset = (p) => SHARED + p.replace(/^\.?\//, '');

/* A sentence split into the six industry words and the text between
   them, so each word can be the link to its own page.

   This was the footer's alone until v29. It is three sentences now, in
   the footer, the home page hero and one answer on the questions page,
   and all three split the same way for the same reason: the list is
   driven off industries.yaml rather than written out here, so a seventh
   page would link itself and a renamed one could not leave a dead word
   behind.

   The split never invents text and never drops any. Every character of
   the sentence comes back, in order, either as a part with a link or as
   a part without one, which is what lets the rendered sentence stay the
   string it was and what lets a check compare the two.

   A word the sentence does not contain is simply not linked. */
export const industryParts = (sentence, pages) => {
  const words = pages.map((p) => ({ word: p.footer_word, href: p.output })).filter((w) => w.word);
  const parts = [];
  let rest = sentence;
  while (rest) {
    let best = null;
    for (const w of words) {
      const at = rest.indexOf(w.word);
      if (at >= 0 && (!best || at < best.at)) best = { at, ...w };
    }
    if (!best) { parts.push({ text: rest }); break; }
    if (best.at > 0) parts.push({ text: rest.slice(0, best.at) });
    parts.push({ text: best.word, href: best.href });
    rest = rest.slice(best.at + best.word.length);
  }
  return parts;
};
