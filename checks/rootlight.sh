#!/bin/bash
# The whole suite again, against the same site in light mode.
#
# checks/lightcopy.sh serves a copy of the tree with data-theme="light"
# already on <html>, which is the one difference between the two runs.
# Every check, every threshold and every rule is the same.
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# The copies are made inside checks.sh, after it has rebuilt the trees they
# are copied from. THEME is what tells it to.
export PREVIEW=1
export THEME=light
export BASE="http://127.0.0.1:8806/alfredo-site-staging/light/"
export BASE_ROOT="http://127.0.0.1:8806/"
export SITE_LABEL="alfredo-site-staging/light"
export SPEED_BASE="http://127.0.0.1:8817/alfredo-prod/light/"
export NOSHIFT_BASE="http://127.0.0.1:8817/alfredo-prod/light/"
export AI_TREE="$HERE/.work/pagesroot/alfredo-site-staging/light"
export AI_MACHINE_FILES="$HERE/.work/pagesroot/alfredo-site-staging"
export CSS_URL="v15.css"
exec bash "$HERE/checks.sh"
