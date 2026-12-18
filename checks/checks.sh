#!/bin/bash
# The whole suite, in one command, so no check can be quietly skipped.
#
# With PREVIEW set it also runs the two checks that only mean something
# against the v14 rebuild: parity against the current site, and the
# JavaScript budget. checks/next.sh is that, with the inputs filled in.
# Every check runs; the run does not stop at the first failure, and the exit
# code is non zero if any of them failed.
#
# A check counts as failed if it exits non zero OR if its output contains a
# word that means failure. Several of these harnesses only print and always
# exit 0, which is the other way a check can miss something.
#
# Paths come from this file's own location, so a fresh clone can run the
# suite with no setup. Pass a BASE to point the whole suite somewhere else,
# which is how the Astro preview under /next/ is checked with the same
# rules and different inputs.
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"
W="$HERE/.work"
cd "$HERE" || exit 1
mkdir -p "$W/out"

# Five inputs, each overridable, each the exact default the check used
# before it moved into the repository. They are passed per step rather than
# exported, because the three checks that read a different tree would
# otherwise be handed the first one: noshift measures the production shaped
# copy on 8817 and speed measures it over gzip, and a single exported BASE
# silently pointed both of them at the banner build.
: "${BASE:=http://127.0.0.1:8806/alfredo-site-staging/}"
: "${BASE_ROOT:=http://127.0.0.1:8806/}"
: "${SPEED_BASE:=http://127.0.0.1:8817/alfredo-site-staging/}"
: "${NOSHIFT_BASE:=http://127.0.0.1:8817/alfredo-prod/}"
: "${AI_TREE:=$W/pagesroot/alfredo-site-staging}"
: "${AI_MACHINE_FILES:=}"        # unset means: the same tree as the pages
: "${CSS_URL:=v15.css}"          # relative to the page motion.js is on
: "${SITE_LABEL:=alfredo-site-staging}"

# The v14 checks. parity, external and console read any build; flow needs
# the trial to work, which both builds do; budget only means something
# where an island is expected, so it runs with PREVIEW set.
: "${OLD_BASE:=http://127.0.0.1:8806/alfredo-site-staging/}"
: "${PREVIEW:=}"

fail=0
# v34. The five the suite is not allowed to run without. A suite that can
# be whittled down to the quick checks is a suite that passes because
# nobody asked it the hard questions, and three rounds of this project ran
# a named subset and called it a pass. Each one ticks itself off below;
# anything missing at the end fails the run whatever else passed.
CORE="words qa type rhythm ai"
RAN=""
core_done () { case " $RAN " in *" $1 "*) ;; *) RAN="$RAN $1";; esac; }
step () {
  local name="$1"; shift
  echo; echo "=============== $name"
  local log="$W/out/last-$name.log" bad=0
  "$@" > "$log" 2>&1 || bad=1
  # Case sensitive on purpose: these harnesses shout in capitals when they
  # fail, and write the same words in lower case when they pass ("0 below the
  # floor"). Matching either way would mark every passing run as a failure.
  grep -qE 'BELOW THE FLOOR|FAIL|WRONG WITH THE PHONE|OPACITY 0|BELOW THE FOLD|Traceback|MISSING|OVER WHAT IS ALLOWED|TOKEN RULE\(S\) BROKEN|SPEED NUMBER|MOVED MORE THAN|RULE\(S\) BROKEN|CARD LAYOUT FAULT|CANNOT|KEYBOARD CANNOT|need work|ANCHOR\(S\) MISSING|PINNED BAR PROBLEM|WRONG WITH THE|OUTSIDE THEIR BAND|MISSING WORDS|HEADER FAULT|CONTROL\(S\) CAN BE TABBED|DECORATION CROSSES|LIST IS CUT OFF|WRONG WITH THE STYLESHEET|WERE SWALLOWED|WRONG WITH THE LOGO|HAS DRIFTED|HERO PROBLEM|WRONG WITH THE FOUR ANSWERS' "$log" && bad=1
  if [ $bad -eq 0 ]; then tail -4 "$log"
  else fail=1; echo "  FAILED. Full output in $log"; tail -25 "$log"; fi
  core_done "$name"
}
# Build first, copy second, serve third, check last. The order matters and
# used to be wrong: the trees the checks read were copied out before the
# preview was rebuilt, so every run measured the build before the one under
# test. A stylesheet fix would be reported as not working, and, worse, a
# fix that really did not work would have been reported as working as soon
# as the next run picked it up.
step build    /usr/local/bin/python3.13 "$REPO/build.py" --check
# The preview is built by Astro, not by build.py, so build.py --check says
# nothing about it. Without this the whole PREVIEW suite could pass against
# a tree that was last built hours and several edits ago.
if [ -n "$PREVIEW" ]; then step astro bash "$HERE/astrobuild.sh"; fi
# And copy what was just built to where the servers read it. sync.sh says
# in its own header to run it after every edit, and nothing did: it was a
# command a person had to remember, so the tree on 8806, which is the one
# almost every check reads, held whatever was last copied there by hand.
# That is the same fault as the one above and a wider one, so it is a step
# now rather than an instruction.
step sync     bash "$HERE/sync.sh"

# v34. These three were run bare, with their output sent to /dev/null and
# their exit codes unread: if prodshape failed to build the production
# shaped tree, or serve failed to bind a port, the checks that read them
# measured whatever was there from the run before, or nothing, and said so
# in words nobody saw. They are steps now, like everything else.
step prodshape bash "$HERE/prodshape.sh"   # the production shaped copy the last checks measure
# prodshape rebuilds that tree from scratch, which takes the light copy
# of it with it. So the copy is made here, after, rather than by whoever
# called this: the speed gate reads it two steps later.
# A pass that asks for a theme gets a copy of the tree with that theme
# forced on. The first pass asks for none and reads the build as served,
# which since v26 is light.
if [ -n "$THEME" ]; then step themecopy bash "$HERE/themecopy.sh" "$THEME"; fi
step serve    bash "$HERE/serve.sh"
step words    env BASE="$BASE" node "$HERE/words.js"        # every copy rule, on every page
step visible  env BASE="$BASE" node "$HERE/visible.js" --shots   # nothing with text left at opacity 0
step fold     env BASE="$BASE" node "$HERE/fold.js"          # the 700px phone first screen
step cards    env BASE="$BASE" node "$HERE/cards.js"         # the plan cards keep out of each other's way
step examples env BASE="$BASE" node "$HERE/examples.js"      # no example on two pages
step anchors  env BASE="$BASE" node "$HERE/anchors.js"       # every link with a fragment lands
step appkeys  env BASE="$BASE" node "$HERE/appkeys.js"       # every control, by keyboard alone
step rules    env BASE="$BASE" node "$HERE/rules.js"         # 12px, one record, the real figure, the loop, the anchors
step motion   env BASE="$BASE" CSS_URL="$CSS_URL" node "$HERE/motion.js"        # the motion, state and glass tokens
step speed    env SPEED_BASE="$SPEED_BASE" node "$HERE/speed.js"         # LCP, INP and CLS, throttled
step states   env BASE="$BASE" node "$HERE/states.js"        # contrast in states a sweep never reaches
step noshift  env BASE="$NOSHIFT_BASE" node "$HERE/noshift.js"       # nothing moves while the page loads
step widths   env BASE="$BASE" node "$HERE/widths.js"
step qa       env BASE="$BASE" node "$HERE/qa.js"
step pixels   env BASE_ROOT="$BASE_ROOT" node "$HERE/pixels.js" "$SITE_LABEL"
step pixopen  env BASE_ROOT="$BASE_ROOT" node "$HERE/pixels.js" "$SITE_LABEL" --open
step focus    env BASE="$BASE" node "$HERE/focus.js"
step form     env BASE="$BASE" node "$HERE/form_test.js"
step ai       env AI_MACHINE_FILES="$AI_MACHINE_FILES" /usr/local/bin/python3.13 "$HERE/aicheck.py" "$AI_TREE"
step meta     env BASE="$BASE" node "$HERE/meta.js"        # one h1, one description under 160, the prices in the markup
step crawlers env BASE="$BASE" node "$HERE/crawlers.js"    # robots, and every address in the machine files
step privacy  env BASE="$BASE" node "$HERE/privacy.js"     # one promise about a business own numbers, and no claim nobody checked
step tabs     env BASE="$BASE" node "$HERE/tabs.js"        # one pane at a time, and every stage inside one still works
step tabs-wk  env ENGINE=webkit BASE="$BASE" node "$HERE/tabs.js"
step prodcopy env BASE="$BASE" node "$HERE/productcopy.js" # what the product page must and must not say
step flow     env BASE="$BASE" node "$HERE/flow.js"         # the whole journey, both sizes, both motion settings
step theme    env BASE="$BASE" node "$HERE/theme.js"        # the toggle works, is kept, survives no storage
step theme-wk env ENGINE=webkit BASE="$BASE" node "$HERE/theme.js"   # and the same in the other engine
step clip     env BASE="$BASE" node "$HERE/clip.js"         # plays once, skips, replays, list in the server HTML
step pin      env BASE="$BASE" node "$HERE/pin.js"          # one pinned bar at a time, flush to the top edge
step header   env BASE="$BASE" node "$HERE/header.js"       # the header is one clean row at 320, 360, 390, 430 and 1440
step menu     env BASE="$BASE" THEME="$THEME" node "$HERE/menu.js"   # the pill, the panel, the trap, and the theme row inside it
step findings env BASE="$BASE" node "$HERE/findings.js"     # the diagram says what the clip does not, and the four answers are a row
step partner  env BASE="$BASE" THEME="$THEME" AI_TREE="$AI_TREE" node "$HERE/partner.js"
step indlinks env BASE="$BASE" AI_TREE="$AI_TREE" node "$HERE/industrylinks.js"  # the six industry words lead to the six pages, and the sentences are unchanged  # the il forno mark: right file, right shape, named, and the old wording gone
# The banner is the thing that used to push the header down, so the bar
# has to be measured both with it and without it. NOSHIFT_BASE is the
# production shaped tree, which has no banner.
step pin-prod env BASE="$NOSHIFT_BASE" node "$HERE/pin.js"
step css      env BASE="$BASE" node "$HERE/css.js"          # the stylesheet parses and nothing was swallowed
step heroline env BASE="$BASE" node "$HERE/heroline.js"     # nothing decorative drawn across any words
step clipfit  env BASE="$BASE" node "$HERE/clipfit.js"      # the final list fits inside the screen
step logo     env BASE="$BASE" node "$HERE/logo.js"         # the logo on the page is the file in the repository
step fonts    env BASE="$BASE" node "$HERE/fontmatch.js"    # the stand in face takes the same room as the brand face
step heroes   env BASE="$BASE" node "$HERE/heroes.js"       # no hero is half empty, none has a trench under it
step answers  env BASE="$BASE" node "$HERE/answers.js"      # every verdict draws its dot and its own colour
step charts   env BASE="$BASE" node "$HERE/charts.js"       # every chart that fills is really drawn, scripted or not
step type     env BASE="$BASE" node "$HERE/type.js"         # one type scale, nothing off it, nothing under 12px drawn
step grid     env BASE="$BASE" node "$HERE/grid.js"         # every section starts on the container's left edge
step rhythm   env BASE="$BASE" node "$HERE/rhythm.js"       # one section gap, and no hole over 160px
step dup      env BASE="$BASE" node "$HERE/dup.js"          # no page says the same thing twice
# The phone, pressed rather than looked at: the menu, every control on the
# product page, and the whole thing again with reduced motion on.
step phone    env BASE="$BASE" node "$HERE/phone.js"
step phone-wk env ENGINE=webkit BASE="$BASE" node "$HERE/phone.js"
# Safari is what the site is read in, and it is not Chromium: the header
# transition that left a pinned bar mid flight only showed up here.
step pin-wk      env ENGINE=webkit BASE="$BASE" node "$HERE/pin.js"
step header-wk   env ENGINE=webkit BASE="$BASE" node "$HERE/header.js"
step menu-wk     env ENGINE=webkit BASE="$BASE" THEME="$THEME" node "$HERE/menu.js"
step findings-wk env ENGINE=webkit BASE="$BASE" node "$HERE/findings.js"
step partner-wk  env ENGINE=webkit BASE="$BASE" THEME="$THEME" AI_TREE="$AI_TREE" node "$HERE/partner.js"
step indlinks-wk env ENGINE=webkit BASE="$BASE" AI_TREE="$AI_TREE" node "$HERE/industrylinks.js"
step heroline-wk env ENGINE=webkit BASE="$BASE" node "$HERE/heroline.js"
step clipfit-wk  env ENGINE=webkit BASE="$BASE" node "$HERE/clipfit.js"
step logo-wk     env ENGINE=webkit BASE="$BASE" node "$HERE/logo.js"
step fonts-wk    env ENGINE=webkit BASE="$BASE" node "$HERE/fontmatch.js"
step heroes-wk   env ENGINE=webkit BASE="$BASE" node "$HERE/heroes.js"
step answers-wk  env ENGINE=webkit BASE="$BASE" node "$HERE/answers.js"
step charts-wk   env ENGINE=webkit BASE="$BASE" node "$HERE/charts.js"
step type-wk     env ENGINE=webkit BASE="$BASE" node "$HERE/type.js"
step grid-wk     env ENGINE=webkit BASE="$BASE" node "$HERE/grid.js"
step rhythm-wk   env ENGINE=webkit BASE="$BASE" node "$HERE/rhythm.js"
step external env BASE="$BASE" node "$HERE/external.js"     # nothing leaves this origin
step console  env BASE="$BASE" node "$HERE/console.js"      # no errors, no hydration warnings
# v34. parity reads any build, as its own header says, and it was inside
# the PREVIEW block all the same. So it has not run since the Astro build
# became the site, and it had been failing on About since v33 took a
# string out of the YAML without anyone hearing about it.
step parity env BASE="$BASE" node "$HERE/parity.js"       # every page still says what its YAML says
if [ -n "$PREVIEW" ]; then
  step budget env BASE="$BASE" node "$HERE/budget.js"       # the home page's JavaScript, and no React elsewhere
  step timings env BASE="$BASE" node "$HERE/timings.js"     # what the motion actually takes, in the browser
fi
echo
missing=""
for c in $CORE; do case " $RAN " in *" $c "*) ;; *) missing="$missing $c";; esac; done
if [ -n "$missing" ]; then
  fail=1
  echo "  THE CORE DID NOT RUN:$missing"
  echo "  These five are not skippable. A run without them is not a pass."
fi
[ $fail -eq 0 ] && echo "  ALL CHECKS PASSED" || echo "  SOMETHING FAILED, see above"
exit $fail
