/* The demo form, driven in a browser with the network stubbed: every
   request to web3forms is intercepted and answered here, so nothing ever
   leaves this machine and no real request is ever submitted. */
const { chromium } = require('playwright');
const BASE=process.env.BASE||'http://127.0.0.1:8806/alfredo-site-staging/';
const SUBJECT=process.env.SUBJECT||'STAGING TEST demo request';
const EXE='/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
let fails=0; const ok=(c,m)=>{console.log('    '+(c?'pass  ':'FAIL  ')+m);if(!c)fails++;};
(async()=>{const b=await chromium.launch({executablePath:EXE,args:['--no-sandbox','--headless=new']});
for (const W of [390,1440]) {
  console.log('\n  '+W+'px');
  const ctx=await b.newContext({viewport:{width:W,height:900},isMobile:W<900,hasTouch:W<900});
  const pg=await ctx.newPage();
  let sent=null, mode='ok';
  await pg.route('https://api.web3forms.com/**', async route=>{
    sent={method:route.request().method(), body:route.request().postData()||''};
    if(mode==='fail') return route.fulfill({status:500,contentType:'application/json',body:'{"success":false}'});
    return route.fulfill({status:200,contentType:'application/json',body:'{"success":true}'});
  });
  await pg.goto(BASE+'pilot.html#pilot',{waitUntil:'networkidle'});
  await pg.waitForTimeout(700);

  /* empty submit */
  await pg.click('#demoForm [type=submit]');
  await pg.waitForTimeout(400);
  const empty=await pg.evaluate(()=>({sentAny:false,
    shown:[...document.querySelectorAll('.field-error')].filter(e=>!e.hidden).map(e=>e.textContent),
    invalid:document.querySelectorAll('#demoForm [aria-invalid="true"]').length}));
  ok(sent===null,'nothing is sent when the required fields are empty');
  ok(empty.shown.length>=4,'inline errors appear on each required field ('+empty.shown.length+'): "'+(empty.shown[0]||'')+'"');
  ok(empty.invalid>=4,'those fields are marked invalid for a screen reader ('+empty.invalid+')');

  /* a bad email */
  await pg.fill('#demoForm [name=name]','Test Person');
  await pg.fill('#demoForm [name=business]','Test Brewpub');
  await pg.fill('#demoForm [name=email]','not-an-email');
  await pg.selectOption('#demoForm [name=pos]','Toast');
  await pg.click('#demoForm .pills label:nth-child(2)');
  await pg.click('#demoForm [type=submit]');
  await pg.waitForTimeout(400);
  const bad=await pg.evaluate(()=>(document.getElementById('emailError')||{}).textContent);
  ok(sent===null,'still nothing sent with an email that is not one');
  ok(/does not look right/.test(bad||''),'the email error says what is wrong: "'+bad+'"');

  /* good, success */
  await pg.fill('#demoForm [name=email]','test@example.com');
  await pg.click('#demoForm [type=submit]');
  await pg.waitForTimeout(900);
  const fields=(sent?sent.body:'').match(/name="([^"]+)"/g)||[];
  const names=[...new Set(fields.map(f=>f.slice(6,-1)))];
  ok(!!sent,'a complete form posts');
  ok(names.join(',')==='access_key,subject,from_name,name,business,email,pos,locations,message',
    'it sends exactly the fields it always did: '+names.join(', '));
  ok(sent.body.includes(SUBJECT),'the subject that goes with it is "'+SUBJECT+'"');
  ok(/6ce52bfe-d286-44ff-992c-bb7565c31fb6/.test(sent.body),'the access key is unchanged');
  ok(/2 to 3/.test(sent.body),'the locations value is the label a reader saw');
  const good=await pg.evaluate(()=>({t:document.getElementById('formStatus').textContent,
    cls:document.getElementById('formStatus').className, hidden:document.getElementById('demoForm').hidden}));
  ok(/Thank you/.test(good.t)&&good.hidden,'on success the form is replaced by a thank you: "'+good.t.slice(0,46)+'"');

  /* failure path */
  mode='fail'; sent=null;
  await pg.reload({waitUntil:'networkidle'});
  await pg.waitForTimeout(600);
  await pg.fill('#demoForm [name=name]','Test Person');
  await pg.fill('#demoForm [name=business]','Test Brewpub');
  await pg.fill('#demoForm [name=email]','test@example.com');
  await pg.selectOption('#demoForm [name=pos]','Toast');
  await pg.click('#demoForm .pills label:nth-child(1)');
  await pg.click('#demoForm [type=submit]');
  await pg.waitForTimeout(900);
  const failed=await pg.evaluate(()=>({t:document.getElementById('formStatus').textContent,
    mail:!!document.querySelector('#formStatus a[href^="mailto:"]'),
    btn:document.querySelector('#demoForm [type=submit]').disabled}));
  ok(/could not|did not go through/i.test(failed.t),'a rejected post says so: "'+failed.t.slice(0,52)+'"');
  ok(failed.mail,'and offers the email address as a way through');
  ok(!failed.btn,'the button is usable again');

  /* how many taps */
  const taps=await pg.evaluate(()=>document.querySelectorAll('#demoForm input:not([type=hidden]):not([type=checkbox]), #demoForm select, #demoForm textarea, #demoForm button').length);
  console.log('        fields and controls a person touches: '+taps);
  await ctx.close();
}
console.log('\n  '+(fails?fails+' FAILED':'everything above passed')+'   nothing was ever sent to web3forms');
await b.close();process.exit(fails?1:0);})();
