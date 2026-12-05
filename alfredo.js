/* Alfredo, v5. Four small jobs: the menu, the scroll reveals, the product
   demonstration, and the demo form.

   None of it is required for the page to make sense. With scripting off the
   menu is a plain list, nothing is hidden waiting to be revealed, all three
   stages of the demonstration are on the page at once, and the form posts
   the ordinary way. Every tab role and every hidden attribute below is added
   here rather than written into the markup, which is why that is true. */
(function () {
  'use strict';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------- menu --
     The button owns the open state and aria-expanded is set in the same
     place, so the two cannot disagree. Escape closes it and gives the focus
     back to the button, which is where the reader was. */
  var toggle = document.getElementById('navToggle');
  var links = document.getElementById('navLinks');
  if (toggle && links) {
    var setOpen = function (open) {
      links.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
    };
    toggle.addEventListener('click', function () {
      setOpen(!links.classList.contains('open'));
    });
    links.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && links.classList.contains('open')) {
        setOpen(false);
        toggle.focus();
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 1000) setOpen(false);
    });
  }

  /* ---------------------------------------------------------- reveals --
     Only the things carrying .reveal, which is the heading that opens each
     editorial moment, the product demonstration and the ledger. Not every
     paragraph, and not every row. Under reduced motion they are simply in. */
  var items = [].slice.call(document.querySelectorAll('.reveal'));
  if (items.length) {
    if (reduce || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        });
        // the moment any part of the block is on screen, which is when
        // its top edge crosses the bottom of the viewport. The old margin
        // held it back until a tenth of it had passed the fold, which on a
        // short block near the end of a page could be never.
      }, { rootMargin: '0px', threshold: 0 });
      items.forEach(function (el) { io.observe(el); });
    }
  }

  /* ------------------------------------------------------------- form --
     Unchanged from v4: same endpoint, same field names, same messages.
     Validation is the browser's, and this only decides when to show it. */
  var form = document.getElementById('demoForm');
  if (form) {
    var status = document.getElementById('formStatus');
    var submit = form.querySelector('[type="submit"]');
    var showError = function (field) {
      var msg = document.getElementById(field.name + 'Error');
      if (!msg) return;
      msg.textContent = field.validity.valueMissing
        ? msg.getAttribute('data-missing')
        : msg.getAttribute('data-invalid');
      msg.hidden = false;
      field.setAttribute('aria-invalid', 'true');
    };
    var clearError = function (field) {
      var msg = document.getElementById(field.name + 'Error');
      if (msg) msg.hidden = true;
      field.removeAttribute('aria-invalid');
    };
    [].forEach.call(form.elements, function (field) {
      if (!field.name || field.type === 'hidden') return;
      field.addEventListener('invalid', function (e) { e.preventDefault(); showError(field); });
      field.addEventListener('input', function () { if (field.checkValidity()) clearError(field); });
      field.addEventListener('change', function () { if (field.checkValidity()) clearError(field); });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        var first = form.querySelector('[aria-invalid="true"], :invalid');
        if (first && first.focus) first.focus();
        return;
      }
      status.className = 'form-status working';
      status.textContent = 'Sending your request.';
      submit.disabled = true;
      fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' }
      }).then(function (res) {
        return res.json().then(function (data) { return { ok: res.ok && data.success, data: data }; });
      }).then(function (out) {
        if (!out.ok) throw new Error('rejected');
        form.hidden = true;
        status.className = 'form-status good';
        status.innerHTML = 'Thank you. Your request is with us, and we will reply within one business day.';
      }).catch(function () {
        status.className = 'form-status bad';
        status.innerHTML = 'That did not go through. Please email ' +
          '<a class="textlink" href="mailto:contact@bakinginsightsai.com">contact@bakinginsightsai.com</a>' +
          ' and we will pick it up from there.';
      }).then(function () {
        submit.disabled = false;
      });
    });
  }


  /* The v9 blocks below keep their own scope. This file is one function,
     every name in it is a var, and a var declared later in the file
     reassigns the same binding: the demonstration further down declares
     its own `panel`, which left this one holding null by the time anyone
     pressed Try this. Names like show, step, at and cases collide the same
     way. A closure of their own is cheaper than renaming twenty things. */
  (function () {
  /* ----------------------------------------------- the Action Center --
     The home page is the product. Eight sections in a frame, five
     suggestions that open in place, and a decision the visitor makes:
     try it, choose a date, see the answer, then watch the finished trial
     land on the track record.

     Everything is in the markup already, with the first suggestion
     open, so the frame is its full height at first paint and this only
     hides, shows and swaps aria state. Nothing it does can move the
     page.

     A finished trial is added to the track record in page state only.
     Nothing is stored, and a reload forgets it. */
  var frame = document.getElementById('actionCenter');
  if (frame) {
    var nav = document.getElementById('appNav');
    var tabs = [].slice.call(nav.querySelectorAll('.appnav-btn'));
    var panels = [].slice.call(frame.querySelectorAll('.apppanel'));
    var heads = [].slice.call(frame.querySelectorAll('.acard-head'));
    var status = document.getElementById('appStatus');
    var guide = document.getElementById('guideSteps');
    var guideDone = document.getElementById('guideDone');
    var recordList = document.getElementById('homeRecord');

    var say = function (words) { if (status) { status.textContent = words; } };

    /* The three steps tick off as they are done, and the list gives way
       to one line once they all are. */
    var done = {};
    var tick = function (key) {
      if (!guide || done[key]) { return; }
      done[key] = true;
      var li = guide.querySelector('.guide-step[data-step="' + key + '"]');
      if (li) { li.setAttribute('data-done', 'true'); }
      var n = guide.querySelectorAll('.guide-step[data-done="true"]').length;
      guide.setAttribute('data-done', String(n));
      if (n >= guide.querySelectorAll('.guide-step').length) {
        guide.querySelector('.guide-list').hidden = true;
        guide.querySelector('.guide-label').hidden = true;
        if (guideDone) { guideDone.hidden = false; }
      }
    };

    var showStep = function (body, which) {
      [].slice.call(body.querySelectorAll('.acard-step')).forEach(function (s) {
        s.hidden = s.getAttribute('data-step') !== which;
      });
    };

    var closeCard = function (head) {
      var body = document.getElementById(head.getAttribute('aria-controls'));
      head.setAttribute('aria-expanded', 'false');
      body.hidden = true;
      showStep(body, 'detail');
    };

    /* The evidence peek. A card's drawing draws itself the first time
       the card is opened and then stays drawn, so coming back to it is
       instant rather than a second performance. The class goes on after
       a frame so the browser has the undrawn state to transition from. */
    var draw = function (body) {
      var art = body.querySelector('.art[data-art]');
      if (!art || art.classList.contains('is-drawn')) { return; }
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () { art.classList.add('is-drawn'); });
      });
    };

    var openCard = function (head) {
      heads.forEach(function (other) { if (other !== head) { closeCard(other); } });
      var body = document.getElementById(head.getAttribute('aria-controls'));
      var open = head.getAttribute('aria-expanded') === 'true';
      if (open) { closeCard(head); say(''); return; }
      head.setAttribute('aria-expanded', 'true');
      body.hidden = false;
      showStep(body, 'detail');
      draw(body);
      tick('open');
      say(head.querySelector('.acard-title').textContent + ', open');
    };

    heads.forEach(function (head) {
      head.addEventListener('click', function () { openCard(head); });
    });

    /* Try this, the date, and the answer. The suggested date is worked
       out from today, so the field never offers one in the past and no
       line on this site names a period as the rule. */
    var iso = function (d) { return d.toISOString().slice(0, 10); };
    var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var spell = function (value) {
      var parts = value.split('-');
      return MONTHS[parseInt(parts[1], 10) - 1] + ' ' + parseInt(parts[2], 10);
    };

    [].slice.call(frame.querySelectorAll('[data-try]')).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var n = btn.getAttribute('data-try');
        var body = document.getElementById('acard-' + n + '-body');
        var date = document.getElementById('adate-' + n);
        var soon = new Date();
        soon.setDate(soon.getDate() + 21);
        date.min = iso(new Date());
        if (!date.value) { date.value = iso(soon); }
        showStep(body, 'date');
        date.focus();
        tick('try');
        say(body.querySelector('.acard-sub').textContent);
      });
    });

    [].slice.call(frame.querySelectorAll('[data-skip]')).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var n = btn.getAttribute('data-skip');
        var body = document.getElementById('acard-' + n + '-body');
        var date = document.getElementById('adate-' + n);
        if (!date.value) {
          date.setCustomValidity(frame.getAttribute('data-missing') || 'Please choose a date.');
          if (date.reportValidity) { date.reportValidity(); }
          date.focus();
          return;
        }
        date.setCustomValidity('');
        var slot = body.querySelector('[data-when="' + n + '"]');
        if (slot) { slot.textContent = spell(date.value); }
        showStep(body, 'answer');
        tick('answer');
        say(body.querySelector('.acard-answer').textContent);
      });
    });

    [].slice.call(frame.querySelectorAll('[data-again]')).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var n = btn.getAttribute('data-again');
        var body = document.getElementById('acard-' + n + '-body');
        var date = document.getElementById('adate-' + n);
        date.value = '';
        showStep(body, 'detail');
        var head = document.querySelector('[data-card="' + n + '"]');
        if (head) { head.focus(); }
        say('');
      });
    });

    /* The finished trial goes to the top of the track record, with
       today's date, and the section opens so the visitor sees it land. */
    [].slice.call(frame.querySelectorAll('[data-torecord]')).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var n = btn.getAttribute('data-torecord');
        var body = document.getElementById('acard-' + n + '-body');
        var word = body.querySelector('.acard-answer');
        if (recordList && !recordList.querySelector('[data-new="' + n + '"]')) {
          var row = document.createElement('div');
          row.className = 'ledger-row-v9 is-new';
          row.setAttribute('data-new', n);
          var when = document.createElement('span');
          when.className = 'ledger-date';
          when.textContent = spell(iso(new Date()));
          var what = document.createElement('span');
          what.className = 'ledger-action';
          what.textContent = word.getAttribute('data-action');
          var verdict = document.createElement('span');
          verdict.className = 'ledger-verdict ' + word.getAttribute('data-phase');
          verdict.textContent = word.getAttribute('data-answer');
          row.appendChild(when); row.appendChild(what); row.appendChild(verdict);
          row.classList.add('is-landed');
          recordList.insertBefore(row, recordList.firstChild);
          /* lit on arrival, then the light fades out over 1.2 seconds.
             Two frames of the lit state first, so there is something to
             fade from. */
          window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () {
              row.classList.add('is-settling');
            });
          });
          window.setTimeout(function () {
            row.classList.remove('is-new', 'is-landed', 'is-settling');
          }, 1700);
        }
        pick(tabs.length - 1, true);
        say(word.getAttribute('data-action') + ', added to the track record');
      });
    });

    frame.addEventListener('input', function (e) {
      if (e.target && e.target.classList.contains('acard-date')) {
        e.target.setCustomValidity('');
      }
    });

    /* The eight sections. Arrow keys move both ways, because the strip
       is a row on a phone and a column on a laptop. */
    var pick = function (i, moveFocus) {
      var key = tabs[i].getAttribute('data-key');
      tabs.forEach(function (t, n) {
        var on = n === i;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        if (on && moveFocus) { t.focus(); }
        if (on && t.scrollIntoView) { t.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      });
      panels.forEach(function (pane) { pane.hidden = pane.id !== 'panel-' + key; });
      say(tabs[i].textContent);
    };

    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(i, false); });
      t.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { next = (i + 1) % tabs.length; }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { next = (i + tabs.length - 1) % tabs.length; }
        if (e.key === 'Home') { next = 0; }
        if (e.key === 'End') { next = tabs.length - 1; }
        if (next !== null) { e.preventDefault(); pick(next, true); }
      });
    });

    [].slice.call(frame.querySelectorAll('[data-back]')).forEach(function (btn) {
      btn.addEventListener('click', function () { pick(0, true); });
    });

    /* The live feel. The cards arrive once when the frame first comes on
       screen, and while it is on screen one tag at a time is lit, which
       is the only thing on the page that keeps moving. Both are
       transform and opacity, both stop when the frame leaves the screen,
       and under reduced motion neither ever starts: the stylesheet has
       already put everything in its final place. */
    if (!reduce && 'IntersectionObserver' in window) {
      var tagSets = [].slice.call(frame.querySelectorAll('.acard-tags'));
      var beat = null, at = 0;
      var stopBeat = function () {
        if (beat) { window.clearInterval(beat); beat = null; }
        tagSets.forEach(function (set) {
          [].slice.call(set.children).forEach(function (li) { li.classList.remove('is-lit'); });
        });
      };
      var startBeat = function () {
        if (beat) { return; }
        beat = window.setInterval(function () {
          var open = frame.querySelector('.acard-body:not([hidden]) .acard-tags');
          if (!open) { return; }
          var items = [].slice.call(open.children);
          items.forEach(function (li) { li.classList.remove('is-lit'); });
          if (!items.length) { return; }
          at = (at + 1) % items.length;
          items[at].classList.add('is-lit');
        }, 2600);
      };
      /* The fifth suggestion is new this week, and arrives about a
         second and a half after the other four, so a visitor who is
         still reading the first card sees it turn up rather than find
         it already there. Once only, and never again in this visit. */
      var newestIn = null;
      var watch = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            frame.classList.add('is-arrived');
            if (newestIn === null) {
              newestIn = window.setTimeout(function () {
                frame.classList.add('is-newest-in');
              }, 1500);
            }
            if (!document.hidden) { startBeat(); }
          } else {
            stopBeat();
          }
        });
      }, { threshold: 0.12 });
      watch.observe(frame);
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) { stopBeat(); }
      });
    } else {
      frame.classList.add('is-arrived');
      frame.classList.add('is-newest-in');
    }

    /* The card that is open at first paint has its drawing drawn too,
       so the first thing a visitor sees is a finished insight rather
       than an empty set of tracks. */
    var openAtFirst = frame.querySelector('.acard-body:not([hidden])');
    if (openAtFirst) { draw(openAtFirst); }
  }

  /* ------------------------------------------------- the chapter viewer
     What it does, as eight chapters behind one tablist. The anchors are
     the chapter ids themselves, so a link into this page lands on a real
     element whether this has run or not; when it has, the hash opens the
     chapter it names and the viewer is scrolled to.

     Every chapter's visual does something. All of it is page state. */
  var chFrame = document.getElementById('chapterFrame');
  if (chFrame) {
    var chTabs = [].slice.call(chFrame.querySelectorAll('.chapter-tab'));
    var chapters = [].slice.call(chFrame.querySelectorAll('.chapter'));
    chFrame.setAttribute('data-live', 'true');

    var key_id = function (key) {
      var t = chTabs.filter(function (x) { return x.getAttribute('data-key') === key; })[0];
      return t ? t.getAttribute('data-id') : null;
    };

    var openChapter = function (key, moveFocus, scroll) {
      var found = false;
      chTabs.forEach(function (t, i) {
        var on = t.getAttribute('data-key') === key;
        if (on) { found = true; }
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        if (on && moveFocus) { t.focus(); }
        if (on && t.scrollIntoView) { t.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      });
      if (!found) { return false; }
      chapters.forEach(function (c) { c.hidden = c.id !== key_id(key); });
      if (scroll) {
        chFrame.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      }
      return true;
    };

    chTabs.forEach(function (t, i) {
      t.addEventListener('click', function () { openChapter(t.getAttribute('data-key'), false, false); });
      t.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { next = (i + 1) % chTabs.length; }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { next = (i + chTabs.length - 1) % chTabs.length; }
        if (e.key === 'Home') { next = 0; }
        if (e.key === 'End') { next = chTabs.length - 1; }
        if (next !== null) { e.preventDefault(); openChapter(chTabs[next].getAttribute('data-key'), true, false); }
      });
    });

    /* A hash names a chapter id, or one of the older anchors, which sit
       inside the chapter their content moved to. */
    var keyForHash = function (hash) {
      var id = (hash || '').replace('#', '');
      if (!id) { return null; }
      var tab = chTabs.filter(function (t) { return t.getAttribute('data-id') === id; })[0];
      if (tab) { return tab.getAttribute('data-key'); }
      var alias = document.getElementById(id);
      if (alias && alias.closest) {
        var chapter = alias.closest('.chapter');
        if (chapter) {
          var owner = chTabs.filter(function (t) { return t.getAttribute('data-id') === chapter.id; })[0];
          if (owner) { return owner.getAttribute('data-key'); }
        }
      }
      return null;
    };
    var fromHash = function (scroll) {
      var key = keyForHash(window.location.hash);
      if (key) { openChapter(key, false, scroll); }
      else { openChapter(chTabs[0].getAttribute('data-key'), false, false); }
    };
    fromHash(!!window.location.hash);
    window.addEventListener('hashchange', function () { fromHash(true); });

    /* The overview tiles above the viewer. They are plain links to the
       chapter ids, which is what makes them work with scripts off, so
       the hash does the opening. One case the hash cannot cover: a tile
       for the chapter that is already showing changes nothing and fires
       no hashchange, so that one is opened here. */
    [].slice.call(document.querySelectorAll('[data-bento]')).forEach(function (tile) {
      tile.addEventListener('click', function () {
        openChapter(tile.getAttribute('data-bento'), false, true);
      });
    });

    /* ------------------------------------------- what each panel does */

    // discounts: a row opens its one line of detail
    [].slice.call(chFrame.querySelectorAll('.itemrow-head')).forEach(function (head) {
      head.addEventListener('click', function () {
        var note = document.getElementById(head.getAttribute('aria-controls'));
        var open = head.getAttribute('aria-expanded') === 'true';
        head.setAttribute('aria-expanded', String(!open));
        note.hidden = open;
      });
    });

    // costs: confirm or dismiss a flag, and the count follows
    var flagList = chFrame.querySelector('[data-flags]');
    if (flagList) {
      var count = chFrame.querySelector('[data-costcount]');
      var confirmedWord = chFrame.querySelector('[data-confirmed-word]').textContent;
      var dismissedWord = chFrame.querySelector('[data-dismissed-word]').textContent;
      var settle = function (flag, word, how) {
        flag.setAttribute('data-settled', how);
        var state = flag.querySelector('[data-state]');
        state.textContent = word;
        state.hidden = false;
        [].slice.call(flag.querySelectorAll('.chip-button')).forEach(function (b) { b.disabled = true; });
        if (count) {
          count.textContent = String(flagList.querySelectorAll('[data-flag]:not([data-settled])').length);
        }
      };
      [].slice.call(flagList.querySelectorAll('[data-confirm]')).forEach(function (b) {
        b.addEventListener('click', function () { settle(b.closest('[data-flag]'), confirmedWord, 'yes'); });
      });
      [].slice.call(flagList.querySelectorAll('[data-dismiss]')).forEach(function (b) {
        b.addEventListener('click', function () { settle(b.closest('[data-flag]'), dismissedWord, 'no'); });
      });
    }

    // guests: show the three rows, with no names on them
    var showWho = chFrame.querySelector('[data-showwho]');
    if (showWho) {
      showWho.addEventListener('click', function () {
        var list = document.getElementById(showWho.getAttribute('aria-controls'));
        var open = showWho.getAttribute('aria-expanded') === 'true';
        showWho.setAttribute('aria-expanded', String(!open));
        list.hidden = open;
        showWho.textContent = open ? showWho.getAttribute('data-show') : showWho.getAttribute('data-hide');
      });
    }

    // reviews: switch what is being compared
    [].slice.call(chFrame.querySelectorAll('[data-pair]')).forEach(function (b) {
      b.addEventListener('click', function () {
        var key = b.getAttribute('data-pair');
        [].slice.call(chFrame.querySelectorAll('[data-pair]')).forEach(function (o) {
          var on = o === b;
          o.setAttribute('aria-pressed', String(on));
          o.classList.toggle('chip-on', on);
        });
        [].slice.call(chFrame.querySelectorAll('[data-pairview]')).forEach(function (v) {
          v.hidden = v.getAttribute('data-pairview') !== key;
        });
      });
    });

    // pairings: show the suggestion this pair would make
    [].slice.call(chFrame.querySelectorAll('[data-suggest]')).forEach(function (b) {
      b.addEventListener('click', function () {
        var made = document.getElementById(b.getAttribute('aria-controls'));
        var open = b.getAttribute('aria-expanded') === 'true';
        b.setAttribute('aria-expanded', String(!open));
        made.hidden = open;
      });
    });

    // menu: feature a row or move it down, and the rows reorder
    var menuRows = chFrame.querySelector('[data-menurows]');
    if (menuRows) {
      var move = function (row, where, word) {
        row.querySelector('[data-menustate]').textContent = word;
        row.setAttribute('data-moved', where);
        if (where === 'up') { menuRows.insertBefore(row, menuRows.firstChild); }
        else { menuRows.appendChild(row); }
      };
      [].slice.call(menuRows.querySelectorAll('[data-feature]')).forEach(function (b) {
        b.addEventListener('click', function () { move(b.closest('[data-menurow]'), 'up', b.getAttribute('data-word')); });
      });
      [].slice.call(menuRows.querySelectorAll('[data-demote]')).forEach(function (b) {
        b.addEventListener('click', function () { move(b.closest('[data-menurow]'), 'down', b.getAttribute('data-word')); });
      });
    }
    var approve = chFrame.querySelector('[data-approve]');
    if (approve) {
      approve.addEventListener('click', function () {
        var state = approve.parentElement.querySelector('[data-state]');
        state.textContent = approve.getAttribute('data-word');
        state.hidden = false;
        approve.disabled = true;
      });
    }
  }


  /* ------------------------------------------------------- the glow --
     The ember animates only while its own section is on screen, and
     stops when the tab is hidden. Under reduced motion it never runs:
     the stylesheet has already put every disc in its final place.

     The arrivals that used to live here went with the sections they
     staggered. Nothing on the home page waits its turn any more: the
     Action Center is there at first paint, which is the point of it. */
  /* Whatever holds a glow is what animates, found from the glow itself
     rather than from a list of class names. The list said .intro-surface,
     which v12 renamed to .hero-split, so the home page's own hero stopped
     animating and nobody noticed: the discs had lost their size rules in
     the same rename and were painting nothing to animate. */
  var glowing = [].slice.call(document.querySelectorAll('.ember-field'))
    .map(function (f) { return f.parentElement; })
    .filter(function (el, i, all) { return el && all.indexOf(el) === i; });
  if (glowing.length && !reduce && 'IntersectionObserver' in window) {
    var ambient = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        e.target.classList.toggle('is-glowing', e.isIntersecting && !document.hidden);
      });
    }, { threshold: 0.03 });
    glowing.forEach(function (el) { ambient.observe(el); });
    document.addEventListener('visibilitychange', function () {
      glowing.forEach(function (el) {
        if (document.hidden) { el.classList.remove('is-glowing'); return; }
        var r = el.getBoundingClientRect();
        el.classList.toggle('is-glowing', r.bottom > 0 && r.top < window.innerHeight);
      });
    });
  } else {
    glowing.forEach(function (el) { el.classList.add('is-glowing'); });
  }
  }());

})();
