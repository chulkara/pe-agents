// The owner's path on a phone, from the free valuation to the portal, held to the polish bar:
// no sideways scroll, plain words, nothing empty or stale on screen, and buttons big enough to tap.
// Run the app on port 4173, then `node e2e/owner-path.cjs [screenshot-dir]`.
const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs');
const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2]||'',PHONE={width:390,height:844};
const step=(n,t)=>console.log(`${n}. ${t}`);

// Words an owner should never meet, and screens that should never show.
const banned=[[/--/,'a double hyphen'],[/\bNDA\b/,'the abbreviation NDA'],[/\bKL-\d/,'an internal listing number'],[/this browser\)/,'a browser label'],
  [/Not reviewed/,'an unexplained review status'],[/will add next steps here/,'an empty next steps section'],[/No buyers are listed yet/,'an empty buyers section'],
  [/Drag files/,'a mouse-only instruction'],[/Press Enter/,'a keyboard-only instruction'],[/pre-checked/,'an unverified financing claim'],[/nothing yet/,'a vague file label']];

async function phoneCheck(page,where,{shot}={}){
  const text=await page.locator('body').innerText();
  for(const [re,what] of banned)assert.doesNotMatch(text,re,`${where}: shows ${what}`);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`${where}: scrolls sideways at 390px`);
  // Every visible button and expander in the owner's portal is at least 40px tall: thumbs, not mouse pointers.
  const small=await page.evaluate(()=>[...document.querySelectorAll('.portal-shell button, .portal-shell .btn, .portal-shell summary, .portal-mobilebar a')].filter(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&!el.closest('details:not([open]) > :not(summary)')&&r.height<40;}).map(el=>(el.textContent||el.getAttribute('aria-label')||el.className).trim().slice(0,40)));
  assert.deepEqual(small,[],`${where}: buttons smaller than 40px`);
  // The new design: no black 1px rules between owner sections (filled buttons aside), and every section heading one size.
  const black=await page.evaluate(()=>[...document.querySelectorAll('.portal-shell *:not(button):not(a):not(.btn)')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return false;const c=getComputedStyle(e);return ['Top','Bottom'].some(x=>c['border'+x+'Width']==='1px'&&c['border'+x+'Color']==='rgb(0, 0, 0)');}).map(e=>e.className||e.tagName));
  assert.deepEqual(black,[],`${where}: black rules between sections`);
  const sizes=await page.evaluate(()=>[...new Set([...document.querySelectorAll('.portal-section>h2,.pro-panel>h2,.portal-messages>h2,.portal-docs>h2')].filter(h=>h.getBoundingClientRect().height>0).map(h=>getComputedStyle(h).fontSize))]);
  assert.ok(sizes.length<=1,`${where}: section headings in more than one size (${sizes.join(', ')})`);
  await H.assertType(page,where);
  if(OUT&&shot)await page.screenshot({path:`${OUT}/${shot}.png`,fullPage:true});
}

(async()=>{
  if(OUT)fs.mkdirSync(OUT,{recursive:true});
  const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:1440,height:900}}),errs=[];
  const watch=(p,tag)=>p.on('pageerror',e=>errs.push(tag+': '+e.message));
  try{
    // 1. The free valuation, on a phone.
    const site=await ctx.newPage();watch(site,'site');await site.setViewportSize(PHONE);
    await site.context().addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    await site.goto(U+'value');await site.waitForSelector('.ks-page-head');
    assert.match(await site.locator('.ks-page-head').innerText(),/Start with three numbers from last year/);
    assert.doesNotMatch(await site.locator('.ks-page-head').innerText(),/typical company/,'no typical-company figures stand in for the owner');
    assert.match(await site.locator('.ks-value-result').innerText(),/Enter your numbers[\s\S]*Add revenue last year, what you pay yourself and pre-tax profit to see it/);
    await site.goto(U+'value?revenue=3000000&earnings=600000&service=40');await site.waitForSelector('.ks-page-head');
    assert.match(await site.locator('.ks-page-head').innerText(),/Your answers from the home page are filled in/,'carried-over answers are the owner\'s');
    // Opened while the valuation page was already showing the typical company: the inputs follow the link (Codex review 5).
    {const v0=(await site.locator('.ks-field input').evaluateAll(xs=>xs.slice(0,3).map(x=>Number(x.value.replace(/,/g,'')))));
     assert.equal(v0[0],3000000,'revenue follows the earnings-only link');assert.equal(v0[1]+v0[2],600000,'owner pay plus profit equals the linked earnings');}
    // Follow a second link while the page is open: the inputs must change to match it (Codex review of #36).
    await site.goto(U+'value?revenue=4100000&ownerPay=140000&netProfit=455000&service=40');await site.waitForTimeout(300);
    const vals=await site.locator('.ks-field input').evaluateAll(xs=>xs.map(x=>x.value));
    assert.ok(vals.includes('4,100,000'),'revenue follows the new link');assert.ok(vals.includes('455,000'),'profit follows the new link');assert.ok(vals.includes('140,000'),'owner pay follows the new link');
    await site.goto(U+'value');await site.waitForSelector('.ks-page-head');
    assert.equal(await site.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'valuation scrolls sideways');
    if(OUT)await site.screenshot({path:OUT+'/1-valuation-390.png',fullPage:true});
    await H.submitLead(site,U);assert.match(await site.locator('body').innerText(),/An advisor will email you within one business day to talk through your numbers/);step(1,'free valuation on a phone, with what happens next');

    // 2. The advisor qualifies the lead and readies the letter (desktop).
    const adv=await ctx.newPage();watch(adv,'advisor');await adv.goto(U+'#advisor/today');await adv.waitForSelector('text=Needs you');
    await H.qualifyLead(adv);const link=await H.prepareLetter(adv);

    // 3. The owner signs on a phone; the home then says what happens next, not that the letter is being prepared.
    const owner=await ctx.newPage();watch(owner,'owner');await owner.setViewportSize(PHONE);
    await H.ownerSigns(owner,link);
    assert.match(await owner.locator('#portal-letter').innerText(),/Your document requests are open below\. Kalling will countersign/);
    await H.ownerPage(owner,'Home');
    const home=owner.locator('.oh');assert.match(await home.innerText(),/Your next step[\s\S]*Send your profit and loss statements/,'signing opens the records list at once');assert.doesNotMatch(await home.innerText(),/get a message/);
    assert.doesNotMatch(await home.innerText(),/is preparing your engagement letter/);
    assert.doesNotMatch(await owner.locator('body').innerText(),/Start by reading and signing/,'the signing sentences leave the welcome once signed');
    assert.equal(await owner.locator('.portal-help').isVisible(),false,'one way to reach the advisor on a phone, not three');
    await phoneCheck(owner,'signed, requests open before the countersignature',{shot:'2-signed-390'});step(2,'owner signed on a phone; the records list opened at once');

    // 4. Countersigned: requests stay open. Only sections with something in them show.
    await H.countersign(adv);await owner.reload();await owner.waitForSelector('.oh-next');
    // Review of #107: the advisor's preview of the owner's pages keeps a visible menu on a phone.
    await adv.setViewportSize(PHONE);
    await adv.locator('.portal-admin-tabs').getByRole('button',{name:/Owner’s view/}).click();
    const pv=adv.locator('.portal-preview-frame'),pm=pv.locator('.pp-menu-preview');await pm.waitFor();
    assert.equal(await pm.locator('.pp-tab').locator('visible=true').count(),5,'five pages in the preview menu at 390px');
    await pm.getByRole('button',{name:/^Messages(,|$)/}).click();assert.equal(await pv.locator('.pp-body').getAttribute('data-page'),'messages');
    await pm.getByRole('button',{name:/^Home(,|$)/}).click();assert.equal(await pv.locator('.pp-body').getAttribute('data-page'),'home','the way back to Home stays on screen');
    assert.equal(await adv.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no sideways scroll in the preview');
    assert.equal(await adv.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.startsWith('kalling-portal-page')).length),0,'the preview remembers nothing');
    await adv.setViewportSize({width:1440,height:900});
    assert.match(await home.innerText(),/Your next step[\s\S]*Send your profit and loss statements/);
    assert.match(await home.innerText(),/Buyers and offers\nNo buyers yet/,'Home says plainly that no buyer is interested yet');
    await H.ownerPage(owner,'Messages');
    assert.match(await owner.locator('#portal-messages .portal-contact').innerText(),/Or reach Karan directly: team@local\.demo/);
    await owner.reload();await owner.waitForSelector('#portal-messages');assert.equal(await owner.locator('.pp-body').getAttribute('data-page'),'messages','a reload keeps the page you were on');
    await owner.locator('.pp-size button').nth(2).click();await owner.reload();await owner.waitForSelector('.pp-body[data-page]');
    assert.equal(await owner.locator('.pp-size button').nth(2).getAttribute('aria-pressed'),'true','a real owner\'s text size is remembered on this device');
    await owner.locator('.pp-size button').nth(0).click();
    assert.equal(await owner.evaluate(()=>localStorage.getItem('kalling-portal-text-size-v1')),null,'standard size leaves nothing saved');
    // Dec 15: Home's one next step replaces the old Upload shortcut: it opens Documents at a request that takes files.
    await H.ownerPage(owner,'Home');
    await home.locator('.oh-next').getByRole('button',{name:'Upload it'}).click();await owner.waitForTimeout(400);
    const target=owner.locator('.portal-request.open');assert.equal(await target.count(),1);
    assert.equal(await target.getByRole('button',{name:'Choose files'}).isVisible(),true,'Upload opens a request that still takes files');
    for(const s of ['.portal-pros details.pro-add'])for(const d of await owner.locator(s).all())assert.equal(await d.getAttribute('open'),null,'staff and CPA forms start folded');
    await phoneCheck(owner,'requests open',{shot:'3-requests-390'});step(3,'requests open; Home names the next step; forms folded; choose-files button');

    // 5. The sample portal, mid-sale, on a phone: buyers in plain words.
    const sample=await ctx.newPage();watch(sample,'sample');await sample.setViewportSize(PHONE);await sample.goto(U+'sample');await sample.waitForSelector('.oh-next');await H.ownerPage(sample,'Buyers and offers');await sample.waitForSelector('.portal-buyers');
    const buyers=await sample.locator('#portal-buyers').innerText();
    assert.match(buyers,/Signed confidentiality agreement/);assert.match(buyers,/Reviewing your information/);assert.match(buyers,/Financing not checked yet/);
    await phoneCheck(sample,'sample portal',{shot:'4-sample-390'});step(4,'sample portal mid-sale: buyer stages and checks in plain words');
  }finally{assert.deepEqual(errs,[]);await b.close();}
  console.log('owner path: passed on a phone');
})().catch(e=>{console.error(e);process.exit(1);});
