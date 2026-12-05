#!/bin/bash
# Build the source the way production is built (staging: false), so the
# first screen, the page lengths and the speed numbers are measured
# without the preview banner. It is a copy: the repository is not
# touched.
#
# The site is built here too, from the same flipped copy, so what the speed
# gate measures is the site as it would ship rather than the development
# build with a banner across the top. node_modules is linked rather than
# copied: it is 210 packages and none of them change.
set -e
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"
W="$HERE/.work"
rm -rf "$W/prodshape" "$W/pagesroot/alfredo-prod"
mkdir -p "$W/prodshape"
tar -cf - -C "$REPO" --exclude=.git --exclude=checks/.work \
    --exclude=astro/node_modules --exclude=astro/.astro --exclude=next . \
  | (cd "$W/prodshape" && tar -xf -)
cd "$W/prodshape"
/usr/local/bin/python3.13 - <<'PY'
import pathlib
p = pathlib.Path('src/data/site.yaml'); s = p.read_text()
assert s.count('staging: true') == 1
p.write_text(s.replace('staging: true', 'staging: false', 1))
PY
/usr/local/bin/python3.13 build.py >/dev/null

# the pages, from the same flipped copy, written to this copy's own root
if [ -d "$REPO/astro/node_modules" ]; then
  ln -s "$REPO/astro/node_modules" "$W/prodshape/astro/node_modules"
  ( cd "$W/prodshape" && ASTRO_BASE=/alfredo-prod bash checks/rootbuild.sh >/dev/null 2>&1 )
else
  echo "  WARNING: astro/node_modules is missing, so the pages were not built in the production shape"
fi

mkdir -p "$W/pagesroot/alfredo-prod"
tar -cf - --exclude=.git --exclude=astro . | (cd "$W/pagesroot/alfredo-prod" && tar -xf -)
echo "  production shape rebuilt:"
echo "    root  banner $(grep -c staging-bar "$W/pagesroot/alfredo-prod/index.html") beacon $(grep -c cloudflareinsights "$W/pagesroot/alfredo-prod/index.html")"
if [ -f "$W/pagesroot/alfredo-prod/next/index.html" ]; then
  echo "    next  banner $(grep -c staging-bar "$W/pagesroot/alfredo-prod/next/index.html") beacon $(grep -c cloudflareinsights "$W/pagesroot/alfredo-prod/next/index.html")"
else
  echo "    next  NOT BUILT"
fi

# Every file the preview's home page asks for has to exist inside this
# tree. The production shaped copy is served beside the ordinary one, so
# an island built for the wrong base still FOUND its script, in the other
# tree, and only stopped hydrating once the two builds drifted apart. A
# page whose island never hydrates measures like a page with no
# JavaScript on it and reports excellent speed numbers, so this is
# checked here rather than believed.
root="$W/pagesroot/alfredo-prod"
if [ -f "$root/next/index.html" ]; then
  missing=0
  for ref in $(grep -oE '(src|href)="[^"]*astro-assets/[^"]*"' "$root/next/index.html" | sed 's/.*="//;s/"$//'); do
    case "$ref" in
      /alfredo-prod/next/*) f="$root${ref#/alfredo-prod}" ;;
      /*)                   f="MISPLACED $ref" ;;
      *)                    f="$root/next/$ref" ;;
    esac
    if [ ! -f "$f" ]; then echo "    MISSING  $ref"; missing=$((missing + 1)); fi
  done
  if [ $missing -gt 0 ]; then
    echo "    next  $missing ASSET(S) THE HOME PAGE ASKS FOR ARE NOT IN THIS TREE, so the island will not hydrate"
    exit 1
  fi
  echo "    next  every asset the home page asks for is in this tree"
fi
