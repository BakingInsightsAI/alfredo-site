/* The seven widths the brief names. For each page at each width: horizontal
   overflow, text touching the viewport edge, script errors, failed
   requests, tap targets, and any section that is mostly empty. */
const { chromium } = require('playwright');
// the same opt in switch the repo checks use, defined once
const { stubBeacon } = require('./stub-beacon.js');
const BASE=process.env.BASE || 'http://127.0.0.1:8806/alfredo-site-staging/';
const EXE='/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';

const WIDTHS=[360,390,430,1366,1440,320,768];
const PAGES=['index.html','product.html','honesty.html','pricing.html','pilot.html', 'faq.html'];
let bad=0;
(async()=>{
  const b=await chromium.launch({executablePath:EXE,args:['--no-sandbox','--headless=new']});
  for (const W of WIDTHS) {
    const ctx=await b.newContext({viewport:{width:W,height:900},isMobile:W<900,hasTouch:W<900});
    const pg=await ctx.newPage(); await stubBeacon(pg);
    const issues=[];
    for (const p of PAGES) {
      const errs=[]; const fails=[];
      pg.removeAllListeners('pageerror'); pg.removeAllListeners('requestfailed');
      pg.on('pageerror',e=>errs.push(String(e).slice(0,70)));
      pg.on('requestfailed',r=>fails.push(r.url().split('/').pop()));
      await pg.goto(BASE+p,{waitUntil:'networkidle'});
      await pg.evaluate(async()=>{document.documentElement.style.scrollBehavior='auto';
        for(let y=0;y<document.body.scrollHeight;y+=500){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,30));}
        window.scrollTo(0,0);});
      await pg.waitForTimeout(500);
      const r = await pg.evaluate((W)=>{
        const out={over:false, edge:[], small:[], empty:[]};
        out.over = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
        // read the design's own gutter rather than assuming one: v5 uses 64px
        // at desktop and v6 uses 52px, and both are deliberate
        const g = getComputedStyle(document.documentElement).getPropertyValue('--gutter').trim();
        const gut = parseFloat(g) || (W<=640 ? 20 : (W<=1100 ? 32 : 64));
        document.querySelectorAll('h1,h2,h3,h4,p,li,dd,dt,td,th,a,button,label,legend,figcaption').forEach(e=>{
          const t=(e.textContent||'').trim(); if(!t) return;
          const cs=getComputedStyle(e);
          if(cs.visibility==='hidden'||cs.display==='none') return;
          if(e.closest('[hidden]')) return;
          const b=e.getBoundingClientRect(); if(!b.width||!b.height) return;
          /* Something inside a strip that scrolls sideways is meant to
             reach past the gutter: that is what scrolling it means, and
             the page itself is checked for sideways scroll separately.
             The eight sections of the Action Center are such a strip on
             a phone. */
          let inScroller = false;
          for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) {
            const ov = getComputedStyle(n).overflowX;
            if ((ov === 'auto' || ov === 'scroll') && n.scrollWidth > n.clientWidth + 1) { inScroller = true; break; }
          }
          // a text box must not start inside the gutter or run past it
          if (!inScroller && (b.left < gut - 2 || b.right > W - gut + 2)) {
            // the skip link lives off screen until it takes focus
            /* The header and the phone sheet float over the page with an
               inset of their own, and their padding is what keeps their
               contents off their edges. They are furniture, not the
               page's text, and the page's gutter is not theirs. */
            if (!e.closest('.staging-bar, .hero-chapter, .place-img, .hero-photo, .invite-photo, .skip, .hdr, .sheet'))
              out.edge.push(`${e.tagName}.${(e.className||'').toString().split(' ')[0]} "${t.slice(0,24)}" l${Math.round(b.left)} r${Math.round(W-b.right)}`);
          }
        });
        // a tap target check that counts the padded box a finger hits
        if (W < 900) document.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, label').forEach(e=>{
          if(e.closest('[hidden], [aria-hidden="true"], .skip')) return;
          const cs=getComputedStyle(e); if(cs.display==='none'||cs.visibility==='hidden') return;
          const b=e.getBoundingClientRect(); if(!b.width||!b.height) return;
          // a label above its field is not the target: the field is, and it
          // is checked on its own. Only flag a label with no large control.
          if (e.tagName === 'LABEL') {
            const ctl = e.htmlFor ? document.getElementById(e.htmlFor) : e.querySelector('input, select, textarea');
            if (ctl && ctl.getBoundingClientRect().height >= 43.5) return;
          }
          if (b.height < 43.5) out.small.push(`${e.tagName}.${(e.className||'').toString().split(' ')[0]} ${Math.round(b.width)}x${Math.round(b.height)} "${(e.textContent||'').trim().slice(0,18)}"`);
        });
        // a section taller than the viewport that holds almost no text
        document.querySelectorAll('section').forEach(s=>{
          const b=s.getBoundingClientRect();
          const chars=(s.textContent||'').trim().length;
          const imgs=s.querySelectorAll('img').length;
          if (b.height > 700 && chars < 120 && !imgs) out.empty.push(`${s.className.split(' ')[0]} ${Math.round(b.height)}px, ${chars} chars`);
        });
        return out;
      }, W);
      const line=[];
      if (r.over) line.push('HORIZONTAL OVERFLOW');
      if (r.edge.length) line.push('text in the gutter: '+[...new Set(r.edge)].slice(0,2).join(' | '));
      if (r.small.length) line.push('tap target under 44: '+[...new Set(r.small)].slice(0,2).join(' | '));
      if (r.empty.length) line.push('near empty section: '+r.empty.join(' | '));
      if (errs.length) line.push('script errors: '+errs.slice(0,2).join(' | '));
      if (fails.length) line.push('failed requests: '+fails.slice(0,3).join(' | '));
      if (line.length) { issues.push(`    ${p.padEnd(13)} ${line.join('  //  ')}`); bad++; }
    }
    console.log(`  ${String(W).padStart(4)}px  ${issues.length? issues.length+' page(s) with something to fix':`all ${PAGES.length} pages clean`}`);
    issues.forEach(i=>console.log(i));
    await ctx.close();
  }
  console.log(bad? `\n  ${bad} page/width combinations need work` : `\n  all ${PAGES.length*WIDTHS.length} page and width combinations clean`);
  await b.close();
})();
