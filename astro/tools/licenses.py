#!/usr/bin/env python3.13
"""Regenerate ../LICENSES.md from the committed lockfile.

The split that matters is not the licence name, it is whether a reader
downloads the code. Everything shipped is MIT. The copyleft entries are
all build time tools, and the file says which and why, so the claim can
be checked rather than taken on trust.

    python3.13 tools/licenses.py
"""
import collections, json, pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent
LOCK = HERE.parent / "package-lock.json"
OUT = HERE.parent.parent / "LICENSES.md"
SHIPPED = ["astro", "react", "react-dom", "@astrojs/react"]


def licence(info):
    l = info.get("license")
    if isinstance(l, dict):
        l = l.get("type")
    if isinstance(l, list):
        l = "/".join(str(x) for x in l)
    return l or "not stated"


def render() -> str:
    pkgs = json.loads(LOCK.read_text())["packages"]
    out = ["""# Licences

Everything in this repository is either written here or installed by
`astro/package.json`. The current site at the root has no dependencies at
all: it is rendered by `build.py` from jinja2 and pyyaml and serves plain
HTML, CSS and one hand written script.

The v14 preview under `/next/` is built with Astro. This file lists what
that adds, split by the only distinction that matters: whether a reader
downloads it.

## Shipped to the browser

These are the packages whose code reaches a reader. Every one is MIT.
"""]
    for name in SHIPPED:
        i = pkgs.get(f"node_modules/{name}", {})
        out.append(f"    {name:18} {i.get('version','?'):10} {licence(i)}")
    out.append("""
`@astrojs/react` is the integration that puts React on the page; its own
code is build time, and what it emits is React and react-dom.

## Build time only

These run on the machine that builds the site and contribute no byte to
anything a reader downloads. Counted across the whole installed tree:
""")
    c = collections.Counter(licence(i) for n, i in pkgs.items() if n)
    for k, v in c.most_common():
        out.append(f"    {v:4}  {k}")
    out.append("\nThree of those licences are not permissive, and all three are tools:\n")
    for n, i in sorted(pkgs.items()):
        if not n:
            continue
        l = licence(i)
        if "LGPL" in l or "MPL" in l:
            who = "optional" if i.get("optional") else ("dev" if i.get("dev") else "dependency")
            out.append(f"    {l:36} {n.replace('node_modules/',''):42} {who}")
    out.append("""
`@img/sharp-libvips-*` are the native image binaries Astro's image
service installs. `lightningcss` is the CSS minifier Vite uses. Both are
programs that run during a build and produce output; neither is linked
into, bundled with, or served as part of the site.

The fonts are separate and are not from npm: Newsreader and Inter, self
hosted under `fonts/`, under the SIL Open Font Licence. See
`fonts/OFL.txt`.

Regenerate this file with:

    cd astro && python3.13 tools/licenses.py
""")
    return "\n".join(out) + "\n"


def main() -> int:
    text = render()
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text() != text:
            print("  LICENSES.md has drifted from the lockfile. Run tools/licenses.py")
            return 1
        print("  LICENSES.md matches the lockfile")
        return 0
    OUT.write_text(text)
    print("  LICENSES.md written")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
