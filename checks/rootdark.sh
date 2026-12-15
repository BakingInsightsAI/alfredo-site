#!/bin/bash
# The whole suite again, against the same site in dark mode.
#
# checks/themecopy.sh serves a copy of the tree with data-theme="dark"
# already on <html>, which is the one difference between the two runs.
# Every check, every threshold and every rule is the same.
#
# This was rootlight.sh until v26. The site is served light now, so the
# first pass is the light one and the forced copy is the dark one. The
# arrangement is the same; the two themes changed places.
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# The copies are made inside checks.sh, after it has rebuilt the trees they
# are copied from. THEME is what tells it to.
export PREVIEW=1
export THEME=dark
export BASE="http://127.0.0.1:8806/alfredo-site-staging/alt/"
export BASE_ROOT="http://127.0.0.1:8806/"
export SITE_LABEL="alfredo-site-staging/alt"
export SPEED_BASE="http://127.0.0.1:8817/alfredo-prod/alt/"
export NOSHIFT_BASE="http://127.0.0.1:8817/alfredo-prod/alt/"
export AI_TREE="$HERE/.work/pagesroot/alfredo-site-staging/alt"
export AI_MACHINE_FILES="$HERE/.work/pagesroot/alfredo-site-staging"
export CSS_URL="v15.css"
exec bash "$HERE/checks.sh"
