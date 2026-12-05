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
