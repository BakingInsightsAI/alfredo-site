/* The clip in the homepage hero.

   A laptop on a desk, a phone on a phone. It plays once, by itself, when
   it comes into view: a cursor opens three reports, rests on the line
   that never gets recorded, and then every piece of the report turns
   amber and is pulled into one point. The screen goes dark, the point
   lights, and Alfredo's list opens out of it. About four seconds.

   Two things about it are load bearing rather than decorative.

   The list is in the markup from the start, not built when the clip
   ends. With no script the stylesheet leaves it open and readable, and
   with script it is clipped away until the clip gets there. Nothing a
   reader needs depends on this file running.

   Everything inside the screen is laid out at a fixed 900 by 562 and
   scaled to fit, so one set of positions works at every width. The
   cursor is moved in those same coordinates, which is why it lands on
   the right row whatever the window is doing.

   The words are the site's own: the findings are home.app.cards and the
   report is home.v15.clip_screens. Nothing is written here.           */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const W = 900, H = 562;   // the laptop drawing, and the fallback before the stylesheet is read

/* The clip's own arrivals. They are longer than the 320ms ceiling on
   purpose and each is named in checks/motion.js with its reason: this is
   a film, not a state change, and it runs once. */
const BEAT = { settle: 400, tab: 450, click: 550, rest: 550, pull: 500, light: 600, open: 500, row: 160 };

export default function Clip({ v15, cards, label, logoViewBox }) {
  const screens = v15.clip_screens;
  const findings = cards.slice(0, 3);

  const [screen, setScreen] = useState(0);     // which report is up
  const [phase, setPhase] = useState('report'); // report | pull | lit | open
  const [shown, setShown] = useState(0);        // how many findings have arrived
  /* The first finding's Try this is open from the start and stays open.
     It used to open at the end of the clip, which grew the row and
     pushed everything under it down: the largest layout shift on the
     site, and all of it after the reader had settled. The list is
     clipped away until the clip gets there, so nobody ever sees it
     closed, and this way nothing moves. */
  const first = true;
  const [caption, setCaption] = useState(0);
  const [progress, setProgress] = useState(0);


  const devRef = useRef(null);
  const screenRef = useRef(null);
  const posRef = useRef(null);
  const curRef = useRef(null);
  const run = useRef(0);
  const [cur, setCur] = useState({ x: W * 0.62, y: H * 0.6, click: false, gone: false });

  const reduced = () =>
    typeof window !== 'undefined' && window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Fit the drawing to whatever width the frame ended up. Its own size
     comes from the stylesheet, which is what decides whether this is a
     laptop or a phone; nothing here changes the layout, so nothing here
     can shift it. */
  const size = () => {
    const pos = posRef.current;
    if (!pos) return [W, H];
    const cs = getComputedStyle(pos);
    return [parseFloat(cs.getPropertyValue('--dw')) || W, parseFloat(cs.getPropertyValue('--dh')) || H];
  };
  /* Nothing to fit any more. The screen used to be laid out at a fixed
     900 by 580 and scaled to its frame, which meant its type had to be
     written as the token divided by that scale to reach the reader at
     the token's size. The scale is set by this script after the page
     has painted, so every label in the screen resized the moment it
     ran: a layout shift, and the speed gate allows none. The screen is
     laid out at the size it is shown now, and its type is simply the
     page's. */
  const fit = useCallback(() => {}, []);

  useEffect(() => {
    fit();
    if (!window.ResizeObserver) { window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }
    const ro = new ResizeObserver(fit);
    if (screenRef.current) ro.observe(screenRef.current);
    window.addEventListener('resize', fit);
    return () => { ro.disconnect(); window.removeEventListener('resize', fit); };
  }, [fit]);

  /* Where something sits in the drawing's own coordinates. */
  const centre = (el) => {
    const sc = screenRef.current;
    if (!sc || !el) return [W / 2, H / 2];
    const s = sc.getBoundingClientRect(), r = el.getBoundingClientRect();
    const k = sc.clientWidth / size()[0] || 1;
    return [(r.left + r.width / 2 - s.left) / k, (r.top + r.height / 2 - s.top) / k];
  };

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const end = useCallback(() => {
    setScreen(screens.length - 1);
    setPhase('open');
    setShown(findings.length);
    setCaption(2);
    setProgress(100);
    setCur((c) => ({ ...c, gone: true }));
  }, [screens.length, findings.length]);

  const play = useCallback(async () => {
    const me = ++run.current;
    const alive = () => me === run.current;
    setPhase('report'); setScreen(0); setShown(0);
    setCaption(0); setProgress(0);
    setCur({ x: W * 0.62, y: H * 0.6, click: false, gone: false });
    if (reduced()) { end(); return; }

    await wait(BEAT.settle); if (!alive()) return;
    setProgress(46);

    for (let i = 1; i < screens.length; i++) {
      const tab = posRef.current && posRef.current.querySelector(`[data-tab="${i}"]`);
      if (tab) { const [x, y] = centre(tab); setCur((c) => ({ ...c, x: x - 4, y: y - 3, click: false })); }
      await wait(BEAT.tab); if (!alive()) return;
      setCur((c) => ({ ...c, click: true }));
      setScreen(i);
      await wait(BEAT.click); if (!alive()) return;
      setCur((c) => ({ ...c, click: false }));
    }

    const last = posRef.current && posRef.current.querySelector('[data-detail] .tr:last-child');
    if (last) { const [x, y] = centre(last); setCur((c) => ({ ...c, x: x - 4, y: y - 3 })); }
    await wait(BEAT.rest); if (!alive()) return;

    /* Each piece is told where the point is before anything moves, so
       they all travel to the same place from wherever they happen to be. */
    const [w, h] = size();
    if (posRef.current) {
      posRef.current.querySelectorAll('.px').forEach((el) => {
        const [x, y] = centre(el);
        el.style.setProperty('--dx', (w / 2 - x) + 'px');
        el.style.setProperty('--dy', (h / 2 - y) + 'px');
        el.style.setProperty('--dl', ((Math.random() * 350) | 0) + 'ms');
      });
    }
    setCaption(1); setProgress(78); setPhase('pull');
    await wait(BEAT.pull); if (!alive()) return;
    setPhase('lit');
    await wait(BEAT.light); if (!alive()) return;
    setPhase('open'); setCaption(2); setProgress(100);
    await wait(BEAT.open); if (!alive()) return;

    for (let i = 1; i <= findings.length; i++) {
      setShown(i);
      await wait(BEAT.row); if (!alive()) return;
    }
  }, [screens.length, findings.length, end]);

  /* Once, when it is on screen. */
  useEffect(() => {
    const el = devRef.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) { play(); return; }
    const io = new IntersectionObserver((es, o) => {
      if (es[0].isIntersecting) { o.disconnect(); setTimeout(play, reduced() ? 0 : 400); }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const r = screens[screen];
  const maxBar = useMemo(() => Math.max(...r.bars), [r]);
  const cls = ['screen',
    phase !== 'report' ? 'is-dark' : '',
    phase === 'pull' || phase === 'lit' || phase === 'open' ? 'is-pull' : '',
    phase === 'lit' || phase === 'open' ? 'is-lit' : '',
    phase === 'open' ? 'is-open' : ''].filter(Boolean).join(' ');

  return (
    <div className="dev" ref={devRef} aria-label={label}>
      <div className="lid">
        <div className={cls} ref={screenRef}>
          <div className="pos" ref={posRef}>
            <aside className="side">
              <div className="loc">{v15.clip_title}</div>
              {v15.clip_nav.map((n, i) => (
                <div className={i === screens.findIndex((s) => s.name === r.name) ? 'si px on' : 'si px'}
                     data-tab={i < screens.length ? String(i) : undefined} key={n}>{n}</div>
              ))}
            </aside>
            <div className="pmain">
              <div className="ptop"><b>{r.name}</b><br /><span>{v15.clip_stamp}</span></div>
              <div className="kpis">
                {/* keyed by position, not by label. Keyed by label,
                    React throws the boxes away and builds new ones every
                    time the clip changes report, and the frame they are
                    gone for is a layout shift. */}
                {r.kpis.map((k, i) => (
                  <div className="kpi px" key={i}><small>{k[0]}</small><b>{k[1]}</b></div>
                ))}
              </div>
              <div className="row2">
                <div className="cardx">
                  <p className="cardx-h px">{r.chart}</p>
                  <div className="pbars">
                    {r.bars.map((b, i) => <i className="px" style={{ '--h': b / maxBar }} key={i} />)}
                  </div>
                </div>
                <div className="cardx" data-detail>
                  <p className="cardx-h px">Detail</p>
                  <div className="tr h px">{r.head.map((x) => <span key={x}>{x}</span>)}</div>
                  {r.rows.map((row, i) => (
                    <div className="tr px" key={i}>{row.map((c, j) => <span key={j}>{c}</span>)}</div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="core" aria-hidden="true"></div>

          {/* Alfredo's list. In the markup from the start: with no script
              the stylesheet leaves it open, and this is the only place
              the three findings appear in the hero. */}
          <div className="alf">
            <div className="ah">
              {/* The same symbol the rest of the page uses, defined
                  once in the layout. The screen inside the frame stays
                  dark ember in both themes, so this one is not given a
                  light variant. */}
              <span className="sr-only">alfredo</span>
              <svg className="lg" viewBox={logoViewBox} aria-hidden="true" focusable="false"><use href="#alfLogo" /></svg>
              <span>This week, <em>{v15.clip_count}</em></span>
            </div>
            <div>
              {findings.map((c, i) => (
                <div className={'ar' + (i < shown ? ' is-in' : '') + (i === 0 && first ? ' is-ex' : '')} key={c.what}>
                  <strong>{c.what}</strong>
                  <div className="ar-chips">{c.chips.map((t) => <em key={t}>{t}</em>)}</div>
                  <div className="tryl"><div>
                    <div className="tryin">
                      <p>{`Try this: ${c.do}`}</p>
                      <span className="fb">Try this</span>
                      <span className="fb q">Not right now</span>
                    </div>
                  </div></div>
                </div>
              ))}
            </div>
            <div className="afoot"><span>{v15.clip_when}</span><span>Illustrative example</span></div>
          </div>

          <svg className={cur.click ? 'cur is-click' : 'cur'} ref={curRef} viewBox="0 0 24 24" aria-hidden="true"
               style={{ '--cx': cur.x + 'px', '--cy': cur.y + 'px', opacity: cur.gone ? 0 : undefined }}>
            <path d="M4 2l15 9.5-6.6 1.4 3.8 7.3-2.9 1.5-3.8-7.4L4 18.5z" fill="#111" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
      <div className="base" aria-hidden="true"></div>

      <div className="cap">
        <span className="cap-text" aria-live="polite">{v15.clip_captions[caption]}</span>
        <span className="prog" aria-hidden="true">
          <i style={{ width: progress + '%', transition: progress ? 'width 1.5s linear' : 'none' }} />
        </span>
        <button className="clipbtn" type="button" onClick={() => { run.current++; end(); }}>{v15.clip_skip}</button>
        <button className="clipbtn" type="button" onClick={play}>{v15.clip_replay}</button>
      </div>
    </div>
  );
}
