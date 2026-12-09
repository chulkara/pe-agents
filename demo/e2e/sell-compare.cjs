// "The first buyer who calls, or several at once" on the selling guide (Dec 8, after The Advisory IB). Six plain
// trade-offs, no invented figures, and a note that one buyer can be the right answer. 1440px and 390px.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
(async()=>{const b=await chromium.launch(),errs=[];
  try{for(const [name,opts] of [['1440',{viewport:{width:1440,height:900}}],['390',{...devices['iPhone 13']}]]){
    const ctx=await b.newContext(opts);await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await p.goto(U+'#/sell');const sec=p.locator('section[aria-labelledby=kp-compete]');await sec.waitFor();
    assert.equal(await sec.locator('h2').innerText(),'The first buyer who calls, or several at once');
    assert.deepEqual(await sec.locator('.kp-compare-row h3').allInnerTexts(),['Price','Terms','If the buyer walks away','Negotiating','Privacy','Time']);
    for(const row of await sec.locator('.kp-compare-row').all())assert.deepEqual(await row.locator('dt').allInnerTexts(),['One buyer who calls','Several buyers, one date']);
    const text=await sec.innerText();
    assert.doesNotMatch(text,/\d+\s*%|\$\d/,'no invented percentages or dollar figures');assert.ok(!text.includes('--'));
    assert.match(text,/Sometimes one buyer is the right answer/);
    // It sits between the steps and the list of records to gather.
    const order=await p.locator('.kh-two-side h2').allInnerTexts();
    assert.ok(order.indexOf('Five steps')<order.indexOf('The first buyer who calls, or several at once')&&order.indexOf('The first buyer who calls, or several at once')<order.indexOf('What to gather'),order.join(' | '));
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' no sideways scroll');
    await H.assertType(p,'#/sell with the comparison at '+name);
    if(OUT){await sec.scrollIntoViewIfNeeded();await sec.screenshot({path:`${OUT}/sell-compare-${name}.png`});}
    await ctx.close();}
    assert.deepEqual(errs,[]);console.log('sell compare: passed at 1440px and 390px');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
