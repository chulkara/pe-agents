// How Kalling works (aurora subpage template, Karan Dec 29): the shared header, the photograph opening
// under it, and the scroll-driven walkthrough of the sample sale. With motion allowed the walkthrough's
// sticky panel advances through the five portal stages as the page scrolls to the bottom without console
// errors; with reduced motion the stages render once as a plain static list (no pinned section at all).
// The five numbered steps keep their who-says-yes lines and computed figures, the page renders at 1440px
// and 390px with no sideways scroll, and it is reached from both the Owners and Buyers menus. Fictional
// site only.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
const stageLabels=['Getting ready','Meeting buyers','Choosing an offer','Closing','Sold'];
(async()=>{const b=await chromium.launch(),errs=[];
  const p=await b.newPage({viewport:{width:1440,height:900}});
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
  await p.context().addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  // Both audiences reach it from their menu.
  await p.goto(U);await p.waitForSelector('.ks-header');
  // Each menu is checked inside its own panel (by the id its button controls), so the ~150ms closing
  // fade of the other panel cannot double-count the link.
  for(const menu of ['Owners','Buyers']){
    await p.getByRole('button',{name:menu,exact:true}).click();
    const panel=p.locator('#ks-nav-'+menu.toLowerCase());await panel.waitFor();
    const link=panel.getByRole('link',{name:/How Kalling works/});
    assert.equal(await link.count(),1,'How Kalling works in the '+menu+' menu');
    assert.equal(await link.getAttribute('href'),'/how-kalling-works');
    await p.keyboard.press('Escape');
  }
  await p.getByRole('button',{name:'Owners',exact:true}).click();
  await p.locator('#ks-nav-owners').getByRole('link',{name:/How Kalling works/}).click();
  await p.waitForSelector('.khw');
  assert.equal(await p.title(),'How Kalling works | Kalling');
  // The shared header, then the photograph inside the scroll-open.
  assert.match(await p.locator('.k-pagehead h1').innerText(),/Agents do the work\.\s*You say yes\./);
  assert.equal(await p.locator('.k-pagehead-overline').innerText(),'HOW IT WORKS');
  assert.equal(await p.locator('.k-scrollopen .khw-band .khw-band-fade').count(),1,'the photo opens under the header and fades into the walkthrough');
  // The walkthrough (motion allowed): the sticky panel starts at stage one and reaches Sold by the
  // bottom of its section, and the counters are the figures computed from the fictional sample.
  await p.waitForSelector('.khw-walk');
  assert.equal(await p.locator('.khw-walk-static').count(),0,'the pinned walkthrough, not the static list, when motion is allowed');
  assert.deepEqual(await p.locator('.khw-walk-stages b').allInnerTexts(),stageLabels,'the portal\u2019s own stage labels');
  assert.match(await p.locator('.khw-walk-card').innerText(),/Records in\s*4 of 6/,'the records counter is computed from the sample requests');
  const H=await p.evaluate(()=>document.documentElement.scrollHeight);
  for(let y=0;y<H;y+=400){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(40);}
  await p.evaluate(()=>{const el=document.querySelector('.khw-walk');scrollTo(0,el.offsetTop+el.offsetHeight-innerHeight);});
  await p.waitForTimeout(250);
  assert.match(await p.locator('.khw-walk-card').innerText(),/Stage 5 of 5[\s\S]*Success fee at closing\s*8%/i,'the last stage is Sold, with the firm fee from the engagement default');
  // Five numbered steps, each saying what happens next or who says yes; figures from the sample code.
  // The overline renders in small caps, so innerText comes back uppercase.
  assert.deepEqual(await p.locator('.khw-step .ks-overline').allInnerTexts(),['STEP 01','STEP 02','STEP 03','STEP 04','STEP 05']);
  for(const t of await p.locator('.khw-step-next').allInnerTexts())assert.match(t,/What happens next|Who says yes/,'each step says what comes next: '+t);
  assert.match(await p.locator('.khw-card-fig').innerText(),/^\$[\d.]+M to \$[\d.]+M$/,'the step 1 range is computed, in dollars');
  assert.equal(await p.locator('.khw-step .khw-row-fig').count(),3,'three sample offers, side by side');
  // Inside your sale: records, approvals, traceability; then the Customers page's fictional voice.
  assert.deepEqual(await p.locator('.khw-firm-list h3').allInnerTexts(),['Your records','Your approvals','Everything traceable']);
  assert.match(await p.locator('.khw-quote figcaption').innerText(),/Maria Delgado[\s\S]*fictional/,'the testimonial is the Customers page\u2019s, labelled fictional');
  const body=await p.innerText('main');
  assert.ok(!body.includes('--'),'plain dashes only');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),1440,'no sideways scroll at 1440px');
  if(OUT)await p.screenshot({path:OUT+'/how-it-works-1440.png',fullPage:true});
  // Reduced motion: no pinned section - the stages all render at once as a plain list, final values standing.
  const rctx=await b.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  await rctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  const rp=await rctx.newPage();rp.on('pageerror',e=>errs.push(e.message));
  await rp.goto(U+'how-kalling-works');await rp.waitForSelector('.khw-walk-static');
  assert.equal(await rp.locator('.khw-walk-pin').count(),0,'nothing pins under reduced motion');
  assert.deepEqual(await rp.locator('.khw-walk-list h3').allInnerTexts(),stageLabels,'every stage renders statically');
  assert.match(await rp.locator('.khw-walk-list').innerText(),/Records in\s*4 of 6/,'the static list carries the same computed counters');
  await rp.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await rp.waitForTimeout(200);
  assert.equal(await rp.evaluate(()=>document.documentElement.scrollWidth),1440,'no sideways scroll under reduced motion');
  await rctx.close();
  // A phone: the steps stack, nothing scrolls sideways, and the sheet menu lists the page too.
  const m=await b.newPage({...devices['iPhone 13']});m.on('pageerror',e=>errs.push(e.message));
  await m.context().addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  await m.goto(U);await m.getByRole('button',{name:/Menu/}).click();
  assert.equal(await m.locator('.ks-sheet').getByRole('link',{name:'How Kalling works'}).count(),2,'in both groups of the phone menu');
  await m.goto(U+'how-kalling-works');await m.waitForSelector('.khw-step');
  const mh=await m.evaluate(()=>document.documentElement.scrollHeight);
  for(let y=0;y<mh;y+=600){await m.evaluate(y=>scrollTo(0,y),y);await m.waitForTimeout(30);}
  assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth),390,'no sideways scroll at 390px');
  assert.ok(!(await m.innerText('main')).includes('--'),'plain dashes only on the phone');
  if(OUT)await m.screenshot({path:OUT+'/how-it-works-390.png',fullPage:true});
  assert.deepEqual(errs,[]);console.log('how-it-works: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
