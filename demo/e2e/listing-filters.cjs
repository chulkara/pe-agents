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
  await p.setViewportSize({width:390,height:844});await p.waitForTimeout(300);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,'filters and tags fit a phone');
  assert.ok(!(await p.innerText('main')).includes('--'));
  assert.deepEqual(errs,[]);console.log('listing filters: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
