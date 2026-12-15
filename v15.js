/* v15, everything on the page that is not the clip.

   The clip in the homepage hero is a React island because it is a timed
   sequence with a lot of state. Nothing else here needs React, and a
   second island would be a second copy of the runtime, so the rest is
   plain script: the theme, the header, the menu, the whole business
   scene, and the live examples on the product page.

   Every one of these blocks ENHANCES markup that is already complete.
   The server HTML carries the finished, readable content, so a reader
   with no script still gets the words, the findings and the examples.
   Nothing here builds content out of a data structure in this file. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = function () {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  /* ------------------------------------------------------------- theme --
     The choice is read before first paint by the inline script in the
     head. This only has to write it. Storage can throw in a private
     window, and a theme toggle that throws takes the rest of the page
     with it, so every touch of it is wrapped. */
  /* v27. One function, because there are two ways to choose now: the
     sun in the header on a laptop, and the Appearance row in the menu
     panel on a phone, where the sun is no longer in the header. Both
     write the same key, so a choice is a choice wherever it was made. */
  var setTheme = function (next) {
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('alfredo-theme', next); } catch (e) {}
    /* The phone paints its own chrome from this, so it moves with the
       theme rather than staying on whichever one the page opened in. */
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) { m.setAttribute('content', next === 'dark' ? '#000000' : '#f3efe9'); }
    window.dispatchEvent(new Event('resize'));
  };
  var themeT = $('themeT');
  if (themeT) {
    themeT.addEventListener('click', function () {
      setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
    });
  }

  /* ------------------------------------------------------- the header ---
     The floating pill snaps flush to the top edge once the page moves.
     On the product page the header is not fixed at all, so this does
     nothing there and the chapter strip is the only pinned bar. */
  var hdr = $('hdr');
  if (hdr && !document.body.classList.contains('pins-chapters')) {
    var snap = function () { hdr.classList.toggle('is-stuck', window.scrollY > 20); };
    addEventListener('scroll', snap, { passive: true });
    snap();
  }

  /* --------------------------------------------------- the menu sheet ---
     The same links as the header, in a glass sheet. */
  var menuT = $('menuT'), sheet = $('sheet');
  if (menuT && sheet) {
    var FOCUSABLE = 'a[href], button:not([disabled])';
    var label = menuT.querySelector('.menuT-label');
    var segs = [].slice.call(sheet.querySelectorAll('[data-theme-set]'));
    /* Which of Light and Dark is the one in use. Read from the document
       rather than from storage, so a window that refuses storage still
       shows the right one. */
    var markTheme = function () {
      var now = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
      segs.forEach(function (sg) {
        sg.setAttribute('aria-pressed', sg.getAttribute('data-theme-set') === now ? 'true' : 'false');
      });
    };
    var setSheet = function (open) {
      sheet.toggleAttribute('open', open);
      document.body.classList.toggle('menu-open', open);
      menuT.setAttribute('aria-expanded', open ? 'true' : 'false');
      /* The word says what pressing it will do next, which is the same
         thing the two lines say by crossing. */
      if (label) { label.textContent = open ? 'Close' : 'Menu'; }
      if (open) {
        /* Clear of the header, measured rather than guessed. The panel
           used to open under it, which was fine while the header was
           under the panel's own ground; now that the pill stays on top
           so Close can be pressed, a fixed 84px top left the first row
           of the panel sliding under it. The staging banner moves the
           header down as well, so the number is different there. */
        var bar = $('hdr');
        if (bar) { sheet.style.paddingTop = Math.round(bar.getBoundingClientRect().bottom + 12) + 'px'; }
        markTheme();
        var a = sheet.querySelector(FOCUSABLE); if (a) a.focus();
      } else {
        menuT.focus();
      }
    };
    menuT.addEventListener('click', function () { setSheet(!sheet.hasAttribute('open')); });
    sheet.addEventListener('click', function (e) { if (e.target === sheet) setSheet(false); });
    segs.forEach(function (sg) {
      sg.addEventListener('click', function () {
        setTheme(sg.getAttribute('data-theme-set'));
        markTheme();
      });
    });
    markTheme();
    addEventListener('keydown', function (e) {
      if (!sheet.hasAttribute('open')) return;
      if (e.key === 'Escape') { setSheet(false); return; }
      if (e.key !== 'Tab') return;
      /* The panel says aria-modal, so tabbing has to behave as though it
         is: everything behind it is still in the document, and without
         this the next Tab from the last row lands on the page under the
         sheet, where a reader cannot see what they are focused on. */
      var items = [].slice.call(sheet.querySelectorAll(FOCUSABLE));
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1], now = document.activeElement;
      if (e.shiftKey && (now === first || !sheet.contains(now))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (now === last || !sheet.contains(now))) { e.preventDefault(); first.focus(); }
    });
  }

  /* ------------------------------------------ the whole business scene --
     Five sources, Alfredo, four findings. The wires are drawn from where
     the boxes actually are, so they follow the layout at every width
     rather than being guessed at one.

     It walks through the findings on its own once it is on screen, and
     stops walking the moment a reader picks one: an animation that keeps
     moving under a finger is an animation arguing with its reader. It is
     not scroll scrubbed. */
  var bw = $('bw');
  if (bw) {
    var wires = $('wires');
    var brain = $('brainEl');
    var nodes = all('.node', bw);
    var outs = all('.out', bw);
    var dots = all('.steps i', document);
    var act = -1, lit = [], auto = true, timer = 0;

    var sourcesOf = function (o) { return (o.dataset.from || '').split(' ').filter(Boolean); };
    var narrow = function () { return getComputedStyle(bw).gridTemplateColumns.split(' ').length < 2; };
    var pt = function (el, side) {
      var r = el.getBoundingClientRect(), b = bw.getBoundingClientRect();
      var x = side[0] === 'l' ? r.left : side[0] === 'r' ? r.right : (r.left + r.right) / 2;
      var y = side[1] === 't' ? r.top : side[1] === 'b' ? r.bottom : (r.top + r.bottom) / 2;
      return [x - b.left, y - b.top];
    };
    var curve = function (a, c, vertical) {
      return vertical
        ? 'M' + a[0] + ' ' + a[1] + ' C ' + a[0] + ' ' + (a[1] + c[1]) / 2 + ', ' + c[0] + ' ' + (a[1] + c[1]) / 2 + ', ' + c[0] + ' ' + c[1]
        : 'M' + a[0] + ' ' + a[1] + ' C ' + (a[0] + c[0]) / 2 + ' ' + a[1] + ', ' + (a[0] + c[0]) / 2 + ' ' + c[1] + ', ' + c[0] + ' ' + c[1];
    };

    var draw = function () {
      if (!wires || !brain) return;
      var n = narrow(), lines = [];
      nodes.forEach(function (nd) {
        var on = act >= 0 && sourcesOf(outs[act]).indexOf(nd.dataset.src) >= 0;
        lines.push({ d: curve(n ? pt(nd, 'cb') : pt(nd, 'rm'), n ? pt(brain, 'ct') : pt(brain, 'lm'), n), on: on });
      });
      outs.forEach(function (o, i) {
        var d;
        if (n) {
          var a = pt(brain, 'cb'), c = pt(o, 'lm'), g = 6;
          d = 'M' + a[0] + ' ' + a[1] + ' C ' + a[0] + ' ' + (a[1] + 30) + ', ' + g + ' ' + (a[1] + 10) + ', ' + g + ' ' + (a[1] + 50) +
              ' L ' + g + ' ' + (c[1] - 12) + ' Q ' + g + ' ' + c[1] + ', ' + c[0] + ' ' + c[1];
        } else { d = curve(pt(brain, 'rm'), pt(o, 'lm'), false); }
        lines.push({ d: d, on: i === act });
      });
      var svg = '';
      lines.forEach(function (l) {
        svg += '<path d="' + l.d + '" fill="none" stroke="' + (l.on ? 'var(--amber)' : 'currentColor') +
               '" stroke-opacity="' + (l.on ? '.9' : act >= 0 ? '.08' : '.2') +
               '" stroke-width="' + (l.on ? 2.2 : 1.2) + '"/>';
      });
      wires.innerHTML = svg + '<g id="sparks"></g>';
      lit = all('path', wires).filter(function (p, i) { return lines[i].on; });
    };

    /* picked is a tap. The walk lights the sources a finding came from
       and leaves its Try this closed, because opening a panel nobody
       asked to open moves everything under it, and a layout shift with
       no input behind it is the kind the page is judged on. */
    var setAct = function (i, picked) {
      if (i === act && !picked) return;
      act = i;
      bw.classList.toggle('is-act', i >= 0);
      nodes.forEach(function (nd) {
        nd.classList.toggle('on', i >= 0 && sourcesOf(outs[i]).indexOf(nd.dataset.src) >= 0);
      });
      outs.forEach(function (o, j) {
        o.classList.toggle('on', j === i);
        o.classList.toggle('is-picked', picked && j === i);
        o.setAttribute('aria-expanded', picked && j === i ? 'true' : 'false');
      });
      dots.forEach(function (d, j) { d.classList.toggle('on', j === i); });
      draw();
    };

    outs.forEach(function (o, i) {
      o.addEventListener('click', function () {
        auto = false;
        if (timer) { clearTimeout(timer); timer = 0; }
        setAct(i, true);
      });
    });

    /* Light travelling along the wires that are lit. One frame loop, and
       only while something is lit and motion is wanted. */
    var spark = function (t) {
      var g = wires && wires.querySelector('#sparks');
      if (g) {
        var h = '';
        lit.forEach(function (p, j) {
          var L = p.getTotalLength();
          for (var m = 0; m < 2; m++) {
            var u = ((t / 2000) + m / 2 + j * 0.17) % 1;
            var q = p.getPointAtLength(u * L);
            h += '<circle cx="' + q.x + '" cy="' + q.y + '" r="3" fill="var(--gold)"/>';
          }
        });
        g.innerHTML = h;
      }
      requestAnimationFrame(spark);
    };

    var walk = function () {
      if (!auto) return;
      setAct((act + 1) % outs.length, false);
      if (!reduced()) timer = setTimeout(walk, 3200);
    };

    if (window.ResizeObserver) new ResizeObserver(draw).observe(bw);
    addEventListener('resize', draw);
    draw();
    if (!reduced()) requestAnimationFrame(spark);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es, o) {
        if (es[0].isIntersecting) { o.disconnect(); walk(); }
      }, { threshold: 0.3 }).observe(bw);
    } else { walk(); }
  }

  /* ------------------------------------------------- the outcome tabs ---
     Four tabs, one pane. The whole set is in the markup before this runs:
     every pane, every stage inside it, and the first one already shown.
     This only moves `hidden` and `aria-selected` about, so a reader with
     no scripting gets the first job and all four stages in the document
     rather than an empty section.

     Roving tabindex, which is what a tab set is supposed to do: one stop
     on the way through the page, then the arrows move between the four.
     Tabbing through four tabs to reach the panel is not navigation. */
  var otabs = all('.otab');
  if (otabs.length) {
    var panes = otabs.map(function (t) { return $(t.getAttribute('aria-controls')); });
    var show = function (i, moveFocus) {
      otabs.forEach(function (t, n) {
        var on = n === i;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        if (on) { t.removeAttribute('tabindex'); } else { t.setAttribute('tabindex', '-1'); }
        if (panes[n]) { if (on) { panes[n].removeAttribute('hidden'); } else { panes[n].setAttribute('hidden', ''); } }
      });
      if (moveFocus) { otabs[i].focus(); }
      /* The stages size themselves from their own box, and a pane that
         was hidden had none. The charts listen for this. */
      dispatchEvent(new Event('resize'));
      /* A stage that fills its bars when it is seen never gets to: the
         observer that would have told it ran while the pane was
         display:none, so the pane opens with its bars already at full
         size and the one moment they were meant to move has passed.
         Opening the pane IS that moment, so the fill is started here.
         Under reduced motion the stylesheet makes it instant, as it does
         everywhere else, and nothing below runs twice: a pane reopened
         fills again, which is what a reader would expect of it. */
      var pane = panes[i];
      if (!pane || reduced()) return;
      all('[data-fill]', pane).forEach(function (el) {
        el.classList.remove('is-seen');
        /* A forced reflow between the two, rather than waiting a frame
           for one. The browser has to take the collapsed state before it
           will transition away from it, and reading a layout property is
           what makes it do that, in this tick. Two frames of waiting
           instead put the whole fill at 365ms against a 320ms ceiling:
           the delay is not the animation, but it is inside the span the
           motion check measures, and the ceiling is about what a reader
           waits through. */
        void el.offsetHeight;
        el.classList.add('is-seen');
      });
    };
    otabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(i, false); });
      t.addEventListener('keydown', function (e) {
        var k = e.key, i2 = -1;
        if (k === 'ArrowRight' || k === 'ArrowDown') { i2 = (i + 1) % otabs.length; }
        else if (k === 'ArrowLeft' || k === 'ArrowUp') { i2 = (i - 1 + otabs.length) % otabs.length; }
        else if (k === 'Home') { i2 = 0; }
        else if (k === 'End') { i2 = otabs.length - 1; }
        if (i2 < 0) return;
        e.preventDefault();
        show(i2, true);
      });
    });
  }

  /* ----------------------------------------------- the chapter strip ----
     The strip follows the page. It never pins at the same time as the
     header: on this page the header is not fixed at all. */
  var chnav = $('chnav');
  if (chnav && 'IntersectionObserver' in window) {
    var links = all('a', chnav);
    var parts = all('.ch');
    /* Which part the strip points at is worked out from where the parts are,
       every time, not accumulated as the observer reports crossings.
       Two faults came out of accumulating it. The observer's first batch
       arrives before the page has its final heights, so every part is stacked
       near the top and reports as intersecting at once: the old code set the
       strip once per entry and let the last one win, which told a reader at
       the top of the page they were in Ask, the last part. And an id that
       went into the set in that first batch never came out, because the
       observer only reports changes, so at the bottom of the page the strip
       still pointed at This week. */
    var mark = function (id) {
      links.forEach(function (a) {
        var on = a.getAttribute('href') === '#' + id;
        a.classList.toggle('on', on);
        if (on) {
          a.setAttribute('aria-current', 'true');
          chnav.scrollTo({ left: a.offsetLeft - chnav.clientWidth / 2 + a.clientWidth / 2,
                           behavior: reduced() ? 'auto' : 'smooth' });
        } else {
          a.removeAttribute('aria-current');
        }
      });
    };
    /* The same band the observer watches, read off the page itself. */
    var pick = function () {
      var top = window.innerHeight * 0.45, bottom = window.innerHeight * 0.50, i, r;
      for (i = 0; i < parts.length; i++) {
        r = parts[i].getBoundingClientRect();
        if (r.bottom > top && r.top < bottom) return parts[i].id;
      }
      /* No part in the band: the reader is above the first one, in the hero,
         or below the last one, in the closing band. */
      return parts[0].getBoundingClientRect().top > window.innerHeight / 2
        ? parts[0].id : parts[parts.length - 1].id;
    };
    var queued = false;
    var update = function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; mark(pick()); });
    };
    var follow = new IntersectionObserver(update, { rootMargin: '-45% 0px -50% 0px' });
    /* The observer alone is not enough. It reports crossings, and at both
       ends of the page no part is in the band at all: jumping from the
       bottom to the top changes nothing's intersection state, so nothing is
       reported and the strip keeps pointing at the last part the reader was
       in. A scroll listener, read once per frame at most, covers the ends.  */
    window.addEventListener('scroll', update, { passive: true });
    /* And say so before the first scroll, so the strip is never blank and
       never points at a part the reader has not reached. */
    if (parts.length) mark(pick());
    parts.forEach(function (s) { follow.observe(s); });
  }

  /* Bars fill once, when their stage is on screen. */
  if ('IntersectionObserver' in window) {
    var fill = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-seen'); fill.unobserve(e.target); } });
    }, { threshold: 0.35 });
    all('[data-fill]').forEach(function (el) { fill.observe(el); });
  } else {
    all('[data-fill]').forEach(function (el) { el.classList.add('is-seen'); });
  }

  /* --------------------------------------------- open and close a row ---
     Used by This week and by Discounts. The detail is in the markup and
     readable with no script; this only collapses it and lets a tap open
     one at a time. */
  all('[data-rows]').forEach(function (list) {
    var one = list.dataset.rows === 'one';
    all('.row', list).forEach(function (row) {
      var det = row.nextElementSibling;
      if (!det || !det.classList.contains('det')) return;
      row.setAttribute('aria-expanded', det.classList.contains('open') ? 'true' : 'false');
      row.addEventListener('click', function () {
        var open = !det.classList.contains('open');
        if (one) {
          all('.det', list).forEach(function (d) { d.classList.remove('open'); });
          all('.row', list).forEach(function (r) { r.setAttribute('aria-expanded', 'false'); });
        }
        det.classList.toggle('open', open);
        row.setAttribute('aria-expanded', open ? 'true' : 'false');
        /* A row opens downwards, so on a short screen the thing a reader
           opened it for can end up under the fold: at 390 by 700 the Try
           this button for one of the suggestions landed 23px below it,
           and nothing moved. Only when it is actually off screen, only
           downwards, and never further than the row's own top, so the
           thing they pressed stays in sight. Closing a row moves nothing.

           Measured after the row has finished opening, not at the click.
           A det grows through a transition, so at the moment the class
           goes on it is still its closed height and its bottom is still
           on screen: checked there, this did nothing at all, which is
           how it was written the first time. */
        if (!open) return;
        var settle = function () {
          var end = det.getBoundingClientRect().bottom;
          if (end <= innerHeight) return;
          var by = Math.min(end - innerHeight + 16,
                            row.getBoundingClientRect().top - 12);
          /* Instant, not smooth. A smooth scroll is the browser's own
             animation and runs well past the 320ms ceiling the motion
             tokens set: measured, opening a suggestion went from 200ms
             to 434ms, because the box kept moving for the whole glide.
             The row is already open when this runs, so there is nothing
             to follow; the page simply ends up where it should be. */
          if (by > 0) { scrollBy({ top: by, behavior: 'auto' }); }
        };
        if (reduced()) { requestAnimationFrame(settle); return; }
        var done = false;
        var once = function () { if (done) return; done = true; det.removeEventListener('transitionend', once); settle(); };
        det.addEventListener('transitionend', once);
        /* Nothing guarantees a transitionend: a browser that skips the
           transition, or a det already at its full height, never fires
           one, and then this would simply never run. */
        setTimeout(once, 320);
      });
    });
  });

  /* ------------------------------------- This week: try, date, file it --
     The same three steps the product has: you try it, you pick the date
     Alfredo checks back on, and it goes on the track record. The date is
     a suggestion and says so. */
  all('[data-try]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var box = $('wa' + btn.dataset.try);
      if (!box) return;
      var d = new Date();
      d.setDate(d.getDate() + 21);
      var iso = d.toISOString().slice(0, 10);
      box.innerHTML =
        '<label class="field-note" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">Check back on ' +
        '<input class="wdate" type="date" value="' + iso + '" min="' + new Date().toISOString().slice(0, 10) + '"></label>' +
        '<button class="sb go" type="button" data-file="' + btn.dataset.try + '">File it</button>' +
        '<span class="field-note" style="width:100%">Suggested date. You can change it.</span>';
      var f = box.querySelector('[data-file]');
      f.addEventListener('click', function () {
        box.innerHTML = '<span style="color:var(--worked);font-size:14px">On your track record. Alfredo checks back on the date you picked.</span>';
      });
    });
  });
  all('[data-not]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var det = btn.closest('.det');
      if (det) det.classList.remove('open');
      var row = det && det.previousElementSibling;
      if (row) { row.setAttribute('aria-expanded', 'false'); row.focus(); }
    });
  });

  /* ------------------------------------------- Costs: flag or dismiss --- */
  var costActs = $('costActs');
  if (costActs) {
    costActs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cost]');
      if (!b) return;
      var msg = $('costMsg');
      if (!msg) return;
      var ok = b.dataset.cost === 'flag';
      msg.textContent = ok ? msg.dataset.flagged : msg.dataset.dismissed;
      msg.style.color = ok ? 'var(--worked)' : '';
    });
  }

  /* ------------------------------------ Reviews: yours or those nearby -- */
  var seg = $('rvSeg');
  if (seg) {
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('[data-side]');
      if (!b) return;
      var side = b.dataset.side;
      all('[data-side]', seg).forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.side === side)); });
      /* A class, not the hidden attribute: hidden cannot be transitioned, and
         the two sets crossfade. The stylesheet takes the set that is off to
         visibility: hidden when the fade ends, so it is gone rather than
         merely transparent, and aria-hidden keeps it out of the accessible
         tree in the meantime. */
      all('[data-chips]').forEach(function (g) {
        var on = g.dataset.chips === side;
        g.classList.toggle('is-on', on);
        if (on) { g.removeAttribute('aria-hidden'); } else { g.setAttribute('aria-hidden', 'true'); }
      });
      all('[data-says]').forEach(function (p) {
        var on = p.dataset.says === side;
        p.classList.toggle('is-on', on);
        if (on) { p.removeAttribute('aria-hidden'); } else { p.setAttribute('aria-hidden', 'true'); }
      });
    });
  }

  /* --------------------------------- Menu: feature or leave as is ------- */
  var mn = $('mn');
  if (mn) {
    mn.addEventListener('click', function (e) {
      var b = e.target.closest('.mi');
      if (!b) return;
      var tag = b.querySelector('.tag');
      var on = tag.classList.toggle('f');
      tag.textContent = on ? tag.dataset.on : tag.dataset.off;
      b.setAttribute('aria-pressed', String(on));
      var msg = $('mnMsg');
      if (msg) { msg.textContent = msg.dataset.dirty; msg.style.color = ''; }
    });
    var ok = $('mnOk');
    if (ok) ok.addEventListener('click', function () {
      var msg = $('mnMsg');
      if (msg) { msg.textContent = msg.dataset.approved; msg.style.color = 'var(--worked)'; }
    });
  }

  /* ------------------------------------------------- the four answers --- */
  var a4 = $('a4');
  if (a4) {
    var ex = $('a4ex');
    a4.addEventListener('click', function (e) {
      var b = e.target.closest('.a4');
      if (!b || !ex) return;
      all('.a4', a4).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      ex.textContent = b.dataset.example;
    });
  }

  /* ------------------------------------------------------------ form ---
     The same endpoint, the same field names and the same messages as the
     site at the root. Carried over from alfredo.js unchanged, because
     the contract is the contract: checks/form_test.js drives it and a
     request that reaches us differently is a request we answer
     differently. Validation is the browser's; this only decides when to
     show it. */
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


  /* ------------------------------------------------------------- Ask ---- */
  var qs = $('qs');
  if (qs) {
    var chat = $('chat-log');
    qs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-answer]');
      if (!b || !chat) return;
      var mine = document.createElement('div');
      mine.className = 'bub me';
      mine.textContent = b.dataset.question;
      var theirs = document.createElement('div');
      theirs.className = 'bub al';
      chat.appendChild(mine);
      chat.appendChild(theirs);
      if (reduced()) {
        theirs.textContent = b.dataset.answer;
      } else {
        theirs.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
        setTimeout(function () { theirs.textContent = b.dataset.answer; }, 700);
      }
      while (chat.children.length > 5) chat.removeChild(chat.firstChild);
    });
  }
})();

/* ---------------------------------------- the staging banner's height
   The header floats below the banner while the page is at the top, and
   is flush once it pins. The offset is a transform driven by this
   custom property rather than padding, so that the painted bar is never
   pushed down once pinned. It is measured because the banner's line
   wraps on a narrow phone, which a hard coded height would get wrong. */
(function () {
  var bar = document.querySelector('.staging-bar');
  if (!bar) return;
  var set = function () {
    document.documentElement.style.setProperty('--banner-h', bar.offsetHeight + 'px');
  };
  set();
  addEventListener('resize', set, { passive: true });
})();
