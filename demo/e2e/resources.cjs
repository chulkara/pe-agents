// Resources (Karan, Dec 6): one page for every guide and tool, for owners and for buyers. Fictional site only.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2]||'';
(async()=>{const b=await chromium.launch(),errs=[];
  const p=await b.newPage({viewport:{width:1440,height:900}});p.on('pageerror',e=>errs.push(e.message));
  await p.goto(U);await p.locator('.ks-footer').getByRole('link',{name:'Guides and tools'}).click();await p.waitForSelector('.ks-resources');
  assert.equal(await p.title(),'Resources for HVAC owners and buyers | Kalling');
  assert.deepEqual(await p.locator('.ks-resources-body h2').allInnerTexts(),['For owners','For buyers']);
  // Newest first: article 1 (published Dec 9), then the guide.
  const owners=p.locator('.ks-resources-body section').first().locator('li');
  assert.match(await owners.nth(0).innerText(),/^Article · December 9, 2026\s+What a buyer looks for in an HVAC company/);
  const first=owners.nth(1);
  assert.match(await first.innerText(),/Guide · December 5, 2026 · PDF\s+Selling an HVAC company in New Jersey and New York/);
  await first.locator('a').click();await p.waitForSelector('.ks-guide');assert.match(p.url(),/\/guide$/);
  await p.goto(U+'resources');await p.waitForSelector('.ks-resource-labels');
  assert.deepEqual(await p.locator('.ks-resource-labels button').allInnerTexts(),['All','Guides','Tools','Articles'],'only labels in use');
  await p.getByRole('button',{name:'Tools'}).click();assert.match(p.url(),/label=tools$/);
  assert.deepEqual(await p.locator('.ks-resource-kind').allInnerTexts(),['Tool','Tool','Tool']);
  await p.reload();await p.waitForSelector('.ks-resources li');assert.equal(await p.getByRole('button',{name:'Tools'}).getAttribute('aria-pressed'),'true','the address keeps the label');
  await p.getByRole('button',{name:'All'}).click();assert.equal(await p.locator('.ks-resources li').count(),7);
  if(OUT){await p.goto(U+'resources');await p.waitForSelector('.ks-resources');await p.screenshot({path:OUT+'/resources-1440.png',fullPage:true});}
  const m=await b.newPage({...devices['iPhone 13']});m.on('pageerror',e=>errs.push(e.message));await m.goto(U+'resources');await m.waitForSelector('.ks-resources li');
  assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth),390,'fits a phone');assert.ok(!(await m.innerText('main')).includes('--'));
  for(const h of await m.$$eval('.ks-resources li a',as=>as.map(a=>a.getAttribute('href'))))assert.match(h,/^\/(guide|value|sell|buy|listings|resources\/what-a-buyer-looks-for|license-check)$/);
  if(OUT)await m.screenshot({path:OUT+'/resources-390.png',fullPage:true});
  assert.deepEqual(errs,[]);console.log('resources: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
