// Listing signals (Dec 5, from BizBuySell): an SBA fit badge on listing cards and a price check on the listing page.
// The badge must agree with the SBA panel the page opens with, the check shows the page's own multiple, and both
// fit a 390px phone with nothing sideways.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const BASE=process.env.BASE||'http://127.0.0.1:4173/';
const init=()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');};
(async()=>{const b=await chromium.launch(),errs=[];
  const open=async(path,opts={})=>{const ctx=await b.newContext({viewport:{width:1440,height:900},...opts});await ctx.addInitScript(init);const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(BASE+'#'+path);return p;};
  const p=await open('/listings');await p.waitForSelector('.ks-plate');
  const cards=await p.$$eval('.ks-plate',els=>els.map(e=>({href:e.getAttribute('href'),sold:e.classList.contains('sold'),badge:!!e.querySelector('.ks-plate-badge')})));
  assert.ok(cards.length>=3,'listings show');assert.ok(cards.some(c=>c.badge),'at least one listing fits a typical SBA loan');
  assert.ok(cards.filter(c=>c.sold).every(c=>!c.badge),'sold listings carry no badge');
  let shown=0,hidden=0;
  for(const c of cards.filter(x=>!x.sold)){
    await p.goto(BASE+c.href);await p.waitForSelector('.ks-listing-numbers');
    const page=await p.evaluate(()=>({mult:[...document.querySelectorAll('.ks-listing-numbers div')].find(d=>d.querySelector('dt').textContent==='Price to earnings')?.querySelector('dd').textContent,line:document.querySelector('.ks-price-compare')?.textContent||'',sba:document.querySelector('.ks-sba-result')?.className||''}));
    if(page.line){
      assert.match(page.line,/^How this price compares\. The asking price is \d+\.\d× earnings\. Kalling’s starting range/,c.href);
      assert.ok(page.line.includes(page.mult.replace('×','')+'× earnings'),`the check uses the page’s multiple on ${c.href}`);
      assert.match(page.line,/This price is (within|below) that range\./,'only within or below is ever shown');shown++;
    }else hidden++;
    assert.equal(/ ok$/.test(page.sba),c.badge,`badge and SBA panel agree on ${c.href}`);
    assert.ok(!page.line.includes('--'));assert.ok(!/above/.test(page.line),'never says above');
  }
  assert.ok(shown>=1,'at least one listing shows the comparison');console.log(`price check shown on ${shown}, hidden on ${hidden} (above the range)`);
  for(const [w,h] of [[390,844]]){
    for(const path of ['/listings',cards.find(c=>c.badge).href.slice(1)]){
      const q=await open(path,{viewport:{width:w,height:h}});await q.waitForSelector(".ks-plate,.ks-listing-numbers");
      assert.equal(await q.evaluate(()=>document.documentElement.scrollWidth),w,`${path} fits ${w}px`);await q.context().close();}
  }
  assert.deepEqual(errs,[]);console.log('listing signals: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
