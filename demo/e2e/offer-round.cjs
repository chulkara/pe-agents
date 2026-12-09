// Offer round with a deadline (Dec 8, after The Advisory IB's competitive process). An approved buyer makes an offer;
// the advisor sets one date for every approved buyer; the buyer sees it on the listing page; after it passes, new offers
// stop until the advisor moves it. Fictional sample listing and buyer. 1440px, then 390px for the new pieces.
const {chromium}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
const fill=s=>s.replace(/ /g,' ');
(async()=>{const b=await chromium.launch(),errs=[];
  try{
    if(!['127.0.0.1','localhost'].includes(new URL(U).hostname))throw Error('Fictional browser tests require a loopback preview.');
    const ctx=await b.newContext({viewport:{width:1440,height:900}});
    await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    const site=await ctx.newPage(),adv=await ctx.newPage();for(const p of [site,adv])p.on('pageerror',e=>errs.push(e.message));

    // 1. A buyer signs the NDA for a sample listing.
    await site.goto(U+'#/account');await site.fill('input[name=email]','rowan@ashby.test');await site.getByRole('button',{name:'Continue'}).click();
    await site.fill('input[name=name]','Rowan Ashby');await site.selectOption('select[name=funds]','$500K to $1M');await site.fill('input[name=maxPrice]','4,000,000');
    await site.check('input[value="SBA 7(a) loan"]');await site.check('input[value="Central Jersey"]');await site.selectOption('select[name=timeline]','Ready now');
    await site.fill('textarea[name=experience]','Nine years as operations manager at a fictional NJ heating and cooling contractor.');
    await site.getByRole('button',{name:'Save profile'}).click();await site.locator('.ks-plan').waitFor();
    await site.goto(U+'#/listings');await site.locator('.ks-plate:not(.sold)').first().click();
    await site.getByRole('button',{name:'Review and sign the NDA'}).click();await site.check('.ks-nda input[type=checkbox]');await site.fill('.ks-nda input:not([type=checkbox])','Rowan Ashby');
    await site.getByRole('button',{name:'Sign and request access'}).click();await site.waitForSelector('text=Request received');
    const listingUrl=site.url(),number=(listingUrl.match(/KL-\d+/)||[])[0];assert.ok(number,'listing number in the address');

    // 2. The advisor approves; the buyer offers. No deadline yet, so no banner.
    await adv.goto(U+'#advisor/buyers');await adv.getByRole('button',{name:'Approve and share details'}).first().click();await adv.waitForSelector('text=Approved');
    await site.reload();await site.locator('.ks-offer').waitFor();assert.equal(await site.locator('#offer-deadline').count(),0);
    await site.locator('.ks-offer select[name=kind]').selectOption('Letter of intent');await site.fill('.ks-offer input[name=price]','1900000');await site.fill('.ks-offer input[name=cashAtClose]','1900000');
    await site.getByRole('button',{name:'Submit offer'}).click();await site.waitForSelector('text=Offer submitted');

    // 3. The advisor sets the deadline from the Offers page. Too soon is refused in plain words.
    await adv.goto(U+'#advisor/offers');const panel=adv.locator('.adv-deadline').first();await panel.waitFor();
    assert.match(await panel.innerText(),/No offer deadline/);
    await panel.getByRole('button',{name:'Set a deadline'}).click();
    const local=d=>{const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;};
    await panel.locator('input[name=closes]').fill(local(new Date(Date.now()+2*3600e3)));await panel.getByRole('button',{name:'Save deadline'}).click();
    await panel.getByRole('alert').filter({hasText:'at least a day'}).waitFor();
    await panel.locator('input[name=closes]').fill(local(new Date(Date.now()+5*864e5+3600e3)));await panel.locator('input[name=note]').fill('Best and final terms, with proof of funds.');
    await panel.getByRole('button',{name:'Save deadline'}).click();await panel.getByText(/^Offers due /).waitFor();
    const advText=fill(await panel.innerText());
    assert.match(advText,/Offers due \w+day, \w+ \d+ at \d+:\d\d (AM|PM) ET/);assert.match(advText,/1 offer in\. 5 days left\./);assert.match(advText,/Note to buyers: Best and final terms/);
    if(OUT)await panel.screenshot({path:OUT+'/deadline-advisor-1440.png'});

    // 4. The buyer sees the same date, time left and note; the offer form stays open.
    await site.goto(listingUrl);await site.reload();const banner=site.locator('#offer-deadline');await banner.waitFor();
    const buyerText=fill(await banner.innerText());
    assert.match(buyerText,/^Offers are due \w+day, \w+ \d+ at \d+:\d\d (AM|PM) ET/);assert.match(buyerText,/5 days left\. Every approved buyer has the same date\./);
    assert.match(buyerText,/From your advisor: Best and final terms, with proof of funds\./);assert.doesNotMatch(buyerText,/offers? in/,'buyers never see the count');
    assert.equal(await site.locator('.ks-offer').count(),1);if(OUT)await banner.screenshot({path:OUT+'/deadline-buyer-1440.png'});

    // 5. Time passes (the test moves the saved date into the past): the form is gone and the page says why.
    await site.evaluate(()=>{const k='kalling-broker-demo-v1',d=JSON.parse(localStorage.getItem(k));d.rounds=d.rounds.map(r=>({...r,closesAt:new Date(Date.now()-60e3).toISOString()}));localStorage.setItem(k,JSON.stringify(d));});
    await site.reload();await banner.waitFor();assert.match(fill(await banner.innerText()),/^The offer deadline has passed[\s\S]*New offers and changes are paused/);
    assert.equal(await site.locator('.ks-offer').count(),0,'no offer form after the deadline');
    await adv.reload();await panel.waitFor();assert.match(await panel.innerText(),/Offer deadline passed[\s\S]*1 offer in\. New offers and changes are paused\./);

    // 6. The advisor moves it: the round reopens for the buyer.
    await panel.getByRole('button',{name:'Move deadline'}).click();await panel.locator('input[name=closes]').fill(local(new Date(Date.now()+3*864e5+3600e3)));
    await panel.getByRole('button',{name:'Save deadline'}).click();await panel.getByText(/^Offers due /).waitFor();
    await site.reload();await banner.waitFor();assert.match(await banner.innerText(),/^Offers are due/);assert.equal(await site.locator('.ks-offer').count(),1);

    // 7. 390px: the banner and the advisor control fit without sideways scroll; plain type, no double dashes.
    for(const p of [site,adv]){await p.setViewportSize({width:390,height:844});await p.reload();await p.waitForTimeout(500);
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,p.url()+' no sideways scroll at 390px');
      assert.ok(!(await p.innerText('body')).includes('--'));}
    await site.locator('#offer-deadline').waitFor();await adv.locator('.adv-deadline').first().waitFor();
    if(OUT){await site.locator('#offer-deadline').screenshot({path:OUT+'/deadline-buyer-390.png'});await adv.locator('.adv-deadline').first().screenshot({path:OUT+'/deadline-advisor-390.png'});}
    await H.assertType(site,'listing page with an offer deadline at 390');
    await ctx.close();
    assert.deepEqual(errs,[]);console.log('offer round: passed at 1440px and 390px');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
