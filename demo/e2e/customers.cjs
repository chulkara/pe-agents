// Customers (aurora PR 3, Karan Dec 29): the page renders at 1440px and 390px with no sideways scroll, is
// reached from the footer's Resources column, says it is fictional, and its featured figures come from the
// sample code (never typed into the page). Fictional site only.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
(async()=>{const b=await chromium.launch(),errs=[];
  const p=await b.newPage({viewport:{width:1440,height:900}});p.on('pageerror',e=>errs.push(e.message));
  await p.context().addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  // The footer's Resources column reaches the page; it is not in the top navigation.
  await p.goto(U);await p.waitForSelector('footer');
  assert.equal(await p.locator('.ks-nav').getByText('Customers',{exact:true}).count(),0,'not in the top navigation');
  await p.locator('footer').getByRole('link',{name:'Customers',exact:true}).click();await p.waitForSelector('.kcu');
  assert.equal(await p.title(),'Customers | Kalling');
  assert.equal(await p.locator('h1').innerText(),'Owners who said yes');
  const body=await p.innerText('main');
  assert.match(body,/Fictional sample stories/,'says it is fictional up front');
  assert.ok(!body.includes('--'),'plain dashes only');
  // The featured card: the worked sample with its computed figures, and the quotes in the serif italic.
  assert.match(await p.locator('.kcu-feature').innerText(),/Russo Heating & Air/);
  assert.equal(await p.locator('.kcu-figures dd').count(),3,'three computed figures');
  assert.match(await p.locator('.kcu-figures dd').first().innerText(),/^\$[\d.]+M to \$[\d.]+M$/,'the value range is computed, in dollars');
  assert.equal(await p.locator('.kcu-quote').count(),2,'two quote cards');
  for(const q of await p.locator('.kcu-quote blockquote p').all()){
    const s=await q.evaluate(e=>{const c=getComputedStyle(e);return {fam:c.fontFamily.split(',')[0].replace(/["']/g,'').trim(),style:c.fontStyle};});
    assert.deepEqual(s,{fam:'Hedvig Letters Serif',style:'italic'},'quotes in Hedvig Letters Serif italic');
  }
  assert.equal(await p.locator('.kcu-story').count(),3,'three fictional stories');
  for(const t of await p.locator('.kcu-quote figcaption span, .kcu-story .ks-overline').allInnerTexts())assert.match(t,/fictional/i,'every story and quote is labelled fictional: '+t);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),1440,'no sideways scroll at 1440px');
  if(OUT)await p.screenshot({path:OUT+'/customers-1440.png',fullPage:true});
  // A phone: everything fits, and the closing call still reaches the valuation.
  const m=await b.newPage({...devices['iPhone 13']});m.on('pageerror',e=>errs.push(e.message));
  await m.context().addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  await m.goto(U+'customers');await m.waitForSelector('.kcu-story');
  assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth),390,'no sideways scroll at 390px');
  assert.ok(!(await m.innerText('main')).includes('--'),'plain dashes only on the phone');
  assert.equal(await m.locator('.kcu-cta').getByRole('link',{name:/See what yours is worth/}).getAttribute('href'),'/value');
  if(OUT)await m.screenshot({path:OUT+'/customers-390.png',fullPage:true});
  assert.deepEqual(errs,[]);console.log('customers: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
