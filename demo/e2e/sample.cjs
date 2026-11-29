// One-tap sample: #sample opens Pat Russo's fictional portal on a phone, saves nothing, and Start over resets it.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const BASE=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2];
(async()=>{const b=await chromium.launch();const p=await b.newPage({...devices['iPhone 13']});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(BASE+'#sample');await p.waitForSelector('#portal-sale-ready');
  assert.equal(await p.evaluate(()=>scrollY),0,'opens at the top');
  assert.match(await p.innerText('#portal-sale-ready'),/master HVACR license is only in your name/);
  assert.match(await p.innerText('#portal-sale-ready'),/9 buyers in Kalling’s directory fit your business today, 4 of them strongly: 4 owner-operators, 3 HVAC companies and 2 search funds\./);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,'no sideways scroll');
  const home=p.locator('.oh');assert.match(await home.innerText(),/Meeting buyers, step 2 of 5/);assert.match(await home.innerText(),/9 buyers in our directory already fit your business/);
  assert.doesNotMatch(await p.innerText('body'),/execution transaction|Fictional browser demo/i,'no transaction jargon before a buyer is chosen');
  assert.match(await home.locator('h2').innerText(),/Send your year-to-date financials for 2026/);
  await home.getByRole('button',{name:'Upload it'}).click();await p.waitForTimeout(700);
  const req=p.locator('.portal-request',{hasText:'Year-to-date financials for 2026'}).first();
  assert.ok(await req.evaluate(e=>{const r=e.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0;}),'the request is on screen');
  await p.evaluate(()=>scrollTo(0,0));
  const msgs=p.locator('#portal-messages');await msgs.locator('textarea').fill('Is the license really the biggest thing?');await msgs.getByRole('button',{name:'Send',exact:true}).click();
  await p.getByText('Is the license really the biggest thing?').waitFor();
  assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage)),[],'nothing saved in the browser');
  // The new design on the owner's phone: add-someone expanders are tappable pills with no browser triangle,
  // the buyer-fit link sits on one line with its sentence or wraps cleanly, and no black rules divide sections.
  const adds=await p.evaluate(()=>[...document.querySelectorAll('.pro-add>summary')].map(s=>{const c=getComputedStyle(s),r=s.getBoundingClientRect();return {text:s.textContent.trim(),h:r.height,radius:parseFloat(c.borderTopLeftRadius),list:c.display};}));
  assert.equal(adds.length,2,'staff and CPA expanders are shown');
  for(const a of adds){assert.ok(a.h>=44&&a.radius>=20&&a.list!=='list-item',a.text+' reads as a pill button');}
  const black=await p.evaluate(()=>[...document.querySelectorAll('.portal-shell *:not(button):not(a):not(.btn)')].filter(e=>{const c=getComputedStyle(e);return ['Top','Bottom'].some(s=>c['border'+s+'Width']==='1px'&&c['border'+s+'Color']==='rgb(0, 0, 0)');}).map(e=>e.className).slice(0,5));
  assert.deepEqual(black,[],'no black rules between owner sections');
  if(OUT)await p.screenshot({path:OUT+'/sample.png'});
  await p.getByRole('button',{name:'Start over'}).click();await p.waitForSelector('#portal-sale-ready');
  assert.equal(await p.getByText('Is the license really the biggest thing?').count(),0,'Start over resets');
  // The public pages an owner reads first, on a phone: plain words and footer links big enough to tap.
  const sp=await b.newPage({...devices['iPhone 13']});sp.on('pageerror',e=>errs.push(e.message));
  await sp.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  await sp.goto(BASE+'#/');await sp.waitForSelector('.ks-portal-mock');assert.match(await sp.innerText('.ks-portal-mock'),/Signed confidentiality agreement/);const home2=await sp.innerText('body');
  assert.doesNotMatch(home2,/Under NDA|Signed NDA,/,'owner sections of the home page use plain words');
  const small=await sp.evaluate(()=>[...document.querySelectorAll('.ks-footer a')].filter(a=>a.getBoundingClientRect().height<40).map(a=>a.textContent));
  assert.deepEqual(small,[],'footer links are at least 40px tall');
  await sp.goto(BASE+'#/sell');await sp.getByRole('heading',{name:'Selling your HVAC company'}).waitFor();assert.doesNotMatch(await sp.innerText('body'),/\bNDAs?\b/,'the selling guide says confidentiality agreement');
  assert.equal(await sp.evaluate(()=>document.documentElement.scrollWidth),390,'no sideways scroll on the selling guide');
  // The smallest phones still in use: the longer confidentiality badge must wrap, not widen the page (Codex review of #41).
  await sp.setViewportSize({width:320,height:640});await sp.goto(BASE+'#/');await sp.waitForSelector('.ks-portal-mock');
  assert.equal(await sp.evaluate(()=>document.documentElement.scrollWidth),320,'no sideways scroll on the home page at 320px');
  // Once visible, the floating valuation pill fits inside a 320px screen (Codex review of #43).
  await sp.mouse.wheel(0,1800);await sp.waitForFunction(()=>document.querySelector('.kh-pill')?.classList.contains('on'));
  const pill=await sp.evaluate(()=>{const c=document.querySelector('.kh-pill').getBoundingClientRect();return [c.left,c.right];});
  assert.ok(pill[0]>=0&&pill[1]<=320,'the floating pill is not cut off at 320px');
  // At the bottom of the page the pill is gone, so it never covers the footer's disclaimer (Codex review 2 of #43).
  await sp.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await sp.waitForFunction(()=>!document.querySelector('.kh-pill').classList.contains('on'));
  // On tablets the portal's state chips must not cover the phone preview (Codex review of #43).
  for(const width of [768,1024,1440]){await sp.setViewportSize({width,height:900});await sp.goto(BASE+'#/');await sp.waitForSelector('.kh-device');
    const hits=await sp.evaluate(()=>{const d=document.querySelector('.kh-device').getBoundingClientRect();return [...document.querySelectorAll('.kh-chips li')].filter(li=>{const c=li.getBoundingClientRect();return !(c.right<=d.left||c.left>=d.right||c.bottom<=d.top||c.top>=d.bottom);}).length;});
    assert.equal(hits,0,`no chip covers the phone preview at ${width}px`);}
  // The logo has a name wherever it is shown on its own, including the big footer logo, and the tab icon is the round mark.
  {await p.goto(BASE+'#/');await p.waitForSelector('.ks-wordmark');
   const named=await p.evaluate(()=>[...document.querySelectorAll('.ks-header .k-logo,.ks-wordmark .k-logo')].map(e=>{const named=e.getAttribute('role')==='img'&&e.getAttribute('aria-label')==='Kalling',hidden=!!e.closest('[aria-hidden="true"]'),inNamedLink=!!e.closest('a[aria-label]');return named&&!hidden||inNamedLink;}));
   assert.ok(named.length>=2&&named.every(Boolean),'the header and footer logos have an accessible name');
   const icon=await p.evaluate(async()=>{const l=document.querySelector('link[rel~="icon"]');return l?await (await fetch(l.href)).text():'';});
   assert.match(icon,/#3d1534/,'the tab icon is the midnight violet mark');}
  assert.deepEqual(errs,[]);console.log('sample: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
