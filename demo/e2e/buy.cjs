// The buying guide (/buy, Karan Dec 1, rebuilt on the layout of Mollie's Payments page): the product's own screens
// beside the promise, the companies for sale, the five steps as tabs, what else a buyer gets, what it takes to buy one
// (lib/buyMath.ts), Kalling next to going alone as two cards, who buys, and a page that fits a 320px phone.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const BASE=process.env.BASE||'http://127.0.0.1:4173/';
const init=()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');};
(async()=>{const b=await chromium.launch(),errs=[];
  const open=async(opts={})=>{const ctx=await b.newContext({viewport:{width:1440,height:900},...opts});await ctx.addInitScript(init);
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(BASE+'buy');await p.getByRole('heading',{name:'Buying an HVAC company'}).waitFor();
    // The shared subpage header: overline (small caps render uppercase), H1, promise with the quick-start line.
    assert.equal(await p.locator('.k-pagehead-overline').innerText(),'FOR BUYERS');
    assert.match(await p.locator('.k-pagehead-lede').innerText(),/A profile takes three fields, and every teaser is open before anyone sees yours\./);await p.waitForSelector('.kb3-hero-list');return p;};
  const p=await open();
  // First screen: the header's words and button are shown at once with no fade, and the product's
  // screens follow directly under the header, inside the scroll-open (the page's one media block).
  const first=await p.evaluate(()=>{const op=s=>getComputedStyle(document.querySelector(s)).opacity;
    return {lede:op('.k-pagehead-lede'),doors:op('.k-pagehead-action'),anim:getComputedStyle(document.querySelector('.k-pagehead-lede')).animationName,
      opens:document.querySelectorAll('.k-scrollopen').length,inOpen:!!document.querySelector('.k-scrollopen .kb3-hero-visual'),
      underHead:document.querySelector('.k-scrollopen').getBoundingClientRect().top>=document.querySelector('.k-pagehead').getBoundingClientRect().bottom-1};});
  assert.deepEqual([first.lede,first.doors,first.anim],['1','1','none'],'the header text is shown at once');
  assert.deepEqual([first.opens,first.inOpen,first.underHead],[1,true,true],'one scroll-open, holding the product screens, right under the header');
  // The companies-for-sale screen lists the live listings with their real figures; the agreement is the newest one's.
  assert.match(await p.locator('.kb3-hero-list').innerText(),/Central Jersey, NJ[\s\S]*KL-1047[\s\S]*\$3\.4M[\s\S]*\$860K[\s\S]*Live/);
  assert.match(await p.locator('.kb3-hero-nda').innerText(),/Confidentiality agreement, KL-1047[\s\S]*Sign and request access/);
  assert.equal(await p.locator('.kb3-hero-visual').getAttribute('aria-hidden'),'true','the screens are pictures; the words say it');
  assert.deepEqual(await p.locator('.kb3-facts li').allInnerTexts(),['A named advisor through closing','Listings published by an advisor','Company name after approval','Requests reviewed within one business day']);
  // Proof and buyer stories wait for real ones (Karan, Dec 1): nothing renders until they exist.
  assert.equal(await p.locator('.kb3-proof,.kb3-stories').count(),0,'no proof strip or stories until there are real ones');
  // For sale now: four live listings, each a link, plus the way to all of them.
  assert.equal(await p.locator('.kb2-plates .ks-plate').count(),4);
  assert.equal(await p.locator('.kb2-sale a.ks-link').getAttribute('href'),'/listings');
  // The five steps as tabs: one is shown at a time with its screen; clicks and arrow keys move between them.
  const tabs=p.getByRole('tab');assert.equal(await tabs.count(),5);
  assert.deepEqual(await tabs.evaluateAll(t=>t.map(e=>e.textContent)),['1Profile','2Sign','3Approval','4Review','5Close']);
  const shown=async()=>p.evaluate(()=>[document.querySelector('[role=tab][aria-selected=true]').textContent,document.querySelector('.kb3-step h3').textContent,document.querySelector('.kb3-step-win .kb3-win-title').textContent]);
  assert.deepEqual(await shown(),['1Profile','Create a profile','Buyer profile']);
  await tabs.nth(3).click();assert.deepEqual(await shown(),['4Review','Review and ask','Data room, KL-1047']);
  assert.match(await p.locator('.kb3-step-win').innerText(),/Payroll detail\s+After a letter of intent/,'some files stay locked until a letter of intent');
  await p.keyboard.press('ArrowRight');assert.deepEqual(await shown(),['5Close','Offer and close','Closing, KL-1047']);
  assert.equal(await p.evaluate(()=>document.activeElement.textContent),'5Close','focus follows the arrow key');
  await p.keyboard.press('ArrowRight');assert.equal((await shown())[0],'1Profile','the arrow keys wrap around');
  await p.getByRole('button',{name:/Next: sign the confidentiality agreement/}).click();assert.equal((await shown())[1],'Sign the confidentiality agreement');
  // More to go on than a listing: four cards, each with its screen, figures from the listing and the lender checklist.
  assert.deepEqual(await p.locator('.kb3-tools .kb3-card h3').allInnerTexts(),['Read a company in a minute','Come to the lender ready','Know who holds the license','Hear when a company fits']);
  assert.match(await p.locator('.kb3-tools .kb3-card').first().innerText(),/\$3\.4M[\s\S]*Revenue\s+\$4\.6M[\s\S]*Earnings\s+\$860K[\s\S]*Agreements\s+1,900[\s\S]*Recurring work\s+58%/);
  assert.match(await p.locator('.kb3-tools .kb3-card').nth(1).innerText(),/Acquisition plan and industry experience\s+Reviewed by advisor/);
  assert.match(await p.locator('.kb3-tools .kb3-card').nth(2).innerText(),/bona fide representative/,'the license rule is said in words');
  // What it takes to buy: the first listing to start, worked out by lib/buyMath.ts.
  const rows=async()=>Object.fromEntries((await p.locator('.kb2-rows div').evaluateAll(d=>d.map(x=>[x.querySelector('dt').textContent,x.querySelector('dd').textContent]))));
  let r=await rows();
  assert.equal(r['Asking price'],'$3,400,000');assert.equal(r['Your cash'],'$340,000');assert.equal(r['Kalling’s fee, 8% at closing'],'$272,000');assert.equal(r['Your cash at closing, with the fee'],'$612,000');assert.equal(r['Seller note'],'$170,000');assert.equal(r['SBA loan, 10 years'],'$2,890,000');
  assert.equal(await p.locator('.kb2-result-figure').innerText(),'$38,996');assert.equal(r['Coverage'],'1.65×');
  assert.match(await p.locator('.kb2-verdict').innerText(),/^Coverage is 1\.65×, above the 1\.25× SBA lenders typically need\.$/);
  // Another listing changes every figure.
  await p.locator('.kb2-pick label',{hasText:'KL-1041'}).click();r=await rows();
  assert.equal(r['Asking price'],'$1,650,000');assert.equal(r['SBA loan, 10 years'],'$1,402,500');assert.equal(await p.locator('.kb2-result-figure').innerText(),'$18,925');
  // Too little equity is said plainly, in wine.
  const cash=p.locator('.kb2-range input').nth(0),note=p.locator('.kb2-range input').nth(1);
  await cash.focus();await cash.press('Home');await note.focus();await note.press('Home');
  assert.match(await p.locator('.kb2-verdict').innerText(),/SBA requires at least 10% equity for a change of ownership; this structure has 5%\./);
  assert.equal(await p.locator('.kb2-verdict').evaluate(e=>getComputedStyle(e).color),'rgb(52, 61, 104)'); // aurora: the old wine warning now reads in Twilight Navy
  assert.equal(await p.locator('.kb2-result a').getAttribute('href'),'/listings/KL-1041');
  // With Kalling, or on your own: two cards with the same six points, honest where they are the same.
  assert.deepEqual(await p.locator('.kb3-plan h3').allInnerTexts(),['With Kalling','On your own']);
  for(const i of [0,1])assert.equal(await p.locator('.kb3-plan').nth(i).locator('li').count(),6);
  assert.match(await p.locator('.kb3-plan').nth(0).locator('li').last().innerText(),/What you pay\s+A success fee of 8% of the price, paid at closing/);
  assert.match(await p.locator('.kb3-plan').nth(1).locator('li').last().innerText(),/What you pay\s+No fee to Kalling/);
  assert.doesNotMatch(await p.locator('main,body').first().innerText(),/no fee to buy|free to join/i,'buyers pay a success fee (Karan, Dec 1): the page never says buying is free');
  assert.match(await p.locator('.kb3-compare').innerText(),/your own lawyer and accountant/);
  // Whoever is buying: the six buyer doors, each a page of its own (Dec 22).
  assert.deepEqual(await p.locator('.kb3-kinds h3').allInnerTexts(),['Search funds','First-time buyers','HVAC companies','Private equity','Family offices','Buying together']);
  // One way to start, not one per card (Karan, Dec 4)
  assert.equal(await p.locator('.kb3-kinds .kb3-card a').count(),6,'each door card links to its page');
  await p.locator('.kb3-kinds .kb3-card a').first().click();
  await p.waitForURL('**/buy/search-funds');
  await p.getByRole('heading',{level:1,name:'Buying through Kalling as a search fund'}).waitFor();
  assert.match(await p.locator('.kb2-fine').first().innerText(),/choose “Search fund”/,'the door names the profile choice');
  assert.equal(await p.locator('.kdoor-verify .kb2-facts li').count(),3);
  // Per-door sign-up: the door's button carries the door into the account page, the sign-in
  // names it, and the profile form starts on the door's buyer type.
  await p.locator('.kh-actions a',{hasText:'Create a buyer profile'}).first().click();
  await p.waitForURL('**/account?next=profile&door=search-funds');
  assert.match(await p.locator('.ks-door-note').innerText(),/search funds door: sign in and your profile starts set up for it/);
  await p.fill('input[name=email]','door@buyer.test');await p.getByRole('button',{name:'Continue'}).click();
  await p.locator('.ks-door-note').filter({hasText:'came through the search funds door'}).waitFor();
  assert.equal(await p.locator('select[name=type]').inputValue(),'Search fund','the door preselects the matching type');
  // The co-buyers door explains a pair, and names no profile type of its own.
  await p.goto(BASE+'buy/co-buyers');
  await p.getByRole('heading',{level:1,name:'Buying together'}).waitFor();
  assert.equal(await p.locator('.kb2-fine').count(),0,'co-buyers pick a type each');
  assert.equal(await p.locator('.kb3-kinds h3, [aria-labelledby=kdoor-others-h] h3').count(),5,'the other five doors are offered');
  // Through the co-buyers door: no preselect, and the note explains the pairing instead.
  await p.locator('.kh-actions a',{hasText:'Create a buyer profile'}).first().click();
  await p.waitForURL('**/account?next=profile&door=co-buyers');
  await p.locator('.ks-door-note').filter({hasText:'Co-buyers each create their own profile'}).waitFor();
  assert.equal(await p.locator('select[name=type]').inputValue(),'Owner-operator','no door type: the list stays on its first choice');
  await p.goto(BASE+'buy/co-buyers');await p.goBack();await p.goto(BASE+'buy');
  assert.equal(await p.locator('.kb3-kinds .kb2-head a').innerText(),'Create a buyer profile','one link in the section head');
  // The paperwork, in order (after a shredder animation): scrolling pulls the crowd of papers into the Kalling machine
  // and a signed closing summary comes out underneath; scrolling back puts the papers back.
  const at=async t=>{await p.evaluate(t=>{const tr=document.querySelector('.kp-track'),st=document.querySelector('.kp');const r=tr.getBoundingClientRect();
    scrollTo(0,r.top+scrollY-parseFloat(getComputedStyle(st).top)+(r.height-st.offsetHeight)*t);},t);await p.waitForTimeout(t===1?2200:900);
    return p.evaluate(()=>{const k=document.querySelector('.kp'),kr=k.getBoundingClientRect(),d=document.querySelector('.kp-doc').getBoundingClientRect();
      return {stuck:Math.round(kr.top)===Math.round(parseFloat(getComputedStyle(k).top)),gone:document.querySelectorAll('.kp-gone').length,papers:document.querySelectorAll('.kp-paper').length,
        out:+getComputedStyle(k).getPropertyValue('--kp-out'),docIn:d.top>=kr.top-1&&d.bottom<=kr.bottom+1,signed:k.classList.contains('kp-signed'),
        sig:getComputedStyle(document.querySelector('.kp-sig path')).strokeDashoffset,stamp:getComputedStyle(document.querySelector('.kp-stamp')).opacity};});};
  assert.equal(await p.locator('#kb2-paper-h').innerText(),'The paperwork, in order');
  assert.match(await p.locator('.kb2-paper-text p').innerText(),/keep your attorney, CPA and lender working from the same files/,'the page says who does the legal, tax and loan papers');
  let kp=await at(0);
  assert.ok(kp.stuck&&kp.papers>=30&&kp.gone===0&&kp.out===0&&!kp.signed,'at the start every paper is out and nothing has come through');
  kp=await at(.4);assert.ok(kp.gone>0&&kp.gone<kp.papers&&kp.out===0,'half way, papers are going in one after another');
  kp=await at(1);
  assert.deepEqual([kp.stuck,kp.gone,kp.out,kp.docIn,kp.signed,kp.sig,kp.stamp],[true,kp.papers,1,true,true,'0px','1'],'at the end the summary is fully out, signed and stamped');
  assert.equal(await p.locator('.kp').getAttribute('aria-hidden'),'true','the scene is a picture; the paragraph says it in words');
  kp=await at(0);assert.deepEqual([kp.gone,kp.out,kp.signed],[0,0,false],'scrolling back up puts the papers back');
  // Your request, then the name: the meeting photo with the three checks on it.
  assert.match(await p.locator('.kb2-request .kb2-photo').getAttribute('src'),/cafe-/);
  assert.deepEqual(await p.locator('.kb2-checks p b').allInnerTexts(),['Complete','Signed','Approved']);
  await p.context().close();
  // Reduced motion: the signed summary at once, no papers, nothing pinned.
  {const q=await open({reducedMotion:'reduce'});
   assert.deepEqual(await q.evaluate(()=>{const k=document.querySelector('.kp');return [document.querySelector('.kb2-paper').classList.contains('kp-still'),k.classList.contains('kp-signed'),getComputedStyle(k).position,
     getComputedStyle(document.querySelector('.kp-paper')).display,getComputedStyle(document.querySelector('.kp-stamp')).opacity,getComputedStyle(document.querySelector('.kp-doc')).clipPath];}),
     [true,true,'relative','none','1','inset(0px -40px 0%)']);await q.context().close();}
  // Phones: nothing sideways, every figure fits, the listings swipe, the step tabs swipe inside their bar, buttons are big enough.
  for(const [w,h] of [[390,844],[320,640]]){const q=await open({viewport:{width:w,height:h}});
    const fit=await q.evaluate(()=>{const over=[...document.querySelectorAll('.kb2 dd,.kb2-result-figure,.kb3-money,.kb3-card,.kb3-plan,.kb3-step,.kb3-tabs')].filter(e=>(!e.matches('.kb3-tabs')&&e.scrollWidth>e.clientWidth+1)||(!e.closest('.kb2-plates')&&e.getBoundingClientRect().right>innerWidth+1)).map(e=>e.className+' '+e.textContent.slice(0,30));
      const row=document.querySelector('.kb2-plates'),bar=document.querySelector('.kb3-tabs');
      return {over,sw:document.documentElement.scrollWidth,swipes:row.scrollWidth>row.clientWidth,lede:getComputedStyle(document.querySelector('.k-pagehead-lede')).opacity,small:[...document.querySelectorAll('.kb2-pick label,.k-pagehead .ks-btn,.kb3-tab')].filter(e=>e.getBoundingClientRect().height<44).length,barFits:bar.getBoundingClientRect().right<=innerWidth+1};});
    assert.deepEqual(fit,{over:[],sw:w,swipes:true,lede:'1',small:0,barFits:true},`the buying guide fits at ${w}px`);
    await q.context().close();}
  assert.deepEqual(errs,[]);console.log('buy: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
