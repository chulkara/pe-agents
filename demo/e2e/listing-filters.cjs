// Deal-term filters (Dec 5, from BizQuest, LoopNet and DealStream): buyers filter listings by seller financing and
// real estate, and each card carries the matching tags. The filters live in the address, so a link keeps them.
// Fictional listings only.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/';
if(!['127.0.0.1','localhost'].includes(new URL(U).hostname))throw Error('Fictional browser tests require a loopback preview.');
(async()=>{const b=await chromium.launch(),errs=[];
  const ctx=await b.newContext({viewport:{width:1440,height:900}});
  await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.goto(U);
  // One live listing without seller financing or real estate, so both filters have something to leave out.
  await p.evaluate(async()=>{const {localBrokerStore}=await import('/lib/brokerStore.ts');const s=localBrokerStore({kind:'advisor',name:'Karan',canWrite:true});
    const id=await s.saveListing({headline:'North Jersey commercial HVAC contractor with service contracts',region:'North Jersey',focus:'Commercial HVAC/R',askingPrice:2200000,revenue:3100000,sde:560000,sellerFinancing:false,realEstate:'Leased facility',
      summary:'A commercial service contractor with long-standing maintenance contracts, a trained team of technicians and an owner ready to help a buyer through the transition.',
      reason:'Owner is retiring',highlights:['Service contracts','Trained technicians','Owner stays for a transition'],growth:[],confidential:{businessName:'Vexmoor Air Co',city:'Wayne',website:'',details:''}});
    await s.setStatus(id,'Live');});
  await p.goto(U+'listings');await p.waitForSelector('.ks-plate');
  const plates=async()=>p.$$eval('.ks-plates:first-of-type .ks-plate',els=>els.map(e=>({h:e.querySelector('h3').textContent,tags:[...e.querySelectorAll('.ks-plate-tags li')].map(li=>li.textContent)})));
  const all=await plates(),count=async()=>p.innerText('.ks-count');
  assert.ok(all.some(x=>x.h.startsWith('North Jersey commercial')&&!x.tags.length),'no terms, no tags');
  assert.ok(all.some(x=>x.tags.includes('Seller financing')),'seller financing is tagged');
  assert.equal(all.filter(x=>x.tags.includes('Real estate available')).length,1,'one listing offers its building');
  const filters=p.getByRole('form',{name:'Filter listings'});
  await filters.getByLabel('Seller financing').check();await p.waitForTimeout(200);
  let now=await plates();assert.equal(now.length,all.filter(x=>x.tags.includes('Seller financing')).length);assert.ok(now.every(x=>x.tags.includes('Seller financing')));
  // The count renders as a small-caps overline since the aurora pass, so innerText comes back uppercase.
  assert.match(await count(),new RegExp(`^${now.length} compan`,'i'));
  await filters.getByLabel('Real estate available').check();await p.waitForTimeout(200);
  now=await plates();assert.equal(now.length,1);assert.deepEqual(now[0].tags,['Seller financing','Real estate available']);
  assert.match(p.url(),/financing=1/);assert.match(p.url(),/realestate=1/);
  await p.reload();await p.waitForSelector('.ks-plate');assert.equal((await plates()).length,1,'a link keeps the filters');
  assert.ok(await filters.getByLabel('Real estate available').isChecked());
  // One screen (Karan, Dec 29): at 1440x900 and 1280x720 the whole rail - Search through Deal terms -
  // sits in the viewport with the page scrolled to the top of the results, nothing scrolls inside or
  // past it to reach a filter, and Sort lives top right in the toolbar, where it re-sorts the grid.
  for(const [w,h] of [[1440,900],[1280,720]]){
    await p.setViewportSize({width:w,height:h});
    await p.goto(U+'listings');await p.waitForSelector('.ks-plate');
    await p.evaluate(()=>document.querySelector('.ks-market').scrollIntoView());
    const rail=await p.evaluate(()=>{const f=document.querySelector('.ks-filters'),r=f.getBoundingClientRect();
      return {top:r.top,bottom:r.bottom,inner:innerHeight,scrollable:f.scrollHeight>f.clientHeight+1,
        groups:[...f.querySelectorAll('.ks-field,fieldset,:scope>.ks-check')].map(g=>{const b=g.getBoundingClientRect();return {top:b.top,bottom:b.bottom};}),
        labels:[...f.querySelectorAll('.ks-field>span')].map(l=>l.textContent),legends:[...f.querySelectorAll('legend')].map(l=>l.textContent)};});
    assert.ok(rail.top>=0&&rail.bottom<=rail.inner,`the whole rail fits ${w}x${h}: ${rail.top} to ${rail.bottom} in ${rail.inner}`);
    assert.ok(!rail.scrollable,'nothing scrolls inside the rail at '+w);
    assert.ok(rail.groups.length>=7&&rail.groups.every(g=>g.top>=0&&g.bottom<=rail.inner),'every filter group is on screen at '+w);
    assert.deepEqual(rail.labels,['Search','Region','Kind of work','Asking price up to'],'Sort is out of the rail');
    assert.deepEqual(rail.legends,['State','Deal terms'],'the rail runs Search through Deal terms');
    const sort=p.locator('.ks-mkt-toolbar .ks-sort select');
    assert.equal(await sort.count(),1,'Sort is a select in the toolbar');
    assert.equal(await p.locator('.ks-mkt-toolbar .ks-sort span').innerText(),'Sort','sentence case label');
    const pos=await p.evaluate(()=>{const s=document.querySelector('.ks-mkt-toolbar .ks-sort').getBoundingClientRect(),c=document.querySelector('.ks-mkt-toolbar .ks-count').getBoundingClientRect(),g=document.querySelector('.ks-plates').getBoundingClientRect();return {sLeft:s.left,sBottom:s.bottom,cRight:c.right,gTop:g.top,w:innerWidth};});
    assert.ok(pos.sLeft>pos.cRight&&pos.sLeft>pos.w/2,'Sort sits top right, right of the count, at '+w);
    assert.ok(pos.sBottom<=pos.gTop,'the toolbar sits above the grid at '+w);
    const prices=async()=>p.$$eval('.ks-plates:first-of-type .ks-plate-data div:first-child dd',els=>els.map(e=>{const m=e.textContent.match(/^\$([\d.]+)([KM])$/);return Number(m[1])*(m[2]==='M'?1e6:1e3);}));
    await sort.selectOption('price-asc');await p.waitForTimeout(200);
    const asc=await prices();assert.ok(asc.length>=3);assert.deepEqual(asc,[...asc].sort((a,b)=>a-b),'Price, low to high re-sorts the grid');
    assert.match(p.url(),/sort=price-asc/,'the sort keeps living in the address');
    await sort.selectOption('price-desc');await p.waitForTimeout(200);
    const desc=await prices();assert.deepEqual(desc,[...desc].sort((a,b)=>b-a),'Price, high to low re-sorts the grid');
    await sort.focus();assert.equal(await p.evaluate(()=>document.activeElement.tagName),'SELECT','Sort takes keyboard focus');
  }
  await p.setViewportSize({width:390,height:844});await p.waitForTimeout(300);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,'filters and tags fit a phone');
  assert.ok(await p.locator('.ks-mkt-toolbar .ks-sort select').isVisible(),'Sort stays in the toolbar on a phone');
  assert.ok(!(await p.innerText('main')).includes('--'));
  assert.deepEqual(errs,[]);console.log('listing filters: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
