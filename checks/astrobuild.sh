#!/bin/bash
# Rebuild the site from source before the suite reads it.
#
# This used to build the preview into /next/. The preview is the site now, so
# it builds to the repository root through checks/rootbuild.sh, which is the
# one place that knows Astro empties its outDir and so must never be pointed
# at the root itself.
set -e
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"
bash "$HERE/rootbuild.sh" >/dev/null
for p in index product honesty pricing pilot faq; do
  [ -f "$REPO/$p.html" ] || { echo "MISSING $p.html after the build"; exit 1; }
done
[ -f "$REPO/v15.css" ] || { echo "MISSING v15.css after the build"; exit 1; }
[ -d "$REPO/astro-assets" ] || { echo "MISSING astro-assets after the build"; exit 1; }
echo "  the site was rebuilt from source before it was checked"
