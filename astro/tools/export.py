#!/usr/bin/env python3.13
"""Export exactly what build.py renders from, for the Astro build to read.

The YAML is the source of truth, but it is not the whole truth: build.py
resolves the braces in the FAQ answers from the one place each price and
the count of open founding places live, and it computes the structured
data and the canonical URL per page. Reading the raw YAML in JavaScript
would reimplement all of that, and a second implementation of a thing that
has to agree with the first is how two builds drift apart.

So this runs build.py's own pipeline, in build.py's own order, and writes
what it produces. --check writes nothing and fails if the export has
drifted, which is the same guard build.py gives the rendered pages.

    python3.13 tools/export.py            rewrite the export
    python3.13 tools/export.py --check    fail if it has drifted
"""
import importlib.util, json, pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parent.parent
OUT = HERE.parent / "src" / "lib" / "content.json"

spec = importlib.util.spec_from_file_location("alfredo_build", REPO / "build.py")
build = importlib.util.module_from_spec(spec)
sys.modules["alfredo_build"] = build
spec.loader.exec_module(build)


def render() -> str:
    data = build.load_data()          # every .yaml, as build.py loads it
    build.resolve_faq(data)           # and the substitutions it then makes
    site = data["site"]
    per_page = {}
    for page in build.all_pages(data):
        per_page[page["output"]] = {
            "canonical": build.page_url(site, page),
            "jsonld": build.blocks_for(page["key"], data, page),
        }
    return json.dumps({"data": data, "pages": per_page}, indent=2, ensure_ascii=False) + "\n"


def main() -> int:
    text = render()
    if "--check" in sys.argv:
        if not OUT.exists():
            print("  content.json is missing. Run tools/export.py")
            return 1
        if OUT.read_text(encoding="utf-8") != text:
            print("  content.json has drifted from the YAML. Run tools/export.py")
            return 1
        print(f"  content.json matches build.py ({len(json.loads(text)['pages'])} pages)")
        return 0
    OUT.write_text(text, encoding="utf-8")
    print(f"  content.json written ({len(json.loads(text)['pages'])} pages)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
