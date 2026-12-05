#!/bin/bash
# Build the repository and copy the result where the preview servers read
# it. Run this after every edit: the served copy is a copy, not a symlink,
# so a check that runs without it measures the build before the change.
set -e
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"
W="$HERE/.work"
cd "$REPO"
/usr/local/bin/python3.13 build.py >/dev/null
rm -rf "$W/pagesroot/alfredo-site-staging"
mkdir -p "$W/pagesroot/alfredo-site-staging"
tar -cf - --exclude=.git --exclude=checks/.work --exclude=astro . \
  | (cd "$W/pagesroot/alfredo-site-staging" && tar -xf -)
echo "  synced: $(date +%H:%M:%S)"
