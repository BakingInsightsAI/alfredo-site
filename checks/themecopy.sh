#!/bin/bash
# A copy of the preview with one theme already on.
#
#     bash checks/themecopy.sh dark
#
# Since v26 the site is served light: the attribute is in the markup. So
# the copy this makes is the DARK one, and the theme is an argument
# rather than a thing this script knows.
#
# The suite has twenty odd checks and each one opens its own browser
# contexts, so handing them all a theme would mean threading an input
# through every one of them. The theme is an attribute on <html>, and the
# inline script in the head only overrides it when a choice has been
# stored, which in a fresh context it has not. So the cheapest honest way
# to run the whole suite in light mode is to serve a copy of the tree
# with that attribute already set, and point the suite at it.
#
# Everything else about the copy is the same bytes: same CSS, same
# script, same HTML but for one attribute. It is built fresh each run.
set -e
THEME_WANTED="${1:?themecopy.sh needs a theme: light or dark}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
W="$HERE/.work"
# Two copies: the one the ordinary checks read, and one inside the
# production shaped tree, so the speed gate measures the second theme on
# the same gzipped, unbannered build the first pass measures. Pointing
# the gate at the development server instead would be a different page.
copies=""
mk () {
  local src="$1" out="$2"
  [ -d "$src" ] || return 0
  rm -rf "$out"; mkdir -p "$out"
  tar -cf - -C "$src" --exclude=./light --exclude=./src --exclude=./checks \
      --exclude=./astro --exclude=./.git . | (cd "$out" && tar -xf -)
  copies="$copies $out"
}
# The pages are at the root of each served tree now, not in a /next/ beside
# it, so the forced copy is an `alt/` folder inside each. Named for what it
# is rather than for a theme, because which theme it carries is an input.
# src and checks are left out of it: they are not served and copying them
# doubles the tree for nothing.
mk "$W/pagesroot/alfredo-site-staging" "$W/pagesroot/alfredo-site-staging/alt"
mk "$W/pagesroot/alfredo-prod"         "$W/pagesroot/alfredo-prod/alt"
[ -n "$copies" ] || { echo "  no preview to copy. Run checks/sync.sh first."; exit 1; }

n=0
for d in $copies; do
  for f in "$d"/*.html; do
    [ -e "$f" ] || continue
    /usr/local/bin/python3.13 "$HERE/theme-attr.py" "$f" "$THEME_WANTED"
    n=$((n + 1))
  done
done
echo "  $THEME_WANTED copies built: $n page(s) across$copies"
