// The seller's first ten minutes on a phone (Dec 7): three numbers first, only the owner's own answers move the
// estimate, the estimate stays in view while they type, and a signed letter folds away. Fictional owner only.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs');
const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
if(!['127.0.0.1','localhost'].includes(new URL(U).hostname))throw Error('Fictional browser tests require a loopback preview.');
const fits=async(p,what)=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,what+' scrolls sideways');
(async()=>{const b=await chromium.launch(),errs=[];if(OUT)fs.mkdirSync(OUT,{recursive:true});
  const ctx=await b.newContext({...devices['iPhone 13']});
  await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  try{
    // 1. Home: an untouched slider card links to a blank estimate; a moved slider carries only that answer.
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await p.goto(U+'#/');await p.waitForSelector('.ks-quick');
    const btn=p.locator('.ks-quick a.ks-btn');assert.equal(await btn.innerText(),'Value my company');
    assert.match(await btn.getAttribute('href'),/#\/value$/,'no typical figures in the link');
    await p.locator('.ks-quick input[type=range]').nth(2).fill('70');
    assert.equal(await btn.innerText(),'Refine this estimate');assert.match(await btn.getAttribute('href'),/#\/value\?service=70$/);
    await btn.click();await p.waitForSelector('.ks-value-form');
    // 2. Three numbers first. Nothing else is filled in, and there is no estimate yet.
    const field=label=>p.locator('.ks-field',{hasText:label}).locator('input,select').first();
    assert.equal(await field('Revenue last year').inputValue(),'');assert.equal(await field('Pre-tax profit').inputValue(),'');
    const refine=p.locator('details.ks-refine');assert.equal(await refine.getAttribute('open'),'','a carried answer opens Refine');
    assert.equal(await field('Revenue from service, repairs and maintenance').inputValue(),'70');
    assert.equal(await field('Who holds the master HVACR license').inputValue(),'','the license question waits for the owner');
    assert.equal(await field('Field technicians, not counting you').inputValue(),'');
    await fits(p,'blank estimate');
    // 3. The sticky bar keeps the estimate in sight while they type the numbers.
    await field('Revenue last year').scrollIntoViewIfNeeded();
    const bar=p.locator('.ks-value-sticky');await p.waitForFunction(()=>document.querySelector('.ks-value-sticky')?.getAttribute('data-show')==='true');
    assert.match(await bar.innerText(),/Enter your numbers/);
    await field('Revenue last year').fill('1.8 million');await field('What you pay yourself').fill('140k');await field('Pre-tax profit').fill('190,000');
    await p.waitForFunction(()=>/\$[\d.]+[MK] to \$/.test(document.querySelector('.ks-value-sticky')?.textContent||''));
    const range=(await bar.locator('strong').innerText()).trim();
    assert.equal(await p.locator('.ks-value-result .ks-gauge strong').innerText(),range,'the bar shows the same estimate');
    const labels=await p.locator('.ks-adjust li span:first-child').allInnerTexts();
    assert.deepEqual(labels,['Recurring service revenue'],'only the answered question adjusts the estimate');
    assert.match(await p.locator('.ks-value-result').innerText(),/9 questions left unanswered under Refine your estimate/);
    if(OUT)await p.screenshot({path:OUT+'/ftm-1-typing-390.png'});
    // Answering the license question moves the estimate, and choosing "Choose one" again takes it back out.
    await field('Who holds the master HVACR license').selectOption('owner-only');
    assert.ok((await p.locator('.ks-adjust').innerText()).includes('License continuity'));
    await field('Who holds the master HVACR license').selectOption('');
    assert.ok(!(await p.locator('.ks-adjust').innerText()).includes('License continuity'));
    assert.equal((await bar.locator('strong').innerText()).trim(),range);
    // 4. "Get a review" goes to the form and the bar steps aside.
    await bar.getByRole('button',{name:'Get a review'}).click();
    await p.waitForFunction(()=>document.activeElement?.getAttribute('name')==='name');
    await p.waitForFunction(()=>document.querySelector('.ks-value-sticky')?.getAttribute('data-show')==='false');
    await fits(p,'estimate with the bar');
    const form=p.locator('.ks-review-form');
    await form.locator('input[name=name]').fill('Tamsin Orlo');await form.locator('input[name=email]').fill('tamsin@orlo.test');
    await form.locator('select[name=region]').selectOption('Central Jersey');await form.locator('input[name=consent]').check();
    await form.getByRole('button',{name:'Request a confidential review'}).click();await p.getByText('Thank you, Tamsin.').waitFor();
    // 5. The advisor sees the owner's own estimate; a lead with no numbers carries none.
    const adv=await ctx.newPage();adv.on('pageerror',e=>errs.push(e.message));await adv.setViewportSize({width:1440,height:900});
    await adv.goto(U+'#advisor/sellers');await adv.waitForSelector('text=Tamsin Orlo');
    assert.equal(await adv.locator('article',{hasText:'Tamsin Orlo'}).first().locator('.adv-est').innerText(),range+' estimated on $1.8M revenue and $330K earnings');
    {const c2=await b.newContext({viewport:{width:1440,height:900}}),s2=await c2.newPage();s2.on('pageerror',e=>errs.push(e.message));
     await H.submitLead(s2,U,{name:'Wren Halloway',email:'wren@halloway.test',business:'Halloway Comfort',numbers:false});
     const a2=await c2.newPage();await a2.goto(U+'#advisor/sellers');await a2.waitForSelector('text=Wren Halloway');
     assert.equal(await a2.locator('article',{hasText:'Wren Halloway'}).first().locator('.adv-est').count(),0,'no estimate the owner did not give');await c2.close();}
    // 6. The owner signs; the confirmation leads and the letter folds away.
    await H.qualifyLead(adv);const link=await H.prepareLetter(adv);
    const owner=await ctx.newPage();owner.on('pageerror',e=>errs.push(e.message));await H.ownerSigns(owner,link,{email:'tamsin@orlo.test',name:'Tamsin Orlo'});
    const letter=owner.locator('#portal-letter');
    assert.match(await letter.innerText(),/Your engagement letter\s+You signed on/);
    assert.equal(await letter.locator('.portal-letter-text').isVisible(),false,'the signed letter is folded');
    await letter.getByText('Read your signed letter').click();assert.equal(await letter.locator('.portal-letter-text').isVisible(),true);
    await fits(owner,'signed letter');if(OUT)await owner.screenshot({path:OUT+'/ftm-2-signed-390.png',fullPage:true});
    assert.ok(!(await p.innerText('main')).includes('--'));
    assert.deepEqual(errs,[]);console.log('first ten minutes: passed');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
