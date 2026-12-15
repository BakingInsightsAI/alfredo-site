"""Check the AI search work on a built tree.

Three things no amount of reading the templates proves:
  - every ld+json block parses, and says what it should say
  - the beacon is where it belongs and nowhere else
  - the new page and the generated files keep the house copy rules
"""
import json
import os
import pathlib
import re
import sys
from html import unescape

ROOT = pathlib.Path(sys.argv[1])
LABEL = sys.argv[2] if len(sys.argv) > 2 else ROOT.name

# robots.txt, sitemap.xml and llms.txt belong to the site, not to a
# directory of pages: there is one set of them and it sits at the site
# root. The v14 preview is a sibling folder of pages under /next/ and
# correctly has none of its own, so where to read them is an input.
# Unset, it is the same directory, which is what it has always been.
MACHINE = pathlib.Path(os.environ.get("AI_MACHINE_FILES") or ROOT)
# The story, then the six industry pages. Written out rather than read
# from checks/pages.js because this is the python half of the suite and a
# second reader of that file would be a second implementation of it; the
# list below is short, and crawlers.js fails if a sitemap address is not a
# page, so a page added to one list and not the other is caught there.
STORY = ["index.html", "product.html", "honesty.html", "pilot.html", "pricing.html", "faq.html"]
INDUSTRY = ["restaurants.html", "bars.html", "breweries.html", "cafes.html",
            "bakeries.html", "food-trucks.html"]
PAGES = STORY + INDUSTRY

BANNED = ["intelligence", "segments", "dayparts", "margin bleed", "repricing queue",
          "till", "A/B", "upload", "photograph", "confidence score", "loop", "venue",
          "operators", "dwell", "avg", "tracked revenue"]

fails = []


def check(ok, msg):
    print(f"    {'pass' if ok else 'FAIL'}  {msg}")
    if not ok:
        fails.append(msg)


print(f"\n  {LABEL.upper()}: {ROOT}")
print("\n  STRUCTURED DATA")
found = {}
for name in PAGES:
    html = (ROOT / name).read_text(encoding="utf-8")
    blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
    parsed = []
    for raw in blocks:
        try:
            parsed.append(json.loads(raw))
        except json.JSONDecodeError as e:
            check(False, f"{name}: a block does not parse as JSON: {e}")
    types = [b.get("@type") for b in parsed]
    found[name] = (parsed, types)
    print(f"    {name:<14} {len(parsed)} block(s): {', '.join(types)}")

check(all("Organization" in found[n][1] for n in PAGES),
      f"Organization on all {len(PAGES)} pages")
check(all(found[n][1].count("SoftwareApplication") == 1 for n in ("index.html", "product.html", "pricing.html")),
      "SoftwareApplication on home, what it does and pricing, once each")
check(not any("SoftwareApplication" in found[n][1] for n in ("honesty.html", "pilot.html", "faq.html")),
      "SoftwareApplication nowhere else")
check(found["faq.html"][1].count("FAQPage") == 1, "FAQPage on the questions page only")
check(not any("FAQPage" in found[n][1] for n in PAGES if n != "faq.html"), "no FAQPage on any other page")

org = next(b for b in found["index.html"][0] if b["@type"] == "Organization")
for field in ("name", "url", "logo", "email", "sameAs"):
    check(bool(org.get(field)), f"Organization has {field}: {str(org.get(field))[:60]}")
check(org["@context"] == "https://schema.org", "Organization @context is https://schema.org")
check(len(org["sameAs"]) == 2 and all(u.startswith("https://") for u in org["sameAs"]),
      "sameAs is the two absolute social addresses")

app = next(b for b in found["pricing.html"][0] if b["@type"] == "SoftwareApplication")
check(app["applicationCategory"] == "BusinessApplication", "applicationCategory is BusinessApplication")
check(app["description"].startswith("Alfredo by BakingInsightsAI is software for"), "description is the plain sentence")
offers = app["offers"]
check(len(offers) == 3, f"three offers: {', '.join(o['name'] for o in offers)}")
prices = {o["name"]: (o["price"], o["priceCurrency"]) for o in offers}
check(prices == {"Counter": ("99", "USD"), "House": ("199", "USD"), "Group": ("299", "USD")},
      f"offer prices read from the pricing data: {prices}")
check(all(o["description"].endswith(", billed monthly") for o in offers),
      "every offer says in words that it is billed monthly: " + " | ".join(o["description"] for o in offers))
check(not any("priceSpecification" in o for o in offers),
      "no offer carries a priceSpecification, which is what Google warned on")
check(all(set(o) == {"@type", "name", "description", "price", "priceCurrency", "url", "availability"} for o in offers),
      "each offer carries exactly name, description, price, priceCurrency, url and availability")
def every_key(node):
    """Every key name in the block, however deep. Searching the serialised
    text instead matched the word "reviews" in the description, which is
    copy about what Alfredo looks at, not a rating anybody invented."""
    if isinstance(node, dict):
        for k, v in node.items():
            yield k
            yield from every_key(v)
    elif isinstance(node, list):
        for v in node:
            yield from every_key(v)

check(not ({"aggregateRating", "review", "ratingValue", "userInteractionCount"}
           & set(every_key(app))),
      "no rating, review or customer count anywhere in the product markup")

faq = next(b for b in found["faq.html"][0] if b["@type"] == "FAQPage")
qs = faq["mainEntity"]
check(all(q["@type"] == "Question" and q["acceptedAnswer"]["@type"] == "Answer" and q["acceptedAnswer"]["text"]
          for q in qs), f"all {len(qs)} questions have an answer of the right shape")
html = (ROOT / "faq.html").read_text(encoding="utf-8")
# v15: the question is the summary itself, with the open and close mark
# after it, and the answer is the panel under it.
visible = [(q.strip(), a.strip()) for q, a in re.findall(
    r'<summary>(.*?)<b aria-hidden="true">\+</b></summary>\s*<div class="ans">(.*?)</div>', html, re.S)]
check(len(visible) == len(qs), f"the page shows {len(visible)} questions and the markup carries {len(qs)}")
# The prose side is markup and the structured data side is JSON, so the
# same sentence is written differently in the two places the moment a
# character has an HTML entity: an apostrophe in the prose comes through
# as &#39; while the JSON carries the character itself. Both say the same
# thing to a reader and to a parser, so the prose is decoded before the
# two are compared. Decoding does not soften the check: it only puts the
# two sides in the same alphabet, and a real difference in wording, a
# word, a comma or a space still fails.
# v29: one answer names the six kinds of business, and each of those
# words is now the link to that kind's own page. The structured data has
# to stay plain text, so the two sides are no longer the same string of
# markup even though they are the same sentence. The tags come out of
# the prose side before the comparison, and the comparison itself is
# unchanged: still character for character, still on the whole answer,
# so a word, a comma or a space out of place still fails. What it stops
# noticing is the markup itself, which is the one difference that is
# supposed to be there.
TAG = re.compile(r"<[^>]+>")
words = lambda t: unescape(TAG.sub("", t)).strip()
same = all(words(v[0]) == q["name"] and words(v[1]) == q["acceptedAnswer"]["text"]
           for v, q in zip(visible, qs))
check(same, "every visible question and answer is the one in the structured data, character for character")
# The markup that was taken out above is only allowed to be a link. An
# answer that grew a span, a strong or a line break would read
# differently from the sentence a machine is given, and stripping tags
# would have hidden exactly that.
# Take the links out, and nothing that looks like a tag may be left.
# Written the other way round first, comparing both sides with every
# tag stripped, it compared a string with itself and could not fail.
stray = [v[1] for v in visible if TAG.search(re.sub(r"</?a\b[^>]*>", "", v[1]))]
check(not stray, f"the only markup inside an answer is a link ({len(stray)} with something else)")
check(not any("{" in q["acceptedAnswer"]["text"] for q in qs), "no unfilled price or count token in any answer")

print("\n  THE BEACON")
staging = "Disallow: /" in (MACHINE / "robots.txt").read_text()
for name in PAGES:
    html = (ROOT / name).read_text(encoding="utf-8")
    n = html.count("static.cloudflareinsights.com/beacon.min.js")
    want = 0 if staging else 1
    check(n == want, f"{name}: {n} beacon tag(s), expected {want}")
if not staging:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    tag = re.search(r"<script defer src=\"https://static\.cloudflareinsights\.com/beacon\.min\.js\" data-cf-beacon='([^']+)'></script>", html)
    check(tag is not None, "the beacon tag is deferred and carries a data-cf-beacon attribute")
    if tag:
        token = json.loads(tag.group(1))
        check(token.get("token") == "ffcafa6e6d0c4d6cb2c519c7fc777fa6", f"the token is the one given: {token}")

print("\n  ROBOTS AND SITEMAP")
robots = (MACHINE / "robots.txt").read_text()
if staging:
    check(robots.strip() == "User-agent: *\nDisallow: /", "staging robots blocks everything")
    check("Sitemap:" not in robots, "staging robots names no sitemap")
else:
    check("Allow: /" in robots and "Disallow: /" not in robots, "production robots allows indexing")
    check("Sitemap: https://bakinginsightsai.com/sitemap.xml" in robots, "production robots names the sitemap")
sm = (MACHINE / "sitemap.xml").read_text()
locs = re.findall(r"<loc>(.*?)</loc>", sm)
# Every page a reader can land on: the story and the six industry pages.
# It said six until v23, which is the number the site had then; the count
# is read from the list now so that adding a page cannot leave this
# asserting yesterday's number.
check(len(locs) == len(PAGES), f"sitemap lists every page: {len(locs)} of {len(PAGES)}")
check(all(u.startswith("https://bakinginsightsai.com") for u in locs), "every address is absolute and on the live domain")
check(not any(x in sm for x in ("board.html", "menu.html", "intel.html")), "no redirect stub in the sitemap")

print("\n  COPY RULES ON THE NEW AND GENERATED FILES")
for name in ["faq.html", "llms.txt", "sitemap.xml", "robots.txt"]:
    where = ROOT if name.endswith(".html") else MACHINE
    text = (where / name).read_text(encoding="utf-8")
    body = re.sub(r"<[^>]+>", " ", text) if name.endswith(".html") else text
    hits = []
    for word in BANNED:
        for m in re.finditer(r"(?<![a-z])" + re.escape(word) + r"(?![a-z])", body, re.I):
            hits.append(f"{word} ({body[max(0, m.start()-28):m.end()+22].strip()})")
    check(not hits, f"{name}: no banned word" + ("" if not hits else f" -> {hits}"))
    bad = re.findall(r"\w[—–→]|[—–→]", text)
    check(not bad, f"{name}: no em dash, en dash or arrow")
    contr = re.findall(r"(?<![a-zA-Z])(don't|doesn't|won't|can't|it's|we're|you're|isn't|didn't|that's|there's|we'll|you'll|we've|you've)", body, re.I)
    check(not contr, f"{name}: no contraction" + ("" if not contr else f" -> {set(contr)}"))

print("\n  INTERNAL LINKS FROM THE NEW PAGE AND THE FOOTER")
faq_html = (ROOT / "faq.html").read_text()
hrefs = set(re.findall(r'href="([^"]+)"', faq_html))
local = [h for h in hrefs if not h.startswith(("http", "mailto:", "#"))]
for h in sorted(local):
    target = h.split("#")[0]
    check((ROOT / target).exists(), f"faq.html links to {h}, which exists")
for name in PAGES:
    check('href="faq.html"' in (ROOT / name).read_text(), f"{name} carries the footer link to the questions page")
# RETIRED in v15: the questions page is not in the masthead nav.
# It held while the nav was four links and the questions page was
# reached from the footer. The v15 navigation is Product, Pricing, Why
# trust it, About and FAQ, so the page it was keeping out of the nav is
# now one of the five things in it. The footer link is still checked
# above, on every page.

print(f"\n  {LABEL}: {'all checks pass' if not fails else str(len(fails)) + ' FAILURE(S)'}")
for f in fails:
    print(f"    - {f}")
sys.exit(1 if fails else 0)
