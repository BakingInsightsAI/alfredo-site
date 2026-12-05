# Licences

Everything in this repository is either written here or installed by
`astro/package.json`. The current site at the root has no dependencies at
all: it is rendered by `build.py` from jinja2 and pyyaml and serves plain
HTML, CSS and one hand written script.

The v14 preview under `/next/` is built with Astro. This file lists what
that adds, split by the only distinction that matters: whether a reader
downloads it.

## Shipped to the browser

These are the packages whose code reaches a reader. Every one is MIT.

    astro              7.4.14     MIT
    react              19.3.1     MIT
    react-dom          19.3.1     MIT
    @astrojs/react     7.1.9      MIT

`@astrojs/react` is the integration that puts React on the page; its own
code is build time, and what it emits is React and react-dom.

## Build time only

These run on the machine that builds the site and contribute no byte to
anything a reader downloads. Counted across the whole installed tree:

     207  MIT
      16  Apache-2.0
      12  MPL-2.0
      10  LGPL-3.0-or-later
       9  BSD-2-Clause
       8  ISC
       3  Apache-2.0 AND LGPL-3.0-or-later
       3  BlueOak-1.0.0
       3  BSD-3-Clause
       2  CC0-1.0
       1  Apache-2.0 AND LGPL-3.0-or-later AND MIT
       1  Python-2.0
       1  0BSD

Three of those licences are not permissive, and all three are tools:

    LGPL-3.0-or-later                    @img/sharp-libvips-darwin-arm64            optional
    LGPL-3.0-or-later                    @img/sharp-libvips-darwin-x64              optional
    LGPL-3.0-or-later                    @img/sharp-libvips-linux-arm               optional
    LGPL-3.0-or-later                    @img/sharp-libvips-linux-arm64             optional
    LGPL-3.0-or-later                    @img/sharp-libvips-linux-ppc64             optional
    LGPL-3.0-or-later                    @img/sharp-libvips-linux-riscv64           optional
    LGPL-3.0-or-later                    @img/sharp-libvips-linux-s390x             optional
    LGPL-3.0-or-later                    @img/sharp-libvips-linux-x64               optional
    LGPL-3.0-or-later                    @img/sharp-libvips-linuxmusl-arm64         optional
    LGPL-3.0-or-later                    @img/sharp-libvips-linuxmusl-x64           optional
    Apache-2.0 AND LGPL-3.0-or-later AND MIT @img/sharp-wasm32                          optional
    Apache-2.0 AND LGPL-3.0-or-later     @img/sharp-win32-arm64                     optional
    Apache-2.0 AND LGPL-3.0-or-later     @img/sharp-win32-ia32                      optional
    Apache-2.0 AND LGPL-3.0-or-later     @img/sharp-win32-x64                       optional
    MPL-2.0                              lightningcss                               dependency
    MPL-2.0                              lightningcss-android-arm64                 optional
    MPL-2.0                              lightningcss-darwin-arm64                  optional
    MPL-2.0                              lightningcss-darwin-x64                    optional
    MPL-2.0                              lightningcss-freebsd-x64                   optional
    MPL-2.0                              lightningcss-linux-arm-gnueabihf           optional
    MPL-2.0                              lightningcss-linux-arm64-gnu               optional
    MPL-2.0                              lightningcss-linux-arm64-musl              optional
    MPL-2.0                              lightningcss-linux-x64-gnu                 optional
    MPL-2.0                              lightningcss-linux-x64-musl                optional
    MPL-2.0                              lightningcss-win32-arm64-msvc              optional
    MPL-2.0                              lightningcss-win32-x64-msvc                optional

`@img/sharp-libvips-*` are the native image binaries Astro's image
service installs. `lightningcss` is the CSS minifier Vite uses. Both are
programs that run during a build and produce output; neither is linked
into, bundled with, or served as part of the site.

The fonts are separate and are not from npm: Newsreader and Inter, self
hosted under `fonts/`, under the SIL Open Font Licence. See
`fonts/OFL.txt`.

Regenerate this file with:

    cd astro && python3.13 tools/licenses.py

