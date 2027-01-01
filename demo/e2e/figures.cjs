// The figure sweep (hard rule 6, made structural): on the migrated surfaces - the marketplace
// cards, the listing page, the public valuation band and the sample owner's sale-ready page -
// every rendered figure either carries its source (data-fig="sourced" with a non-empty
// data-fig-source) or shows the "Missing - ask the seller" state with its ask. None is a bare
// unsourced number. The sample's missing commercial split is visible end to end: the sale-ready
// page shows the state with the ask, and the portal's Coming up list carries the follow-up step.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const H=require('./helpers.cjs');
const BASE=process.env.BASE||'http://127.0.0.1:4173/';
const init=()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');};

/** Every [data-fig] on the page is either sourced or the missing state - nothing in between. */
async function sweep(p,where){
  const bad=await p.$$eval('[data-fig]',els=>els.map(e=>{
    const kind=e.getAttribute('data-fig');
    if(kind==='missing'){
      if(!(e.getAttribute('data-fig-ask')||'').trim())return 'missing state without its ask: '+e.textContent.trim();
      if(e.textContent.trim()!=='Missing - ask the seller')return 'missing state with the wrong words: '+e.textContent.trim();
      return null;
    }
    if(kind!=='sourced')return 'unknown figure kind '+kind+': '+e.textContent.trim();
    return (e.getAttribute('data-fig-source')||'').trim().length>5?null:'figure without a source: '+e.textContent.trim();
  }).filter(Boolean));
  assert.deepEqual(bad,[],where+': every figure is sourced or missing');
  return p.$$eval('[data-fig]',els=>els.length);
}

/** No bare numbers: every matching element whose text holds a digit sits in (or is) a [data-fig]. */
async function noBare(p,selector,where){
  const bad=await p.$$eval(selector,els=>els.filter(e=>/\d/.test(e.textContent)&&!e.querySelector('[data-fig]')&&!e.closest('[data-fig]')).map(e=>e.textContent.trim().slice(0,60)));
  assert.deepEqual(bad,[],where+': no bare unsourced numbers in '+selector);
}

(async()=>{const b=await chromium.launch(),errs=[];
  const open=async(path,opts={viewport:{width:1440,height:900}})=>{const ctx=await b.newContext(opts);await ctx.addInitScript(init);const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(BASE+path);return p;};
  try{
    // 1. The marketplace: every card figure comes from the advisor's listing record.
    const m=await open('#/listings');await m.waitForSelector('.ks-plate-data');
    const onCards=await sweep(m,'marketplace');
    assert.ok(onCards>=20,'the marketplace shows sourced figures on its cards, found '+onCards);
    await noBare(m,'.ks-plate-data dd','marketplace');
    const cardSrc=await m.getAttribute('.ks-plate-data [data-fig="sourced"]','data-fig-source');
    assert.match(cardSrc,/Kalling’s listing record for KL-\d+/,'card figures name the listing record');
    const firstHref=await m.getAttribute('.ks-plate','href');
    await m.context().close();

    // 2. A listing page: the headline numbers, the specs, and the computed multiple with its trace.
    const d=await open(firstHref);
    await d.waitForSelector('.ks-listing-numbers');
    await sweep(d,'listing page');
    await noBare(d,'.ks-listing-numbers dd','listing page');
    await noBare(d,'.ks-specs dd','listing page');
    const mult=await d.$$eval('.ks-listing-numbers div',ds=>{const x=ds.find(e=>e.querySelector('dt').textContent==='Price to earnings');const f=x&&x.querySelector('[data-fig]');return f?{text:f.textContent,src:f.getAttribute('data-fig-source')}:null;});
    assert.ok(mult,'the multiple is a figure');
    assert.match(mult.text,/^\d+\.\d×$/);
    assert.match(mult.src,/^Asking price divided by earnings, from Kalling’s listing record for KL-\d+/,'the computed multiple traces to the two figures it divides');
    await d.context().close();

    // 3. The public valuation band: four figures, each naming the sample record it is computed from.
    const v=await open('value');await v.waitForSelector('.kv-numbers');
    const band=await v.$$eval('.kv-numbers [data-fig="sourced"]',els=>els.map(e=>(e.getAttribute('data-fig-source')||'').trim()));
    assert.equal(band.length,4,'the band has four sourced figures');
    for(const s of band)assert.ok(s.length>10,'a band figure names its record: '+s);
    await sweep(v,'valuation page');
    await v.context().close();

    // 4. The sample owner portal on a phone: the valuation band's figures trace to the sample
    //    documents, and the missing commercial split shows the state, the ask and the follow-up.
    const p=await open('sample',{...devices['iPhone 13']});
    await p.waitForSelector('.oh');
    assert.match(await p.locator('.oh-coming').innerText(),/Tell us your commercial vs residential revenue split/,'the follow-up list surfaces the missing split');
    await H.ownerPage(p,'Your business');await p.waitForSelector('#portal-sale-ready');
    await sweep(p,'sample sale-ready page');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,'no sideways scroll at 390px');
    const range=await p.$$eval('.sr-range [data-fig="sourced"]',els=>els.map(e=>({text:e.textContent.trim(),src:e.getAttribute('data-fig-source')})));
    assert.equal(range.length,2,'low and high are figures');
    for(const r of range){
      assert.match(r.text,/^\$[\d.]+[MK]$/);
      assert.match(r.src,/Owner earnings ×/,'the range traces through owner earnings');
      assert.match(r.src,/pl-2025\.pdf, page 1/,'down to the P&L');
      assert.match(r.src,/tax-return-2025\.pdf, page 3/,'and the tax return');
    }
    await noBare(p,'.sr-range span:not(.sr-to)','sale-ready range');
    await noBare(p,'.sr-gain','sale-ready drags');
    await noBare(p,'.sr-how td:not(.sr-src)','sale-ready basis table');
    const missing=await p.$$eval('#portal-sale-ready [data-fig="missing"]',els=>els.map(e=>({text:e.textContent.trim(),ask:e.getAttribute('data-fig-ask')})));
    assert.ok(missing.length>=1,'the missing split shows the missing state');
    for(const x of missing){
      assert.equal(x.text,'Missing - ask the seller');
      assert.match(x.ask,/What share of your revenue is commercial work\?/);
    }
    assert.match(await p.locator('.sr-missing').innerText(),/Commercial share of revenue[\s\S]*Missing - ask the seller[\s\S]*What share of your revenue is commercial work\?/,'the owner sees the ask in plain words');
    assert.doesNotMatch(await p.locator('#portal-sale-ready').innerText(),/--/,'no double hyphen reaches the owner');
    await p.context().close();

    assert.deepEqual(errs,[],'no page errors');
    console.log('figures: every rendered figure on the migrated surfaces is sourced or missing, none bare');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
