// The assistant seat ("Invite someone you trust", leapfrog plan Dec 22): the owner invites someone,
// names what they may do, the helper drafts a reply that waits for the owner, the owner uses it as
// his own unsent reply, and the Home page says what the helper did in a sentence. 1440px and 390px.
// Run the app on port 4173, then `node e2e/trusted-helper.cjs`.
const {chromium}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/';

(async()=>{const b=await chromium.launch(),errs=[];
  const ctx=await b.newContext({viewport:{width:1440,height:900}});
  try{
    // A signed engagement, so the document requests and the helper panel are open.
    const site=await ctx.newPage();site.on('pageerror',e=>errs.push('site: '+e.message));
    await H.submitLead(site,U);
    const adv=await ctx.newPage();adv.on('pageerror',e=>errs.push('adv: '+e.message));
    await adv.goto(U+'#advisor/sellers');await adv.waitForSelector('text=Pat Russo');
    await H.qualifyLead(adv);const link=await H.prepareLetter(adv);
    const owner=await ctx.newPage();owner.on('pageerror',e=>errs.push('owner: '+e.message));
    await H.ownerSigns(owner,link);

    // 1. Before anyone is invited, Home offers the seat in plain words.
    await H.ownerPage(owner,'Home');
    const inviteRow=owner.locator('.oh-row',{hasText:'Invite someone you trust'});
    await inviteRow.waitFor();
    assert.match(await inviteRow.innerText(),/can gather documents and draft replies for you\. You approve everything\./);
    await inviteRow.click();await owner.waitForSelector('#helpers-h');

    // 2. The owner invites Priya and names what she may do: drafting on.
    const panel=owner.locator('.pro-panel',{has:owner.locator('#helpers-h')});
    assert.match(await panel.innerText(),/sending, signing and accepting an offer are always yours alone/i);
    await panel.locator('details.pro-add summary').click();
    await panel.locator('input[name=name]').fill('Fictional Priya');
    await panel.locator('input[name=email]').fill('priya@russohvac.test');
    assert.ok(await panel.locator('input[name=canUpload]').isChecked(),'uploads start on');
    await panel.locator('input[name=canDraft]').check();
    await panel.getByRole('button',{name:'Add and create invitation'}).click();
    await panel.locator('.pro-link code').waitFor();
    const helperLink=(await panel.locator('.pro-link code').innerText()).trim();
    // She works on the first request only.
    const share=panel.locator('details.pro-share').first();
    if(await share.getAttribute('open')===null)await share.locator('summary').click();
    await share.locator('.pro-check input').first().check();
    await share.getByRole('button',{name:'Save'}).click();
    await owner.waitForSelector('text=Saved. Fictional Priya sees 1 request.');

    // 3. Priya's page: her assigned request, a draft box, and the owner's name on every step.
    const priya=await ctx.newPage();priya.on('pageerror',e=>errs.push('priya: '+e.message));
    await priya.goto(helperLink);
    await priya.fill('input[name=email]','priya@russohvac.test');
    await priya.getByRole('button',{name:'Sign in and accept'}).click();
    await priya.waitForSelector('.pro-request');
    assert.equal(await priya.locator('.pro-request').count(),1,'only the assigned request');
    const draftForm=priya.locator('.pro-draft-form').first();
    await draftForm.locator('textarea').fill('The 2023 return is with the old accountant. I have asked for a copy this week.');
    await draftForm.getByRole('button',{name:/Send draft to/}).click();
    await priya.waitForSelector('text=They decide whether to use it.');
    assert.match(await priya.locator('.pro-request').innerText(),/Your drafted reply\s+Waiting for Pat/);

    // 4. The owner's Home says what she did, in a sentence, and what waits.
    await owner.reload();await H.ownerPage(owner,'Home');
    const row=owner.locator('.oh-row',{hasText:'Someone you trust helping'});
    await row.waitFor();
    assert.match(await row.innerText(),/drafted a reply today\. 1 item waits for your OK/);
    await row.click();await owner.waitForSelector('#helpers-h');

    // 5. Using the draft saves it as the owner's own reply, still unsent. Only the owner can send.
    const wait=owner.locator('.pro-draft').first();
    assert.match(await wait.locator('blockquote').innerText(),/old accountant/);
    await wait.getByRole('button',{name:'Use this reply'}).click();
    await owner.waitForSelector('text=Read it there, change anything, and send it when you’re ready.');
    const card=owner.locator('.portal-request').first();
    assert.match(await card.innerText(),/Saved, not sent yet/);
    // The panel's refresh can re-render the list mid-click, so open the card until it stays open.
    for(let i=0;i<5&&await card.locator('.portal-request-head[aria-expanded=true]').count()===0;i++){await card.locator('.portal-request-head').click();await owner.waitForTimeout(250);}
    await card.locator('textarea').waitFor();
    assert.match(await card.locator('textarea').inputValue(),/old accountant/);

    // 6. Turning drafting off takes the draft box away; Priya is told uploads stay on.
    await owner.locator('.pro-can-row input').nth(1).uncheck();
    await owner.locator('.pro-can-row').getByRole('button',{name:'Save'}).click();
    await owner.waitForSelector('text=Saved what Fictional Priya may do.');
    await priya.reload();await priya.waitForSelector('.pro-request');
    assert.equal(await priya.locator('.pro-draft-form').count(),0,'no draft box once the owner turns it off');
    assert.equal(await priya.locator('.pro-upload input[type=file]').count(),1,'uploads stay on');

    // 7. The seat reads cleanly on a phone: no sideways scroll on the documents page.
    await owner.setViewportSize({width:390,height:844});
    await owner.waitForTimeout(400);
    assert.equal(await owner.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'helper panel scrolls sideways at 390px');

    assert.deepEqual(errs,[]);
    console.log('trusted helper: invite, permissions, a drafted reply used by the owner, and the Home sentence all passed');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
