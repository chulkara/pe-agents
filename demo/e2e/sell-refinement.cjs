// The sell page refinement (Dec 24): the home page's three-tier header, one primary action on the page, the
// plain-words trust block, and a designed-for time per step (design, never a measured average - Kalling has no
// closings to count). 1440px, 390px and 320px, no sideways scroll.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
const trustWords=[
  'The models that read your files run on Kalling’s own machines. Your numbers never train anyone’s AI.',
  'Your files stay in the portal. Never email, never shared drives.',
  'Every figure a buyer sees traces to a page you approved.',
  'Nothing goes to anyone without your yes.',
];
const lastsWords=[
  'Designed to take about a week. The estimate itself takes about 15 minutes once your numbers are in.',
  'Designed to take 2 to 4 weeks. How quickly your records come together sets the pace.',
  'Designed to take 1 to 3 months. Finding the right buyers takes as long as it takes, and you agree the offer date with your advisor.',
  'Designed to take 2 to 4 weeks once offers are in. You decide when you are ready.',
  'Designed to take 30 to 90 days. A buyer with a bank or SBA loan waits on the lender’s review, and the lender usually sets the pace.',
];
(async()=>{const b=await chromium.launch(),errs=[];
  try{for(const [name,opts] of [['1440',{viewport:{width:1440,height:900}}],['390',{...devices['iPhone 13']}],['320',{viewport:{width:320,height:680}}]]){
    const ctx=await b.newContext(opts);await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await p.goto(U+'#/sell');const hero=p.locator('.k-pagehead');await hero.waitFor();
    // The shared subpage header: the page area in small caps (innerText comes back uppercase), the
    // headline the built pages already know, and the quiet promise beside it.
    assert.equal(await hero.locator('.k-pagehead-overline').innerText(),'FOR OWNERS');
    assert.equal(await hero.locator('h1').innerText(),'Selling your HVAC company');
    assert.match(await hero.locator('.k-pagehead-lede').innerText(),/The valuation is free, and you pay only if it sells\.$/);
    // One primary action on the whole page; the listings door stays as a quiet link under it.
    const primaries=p.locator('.ks-btn-primary');
    assert.equal(await primaries.count(),1,'one primary button on the sell page');
    assert.match(await primaries.innerText(),/^Start with a valuation/);
    await hero.getByRole('link',{name:'See how listings look'}).waitFor();
    // The trust block: four mechanisms, each a plain sentence that is true of the product today.
    const trust=p.locator('.kp-trust');await trust.scrollIntoViewIfNeeded();
    assert.equal(await trust.locator('h2').innerText(),'How we treat your files');
    assert.deepEqual(await trust.locator('.kp-trust-list p').allInnerTexts(),trustWords);
    // Every step publishes what it is designed to take: worded as design, never as a measured average.
    const lasts=await p.locator('.ks-acc-lasts').allInnerTexts();
    assert.equal(lasts.length,5,'one designed-for time per step');
    lasts.forEach((t,i)=>{assert.ok(t.includes(lastsWords[i]),`step ${i+1} time: ${t}`);});
    for(const t of lasts)assert.doesNotMatch(t,/average|on average|our sales|have taken/i,'design, not a track record');
    assert.match(await p.locator('.kh-two-side p',{hasText:'designed for'}).innerText(),/not averages from past sales/);
    const body=await p.innerText('body');
    assert.ok(!body.includes('--'));assert.doesNotMatch(body,/\bNDAs?\b/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' no sideways scroll');
    await H.assertType(p,'#/sell refined at '+name);
    if(OUT&&name!=='320'){await p.waitForTimeout(1400);await hero.screenshot({path:`${OUT}/sell-hero-${name}.png`});await trust.screenshot({path:`${OUT}/sell-trust-${name}.png`});}
    await ctx.close();}
    assert.deepEqual(errs,[]);console.log('sell refinement: passed at 1440px, 390px and 320px');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
