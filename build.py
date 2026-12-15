#!/usr/bin/env python3
"""Render the Alfredo site from src/templates into the repository root.

GitHub Pages serves the rendered files at the root, so the output is committed
alongside the templates. .github/workflows/build-check.yml re-runs this with
--check on every push and fails if the two have drifted apart.

Three kinds of file come out of here:

  the pages          rendered from src/templates by Jinja
  the structured     built as Python dicts from the same YAML the pages
  data               read, then handed to the shell as JSON text
  the machine files  robots.txt, sitemap.xml and llms.txt, written through
                     the same path so --check guards them too

Nothing below is generated from the clock or the filesystem, so two runs of
this script on the same source produce the same bytes.

Dependencies: jinja2, pyyaml. No bundler, no npm.
"""
import argparse
import json
import pathlib
import sys

try:
    import yaml
except ImportError:
    sys.exit("pyyaml is required: pip install pyyaml")
try:
    from jinja2 import Environment, FileSystemLoader, StrictUndefined
except ImportError:
    sys.exit("jinja2 is required: pip install jinja2")

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
TEMPLATES = SRC / "templates"
DATA = SRC / "data"


# Files that sit at the root, are served exactly as they are, and are
# rendered from nothing. Search Console checks the file below byte for
# byte and withdraws the site's verification if it changes or disappears,
# so build.py must never write it and never remove it. It checks it
# instead: missing or altered is a build failure, because a file nothing
# renders is a file a bulk copy can quietly take away.
VERBATIM = {
    "google01448de1468a5073.html":
        "google-site-verification: google01448de1468a5073.html\n",
}


def check_verbatim():
    """Report on the served as they are files. Nothing here is written."""
    problems = []
    for name in sorted(VERBATIM):
        want = VERBATIM[name]
        path = ROOT / name
        if not path.exists():
            problems.append(f"{name} is missing from the site root")
            status = "MISSING"
        elif path.read_text(encoding="utf-8") != want:
            problems.append(f"{name} is not the file it has to be")
            status = "ALTERED"
        else:
            status = "verbatim, untouched"
        print(f"  {name:<30} {len(want):>7} bytes  {status}")
    return problems


def load_data():
    """Every .yaml in src/data becomes a top level variable named after the file."""
    data = {}
    for path in sorted(DATA.glob("*.yaml")):
        with path.open(encoding="utf-8") as fh:
            data[path.stem] = yaml.safe_load(fh) or {}
    return data


# --------------------------------------------------------------- the numbers

def resolve_faq(data):
    """Fill the braces in the FAQ answers from the one place each number lives.

    A price is written once, in pages.yaml, and the count of open founding
    places once, in site.yaml. The answers reference them rather than
    repeating them, so a price change cannot leave a stale number in an
    answer. An unfilled or unknown brace is a build failure, not a typo
    that ships.
    """
    pricing = data["pages"]["pricing"]
    tiers = {t["name"].lower(): t["price"] for t in pricing["tiers"]}
    fill = {
        "{counter}": tiers["counter"],
        "{house}": tiers["house"],
        "{group}": tiers["group"],
        "{unit}": pricing["price_unit"],
        "{spots}": str(data["site"]["founding_spots_open"]),
        "{prices_range}": "",  # filled below, once tiers are known
    }
    # The pricing page's comparison row carries the three prices as one
    # phrase, so the range is written here and nowhere else.
    # The three prices as one phrase, worded the way the published site
    # already words them, so filling the token everywhere cannot change
    # what the frozen root pages say.
    fill["{prices}"] = (
        f"{tiers['counter']}, {tiers['house']} or {tiers['group']}"
        f" {pricing['price_unit']}"
    )
    fill["{prices_range}"] = f"{tiers['counter']} to {tiers['group']} {pricing['price_unit']}"

    # Every string in the data, not only the FAQ answers. This used to walk
    # faq.yaml alone, which is why "{prices}" in pages.yaml was never filled
    # AND never caught: the guard below that calls an unfilled brace a build
    # failure was inside the same loop, so it only ever guarded one file.
    # A placeholder is worth having only if it resolves wherever it is written.
    def pour(node, where):
        if isinstance(node, str):
            text = node
            for token, value in fill.items():
                text = text.replace(token, value)
            if "{" in text or "}" in text:
                raise SystemExit(
                    f"{where}: a brace survived substitution, so a token is"
                    f" misspelt or unknown:\n  {text}"
                )
            return text
        if isinstance(node, list):
            return [pour(v, f"{where}[{i}]") for i, v in enumerate(node)]
        if isinstance(node, dict):
            return {k: pour(v, f"{where}.{k}") for k, v in node.items()}
        return node

    for key in list(data):
        data[key] = pour(data[key], key)

    # faq.next.order names every question by its own words, so that the
    # preview can read them in a different order from the published site
    # without either copy of the text moving. Words drift. If a question is
    # reworded and the list is not, the preview would quietly drop it to the
    # end of its group, and nothing on the page would look wrong. So the two
    # have to agree here, where it is loud, rather than in the browser.
    order = ((data.get("faq") or {}).get("next") or {}).get("order")
    if order:
        asked = [e["q"] for e in data["faq"]["entries"]]
        unknown = [q for q in order if q not in asked]
        unlisted = [q for q in asked if q not in order]
        if unknown or unlisted:
            raise SystemExit(
                "build.py: faq.next.order and faq.entries disagree."
                + (f"\n  in the order, not a question: {unknown}" if unknown else "")
                + (f"\n  a question, not in the order: {unlisted}" if unlisted else "")
            )


def amount(price):
    """'$99' as the number schema.org wants: 99."""
    return price.replace("$", "").replace(",", "").strip()


# The story order, which is the order a reader meets the pages in and the
# order both machine files list them in. The questions page is not part of
# the story, so it comes last.
STORY = ["index", "product", "honesty", "pilot", "pricing", "faq"]


def in_story_order(site):
    by_key = {p["key"]: p for p in site["pages"]}
    missing = set(by_key) ^ set(STORY)
    if missing:
        raise SystemExit(f"build.py: STORY and site.yaml pages disagree: {sorted(missing)}")
    return [by_key[k] for k in STORY]


def industry_pages(data):
    """The six business type pages, as page records like the story's.

    They are deliberately not in site.yaml's `pages`: that list is the
    story, and in_story_order fails the build the moment it and STORY
    disagree, which is the guard that keeps the chapter order honest. A
    landing page a reader arrives on from a search is not a chapter, so it
    gets its own list and the same shape, and everything that walks pages
    walks both.
    """
    return [
        {
            "key": entry["key"],
            "output": entry["output"],
            "title": entry["title"],
            "description": entry["description"],
            "industry": True,
        }
        for entry in data["industries"]["pages"]
    ]


def all_pages(data):
    """Every page with an address, story first, in the order they are served."""
    return in_story_order(data["site"]) + industry_pages(data)


def page_url(site, page):
    """The absolute address of a page. The home page is the bare domain."""
    base = site["site_url"].rstrip("/")
    return base + "/" if page["output"] == "index.html" else f"{base}/{page['output']}"


# -------------------------------------------------------- the structured data

def ld(obj):
    """A dict as the text that goes inside a ld+json script element.

    Escaping < means the string "</script>" can never appear in the output,
    whatever a future answer contains, so the element cannot be closed early.
    """
    return json.dumps(obj, ensure_ascii=False, indent=2).replace("<", "\\u003c")


def organization_ld(site):
    base = site["site_url"].rstrip("/")
    return {
        "@context": "https://schema.org",
        "@type": "Organization",
        "name": site["brand_name"],
        "alternateName": "BakingInsightsAI",
        # the descriptions on the pages are written for a search result and
        # are cut short there. This is the long form, on every page, where
        # length costs nothing and a machine can take the whole sentence.
        "description": site["plain_sentence"],
        "url": base + "/",
        "logo": base + "/alfredo_logo_ember.svg",
        "email": site["contact"]["email"],
        "contactPoint": [{
            "@type": "ContactPoint",
            "contactType": "sales",
            "email": site["contact"]["email"],
            "availableLanguage": "English",
        }],
        "sameAs": [
            site["contact"]["instagram_href"],
            site["contact"]["facebook_href"],
        ],
    }


def breadcrumb_ld(site, page):
    """Home, then this page. Two items, which is the whole of the trail.

    An industry page hangs straight off the home page: there is no middle
    level to invent, and inventing one would describe a structure the site
    does not have.
    """
    base = site["site_url"].rstrip("/")
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": page["crumb_home"], "item": base + "/"},
            {"@type": "ListItem", "position": 2, "name": page["heading"],
             "item": f"{base}/{page['output']}"},
        ],
    }


def software_ld(site, pricing, pricing_url):
    """The product itself, with the three plans as offers.

    No aggregateRating, no review and no customer count: the site does not
    publish any of those, and structured data is not the place to start.
    """
    return {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": site["brand_name"],
        "alternateName": "Alfredo",
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "Web",
        "url": site["site_url"].rstrip("/") + "/",
        "description": site["plain_sentence"],
        "publisher": {
            "@type": "Organization",
            "name": site["brand_name"],
            "url": site["site_url"].rstrip("/") + "/",
        },
        "offers": [
            {
                "@type": "Offer",
                "name": tier["name"],
                # Google's test warns on priceSpecification inside an Offer
                # here, so the billing period is said in words instead. It
                # reads the same to a person and costs the markup nothing.
                "description": tier["who"] + ", billed monthly",
                "price": amount(tier["price"]),
                "priceCurrency": "USD",
                "url": pricing_url,
                "availability": "https://schema.org/InStock",
            }
            for tier in pricing["tiers"]
        ],
    }


def faq_ld(faq):
    """The same questions and answers the page shows, from the same list."""
    return {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": entry["q"],
                "acceptedAnswer": {"@type": "Answer", "text": entry["a"]},
            }
            for entry in faq["entries"]
        ],
    }


def blocks_for(key, data, page):
    """Which structured data each page carries.

    Organization everywhere, because every page should identify who is
    speaking. The product and its prices on the three pages that describe
    them. The questions only where the questions actually are.
    """
    site = data["site"]
    out = [organization_ld(site)]
    if key in ("index", "product", "pricing"):
        pricing_page = next(p for p in site["pages"] if p["key"] == "pricing")
        out.append(software_ld(site, data["pages"]["pricing"], page_url(site, pricing_page)))
    if key == "faq":
        out.append(faq_ld(data["faq"]))
    entry = next((e for e in data["industries"]["pages"] if e["key"] == key), None)
    if entry is not None:
        out.append(breadcrumb_ld(site, dict(entry, crumb_home=data["industries"]["crumb_home"])))
    return [ld(b) for b in out]


# ----------------------------------------------------------- the machine files

# The crawlers production names one by one.
#
# A bare "User-agent: *  Allow: /" already permits every one of these, so
# none of this grants access that was not there. What it does is say so
# out loud: several of these read a file looking for their own name and
# treat its absence as a reason to be careful, and a search or answer
# engine that is unsure is one that leaves the site out. Naming them is
# the only way to be unambiguous to a reader that only looks for itself.
#
# Grouped by what they are for, which is also the order a person reading
# the file would want them in: search, then the answer engines, then the
# two that govern whether a page may be used for training and the one
# Apple uses for both.
#
# This is the one place on the site where naming a product is right, and
# the copy rule that bans it says so: these are user agent strings in a
# machine file, not words in a sentence a reader meets.
CRAWLERS = [
    ("Search", ["Googlebot", "Bingbot"]),
    ("Answer engines", ["GPTBot", "OAI-SearchBot", "ChatGPT-User",
                        "ClaudeBot", "Claude-User", "Claude-SearchBot",
                        "PerplexityBot", "Perplexity-User"]),
    ("Training and Apple", ["Google-Extended", "Applebot", "Applebot-Extended"]),
]


def robots_txt(site):
    """Staging stays shut. Production opens, and points at the sitemap.

    Staging is unchanged and must stay that way: one line, everything
    disallowed, no sitemap named. A staging site that is indexable
    competes with the real one for the same words.
    """
    if site.get("staging"):
        return "User-agent: *\nDisallow: /\n"
    out = ["User-agent: *", "Allow: /", ""]
    for label, agents in CRAWLERS:
        out.append(f"# {label}")
        for agent in agents:
            out.append(f"User-agent: {agent}")
            out.append("Allow: /")
            out.append("")
    out.append(f"Sitemap: {site['site_url'].rstrip('/')}/sitemap.xml")
    return "\n".join(out) + "\n"


def sitemap_xml(data):
    """Every page a reader can land on: the story, then the six industry pages.

    The redirect stubs are left out on purpose: board.html, menu.html and
    intel.html exist so old links keep working, and listing a redirect in a
    sitemap asks a crawler to index a page that is not there. No lastmod,
    because a date from the clock would make this file drift on its own and
    the --check run would fail tomorrow for no reason.
    """
    site = data["site"]
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for page in all_pages(data):
        lines.append("  <url>")
        lines.append(f"    <loc>{page_url(site, page)}</loc>")
        lines.append("  </url>")
    lines.append("</urlset>")
    xml = "\n".join(lines) + "\n"
    # a verification file is not a page: a crawler asked to index one would
    # be asked to index something with no content on it
    for name in VERBATIM:
        assert name not in xml, f"{name} must not be listed in the sitemap"
    return xml


def llms_txt(data):
    """A short plain reading of the site, for a model that wants the gist.

    Same sentence, same prices, same pages as everything else here.
    """
    site = data["site"]
    pricing = data["pages"]["pricing"]
    blurb = {
        "index": "The opening: what Alfredo is, and a week of suggestions as an owner would see them.",
        "product": "What it does: what a suggestion tells you, and what comes back after you try one.",
        "honesty": "Why you can trust the numbers: what Alfredo will and will not say about a result.",
        "pricing": "Pricing: the three plans, what is in each, and the founding offer.",
        "pilot": "About us: why Alfredo exists and where it is today.",
        "faq": "Questions and answers about Alfredo, in short.",
    }
    out = [
        f"# {site['brand_name']}",
        "",
        f"> {data['faq']['entries'][0]['a'].split('. ')[0]}.",
        "",
        "Alfredo is for restaurants, bars, breweries, cafes, bakeries and food",
        "trucks that ring their sales through a POS. It puts your sales, costs,",
        "guests, reviews and the places nearby together and gives the owner a short",
        "weekly list of changes worth trying. You decide what to try. Alfredo then",
        "reports an honest answer: worked, no effect, backfired, or not enough",
        "information. It recommends and you decide: nothing on your menu or your",
        "prices moves on its own.",
        "",
        "Every number traces back to your own records or to what nearby places list",
        "publicly. If we cannot trace it, you do not see it.",
        "",
        "Alfredo connects to the POS system you already use, with no new hardware and",
        "no staff training.",
        "",
        "Customer data is private to each business. It is never sold, never shared, and",
        "never used to train AI models. Access is limited to the customer's own team and",
        "the Alfredo staff who run and support the account.",
        "",
        "## Pages",
        "",
    ]
    for page in in_story_order(site):
        key = page["key"]
        out.append(f"- [{page['title'].split(' | ')[0]}]({page_url(site, page)}): {blurb[key]}")
    out += [
        "",
        "## For your kind of business",
        "",
        "One page each, with what Alfredo looks at there and two examples of"
        " the kind of thing it finds.",
        "",
    ]
    for entry in data["industries"]["pages"]:
        out.append(
            f"- [{entry['heading']}]"
            f"({site['site_url'].rstrip('/')}/{entry['output']}): {entry['lead']}"
        )
    out += [
        "",
        "## Pricing",
        "",
    ]
    for tier in pricing["tiers"]:
        out.append(f"- {tier['name']}: {tier['price']} {pricing['price_unit']}. {tier['who']}.")
    out += [
        "",
        "One price for the whole business, not per location and not per user. No setup",
        "fee, month to month. More than ten locations is arranged directly.",
        f"The first 10 businesses get everything free for six months,"
        f" and {site['founding_spots_open']} of 10 spots are still open.",
        "",
        "## Contact",
        "",
        f"- Email: {site['contact']['email']}",
        f"- Instagram: {site['contact']['instagram_href']}",
        f"- Facebook: {site['contact']['facebook_href']}",
        f"- Request a demo: {site['site_url'].rstrip('/')}/{site['cta']['href']}",
        "",
        "## Notes",
        "",
        "Every example on the site is labeled as an illustrative example.",
        site["image_disclosure"],
        "",
    ]
    return "\n".join(out)


# --------------------------------------------------------------- the rendering

def render_all(data):
    env = Environment(
        loader=FileSystemLoader(str(TEMPLATES)),
        undefined=StrictUndefined,
        keep_trailing_newline=True,
        trim_blocks=False,
        lstrip_blocks=False,
    )
    site = data["site"]
    rendered = {}
    # The pages are Astro's now; this writes what Astro does not. The machine
    # files come from the same YAML the pages do, so they cannot drift from
    # them. The jinja templates stay because the per page structured data is
    # still built through blocks_for, and tools/export.py hands that to the
    # Astro build.
    rendered["robots.txt"] = robots_txt(site)
    rendered["sitemap.xml"] = sitemap_xml(data)
    rendered["llms.txt"] = llms_txt(data)
    return rendered


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument(
        "--check",
        action="store_true",
        help="do not write; exit non zero if the committed output differs",
    )
    args = ap.parse_args()

    data = load_data()
    resolve_faq(data)
    rendered = render_all(data)
    problems = check_verbatim()

    drifted = []
    for name, text in sorted(rendered.items()):
        target = ROOT / name
        current = target.read_text(encoding="utf-8") if target.exists() else None
        if current == text:
            status = "unchanged"
        elif args.check:
            status = "DRIFTED"
            drifted.append(name)
        else:
            target.write_text(text, encoding="utf-8")
            status = "written"
        print(f"  {name:<16} {len(text):>7} bytes  {status}")

    if problems:
        print()
        print("A file that is served exactly as it is has been disturbed:")
        for problem in problems:
            print(f"  - {problem}")
        print()
        print("Put it back as it was. build.py does not write these files.")
        return 1
    if args.check and drifted:
        print()
        print("Rendered output does not match the committed files:")
        for name in drifted:
            print(f"  - {name}")
        print()
        print("Run `python3 build.py` and commit the result.")
        return 1
    if args.check:
        print("\nTemplates and committed output are in sync.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
