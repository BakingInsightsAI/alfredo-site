#!/bin/bash
# The whole suite, against the site at the repository root.
#
# This used to be next.sh, pointed at a preview under /next/ beside a frozen
# published site. The preview is the site now, so the suite reads the root and
# there is nothing beside it to compare against. Same checks, same thresholds:
# not one selector or budget was changed when the preview was promoted.
#
# speed and noshift read the production shaped copy, which is the point of
# them: no staging banner, the analytics beacon present, gzip on, and caching
# headers as the real host sends them.
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PREVIEW=1
export BASE="http://127.0.0.1:8806/alfredo-site-staging/"
export BASE_ROOT="http://127.0.0.1:8806/"
export SITE_LABEL="alfredo-site-staging"
export SPEED_BASE="http://127.0.0.1:8817/alfredo-prod/"
export NOSHIFT_BASE="http://127.0.0.1:8817/alfredo-prod/"
export AI_TREE="$HERE/.work/pagesroot/alfredo-site-staging"
export AI_MACHINE_FILES="$HERE/.work/pagesroot/alfredo-site-staging"
export CSS_URL="v15.css"
exec bash "$HERE/checks.sh"
