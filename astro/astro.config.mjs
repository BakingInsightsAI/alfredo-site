import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import fs from 'node:fs';
import yaml from 'js-yaml';

/* The YAML in ../src/data is the one source of truth for every word on
   this site. The root build reads it through jinja2; this build reads the
   same files through the loader below, so a copy change lands on both at
   once and neither can drift. No text is ever typed into a component. */
function yamlLoader() {
  return {
    name: 'alfredo-yaml',
    transform(code, id) {
      if (!id.endsWith('.yaml') && !id.endsWith('.yml')) return null;
      return { code: `export default ${JSON.stringify(yaml.load(code))};`, map: null };
    },
    load(id) {
      if (!id.endsWith('.yaml') && !id.endsWith('.yml')) return null;
      return fs.readFileSync(id.split('?')[0], 'utf8');
    },
  };
}

export default defineConfig({
  site: 'https://bakinginsightsai.github.io',

  /* This IS the site now. Pages serves the staging repository from
     /alfredo-site-staging/ and production from the domain root, so the base
     is given at build time and defaults to staging. An island whose script
     URL points outside its own tree does not hydrate: it quietly 404s and
     the page then measures like a page with no JavaScript on it, which is
     why this is a real setting rather than a guess. */
  base: process.env.ASTRO_BASE || '/alfredo-site-staging',

  /* A directory this build OWNS, never the repository root.
     Astro empties outDir before it writes, so pointing it at the root does
     exactly what it says: it deleted the working tree, source, checks, git
     directory and all. The built files are copied up to the root by
     checks/rootbuild.sh, which names the files it copies. */
  outDir: './dist',

  build: {
    /* "file" keeps the URL shape the site already has: product.html, not
       product/index.html, so every existing link and every #anchor still
       works unchanged. */
    format: 'file',
    /* Not "_astro". Pages serves this repository through the built in
       Jekyll builder, which skips any directory whose name begins with an
       underscore, so the default would 404 every stylesheet and script.
       There is a .nojekyll at the root as well: belt and braces. */
    assets: 'astro-assets',
    inlineStylesheets: 'auto',
  },

  integrations: [react()],

  vite: {
    plugins: [yamlLoader()],
  },
});
