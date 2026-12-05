# astro: the v14 rebuild, published as a preview under /next/

The current site at the staging root is rendered by `../build.py` from
`../src/templates`. Nothing in this folder touches it.

    npm install
    npm run build        writes ../next

## Where the content comes from

`../src/data/*.yaml`, through `tools/export.py`, which runs build.py's own
pipeline (the YAML, then the FAQ brace substitution, then the structured
data and the canonical URL per page) and writes `src/lib/content.json`.
Running build.py rather than reimplementing it in JavaScript is the point:
a second implementation of a thing that has to agree with the first is how
two builds drift apart.

    python3.13 tools/export.py --check     fail if the export has drifted
    python3.13 tools/tokens.py --check     fail if tokens.css has drifted

## Where the look comes from

The three stylesheets the current site already serves, one directory up,
in the same order: `alfredo.css`, `glossy.css`, `ember.css`. They are not
copied. `src/styles/tokens.css` is a generated copy of the token blocks in
`ember.css`, so a component has one obvious place to read a token from.

The photographs, the fonts and the logos are also the files already there.
`src/lib/shared.js` holds the one line that says so, and is the one line
that changes on the day the preview becomes the site.

## public/

`board.html`, `intel.html` and `menu.html`, the three redirect stubs that
keep old links working, copied byte for byte. build.py checks them and
refuses to write them, so this carries the same bytes rather than a second
version of them.
