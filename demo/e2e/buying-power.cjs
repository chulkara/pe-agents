// Buying power on every listing (Dec 8, after Zillow): the buyer enters cash once on the listings page, every card and
// listing page says whether it is within reach, the figure survives a reload, and clearing it brings back the usual
// SBA badge. At 1440px and 390px with no sideways scroll. Fictional sample listings only.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
(async()=>{const b=await chromium.launch(),errs=[];
  try{for(const [name,opts] of [['1440',{viewport:{width:1440,height:900}}],['390',{...devices['iPhone 13']}]]){
    const ctx=await b.newContext(opts);await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await p.goto(U+'#/listings');await p.waitForSelector('.ks-plate');
    const bar=p.locator('.ks-power');assert.match(await bar.innerText(),/Enter the cash you could put in/);
    const before=await p.locator('.ks-plate .ks-plate-badge').allInnerTexts();assert.ok(before.every(t=>t==='Fits a typical SBA loan'));
    await bar.getByLabel('Cash you could put in').fill('250k');
    await p.waitForFunction(()=>/up to about \$2\.5M/.test(document.querySelector('.ks-power')?.textContent||''));
    assert.match(await bar.innerText(),/With \$250K to put in, you could look at companies up to about \$2\.5M with an SBA loan/);
    assert.match(await bar.innerText(),/SOP 50 10 8[\s\S]*The lender decides\. Saved only in this browser\./);
    const badges=await p.locator('.ks-plate:not(.sold) .ks-plate-badge.power').allInnerTexts();
    assert.equal(badges.length,await p.locator('.ks-plate:not(.sold)').count(),'every open listing says where it stands');
    assert.ok(badges.every(t=>/^(Within your buying power, about \$[\d.]+[KM] down|About \$[\d.]+[KM] more cash needed|The earnings don’t cover a loan)$/.test(t)),badges.join(' | '));
    assert.ok(badges.some(t=>t.startsWith('Within'))&&badges.some(t=>t.startsWith('About')),'the samples include both: '+badges.join(' | '));
    if(OUT)await p.screenshot({path:`${OUT}/power-${name}.png`,fullPage:false});
    // The listing page says the same thing as its card.
    const card=p.locator('.ks-plate:not(.sold)').first(),said=await card.locator('.ks-plate-badge').innerText();
    await card.click();await p.waitForSelector('.ks-reach');
    assert.equal((await p.locator('.ks-reach strong').innerText()).replace(/\.$/,''),said);
    assert.match(await p.locator('.ks-reach').innerText(),/With the \$250K you entered on the listings page/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' listing: no sideways scroll');
    // It is remembered, and clearing it restores the usual badge.
    await p.goto(U+'#/listings');await p.reload();await p.waitForSelector('.ks-plate-badge.power');
    assert.equal(await p.locator('.ks-power input').inputValue(),'250,000');
    await p.locator('.ks-power').getByRole('button',{name:'Clear'}).click();
    await p.waitForFunction(()=>!document.querySelector('.ks-plate-badge.power'));
    assert.equal(await p.evaluate(()=>localStorage.getItem('kalling-buying-power-v1')),null);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' listings: no sideways scroll');
    await H.assertType(p,'#/listings at '+name);assert.ok(!(await p.innerText('main')).includes('--'));
    await ctx.close();}
    assert.deepEqual(errs,[]);console.log('buying power: passed at 1440px and 390px');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
