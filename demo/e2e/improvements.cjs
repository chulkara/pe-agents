// What we've improved (Dec 5): the page is reachable from the footer, lists the changes by month with measured
// results, and fits a 390px phone with nothing sideways.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const BASE=process.env.BASE||'http://127.0.0.1:4173/';
const init=()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');};
(async()=>{const b=await chromium.launch(),errs=[];
  for(const [w,h] of [[1440,900],[390,844]]){
    const ctx=await b.newContext({viewport:{width:w,height:h}});await ctx.addInitScript(init);const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await p.goto(BASE+'#/');await p.locator('.ks-footer a',{hasText:'What we’ve improved'}).click();
    await p.getByRole('heading',{name:'What we’ve improved'}).waitFor();
    assert.equal(await p.title(),'What we’ve improved | Kalling');
    const s=await p.evaluate(()=>({months:[...document.querySelectorAll('.ki-month>h2')].map(e=>e.textContent),cards:document.querySelectorAll('.ki-card').length,measured:document.querySelectorAll('.ki-result').length,sw:document.documentElement.scrollWidth}));
    assert.equal(s.months[0],'December 2026');assert.ok(s.cards>=8);assert.ok(s.measured>=1);assert.equal(s.sw,w,`fits ${w}px`);
    await ctx.close();}
  assert.deepEqual(errs,[]);console.log('improvements: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
