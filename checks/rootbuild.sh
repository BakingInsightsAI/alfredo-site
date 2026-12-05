#!/bin/bash
# Build the site and put it at the repository root.
#
# Astro builds into astro/dist, a directory it owns and empties on every run,
# and this copies the result up. It does NOT build straight into the root:
# outDir is emptied before each build, so a root outDir deletes the
# repository. That is not a hypothetical.
#
# Only the files the build produces are copied, by name. Everything else at
# the root is left alone: the redirect stubs, the Google verification file,
# robots.txt, sitemap.xml, llms.txt, the logos, favicon, fonts, assets and
# .nojekyll are not Astro's and must survive every build.
#
#   ASTRO_BASE=/           bash checks/rootbuild.sh     # production
#   bash checks/rootbuild.sh                            # staging default
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"

/usr/local/bin/python3.13 "$REPO/build.py" >/dev/null     # the machine files
/usr/local/bin/python3.13 "$REPO/astro/tools/export.py" >/dev/null

cd "$REPO/astro"
npx --no-install astro build >/dev/null
cd "$REPO"

DIST="$REPO/astro/dist"
[ -f "$DIST/index.html" ] || { echo "rootbuild: the build produced no index.html"; exit 1; }

# the pages
for f in "$DIST"/*.html; do cp "$f" "$REPO/$(basename "$f")"; done
# the stylesheet, the script and anything else public/ carries
for f in "$DIST"/*.css "$DIST"/*.js; do [ -e "$f" ] && cp "$f" "$REPO/$(basename "$f")"; done
# the hashed bundles
rm -rf "$REPO/astro-assets"
cp -R "$DIST/astro-assets" "$REPO/astro-assets"

echo "  the site was built to the repository root (base: ${ASTRO_BASE:-/alfredo-site-staging})"
