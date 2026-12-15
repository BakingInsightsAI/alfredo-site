"""Put data-theme on the <html> of one built page.

    python3.13 theme-attr.py <file> <light|dark>

Since v26 the pages are served light: the attribute is in the markup, so
a reader with scripting off gets the same page as everyone else. That
makes the forced copy the DARK one, which is why this takes the theme as
an argument instead of assuming it. It replaces an attribute that is
already there rather than refusing, because every page now has one.
"""
import pathlib, re, sys

p = pathlib.Path(sys.argv[1])
want = sys.argv[2] if len(sys.argv) > 2 else "light"
if want not in ("light", "dark"):
    raise SystemExit(f"theme-attr.py: {want!r} is not a theme")
s = p.read_text(encoding="utf-8")

if re.search(r'<html[^>]*\bdata-theme="' + want + '"', s):
    raise SystemExit(0)

new, n = re.subn(r'(<html[^>]*?)\s*data-theme="(?:light|dark)"', r"\1", s, count=1)
if n:
    s = new
new, n = re.subn(r"<html(\s|>)", f'<html data-theme="{want}"\\1', s, count=1)
if n != 1:
    # Not every .html at the site root is a page. The Google verification
    # file is one line of text with no <html> in it, and Search Console
    # checks it byte for byte, so it is left exactly alone. This used to
    # exit 1, and with set -e in the copy script that aborted the whole
    # copy before it reached a single page: the second pass then ran
    # against the served pages and reported the theme toggle broken.
    print("  not a page, left alone:", p.name)
    raise SystemExit(0)
p.write_text(new, encoding="utf-8")
