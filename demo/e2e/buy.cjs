// The buying guide (#/buy, Karan Dec 1, after Mollie Capital, Shopify Capital and Robinhood): a live listing and its
// numbers in the first screen, the companies for sale, the five steps in one row, what it takes to buy one (lib/buyMath.ts),
// Kalling next to buying on your own, and a page that fits a 320px phone with nothing hidden behind a fade.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const BASE=process.env.BASE||'http://127.0.0.1:4173/';
const init=()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');};
(async()=>{const b=await chromium.launch(),errs=[];
  const open=async(opts={})=>{const ctx=await b.newContext({viewport:{width:1440,height:900},...opts});await ctx.addInitScript(init);
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(BASE+'#/buy');await p.getByRole('heading',{name:'Buying an HVAC company'}).waitFor();await p.waitForSelector('.kb2-lcard');return p;};
  const p=await open();
  // First screen: the words, both doors and a live listing on the photo, all on screen at once with no fade.
  const first=await p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();const op=s=>getComputedStyle(document.querySelector(s)).opacity;
    return {lede:op('.kb2-lede'),doors:op('.kb2-hero .kh-actions'),cardBottom:Math.round(r('.kb2-lcard').bottom),anim:getComputedStyle(document.querySelector('.kb2-lede')).animationName};});
  assert.deepEqual([first.lede,first.doors,first.anim],['1','1','none'],'the hero text is shown at once');
  assert.ok(first.cardBottom<=900,'the listing on the photo is in the first screen');
  const card=await p.locator('.kb2-lcard').innerText();
  assert.match(card,/Listed in Central Jersey, NJ[\s\S]*Sample[\s\S]*1,900 maintenance agreements[\s\S]*Asking price\s+\$3\.4M[\s\S]*Earnings\s+\$860K[\s\S]*Seller financing\s+Considered/);
  assert.match(await p.locator('.kb2-lcard').getAttribute('href'),/#\/listings\/KL-1047$/);
  assert.deepEqual(await p.locator('.kb2-facts li').allInnerTexts(),['No fee to buy','Listings published by an advisor','Company name after approval','Requests reviewed within one business day']);
  // For sale now: four live listings, each a link, plus the way to all of them.
  assert.equal(await p.locator('.kb2-plates .ks-plate').count(),4);
  assert.equal(await p.locator('.kb2-sale a.ks-link').getAttribute('href'),'#/listings');
  // The five steps sit in one row on a laptop.
  const tops=await p.locator('.kb2-steps li').evaluateAll(l=>l.map(e=>Math.round(e.getBoundingClientRect().top)));
  assert.equal(tops.length,5);assert.equal(new Set(tops).size,1,'five steps in one row at 1440px');
  // What it takes to buy: the first listing to start, worked out by lib/buyMath.ts.
  const rows=async()=>Object.fromEntries((await p.locator('.kb2-rows div').evaluateAll(d=>d.map(x=>[x.querySelector('dt').textContent,x.querySelector('dd').textContent]))));
  let r=await rows();
  assert.equal(r['Asking price'],'$3,400,000');assert.equal(r['Your cash'],'$340,000');assert.equal(r['Seller note'],'$170,000');assert.equal(r['SBA loan, 10 years'],'$2,890,000');
  assert.equal(await p.locator('.kb2-result-figure').innerText(),'$38,996');assert.equal(r['Coverage'],'1.65×');
  assert.match(await p.locator('.kb2-verdict').innerText(),/^Coverage is 1\.65×, above the 1\.25× SBA lenders typically need\.$/);
  // Another listing changes every figure.
  await p.locator('.kb2-pick label',{hasText:'KL-1041'}).click();r=await rows();
  assert.equal(r['Asking price'],'$1,650,000');assert.equal(r['SBA loan, 10 years'],'$1,402,500');assert.equal(await p.locator('.kb2-result-figure').innerText(),'$18,925');
  // Too little equity is said plainly, in wine.
  const cash=p.locator('.kb2-range input').nth(0),note=p.locator('.kb2-range input').nth(1);
  await cash.focus();await cash.press('Home');await note.focus();await note.press('Home');
  assert.match(await p.locator('.kb2-verdict').innerText(),/SBA requires at least 10% equity for a change of ownership; this structure has 5%\./);
  assert.equal(await p.locator('.kb2-verdict').evaluate(e=>getComputedStyle(e).color),'rgb(101, 28, 57)');
  assert.equal(await p.locator('.kb2-result a').getAttribute('href'),'#/listings/KL-1041');
  // With Kalling, or on your own: seven rows, honest where they are the same.
  assert.equal(await p.locator('.kb2-table tbody tr').count(),7);
  assert.deepEqual(await p.locator('.kb2-table tbody tr').last().locator('td').allInnerTexts(),['None','None']);
  assert.deepEqual(await p.locator('.kb2-table thead th').allInnerTexts(),['What you need','With Kalling','On your own']);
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
  // Phones: nothing sideways, every table cell and figure fits, the listings swipe, the steps stack.
  for(const [w,h] of [[390,844],[320,640]]){const q=await open({viewport:{width:w,height:h}});
    const fit=await q.evaluate(()=>{const over=[...document.querySelectorAll('.kb2 td,.kb2 th,.kb2 dd,.kb2-result-figure,.kb2-lcard b')].filter(e=>e.scrollWidth>e.clientWidth+1||(!e.closest('.kb2-plates')&&e.getBoundingClientRect().right>innerWidth+1)).map(e=>e.textContent.slice(0,30));
      const row=document.querySelector('.kb2-plates');const steps=[...document.querySelectorAll('.kb2-steps li')].map(e=>Math.round(e.getBoundingClientRect().left));
      return {over,sw:document.documentElement.scrollWidth,swipes:row.scrollWidth>row.clientWidth,stacked:new Set(steps).size===1,lede:getComputedStyle(document.querySelector('.kb2-lede')).opacity,small:[...document.querySelectorAll('.kb2-pick label,.kb2-hero .ks-btn')].filter(e=>e.getBoundingClientRect().height<44).length};});
    assert.deepEqual(fit,{over:[],sw:w,swipes:true,stacked:true,lede:'1',small:0},`the buying guide fits at ${w}px`);
    await q.context().close();}
  assert.deepEqual(errs,[]);console.log('buy: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
