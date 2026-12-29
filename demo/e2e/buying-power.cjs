// Buying power as the marketplace's corner tool (Karan, Dec 29, after Zillow's BuyAbility and the valuation
// page's mobile pill): a small button pinned bottom right on /listings - and on no other page - opens the
// calculator in a popup. The buyer enters cash once, every card and listing page says whether it is within
// reach, the figure survives a reload, and clearing it brings back the usual SBA badge. Every figure is
// computed in code from the same inputs as before. The popup closes on Escape and on an outside click,
// hands focus back to the button, and nothing scrolls sideways at 1440px or 390px. Fictional samples only.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
(async()=>{const b=await chromium.launch(),errs=[];
  try{for(const [name,opts] of [['1440',{viewport:{width:1440,height:900}}],['390',{...devices['iPhone 13']}]]){
    const ctx=await b.newContext(opts);await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await p.goto(U+'listings');await p.waitForSelector('.ks-plate');
    // The corner button, pinned bottom right, with the calculator waiting in its popup.
    const pill=p.locator('.ks-power-pill');
    assert.equal(await pill.count(),1,'the corner button is on the listings page');
    assert.equal(await pill.innerText(),'Your buying power');
    assert.equal(await p.locator('.ks-power-sheet').count(),0,'the popup starts closed');
    const pin=await p.evaluate(()=>{const r=document.querySelector('.ks-power-pill').getBoundingClientRect();return {right:innerWidth-r.right,bottom:innerHeight-r.bottom,position:getComputedStyle(document.querySelector('.ks-power-corner')).position};});
    assert.equal(pin.position,'fixed','the button stays in the corner');
    assert.ok(pin.right>=8&&pin.right<=48&&pin.bottom>=8&&pin.bottom<=48,'pinned bottom right: '+JSON.stringify(pin));
    if(name==='390'){
      // The corner tool steps back while the phone menu sheet is open (Codex review of #158).
      await p.getByRole('button',{name:'Menu'}).click();await p.waitForSelector('.ks-header.open');
      assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.ks-power-corner')).opacity),'0','the button hides behind the open menu');
      await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('.ks-header.open'));
      assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.ks-power-corner')).opacity),'1','and comes back when it closes');
    }
    const before=await p.locator('.ks-plate .ks-plate-badge').allInnerTexts();assert.ok(before.every(t=>t==='Fits a typical SBA loan'));
    await pill.click();const sheet=p.locator('.ks-power-sheet');await sheet.waitFor();
    assert.equal(await sheet.getAttribute('role'),'dialog');
    const bar=sheet.locator('.ks-power');assert.match(await bar.innerText(),/Enter the cash you could put in/);
    await bar.getByLabel('Cash you could put in').fill('250k');
    await p.waitForFunction(()=>/up to about \$2\.5M/.test(document.querySelector('.ks-power')?.textContent||''));
    assert.match(await bar.innerText(),/With \$250K to put in, you could look at companies up to about \$2\.5M with an SBA loan/);
    assert.match(await bar.innerText(),/SOP 50 10 8[\s\S]*The lender decides\. Saved only in this browser\./);
    const badges=await p.locator('.ks-plate:not(.sold) .ks-plate-badge.power').allInnerTexts();
    assert.equal(badges.length,await p.locator('.ks-plate:not(.sold)').count(),'every open listing says where it stands');
    assert.ok(badges.every(t=>/^(Within your buying power, about \$[\d.]+[KM] down|About \$[\d.]+[KM] more cash needed|The earnings don’t cover a loan)$/.test(t)),badges.join(' | '));
    assert.ok(badges.some(t=>t.startsWith('Within'))&&badges.some(t=>t.startsWith('About')),'the samples include both: '+badges.join(' | '));
    if(OUT)await p.screenshot({path:`${OUT}/power-${name}.png`,fullPage:false});
    // Escape closes the popup and hands focus back to the button, which now carries the figure.
    await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('.ks-power-sheet'));
    assert.equal(await p.evaluate(()=>document.activeElement.classList.contains('ks-power-pill')),true,'Escape returns focus to the button');
    assert.match(await pill.innerText(),/Your buying power[\s\S]*\$250K/);
    // So does a click outside it.
    await pill.click();await sheet.waitFor();
    await p.mouse.click(5,200);
    await p.waitForFunction(()=>!document.querySelector('.ks-power-sheet'),null,{timeout:5000});
    // The listing page says the same thing as its card.
    const card=p.locator('.ks-plate:not(.sold)').first(),said=await card.locator('.ks-plate-badge').innerText();
    await card.click();await p.waitForSelector('.ks-reach');
    assert.equal((await p.locator('.ks-reach strong').innerText()).replace(/\.$/,''),said);
    assert.match(await p.locator('.ks-reach').innerText(),/With the \$250K you entered on the listings page/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' listing: no sideways scroll');
    // It is remembered, and clearing it restores the usual badge.
    await p.goto(U+'listings');await p.reload();await p.waitForSelector('.ks-plate-badge.power');
    await p.locator('.ks-power-pill').click();await p.waitForSelector('.ks-power-sheet');
    assert.equal(await p.locator('.ks-power input').inputValue(),'250,000');
    await p.locator('.ks-power').getByRole('button',{name:'Clear'}).click();
    await p.waitForFunction(()=>!document.querySelector('.ks-plate-badge.power'));
    assert.equal(await p.evaluate(()=>localStorage.getItem('kalling-buying-power-v1')),null);
    // The popup's own Close button hands focus back too.
    await p.locator('.ks-power-close').click();await p.waitForFunction(()=>!document.querySelector('.ks-power-sheet'));
    assert.equal(await p.evaluate(()=>document.activeElement.classList.contains('ks-power-pill')),true,'Close returns focus to the button');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' listings: no sideways scroll');
    await H.assertType(p,'/listings at '+name);assert.ok(!(await p.innerText('main')).includes('--'));
    // The corner tool belongs to the marketplace alone.
    for(const path of ['','buy']){await p.goto(U+path);await p.waitForSelector('main');await p.waitForTimeout(200);
      assert.equal(await p.locator('.ks-power-pill').count(),0,'no corner tool on /'+path);}
    await ctx.close();}
    assert.deepEqual(errs,[]);console.log('buying power: passed at 1440px and 390px');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
