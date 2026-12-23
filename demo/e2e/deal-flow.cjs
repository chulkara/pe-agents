// End-to-end check of a whole sale in the local demo. Run `npm run build && npx vite preview --port 4173`,
// then `node e2e/deal-flow.cjs [screenshot-dir]`. Uses one browser profile, so the public site, the advisor
// workspace and the owner portal share the demo's local storage, as they would for one person testing.
const {chromium}=require('playwright');const H=require('./helpers.cjs');const assert=require('node:assert/strict');const fs=require('node:fs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2]||'';
const shot=async(page,name,full=true)=>{await H.assertType(page,name);if(OUT)await page.screenshot({path:`${OUT}/${name}.png`,fullPage:full});};
const step=(n,t)=>console.log(`${n}. ${t}`);

(async()=>{
  if(OUT)fs.mkdirSync(OUT,{recursive:true});
  const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:1440,height:900}}),errs=[];
  const watch=(p,tag)=>{p.on('pageerror',e=>errs.push(tag+': '+e.message));};
  const site=await ctx.newPage();watch(site,'site');
  // 1. An owner asks for a valuation on the public site.
  await H.submitLead(site,U);step(1,'lead submitted');

  // 2. The advisor qualifies the lead and the owner signs the engagement letter.
  const adv=await ctx.newPage();watch(adv,'advisor');
  await adv.goto(U+'#advisor/today');await adv.waitForSelector('text=Needs you');
  assert.ok(await adv.getByText('Call Pat Russo').count(),'the lead shows on Today');await shot(adv,'today-1440',false);
  await H.qualifyLead(adv);const link0=await H.prepareLetter(adv);
  const signer=await ctx.newPage();watch(signer,'owner');await H.ownerSigns(signer,link0);await H.countersign(adv);
  // 3. The Deal Room is at Engaged with the owner's requests open.
  assert.match(adv.url(),/#advisor\/deal\/.+\/Owner$/);assert.equal(await adv.locator('.deal-head h1').innerText(),'Russo Heating & Air');
  await adv.waitForSelector('text=Owner has joined');step(3,'Deal Room open at Engaged after the letter');
  const tab=async name=>{await adv.getByRole('tab',{name:new RegExp('^'+name)}).click();await adv.waitForTimeout(250);};

  // 4. Recast with an add-back.
  await tab('Valuation and recast');
  const field=label=>adv.getByLabel(label,{exact:true});
  await field('Revenue, last full year').fill('2600000');await field('Pre-tax profit').fill('310000');await field('Owner’s pay and benefits').fill('150000');
  await field('Active maintenance agreements').fill('850');await field('Service and maintenance, % of revenue').fill('55');
  await adv.getByRole('button',{name:'Add a line'}).click();await adv.getByLabel('Item 1').fill('One-time lawsuit settlement');await adv.getByLabel('Amount 1').fill('40000');await adv.getByLabel('Reason 1').fill('Settled in 2025 and will not recur');await adv.getByLabel('Evidence 1').fill('2025 P&L, line 61');
  await field('Asking price').fill('1950000');
  assert.match(await adv.locator('.deal-recast-figs').innerText(),/\$500K/);
  await adv.getByRole('button',{name:'Save recast'}).click();await adv.waitForSelector('text=Recast saved.');
  assert.match(await adv.locator('.deal-figs').innerText(),/\$500K/);step(4,'recast saved, SDE $500K');

  // 5. Listing: blocked by the anonymity check, fixed, published.
  await tab('Listing');
  await adv.getByRole('textbox',{name:'City',exact:true}).fill('Edison');
  await adv.getByLabel('Headline').fill('Edison residential HVAC company with 850 maintenance agreements');
  await adv.getByLabel(/^Summary/).fill('A residential service and replacement company with a steady base of maintenance agreements, a trained team of technicians and an owner ready to help with the transition.');
  await adv.getByLabel('Highlights, one per line').fill('850 active maintenance agreements\nFour licensed technicians\nOwner will stay for a transition period');
  await adv.getByRole('button',{name:'Save draft'}).click();await adv.waitForTimeout(400);
  assert.match(await adv.locator('#anon-check').innerText(),/“Edison” in headline/);assert.ok(await adv.locator('.adv-listing-form').getByRole('button',{name:'Publish listing'}).isDisabled(),'publish waits for the check');
  assert.equal(await adv.inputValue('.deal-stage select'),'Preparing');await shot(adv,'deal-listing-blocked-1440');
  await adv.getByLabel('Headline').fill('Central Jersey residential HVAC company with 850 maintenance agreements');
  // The owner approves the public text before it goes live.
  const pub=()=>adv.locator('.adv-listing-form').getByRole('button',{name:'Publish listing'});
  assert.ok(await pub().isDisabled(),'publish waits for the owner');assert.match(await adv.locator('#owner-approval').innerText(),/approves it before it goes live/);
  await adv.getByRole('button',{name:'Send to owner for approval'}).click();await adv.waitForSelector('text=Sent to the owner');
  assert.match(await adv.locator('#owner-approval').innerText(),/Waiting for Pat Russo to approve version 1/);assert.ok(await pub().isDisabled(),'still waits while the owner reviews');
  await signer.reload();await signer.waitForSelector('.oh-next, .pp-body');await H.ownerPage(signer,'Home');assert.match(await signer.locator('.oh-next').innerText(),/Approve your public listing/,'Home puts the listing approval first');
  await signer.locator('.oh-next').getByRole('button',{name:'Review it'}).click();await signer.waitForSelector('#portal-teaser');const teaser=await signer.locator('#portal-teaser').innerText();
  assert.match(teaser,/Central Jersey residential HVAC company with 850 maintenance agreements/);assert.match(teaser,/Asking price \$1,950,000/);assert.match(teaser,/Business name: Russo Heating & Air/);
  await shot(signer,'owner-teaser-review-1440');await signer.getByRole('button',{name:'Approve the public listing'}).click();await signer.waitForSelector('#portal-teaser >> text=You approved version 1');
  await adv.reload();await adv.waitForSelector('.deal-head h1');await tab('Listing');await adv.waitForSelector('text=You can publish.');
  await pub().click();await adv.waitForSelector('text=The deal is now Listed');
  assert.equal(await adv.inputValue('.deal-stage select'),'Listed');step(5,'listing blocked, fixed, approved by the owner and published');
  // 5b. Once live, an edit that names the town can't be saved either (security audit, Dec 4).
  await adv.getByLabel('Headline').fill('Edison residential HVAC company with 850 maintenance agreements');
  const saveLive=adv.locator('.adv-listing-form').getByRole('button',{name:'Save changes'});
  assert.ok(await saveLive.isDisabled(),'a live listing cannot be saved with identifying text');
  await adv.getByLabel('Headline').fill('Central Jersey residential HVAC company with 850 maintenance agreements');
  assert.ok(!(await saveLive.isDisabled()),'clean text can be saved');step('5b','live teaser edits keep the anonymity check');

  // 6. A buyer signs the NDA on the public site.
  await site.goto(U+'listings');await site.waitForTimeout(600);await site.getByText('Central Jersey residential HVAC company with 850').click();await site.waitForTimeout(500);
  const number=(site.url().match(/KL-\d+/)||[])[0];assert.ok(number,'listing has a number');
  await site.getByRole('link',{name:'Sign in to request details'}).click();await site.waitForTimeout(300);
  await site.fill('input[name=email]','alex@buyer.test');await site.getByRole('button',{name:'Continue'}).click();await site.waitForTimeout(300);
  await site.fill('input[name=name]','Alex Morgan');await site.selectOption('select[name=funds]','$500K to $1M');await site.selectOption('select[name=timeline]','Ready now');await site.fill('input[name=maxPrice]','4,000,000');await site.check('input[value="SBA 7(a) loan"]');await site.check('input[value="Central Jersey"]');
  await site.fill('textarea[name=experience]','Ten years running field operations for a regional mechanical contractor; NJ master HVACR license.');
  await site.getByRole('button',{name:'Save profile'}).click();await site.waitForSelector('text=Review and sign the NDA');
  await site.getByRole('button',{name:'Review and sign the NDA'}).click();await site.check('.ks-nda input[type=checkbox]');await site.fill('.ks-nda input:not([type=checkbox])','Alex Morgan');
  await site.getByRole('button',{name:'Sign and request access'}).click();await site.waitForSelector('text=Request received');step(6,'buyer signed the NDA for '+number);
  const listingUrl=site.url();

  // 7. The advisor approves from the Deal Room.
  await adv.reload();await adv.waitForSelector('.deal-head h1');assert.match(adv.url(),/\/Listing$/,'reload keeps the tab');
  await adv.waitForSelector('role=tab[name=/^Buyers 1/]');await tab('Buyers');assert.match(await adv.locator('.adv-facts').first().innerText(),/Alex Morgan/);
  await shot(adv,'deal-buyers-1440');await adv.getByRole('button',{name:'Approve and share details'}).click();await adv.waitForSelector('text=Approved');step(7,'approved in the Deal Room');

  // 8. The owner portal shows the buyer without a name.
  const owner=signer;await owner.reload();
  await H.ownerPage(owner,'Home');await owner.waitForSelector('.oh-next');await shot(owner,'owner-home-1440');
  await H.ownerAt(owner,'portal-buyers');const ownerText=await owner.locator('body').innerText();
  assert.match(ownerText,/Buyer 1, owner-operator/);assert.doesNotMatch(ownerText,/Alex Morgan/);step(8,'owner portal shows Buyer 1 without a name');

  // 9. The buyer makes an offer.
  await site.goto(listingUrl);await site.reload();await site.waitForTimeout(600);
  {const opt=site.locator('.ob-option',{hasText:'SBA loan, 10% down'});assert.match(await opt.innerText(),/You bring[\s\S]*Loan[\s\S]*Earnings cover the payments/);await opt.click();
   assert.match(await site.locator('.ks-offer input[name=financing], .ks-offer textarea[name=financing]').first().inputValue(),/SBA 7\(a\)/);{const vp=site.viewportSize();await site.setViewportSize({width:390,height:900});if(OUT)await site.locator('.ob-options').screenshot({path:OUT+'/offer-builder-390.png'});assert.equal(await site.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'buyer offer builder fits 390px');await site.setViewportSize(vp);}console.log('offer builder fills the terms from a structure');}
  await site.locator('.ks-offer select[name=kind]').selectOption('Letter of intent');await site.fill('.ks-offer input[name=price]','1900000');await site.fill('.ks-offer input[name=cashAtClose]','1900000');await site.getByRole('button',{name:'Submit offer'}).click();await site.waitForTimeout(500);step(9,'offer submitted');

  // 10. The advisor shares the exact offer; 11. the recorded owner instruction opens unconfirmed execution.
  await adv.reload();await adv.waitForSelector('.deal-head h1');await adv.getByRole('button',{name:'Share offer with seller'}).first().click();await adv.waitForTimeout(300);
  assert.match(adv.url(),/\/Offers$/);await shot(adv,'deal-offers-1440');
  await adv.locator('textarea[name=ownerNote]').fill('Fictional offer terms prepared for the seller to discuss.');await adv.getByRole('button',{name:'Share version 1 with seller',exact:true}).click();await adv.getByRole('columnheader').filter({hasText:'Shared with seller'}).waitFor();step(10,'offer shared');
  await adv.locator('textarea[name=instruction]').fill('Fictional owner confirmed version 1 by telephone for this software test.');await adv.getByRole('button',{name:'Record owner instruction for version 1',exact:true}).click();await adv.waitForSelector('text=Owner instruction recorded.');
  assert.notEqual(await adv.inputValue('.deal-stage select'),'Under LOI');await adv.waitForSelector('text=No execution transaction yet');
  // 11b. Starting execution raises the advisor's runway panel: what blocks the close, each step on its tab.
  await adv.locator('select[name=offer]').selectOption({index:1});
  await adv.getByRole('button',{name:/^Start execution/}).click();
  await adv.waitForSelector('text=What blocks the close');
  {const rail=await adv.locator('.deal-rail').innerText();
   assert.match(rail,/\d+ steps between this deal and a prepared close/);
   assert.match(rail,/Review the current externally signed LOI\./);
   assert.match(rail,/financial diligence/i);}
  await adv.locator('.deal-runway li button').filter({hasText:'Diligence'}).first().click();await adv.waitForTimeout(300);
  assert.equal(await adv.getByRole('tab',{selected:true}).innerText(),'Diligence');
  if(OUT)await adv.locator('.deal-rail').screenshot({path:OUT+'/runway-rail.png'});
  await adv.getByRole('tab',{name:/^LOI/}).click();await adv.waitForTimeout(250);
  console.log('the runway panel names what blocks the close and jumps to the right tab');
  // 11c. The advisor-hours clock: log an entry by hand, totals computed from the entries.
  await adv.waitForSelector('text=Hours on this deal');
  {const clock=adv.locator('.deal-rail');
   assert.match(await clock.innerText(),/0m\s+of people time\./);
   // A rejected entry (three spaces pass the browser check, fail the trimmed one) keeps the
   // form and the clock on screen, with the reason beside the button.
   await adv.locator('.deal-hours-form input[name=minutes]').fill('30');
   await adv.locator('.deal-hours-form input[name=what]').fill('   ');
   await adv.locator('.deal-hours-form button').click();
   await adv.locator('.deal-hours-error').filter({hasText:'3 to 120 characters'}).waitFor();
   assert.match(await clock.innerText(),/0m\s+of people time\./);
   await adv.locator('.deal-hours-form input[name=what]').fill('Reviewed the fictional signed letter');
   await adv.locator('.deal-hours-form button').click();
   await adv.locator('.deal-hours-total').filter({hasText:'30m'}).waitFor();
   const text=await clock.innerText();
   assert.match(text,/30m\s+of people time, 30m in the last 7 days\./);
   assert.match(text,/The agents prepared \d+ drafts? on this deal\./);
   assert.match(text,/Reviewed the fictional signed letter/);}
  if(OUT)await adv.locator('.deal-rail').screenshot({path:OUT+'/hours-clock.png'});
  console.log('the hours clock logs an entry and totals it in code');step(11,'owner instruction recorded; signed LOI remains unconfirmed');
  await owner.reload();await H.ownerAt(owner,'portal-buyers');assert.match(await owner.locator('#portal-buyers').innerText(),/Working toward closing/,'execution has started, so the owner sees the chosen buyer working toward closing');
  {await H.ownerAt(owner,'portal-offers');const cmp=await owner.innerText('#portal-offers');
   // The owner reads offers in plain words, without empty rows or an unexplained review status.
   assert.match(cmp,/Compare shared offers/);assert.match(cmp,/Price, not counting any earnout/);assert.match(cmp,/Cash at closing/);
   for(const w of ['Headline maximum consideration','Fixed consideration','Maximum contingent earnout','Not reviewed'])assert.ok(!cmp.includes(w),'owner offers show '+w);}
  {await owner.waitForSelector('.ob-home');const t=await owner.innerText('.ob-home');assert.match(t,/\$1,748,000\s*at closing/);assert.match(t,/Kalling's fee due at closing\s*-\$152,000/);assert.match(t,/8% at closing, minimum \$60,000, from your signed engagement letter, version 1\. Before taxes/);{const vp=owner.viewportSize();await owner.setViewportSize({width:390,height:900});if(OUT)await owner.locator('.ob-home').screenshot({path:OUT+'/take-home-390.png'});assert.equal(await owner.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'take-home fits 390px');await owner.setViewportSize(vp);}console.log('owner sees take-home after the fee from the signed letter');}
  // Plain-words structure cards (leapfrog plan, Dec 22): how this buyer would pay, each part with its label.
  {await owner.waitForSelector('.ob-structure');const t=await owner.innerText('.ob-structure');
   assert.match(t,/How each buyer would pay you/);
   assert.match(t,/SBA-financed/);
   assert.match(t,/Cash on closing day/);
   assert.match(t,/An SBA loan pays part of it/);
   assert.ok((t.match(/What can go wrong:/g)||[]).length>=2,'each part carries the what-can-go-wrong label');
   assert.match(t,/not legal, tax or financing advice/);
   for(const w of ['consideration','contingent','EBITDA'])assert.ok(!t.includes(w),'plain words only, saw '+w);
   {const vp=owner.viewportSize();await owner.setViewportSize({width:390,height:900});if(OUT)await owner.locator('.ob-structure').screenshot({path:OUT+'/structure-cards-390.png'});assert.equal(await owner.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'structure cards fit 390px');await owner.setViewportSize(vp);}
   console.log('owner reads how the buyer would pay, in plain words, with what can go wrong');}

  // Back button returns to the same Deal Room tab.
  await adv.getByRole('button',{name:'Deals',exact:true}).click();await adv.waitForSelector('.adv-board, .adv-table');await adv.goBack();await adv.waitForSelector('.deal-head h1');
  assert.match(adv.url(),/\/LOI$/);assert.equal(await adv.getByRole('tab',{selected:true}).innerText(),'LOI');console.log('back button keeps the execution tab');
  // Design system: quiet buttons are plain underlined links with no outline, and words such as "Not recorded" are not set in the figure serif.
  {const q=await adv.evaluate(()=>[...document.querySelectorAll('.k-btn-quiet')].map(e=>getComputedStyle(e).borderTopColor));assert.ok(q.length>0&&q.every(c=>c==='rgba(0, 0, 0, 0)'),'quiet buttons have no outline');
   // Quiet links do not move on hover (the Back link stays aligned to the left edge).
   const back=adv.locator('.deal-top .k-btn-quiet').first();const x0=await back.evaluate(e=>[getComputedStyle(e).paddingLeft,Math.round(e.getBoundingClientRect().left)]);await back.hover();await adv.waitForTimeout(250);
   const x1=await back.evaluate(e=>[getComputedStyle(e).paddingLeft,Math.round(e.getBoundingClientRect().left)]);assert.deepEqual(x1,x0,'the Back link does not move on hover');await adv.mouse.move(0,0);}
  await adv.goto(U+'#advisor/deals');await adv.waitForSelector('.adv-board');
  {const f=await adv.evaluate(()=>[...document.querySelectorAll('.adv-card-value')].filter(e=>/Not valued/.test(e.textContent)).map(e=>getComputedStyle(e.querySelector('span')).fontFamily));assert.ok(f.length>0&&f.every(x=>!/Instrument Serif/.test(x)),'"Not valued" on a deal card is plain text');}
  // Open a deal with no figures yet: its "Not valued" and "Not recorded" slots are words, so not the figure serif.
  await adv.locator('.adv-card:has(.adv-card-none) .adv-card-open').first().click();await adv.waitForSelector('.deal-head h1');
  {const w=await adv.evaluate(()=>[...document.querySelectorAll('.k-fig-s .k-fig-n')].map(e=>[e.textContent,getComputedStyle(e).fontFamily]));
   assert.ok(w.length>0&&w.some(([t])=>/Not recorded|Not valued/.test(t)),'an unvalued deal shows word figures');assert.ok(w.every(([,f])=>!/Instrument Serif/.test(f)),'words in a figure slot are not in the figure serif');}
  await adv.goBack();await adv.goBack();await adv.waitForSelector('.deal-head h1');console.log('quiet buttons and unvalued cards follow the design system');
  // Research desk: a selected queue tile and a keyboard-focused one look different.
  {const back=adv.url();await adv.goto(U+'#advisor/research');await adv.waitForSelector('.desk-queues>button');
   const tiles=adv.locator('.desk-queues>button');await tiles.nth(0).click();await adv.keyboard.press('Tab');assert.equal(await adv.evaluate(()=>document.activeElement.matches('.desk-queues>button:focus-visible')),true,'Tab moves keyboard focus to the next queue tile');await adv.mouse.move(0,0);await adv.waitForTimeout(200);
   const look=await adv.evaluate(()=>{const b=[...document.querySelectorAll('.desk-queues>button')],f=x=>{const c=getComputedStyle(x);return [c.outlineStyle,c.outlineColor,c.backgroundColor,c.borderTopColor].join('|');};return {sel:f(b.find(x=>x.classList.contains('selected'))),foc:f(document.activeElement)};});
   assert.notEqual(look.sel,look.foc,'selected and focused research tiles look different');await adv.goto(back);await adv.waitForSelector('.deal-head h1');console.log('research selection is distinct from keyboard focus');}
  {const cid=await adv.evaluate(()=>JSON.parse(localStorage.getItem('kalling-pages-demo-v1')).companies[0].id);await adv.goto(U+'#advisor/deal/'+cid+'/Buyers');}await adv.waitForSelector('.bm');assert.match(await adv.innerText('.bm'),/Ready to buy now/,'the buyer’s timeline shows');assert.match(await adv.innerText('.bm'),/Alex Morgan[\s\S]*Strong fit[\s\S]*Buys in Central Jersey/);console.log('best-fit buyers ranked with a reason');
  {const cid=await adv.evaluate(()=>JSON.parse(localStorage.getItem('kalling-pages-demo-v1')).companies[0].id);await adv.goto(U+'#advisor/deal/'+cid+'/Owner');}await adv.locator('.portal-admin-tabs').getByRole('button',{name:/^Sale-ready/}).click();await adv.waitForSelector('.sr-admin .sr-range');
  assert.match(await adv.locator('.sr-admin').innerText(),/1 buyer in Kalling’s directory fits your business today, 1 of them strongly: 1 owner-operator\./);assert.doesNotMatch(await adv.locator('.sr-admin .sr-fit').innerText(),/Alex|Morgan/);
  assert.match(await adv.locator('.sr-admin textarea').inputValue(),/One buyer in our directory already fits the business\./);console.log('sale-ready page counts buyers who fit, without names');

  if(OUT){
    await adv.goto(U+'#advisor/deals');await adv.waitForSelector('.adv-board');await shot(adv,'deals-1440',false);
    await adv.goto(U+'#advisor/today');await adv.waitForSelector('text=Needs you');await shot(adv,'today-after-1440',false);
    const id=decodeURIComponent((await adv.evaluate(()=>JSON.parse(localStorage.getItem('kalling-pages-demo-v1')).companies[0].id)));
    for(const t of ['Overview','Valuation and recast','Listing','Buyers','Offers','Documents','Owner','Research and drafting','Activity']){await adv.goto(U+'#advisor/deal/'+id+'/'+encodeURIComponent(t));await adv.waitForSelector('.deal-head h1');await adv.waitForTimeout(400);await shot(adv,'deal-'+t.toLowerCase().replace(/ /g,'-')+'-1440');}
    await owner.locator('.portal-request-head').first().click().catch(()=>{});await owner.waitForTimeout(300);await shot(owner,'owner-request-open-1440');
    const m=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2});const state=await adv.evaluate(()=>({...localStorage}));
    const mp=await m.newPage();watch(mp,'mobile');await mp.addInitScript(s=>{for(const [k,v] of Object.entries(s))localStorage.setItem(k,v);sessionStorage.setItem('kalling-portal-local-owner','pat@russohvac.test');},state);
    const pages=[['today','#advisor/today'],['deals','#advisor/deals'],['deal-overview','#advisor/deal/'+id+'/Overview'],['deal-recast','#advisor/deal/'+id+'/Valuation%20and%20recast'],['deal-offers','#advisor/deal/'+id+'/Offers'],['deal-listing','#advisor/deal/'+id+'/Listing'],['owner-home','#owner']];
    for(const [name,h] of pages){await mp.goto(U+h);await mp.waitForTimeout(900);const over=await mp.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert.equal(over,false,'Page-wide overflow on '+name+' at 390px');await shot(mp,name+'-390');}
  }
  console.log('errors:',errs.join(' | ')||'none');await b.close();if(errs.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1);});
