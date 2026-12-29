// How Kalling works (aurora PR 3, Karan Dec 29): the page renders at 1440px and 390px with no sideways
// scroll, is reached from both the Owners and Buyers menus, walks five numbered steps that each say who
// says yes, and its figures come from the sample code. Fictional site only.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
(async()=>{const b=await chromium.launch(),errs=[];
  const p=await b.newPage({viewport:{width:1440,height:900}});p.on('pageerror',e=>errs.push(e.message));
  await p.context().addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  // Both audiences reach it from their menu.
  await p.goto(U);await p.waitForSelector('.ks-header');
  for(const menu of ['Owners','Buyers']){
    await p.getByRole('button',{name:menu,exact:true}).click();
    // A closing panel stays in the DOM for its ~150ms fade (PR 5 of 5), so wait until exactly one
    // panel is shown before counting, or the fading one is counted too on a fast machine.
    await p.waitForFunction(()=>[...document.querySelectorAll('.ks-navpanel')].filter(n=>getComputedStyle(n).display!=='none').length===1);
    const link=p.locator('.ks-navpanel:visible').getByRole('link',{name:/How Kalling works/});
    assert.equal(await link.count(),1,'How Kalling works in the '+menu+' menu');
    assert.equal(await link.getAttribute('href'),'/how-kalling-works');
    await p.keyboard.press('Escape');
  }
  await p.getByRole('button',{name:'Owners',exact:true}).click();
  await p.waitForFunction(()=>[...document.querySelectorAll('.ks-navpanel')].filter(n=>getComputedStyle(n).display!=='none').length===1);
  await p.locator('.ks-navpanel:visible').getByRole('link',{name:/How Kalling works/}).click();
  await p.waitForSelector('.khw');
  assert.equal(await p.title(),'How Kalling works | Kalling');
  assert.match(await p.locator('h1').innerText(),/Agents do the work\.\s*You say yes\./);
  // Five numbered steps, each saying what happens next or who says yes; figures from the sample code.
  // The overline renders in small caps, so innerText comes back uppercase.
  assert.deepEqual(await p.locator('.khw-step .ks-overline').allInnerTexts(),['STEP 01','STEP 02','STEP 03','STEP 04','STEP 05']);
  for(const t of await p.locator('.khw-step-next').allInnerTexts())assert.match(t,/What happens next|Who says yes/,'each step says what comes next: '+t);
  assert.match(await p.locator('.khw-card-fig').innerText(),/^\$[\d.]+M to \$[\d.]+M$/,'the step 1 range is computed, in dollars');
  assert.equal(await p.locator('.khw-step .khw-row-fig').count(),3,'three sample offers, side by side');
  // The full-bleed photograph divides the hero from step one, and the home page's SaleFlow is reused.
  assert.equal(await p.locator('.khw-band .khw-band-fade').count(),1,'the photo fades into the next section');
  await p.waitForSelector('.khw-flow .kf');
  const body=await p.innerText('main');
  assert.ok(!body.includes('--'),'plain dashes only');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),1440,'no sideways scroll at 1440px');
  if(OUT)await p.screenshot({path:OUT+'/how-it-works-1440.png',fullPage:true});
  // A phone: the steps stack, nothing scrolls sideways, and the sheet menu lists the page too.
  const m=await b.newPage({...devices['iPhone 13']});m.on('pageerror',e=>errs.push(e.message));
  await m.context().addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  await m.goto(U);await m.getByRole('button',{name:/Menu/}).click();
  assert.equal(await m.locator('.ks-sheet').getByRole('link',{name:'How Kalling works'}).count(),2,'in both groups of the phone menu');
  await m.goto(U+'how-kalling-works');await m.waitForSelector('.khw-step');
  assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth),390,'no sideways scroll at 390px');
  assert.ok(!(await m.innerText('main')).includes('--'),'plain dashes only on the phone');
  if(OUT)await m.screenshot({path:OUT+'/how-it-works-390.png',fullPage:true});
  assert.deepEqual(errs,[]);console.log('how-it-works: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
