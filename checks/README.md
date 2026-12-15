# The checks that live with the site

Eight checks. Four are here because each one exists to stop a bug that
reached a review, and cards.js because one of those reached the live
site. words.js is here because it holds the rules the site is written
to, and pixels.js because it spent weeks measuring a 404 page and
reporting that everything passed. A check kept somewhere temporary is
not a check.

The rest of the battery, contrast, focus, widths, the form and the rest, is
still a scratch harness run by checks.sh.

## visible.js

A block carrying `reveal` once sat at opacity 0 for as long as the page was
open. The stylesheet waited for a class that nothing added. Every check passed:
the contrast walk skips anything faint, and the pixel sweep had been taught to
ignore text whose pixels do not change, which is exactly what invisible text
looks like.

So this one asks the only question that matters to a reader. With motion ON,
it scrolls each page a screen at a time, the way a visitor does. At each stop
it waits two seconds, then takes every element that holds real text and is on
screen, and multiplies the opacity of that element and all of its ancestors.
Anything still at zero is a failure, named with its text.

Text meant to be invisible is excluded only when it is hidden by `display`,
`visibility`, `content-visibility` or the `hidden` attribute. Faded to nothing
is never an excuse.

    node checks/visible.js                 # 7 widths, 6 pages
    node checks/visible.js --shots 390     # and a screenshot of every screen
    PAGES=index.html node checks/visible.js 390

It exits non-zero when anything is invisible. To see it catch the original bug,
change the stylesheet's `.js .reveal.in` back to `.js .reveal:not(.is-revealed)`
and run it again.

## words.js

Every copy rule in CLAUDE.md section 3, measured in a browser on the built
pages: the banned words, the banned phrases, no contractions, no em or en
dashes, no arrows, and no capitals except the two shapes the design calls
for, a small tracked label and a short display stamp.

These rules used to live in the scratch harness beside the contrast sweep,
which meant the rules the site is written to could be wiped with a temporary
folder. Everything a reader sees is read as rendered, alt text included, so
a rule cannot be slipped past by putting the words in an attribute or by
setting them in capitals from the stylesheet.

    node checks/words.js                   # every page
    node checks/words.js index.html        # one of them

The banned phrases are checked as phrases, not words, because each word in
them is innocent on its own: "starting point", "baseline", "four weeks
before", "counts the". Each is reported with the sentence it sits in.

## pixels.js

Contrast measured off the rendered pixels, for the runs no walk of the DOM
can read: text sitting on a photograph, and text whose colour comes from a
gradient clipped to the glyphs. The page is captured as painted, captured
again with every glyph made transparent, and the ground under each run is
read from the second capture.

It is here because of how it failed. Its address used to end in the folder
name, so the moment the runner began passing the folder as an argument as
well it fetched `.../alfredo-site-staging/alfredo-site-stagingindex.html`,
which is a 404 page. Playwright does not throw on a 404, so the sweep
measured the server's error page, found 78 runs of text on it, and reported
that every one cleared its floor.

    node checks/pixels.js alfredo-site-staging
    node checks/pixels.js alfredo-site-staging --open     # disclosures open
    node checks/pixels.js prod9 390 1440

The address is the server root now and the folder is a separate argument,
and the sweep stops with CANNOT READ if any page answers with anything but
200. On the real build it measures about two thousand runs, not seventy
eight.

## noshift.js

Nothing should move while a page loads. On an ordinary connection nothing
does, which is why this went unnoticed: the fonts arrive before first paint
and a quick measurement sees zero. On a genuinely slow phone the real font
lands seconds later, and a line that fits in one font and wraps in the other
takes everything under it with it.

That is what the hero's audience line did. Between about 386 and 395 wide,
which contains 390, it was one line in Inter and two in the fallback, so when
Inter arrived the buttons and the product window jumped up 21px. The line is
now narrowed in that band so it is two lines in both.

    node checks/noshift.js                 # every page
    node checks/noshift.js index.html      # one of them

Each page loads at 390 at 400 kbps with a 4x slower processor, with the
observer installed before navigation, and every shift is printed with the
elements the browser blames and how far they moved.

What each page is allowed is written into the file, page by page, rather than
hidden under one round number. Everything is zero except two pages that
already shifted before this week: the heading on What it does drops 9px at
the font swap on roughly one load in four, and About us does the same. Both
are under 0.005, both are intermittent, and neither is explained yet. They
are printed on every run.

## fold.js

The phone first screen is 700px tall, and the pill, the headline and Request a
demo have to finish above it at 320, 360, 390 and 430. Any new line in the hero
pushes on that, so it gets measured again every time.

    node checks/fold.js

A missing element counts as a failure, so a renamed class cannot quietly turn
the check into a check of nothing.

## cards.js

The three plans on Pricing were redesigned as full width ruled rows, which
is right on a phone. The layer underneath still said the plan grid was three
columns with no gutter, and the new rules never said otherwise, so on a
laptop three full width rows were laid out in three columns touching each
other: "$99 a month" sat on top of "THE FULL PICTURE / House", "$199" on top
of "Group", and each disclosure's plus sign touched the next column. It went
live. Nothing caught it, because every run of text still cleared its
contrast floor, no page scrolled sideways and nothing was invisible.

Wherever the plan grid has more than one column, this asks three things:

    every card keeps at least 24px between its box and the next card's
    nothing inside a card reaches into another card's box at all
    the Request a demo buttons in one row share a top edge

with the feature lists closed and again with them open, because a card that
grows when a disclosure opens can push its button off the line.

    node checks/cards.js                   # 320 through 1680
    node checks/cards.js 1366 1440

Where the grid is a single column it says so and checks nothing, which is
the phone layout and is meant to be a stack of ruled rows.

## STUB_BEACON, a test switch

The analytics beacon is served from `static.cloudflareinsights.com`. Some
machines cannot reach that host, and a build carrying the beacon then fails
checks that watch for failed requests, reporting the machine rather than the
site. Sixty failures on the first production run were all this one host.

    STUB_BEACON=1 node checks/noshift.js

With the variable set, that one host is answered locally with an empty
script, so the page loads the way it will in the world. It is opt in: with
the variable unset nothing is intercepted at all, which is the default
everywhere, and the staging build carries no beacon in any case.

It is defined once, in `stub-beacon.js`, and matches on the parsed hostname
exactly rather than on a glob, so nothing else is ever intercepted. Nothing
is sent anywhere either way. The only other interception anywhere in the
battery is the form test's, which exists so that no demo request can leave
the machine.

## All six

    BASE=http://127.0.0.1:8806/alfredo-site-staging/   where the built site is served
                                                       (noshift.js wants the
                                                       production shaped build,
                                                       without the preview banner)
    CHROME=/path/to/chrome                             a browser, if not the usual one
    OUT=out/scroll                                     where visible.js writes screenshots

## examples.js

No example may appear on two pages, and nothing may be both a suggestion a
reader is offered now and a result already answered for. That rule is as old
as the site and was always checked by eye, which is how five of the home
page's suggestions came to be sitting in the What it does data pool as well,
unrendered and unnoticed, waiting for someone to use one.

This reads the built pages, takes the title of every example a reader can
meet, normalises it, and fails if one title is on two pages or is both a
current suggestion and a past result. Titles come from the markup rather than
the YAML on purpose: a record in a data file that nothing renders is not an
example, and a title typed into a template by hand still is.

    node checks/examples.js
    BASE=http://127.0.0.1:8806/prod9/ node checks/examples.js

It exits non-zero on a collision and prints every title it read, with the page
it lives on, so the answer to "where does this example live" is the check's
own output.

## motion.js

The v13 design tokens, enforced on the built pages rather than read out of
the stylesheet. Three rules:

**Nothing runs longer than 320ms.** The brief sets four durations (press
100, hover 150, expand 200, panel 250) and allows nothing over 300 apart
from the one time arrivals of its section 4. Those arrivals are named in an
`ALLOWED` list at the top of the file, with a sentence each saying why, and
the check prints the whole list every run, so an exception cannot be added
quietly. An exception matches only if the element really matches the
selector it was written for: an earlier draft compared class name
fragments, which let an entry written for `.acard-tags li` excuse any `li`
on the page.

Durations come from the live computed styles, not the stylesheet text,
because a shorthand, a later override or a layer underneath can all change
what actually runs. That is how it caught `.reveal` at 580ms: the rule that
wins is `.js .reveal.in`, and a new `.reveal` rule written to fix it lost
on specificity and changed nothing.

**Every control can show hover, focus and press, from the tokens.** The
hover cues have to sit inside `@media (hover: hover)`, which the check
reads out of `ember.css` by finding those blocks and looking for card and
tile `:hover` rules outside them. A hover rule outside that guard fires on
tap on a phone and then stays stuck. Focus is measured on a really focused
control: 2px solid at a 2px offset. Press is measured as a transform at
100ms or less.

**The masthead's blur has a solid fallback.** The unguarded rule has to
paint solid level 3 ink, and the blur has to be inside `@supports`, so a
browser without `backdrop-filter` gets ink rather than a translucent bar
over whatever is scrolling under it.

    node checks/motion.js

## speed.js

The speed gate. Home and What it does, at 390 by 700 and at 1440 by 900,
over DevTools' Slow 4G preset (1.6 Mbit down, 750 Kbit up, 150ms latency)
with the processor at a quarter speed. LCP 2.5s or less, INP 200ms or less
for opening a card and switching a tab, CLS 0.

It reads 8817, the production shaped copy served over HTTP/1.1 with gzip,
because an uncompressed directory listing on 8806 flatters the numbers.
Both emulations are set over CDP before the navigation starts, so the first
byte is throttled like the rest.

INP comes from the Event Timing API, not from a stopwatch around `click()`.
An interaction's cost is the whole of it, from the input event to the frame
that shows the result, and timing it from outside misses both ends.

To satisfy yourself the throttling is real rather than silently ignored:
the same page measures LCP 144ms with no throttling, 1052ms at Slow 4G with
4x CPU, and 1512ms at 20x.

    node checks/speed.js
    SPEED_BASE=http://127.0.0.1:8817/alfredo-site-staging/ node checks/speed.js

## charts.js

motion.js knew the Around you chart's bars by name. They were in its list
of allowed arrivals, with a duration and an easing, and motion.js passed.
The chart still drew nothing: every bar sat at `scaleY(0)` and zero height,
at 1440 and at 390, in both themes, in both engines. The stage holding them
had never been given `data-fill`, so the observer in v15.js never put
`is-seen` on it and the rule that grows the bars never matched.

motion.js reads the stylesheet. Nothing read the page. A declared animation
is not a drawn chart.

This one reads the page. For each chart it scrolls the part into view, waits
for the bars to settle on two identical measurements, and asks how tall or
wide the biggest one actually is. Under 20px is not a drawn chart. It asks
three times, because a chart that only draws one way is still a chart that
does not draw:

    motion      the bars grow when the part comes into view
    reduced     they are already at full size, with no growing
    no script   they are at full size, because nothing can add a class

The last two fail silently in the wild. No console error, no missing file,
just an empty box where a chart was. Both were broken when this was written:
the reduced-motion rule only cancelled the transition and left the bars at
nothing, and with scripting off the track bars on the product page were
zero width too.

    node checks/charts.js
    ENGINE=webkit BASE=.../next/ node checks/charts.js

It exits non-zero when a chart is not drawn. To see it catch the original
bug, take `data-fill` off `#areaStage` in astro/src/pages/product.astro,
rebuild, and run it again.

---

## pages.js

Not a check: the list of pages the checks sweep, in one place.

Every check that reads "every page" used to carry its own copy of the six.
The six industry pages were added in v23, and the first sweep after that
printed "all 6 pages clean" while six pages went unread. A check that
measures nothing reports a pass, and a hard coded list is how that happens
without anybody noticing. One list, imported.

`PAGES` in the environment still overrides it, for a one page run.

## meta.js

What a search result and an answer engine read, measured on the built
pages: exactly one h1 per page and that h1 a sentence rather than the
brand name, one description under 160 characters with the og and the
twitter copies word for word the same, no banned word in any of them, an
absolute canonical, every ld+json block parsing, and the prices inside the
SoftwareApplication markup read back off the rendered pricing page rather
than out of the data the markup was built from.

It also counts the pages it read and fails if that is not the whole list,
because every other assertion in it passes by doing nothing.

    node checks/meta.js
    BASE=.../ node checks/meta.js

To see it catch something, change one page's twitter:description in the
served copy and run it again: it names the page and says which of the
three strings differs.

## crawlers.js

robots.txt, the machine files, and the links in them.

Production names thirteen crawlers one by one, each allowed, with the
Sitemap line kept. A bare `User-agent: *  Allow: /` already permits all of
them, so this is not about access: several look for their own name and
treat its absence as a reason to be careful. Staging is the opposite and
the more important rule: two lines, everything disallowed, no sitemap
named, and noindex on every page.

Then every address in sitemap.xml and llms.txt, mapped onto the build
being served and fetched from it, has to answer 200, and the six industry
links have to be in the footer. Fetching the live site instead would say
nothing about the build about to be pushed.

    node checks/crawlers.js
    PROD_ROOT=checks/.work/prodshape node checks/crawlers.js

The production half needs `bash checks/prodshape.sh` to have run. Without
it the check fails and says so rather than skipping quietly.

To see it catch something, delete one `User-agent:` line from the
production shaped robots.txt and run it again.

## privacy.js

What the site says about a customer's own numbers, and what it must never
say.

One promise, in three places: the questions page, the trust card on Why
trust it, and the line under the five sources all have to say never sold,
never shared, never used to train AI. Three pages saying three slightly
different things about data is how a reader decides none of them is load
bearing.

The retired sentence, "Only you and the Alfredo team can see it", must not
come back anywhere, in copy, in a machine file or in structured data.

And nothing unconfirmed: encryption, SOC, GDPR, HIPAA, certified. Each is
the kind of word that gets added to a privacy paragraph because it sounds
like it belongs there. Adding one has to be a decision somebody makes on
purpose, not a sentence that slips in.

It also holds the new homepage line at 390, 768 and 1440 in both themes:
drawn, inside the page, at or over the 14px floor, using at least 80 per
cent of its own column, and no more than four lines. The last two are
there because the line first shipped 52px wide and 291px tall at 390, one
word a line, while every assertion about it being drawn and inside the
page passed.

    node checks/privacy.js
    BASE=.../ node checks/privacy.js

To see it catch something, take `.srcs-note { grid-column: 1 / -1; }` out
of the served stylesheet and run it again.

## tabs.js

The four jobs behind four tabs on the product page, at 1440, 768 and 390,
in both themes and both engines.

The whole set is in the markup before any script runs: four tabs, four
panes, four stages, the first pane shown. So the first thing here is that
the page is whole and correct with nothing pressed, and the rest is what
pressing does. One pane at a time, by pointer and by arrow key, round the
end and back. The row wraps rather than scrolling sideways, no two pills
overlap, each clears 44px.

Then each stage, opened from a pane that was hidden, which is the state
the long page never had: a Discounts row opens, a Track record answer
selects, the Menu Approve responds. The frames size themselves from their
own box and a box that was display:none has none, so a stage measured
only in the pane that opens by default can look fine and be broken in the
three that do not.

    node checks/tabs.js
    ENGINE=webkit BASE=.../ node checks/tabs.js

To see it catch something, take the `hidden` off one pane in the served
product.html and run it again.

## productcopy.js

What the product page must and must not say after v26.

"Request a demo", "fish tacos" and "Monday discount" have to be gone, read
off the markup rather than the rendered text because a hidden pane is
still part of the page and a retired example hiding in one is still on it.
Then: one h1, every stage carrying its visible Illustrative label, and
every id an old link may ask for still on the page, including the eleven
that belonged to parts the tabs took over or that came off entirely.

    node checks/productcopy.js

To see it catch something, put "Request a demo" back in the served page,
delete one `Illustrative example`, or remove the `intel` span.

## menu.js

The phone menu: the pill in the header, the panel it opens, and the
theme choice that moved into it when the sun came off the header at
those widths.

At 320, 360, 390 and 430, on every page, it asks that the header is
three things and that the sun is not one of them, that the pill is a
44px target with the word Menu in it at 14px and two lines 16 by 1.6,
and that it says what it controls. Then, at 390: a tap opens it and the
word becomes Close, a second tap shuts it, Enter opens it, Tab stays
inside the open panel both ways, Escape closes it and gives focus back
to the pill, a tap on the ground outside closes it, and the Appearance
row switches the theme, writes it down, moves its own mark, moves the
phone chrome colour with it, and still holds after a reload.

Takes ENGINE and THEME. THEME tells it which theme the build under test
is served in, so it knows which of Light and Dark should already be
marked and which one to press.

## findings.js

The home page's findings and the four answers under the close.

The diagram used to draw the clip's trivia finding over again, so this
asks that no finding in the diagram mentions it, that the clip still
does, that the reviews finding is there with its source line and its
Try this, that every one of the five sources now feeds at least one
finding, and that tapping the new card lights Reviews and Around you
and nothing else.

Then the row of four answers under the check back sentence, at 1440,
768 and 390: four chips a reader can actually see, in order, under the
sentence, each with its own colour and its own dot, no sideways scroll,
inside the page, and at most one row at 1440 and 768 and two at 390.

## partner.js

The il forno mark, which is the first thing on this site that belongs to
somebody else.

At 1440 and 390, in both themes and in whichever engine it is told to
use: the hero line carries the mark inside the sentence, in the file
that matches the theme, really drawn, at the proportions of the file
itself, about 1.1 times the line's own size, inside the line and the
page, and not alone on a line unless the wrap puts it there. Then the
block on Why trust it: first among the trust cards, with the heading and
the body word for word, a link to ilfornotr.com carrying rel noopener,
the right file at 28px, and the mark inside its card.

Then every page is walked for any other placement, and each one has to
say "il forno", show one file rather than both, be drawn, keep the
file's shape, and carry width and height attributes at the file's real
size so nothing moves when it lands.

Last, the built files: the strings "14 location" and "No person or
business shown is real" are gone from all of them, llms.txt carries the
new image line, and the home page's structured data does not repeat the
old claim.

Takes ENGINE, THEME and AI_TREE. THEME tells it which file should be the
one shown; AI_TREE is the tree of built files it reads for the last part.

## industrylinks.js

The six industry words, in the home page hero sentence and in the answer
about who Alfredo is for.

The six pages written for restaurants, bars, breweries, cafes, bakeries
and food trucks were reachable from the footer, the sitemap and llms.txt
and from nowhere else a reader looks. The words themselves lead there
now, and the risk is not the link but the sentence: a split that drops a
comma, doubles a word or links the wrong page.

So at 1440 and 390 it reads each sentence back off the page and holds it
to the string in the YAML, character for character, then asks of each of
the twelve links that it carries the right page for its word, that it is
the colour of the words around it, that it is underlined, that it is at
least 44px to press, and that it is still a word inside a line rather
than a block of its own. Then it asks the server for all six pages and
wants a 200 and a heading from each.

The word list and both sentences are read out of src/data, so a seventh
page or a renamed one is this check's business without anybody having to
come back and tell it.

Note for aicheck.py: one of those sentences is an FAQ answer, whose
structured data has to stay plain text. aicheck strips the markup before
comparing the two, and separately refuses any markup inside an answer
that is not a link.
