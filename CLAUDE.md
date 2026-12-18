# Working rules for the Alfredo site

These are standing rules. They apply to every change on this repository
unless Sid says otherwise in the request itself.

## 1. Phone and laptop are equal priorities, and the phone is checked first

A large share of visitors arrive from Instagram and Facebook on phones.

- Verify every change at **360, 390 and 430** wide, and at **1366 and 1440**.
  Also run **320 and 768**: each has caught a real fault here.
- **The phone first screen is 700px tall**, not 844. That is what the
  Instagram and Facebook in app browsers leave once their own chrome is
  counted. Anything that has to be seen without scrolling is measured
  against 700.
- Measure the real rendered page in a browser. Reading the stylesheet is
  not measuring.
- The staging banner adds about 37px that production does not have.
  Subtract it before reporting a fold position, and say which figure is
  which.

## 2. Never touch production without the words SHIP TO PRODUCTION

- `BakingInsightsAI/alfredo-site` is the live site. `alfredo-site-staging`
  is where work happens.
- Production changes only when Sid writes **SHIP TO PRODUCTION**, and that
  authorizes one promotion, not a standing permission.
- Promote by copying the data files and templates and rebuilding in the
  production repository. Do not copy the stylesheet wholesale unless that
  is the change: staging has carried design work production should not get.
- Keep production's own switches: `staging: false`, the production form
  subject, and the `CNAME`.

## 3. Copy rules

- No contractions. No em or en dashes. No arrows. Sentence case in the
  data; capitals are a styling decision, set by CSS.
- Plain words an owner uses.
- **Banned words**, in every visible string including alt text: intelligence,
  segments, dayparts, margin bleed, repricing queue, till, A/B, upload,
  photograph, confidence score, loop, venue, operators, dwell, avg,
  tracked revenue, proactive.
- **No mechanism talk.** Never models, matching, ranking, training,
  baselines, control items, holdouts, "compared against", or engines. For a
  result net of normal trading the approved line is exactly: "After what
  you would have made anyway." Where the figure is a count rather than
  money, a share of orders for instance, it is "After what you would have
  sold anyway." Those two, and no third wording.
  Exception: data-use promises such as "never used to train AI models" are
  allowed; they state what is not done with customer data, not how Alfredo
  works.
- **Banned phrases**, which are how mechanism talk comes back in words that
  are innocent one at a time: "starting point", "baseline", "four weeks
  before", "counts the". Do not state a fixed number of weeks, what is
  treated as the point to measure from, or how Alfredo counts or compares.
  A reader is told what they see and what they decide. `checks/words.js`
  fails on all four.
- **Never describe how Alfredo works inside. Show what it finds, never how.**
- **One date format.** Dates are written the way the track record writes
  them, "Dec 1" and "Nov 24", everywhere on the site, prose included. Never
  "1 December" beside a "Dec 1".
- **The POS, everywhere, is "the POS system you already use."** Never name a
  POS system in anything a reader can see: not in copy, not in structured
  data, not in llms.txt. The one exception is the demo form's own menu of
  choices, which has to name them so a person can pick one. Never promise
  that Alfredo works with every POS either. What the site says is that
  Alfredo connects to the system you already use and that we will confirm
  your setup on the demo call, which is true whichever one it is.
- **Never claim an inventory system is connected** until Sid says it is.
  Inventory is "coming soon" on What it does and nothing more. Alfredo can
  be said to bring in information from other tools you rely on, such as
  recipe and ingredient costs, because that is what sharing those costs
  already means.
- **The four answers are: worked, no effect, backfired, not enough
  information.** Four, never three. Never "three words", never "one of
  three", never "it worked, it did nothing, or it backfired". Each one is a
  word with its own colour, and "Not enough information" has a colour of
  its own that is not a shade of "No effect".
  **Pending is not an answer.** It is the state before the date the owner
  chose, and "Pending means pending" keeps that sense: not enough data yet
  to report, so Alfredo says so rather than dress up a guess.
- **Where the numbers come from**, in exactly these words wherever the
  question is answered: "Every number traces back to your own records or to
  what nearby places list publicly. If we cannot trace it, you do not see
  it." What Alfredo looks at is "your sales, costs, guests, reviews and the
  places nearby". Never "picked from your own sales", never "every dollar
  comes from your own sales", never "reads the sales you already ring
  through your POS".
- **The audience, everywhere**, is "restaurants, bars, breweries, cafes,
  bakeries and food trucks": in the hero line, the founding offer, the
  questions, About us, llms.txt and the structured data. Never a shorter
  list.
- **The home headline** is "Alfredo finds what your reports miss.", with
  "your reports miss." in the ember gradient. **The brand moment**, "Every
  business has a story. Your numbers know what comes next.", is a single
  serif statement near the foot of the home page. It is not the headline.
- **The label on the home difference cards** is exactly: "Illustrative
  examples, based on the kind of findings Alfredo makes. Details changed."
- **Competitor prices** appear only in generic wording, with the date they
  were checked and no product or company named. "An add-on from a POS
  company", not a brand.
- **Phrases to avoid**, as well as the banned words above: "does the
  homework"; "you run the restaurant" or "you run the room"; "proactive" as
  a claim of difference; "the only"; "nobody else"; "no one else". Never
  claim that nobody else does something. `checks/words.js` fails on all of
  them.
- State Alfredo's own figures exactly, never "about". Use "about" only for
  competitor prices and the two week setup timeline.
- Never invent customers, testimonials, client names, case studies,
  revenue, counts or sources.

## 4. Price examples only ever go down

Every price example on the site is a decrease. Never show or imply an
increase, in copy, in a sample, or in a chart.

## 5. The owner chooses the review window

Never present four weeks, or any fixed period, as the rule. The owner picks
the date; Alfredo suggests one and it can be made shorter or longer.
Examples use varied windows, so no single period reads as standard.

Nowhere does a page name the period itself. The demonstration on What it
does carries an interval as a number in the data, and the script turns it
into a date from today, so the field shows a date the owner can change and
no visible line ever says "three weeks". Where a past result is described,
the wording is "On the date the owner chose", never "three weeks later".

## 6. Illustrative labels and the image disclosure

- Every invented example carries a visible "Illustrative example" label
  beside it. No example is unlabelled.
- Every page carries the image disclosure: "Images are AI generated for
  illustration. No person or business shown is real."

## 7. Founder privacy, absolute

No founder names, employer history, credentials, biographies, photos or
affiliations. No wording that points at one identifiable person, including
a pronoun that narrows to one. This applies to meta descriptions and link
labels too, not only body copy.

## 8. Story order

Home, What it does, Why trust it, About us, Pricing. Each page hands off to
the next. The founding offer panel on home links to pricing; that is the
one place home points past the next chapter.

## 9. One source for a number that changes

The count of open founding places lives **only** in
`src/data/site.yaml` as `founding_spots_open`. The home panel and the
pricing offer both read it. Never write the number into a template or a
second data file: one edit has to update every page.

## 10. The home page is the product

The home page opens on the Action Center: an app window with eight
sections, five suggestions that open in place, and a decision the visitor
makes. Every suggestion carries a "See more details" into the matching
section of What it does, which is the deep dive. All of it is in
`src/data/home.yaml`.

Three rules hold it together.

**It is whole at first paint.** The frame, all eight panels and all five
suggestions are in the markup before any script runs. The script only
hides, shows and swaps aria state. Nothing may size itself from a class
the script adds, and the layout shift check is zero on this page.

**Only one thing is open at a time**, and the page says so: a suggestion
is a button with `aria-expanded`, a section is a tab with
`aria-selected`, and every change is announced in `#appStatus`.

**The first suggestion pulses three times** to say it can be tapped. It
stops at the first sign of a visitor, never runs under reduced motion,
and never opens a card by itself.

What it does carries one visual a capability, with its own examples in
`src/data/product.yaml`. Where a section there shows the same finding as
a home card, that is the deep dive doing its job; everything else on the
two pages is its own.

Check it: **no suggestion title may appear on two pages**
(`node checks/examples.js`), and nothing appears both as a current
suggestion and as a past result.

## 11. URLs that must keep working

`index.html` with `#app`, `honesty.html`, `pilot.html` with `#pilot`,
`pricing.html` with `#foundingOffer`, `faq.html`, and the `board.html`,
`menu.html` and `intel.html` redirect stubs.

On `product.html`, the nine section ids the home page links into:
`#weekly-list`, `#discounts`, `#costs`, `#guests`, `#reviews`,
`#pairings`, `#menu`, `#ask`, `#track-record`. Renaming one of them
breaks every "See more details" that points at it, silently, because a
browser given an anchor it cannot find just stays where it is.

The older links are kept alive as empty targets inside the section their
content moved to: `#board` and `#demo` in `#weekly-list`, `#intel` in
`#reviews`, `#chat` in `#ask`. `#menu` is a real section and needs no
alias.

`node checks/anchors.js` walks every link with a fragment on every page,
reads the redirect stubs as text, and fails if an id is missing. It also
carries a list of anchors that must exist whether or not anything on this
site still links to them. The log in link to
`https://app.bakinginsightsai.com` stays in the nav.

## 12. The demo form is not to be touched

Same Web3Forms key, same field names, same submitted values, the staging
and production subjects as they are, the four location pills, and the
business placeholder "Your restaurant, brewery, cafe, or bakery".
**Never send a real submission.** Test against a stubbed network.

## 12b. Where the site actually comes from

The pages are built by **Astro**, from `astro/src`, by
`checks/rootbuild.sh`, which copies the result to the repository root by
name. The root `.html` files are build output: editing one is editing a
file the next build overwrites.

The single stylesheet is **`astro/public/v15.css`**. The `v15.css` at the
root is a copy the build writes, and `checks/css.js` reads the one in
`astro/public`. The same holds for `v15.js`.

`build.py` writes three files and nothing else: `robots.txt`,
`sitemap.xml` and `llms.txt`, from the same YAML the pages read. v34
deleted `src/templates`, which had been dead since Astro took the pages
over, along with `alfredo.css`, `ember.css` and `glossy.css`, which
nothing had loaded in a long time. `src/data` stays: it is where every
page's words live.

## 13. How to build and what to check

```
/usr/local/bin/python3.13 build.py          # render src/templates to the root
/usr/local/bin/python3.13 build.py --check  # fails if output and templates drift
```

`python3` is 3.11 here and the dependencies are installed for 3.13, so use
the full path. Every `.yaml` in `src/data` becomes a top level template
variable. Jinja runs with `StrictUndefined`: a key you reference has to
exist.

Before saying a change is done:

- no horizontal overflow and no tap target under 44px at every width above;
- no running text below 14px on a phone, and no tracked label below 12px;
- contrast measured on every run of text, and measured off the rendered
  pixels wherever text sits on a photograph or a gradient;
- every internal link and anchor resolves;
- the form posts the right fields to a stub, and nothing is sent;
- the copy rules above, checked against the built pages, not the source;
- no example on two pages, and none both a suggestion and a result
  (`node checks/examples.js`);
- every link with a fragment lands on something (`node checks/anchors.js`);
- the Action Center works by keyboard alone (`node checks/appkeys.js`);
- contrast in the states a page sweep never reaches: every suggestion
  opened, at its date step and at its answer, and every section of the
  frame (`node checks/states.js`);
- the motion, state and glass tokens hold, and nothing animates for
  longer than 320ms apart from the named one time arrivals
  (`node checks/motion.js`);
- the speed gate: LCP 2.5s, INP 200ms, CLS 0, throttled
  (`node checks/speed.js`);
- look at a screenshot. A screenshot you did not look at is not QA, and a
  push is not a deployment.

The checks live in `checks/` with a README that says what each one is for.
`scratchpad/checks.sh` runs all of them in one command and fails if any of
them fails. Write the check before the fix, and prove it fails on the
broken build: a check that has never failed has never been tested.

## 14. Reporting

Never claim a result that was not measured. If a target is missed, say by
how much and why. If something cannot be checked from here, say so rather
than implying it passed. `bakinginsightsai.com` and the GitHub Pages hosts
are blocked by this environment's network policy; verify a deployment by
fetching the files back from `raw.githubusercontent.com` at the deployed
commit and comparing bytes, and say that is what was done.


## 15. The design tokens (v13)

Say it once, here, and let every control read from it. Before v13 the site
had twelve transition durations, two focus ring colours and four surfaces
that were different without meaning anything.

**Motion.** Four durations and nothing else: press 100ms, hover 150ms,
expand or select 200ms, panel or tab change 250ms. Nothing over 300ms
apart from the one time arrivals in the Action Center, which are 320ms for
an arrival, 300ms for a drawing and 1200ms for the light going out on a
filed answer. Things arriving ease out with `cubic-bezier(.16, 1, .3, 1)`;
things leaving ease in. Transform and opacity only. Under reduced motion
every state change is instant and nothing moves. Do not animate anything
people do repeatedly, such as switching tabs, beyond a crossfade.
`checks/motion.js` enforces the ceiling and prints every exception.

**Surfaces.** Four levels, each a little lighter than the one below, none
of them black: `--s-0` the page ground, `--s-1` frames, `--s-2` cards and
rows inside frames, `--s-3` pop overs and the masthead behind its glass.
Layers are separated by a 1px border and a 1px light line along the top
edge, never by a heavy shadow.

**Glass is for the masthead and nothing else.** Level 3 ink at 88% with a
12px blur, inside `@supports`, with solid ink outside it. Never on cards,
data or text.

**One ember glow a page, in the hero.** Never a second one further down.

**States.** Press is a 2% squeeze for 100ms, and nothing under reduced
motion. A chosen tab or an open card keeps its selected state after the
pointer leaves. Hover lives inside `@media (hover: hover)`: the border
brightens and the card's own drawing reacts; no lift, no spotlight, and
keyboard focus gets the same cue. The focus ring is 2px of `--ring` at a
2px offset. Every tap target clears 44px.

**Numbers line up.** Tabular figures on every number read against another
number: cards, drawings, previews, the record and the prices.

**`position: sticky` and `overflow: hidden` do not mix.** `overflow:
hidden` makes a scroll container, and sticky resolves against the nearest
one, so a sticky footer inside a clipped box is pinned to a box that never
scrolls and does nothing at all. Use `overflow: clip`, which clips without
making a scroll container.
