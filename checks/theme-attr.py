"""Put data-theme="light" on the <html> of one built page."""
import pathlib, re, sys

p = pathlib.Path(sys.argv[1])
s = p.read_text(encoding="utf-8")
if 'data-theme="light"' in s:
    raise SystemExit(0)
new, n = re.subn(r"<html(\s|>)", r'<html data-theme="light"\1', s, count=1)
if n != 1:
    # Not every .html at the site root is a page. The Google verification
    # file is one line of text with no <html> in it, and Search Console
    # checks it byte for byte, so it is left exactly alone. This used to
    # exit 1, and with set -e in lightcopy.sh that aborted the whole light
    # copy before it reached a single page: the light suite then ran against
    # the dark pages and reported the theme toggle broken.
    print("  not a page, left alone:", p.name)
    raise SystemExit(0)
p.write_text(new, encoding="utf-8")
