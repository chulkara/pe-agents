// The home page's moving sample sale and the two ways to sell (src/site/Showcase.tsx): the flow moves on by itself
// while on screen, stops when paused or when someone picks a stage, never starts by itself for people who ask for
// reduced motion, shows sample figures worked out in code, and fits a 320px phone without sideways scroll.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const BASE=process.env.BASE||'http://127.0.0.1:4173/';
const init=()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');};
(async()=>{const b=await chromium.launch(),errs=[];
  const open=async(opts={})=>{const ctx=await b.newContext({viewport:{width:1440,height:900},...opts});await ctx.addInitScript(init);
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(BASE+'#/');await p.waitForSelector('.kf');return p;};
  const stage=p=>p.locator('.kf-steps button[aria-pressed="true"]').innerText();
  const status=p=>p.locator('.kf .kf-sr').innerText();

  {const p=await open();
   // Off screen it waits: nothing moves before the visitor scrolls to it.
   await p.waitForTimeout(6500);assert.equal(await stage(p),'Getting ready','the flow waits while off screen');
   await p.evaluate(()=>document.querySelector('.kf').scrollIntoView({block:'center'}));
   assert.match(await status(p),/Stage 1 of 5, Getting ready: Records gathered and checked/,'screen readers hear the current stage in words');
   assert.equal(await p.locator('.kf-stage').getAttribute('aria-hidden'),'true','the drawing itself is decorative');
   // Hovering holds it, so the pointer has to leave before it moves on by itself.
   await p.mouse.move(5,5);await p.waitForFunction(()=>document.querySelector('.kf-steps [aria-pressed="true"]').innerText==='Meeting buyers',null,{timeout:9000});
   assert.match(await p.locator('.kf-outcomes').innerText(),/9 buyers fit, 4 of them strongly/,'buyer counts come from the sample buyer fit');
   // Pause stops it.
   await p.getByRole('button',{name:'Pause the example sale'}).click();const held=await stage(p);await p.waitForTimeout(7000);
   assert.equal(await stage(p),held,'paused, the flow stays put');
   // Picking a stage shows it and keeps it there.
   await p.getByRole('button',{name:'Choosing an offer'}).click();await p.waitForTimeout(7000);
   assert.equal(await stage(p),'Choosing an offer','a chosen stage stays');assert.match(await p.locator('.kf-company').innerText(),/Choosing an offer/);
   assert.equal(await p.getByRole('button',{name:'Play the example sale'}).count(),1,'choosing a stage pauses the flow');
   // The sample label is on both drawings, and the offers are the sample valuation's shares, in dollars.
   assert.equal(await p.locator('.kf .kf-tag').innerText(),'Sample');assert.equal(await p.locator('.kw .kf-tag').innerText(),'Sample');
   const prices=await p.locator('.kw-offer dd').evaluateAll(d=>d.map(x=>x.textContent));assert.ok(prices.some(x=>/^\$1\.\d+M$/.test(x)),'offer prices are shown in dollars');
   assert.match(await p.locator('.kw .kf-sr').innerText(),/3 sample offers/,'the comparison has a text summary');
   // The opening photograph walks through four stages of a sample sale: notes arrive one by one once it is on
   // screen, every figure names its source, and the row of stage pictures swaps the photo and the notes.
   await p.evaluate(()=>(()=>{const w=document.querySelector('.kc3');scrollTo(0,w.getBoundingClientRect().top+scrollY-120);})());
   await p.waitForFunction(()=>document.querySelectorAll('.kb-notes li.on').length===3,null,{timeout:8000});
   assert.equal(await p.locator('.kb .kb-tag').innerText(),'Sample');
   assert.deepEqual(await p.locator('.kb-rail .kb-label').allInnerTexts(),['Value','Prepare','Meet buyers','Close']);
   assert.equal(await p.locator('.kb-notes').getAttribute('aria-hidden'),'true','the notes are decorative; the caption says them in words');
   assert.match(await p.locator('.kb figcaption').innerText(),/Close: Offer received: \$1\.\d+M/,'the caption says every stage in words');
   // It moves on to the next stage by itself while on screen.
   await p.waitForFunction(()=>document.querySelector('.kb-rail [aria-pressed="true"]')?.innerText==='Prepare',null,{timeout:12000});
   // Picking a stage shows it, swaps the photo and stops the moving.
   await p.locator('.kb-rail button',{hasText:'Value'}).click();
   await p.waitForFunction(()=>document.querySelectorAll('.kb-notes li.on').length===3,null,{timeout:8000});
   assert.match(await p.locator('.kb-notes').innerText(),/Estimate ready: \$1\.\d+M to \$1\.\d+M\s+From pl-2025\.pdf, page 1 and tax-return-2025\.pdf, page 3/,'the estimate names the documents it came from');
   await p.locator('.kb-rail button',{hasText:'Close'}).click();
   await p.waitForFunction(()=>document.querySelectorAll('.kb-notes li.on').length===3,null,{timeout:8000});
   assert.match(await p.locator('.kb-notes').innerText(),/Offer received: \$1\.\d+M/,'the offer note shows a sample price in dollars');
   assert.equal(await p.locator('.kb-photo.on').getAttribute('class'),'kb-photo kb-photo-close on','the Close photo is showing');
   assert.equal(await p.getByRole('button',{name:'Play the sale stages'}).count(),1,'choosing a stage pauses it');
   await p.waitForTimeout(6500);assert.equal(await p.locator('.kb-rail [aria-pressed="true"]').innerText(),'Close','a chosen stage stays');
   // Scrolling on, the photograph shrinks into the middle of three sample companies' cards (after Revolut).
   assert.equal(await p.locator('.kc3-scrub').count(),1,'a wide screen with motion gets the scrolling version');
   const end=await p.evaluate(()=>{const w=document.querySelector('.kc3');return w.getBoundingClientRect().top+scrollY+w.offsetHeight-innerHeight;});
   await p.evaluate(y=>scrollTo(0,y),end);await p.waitForTimeout(400);
   const shrunk=await p.evaluate(()=>{const st=document.querySelector('.kc3-stage'),kb=document.querySelector('.kc3-band .kb');
     return {e:+getComputedStyle(st).getPropertyValue('--e'),clip:getComputedStyle(kb).clipPath,rail:getComputedStyle(document.querySelector('.kb-rail')).visibility,
       sides:[...document.querySelectorAll('.kc3-side')].map(c=>+getComputedStyle(c).opacity)};});
   assert.ok(shrunk.e>.95,`the photo has shrunk by the end (${shrunk.e})`);assert.match(shrunk.clip,/^inset\(/);
   assert.equal(shrunk.rail,'hidden','the stage buttons leave with the notes, so they cannot be tabbed to');
   assert.deepEqual(shrunk.sides,[1,1],'both other cards are showing');
   assert.match(await p.locator('.kc3-mid').innerText(),/Russo Heating & Air[\s\S]*9\s+buyers fit, 4 of them strongly/);
   assert.match(await p.locator('.kc3-left').innerText(),/Larkspur Cooling Co\.[\s\S]*\$\d+K to \$\d+K/);
   assert.match(await p.locator('.kc3-right').innerText(),/Tidewell Mechanical[\s\S]*\$\d\.\d+M[\s\S]*cash at closing/);
   const boxes=await p.evaluate(()=>['.kc3-left','.kc3-mid','.kc3-right'].map(q=>document.querySelector(q)).map(e=>{const r=e.getBoundingClientRect();return [r.left,r.right];}));
   assert.ok(boxes[0][1]<=boxes[1][0]+1&&boxes[1][1]<=boxes[2][0]+1,'the three cards sit side by side without overlapping '+JSON.stringify(boxes));
   assert.match(await p.locator('.kc3-pin > .kf-sr').innerText(),/Larkspur Cooling Co\.[\s\S]*Russo Heating & Air[\s\S]*Tidewell Mechanical/,'the cards are said in words');
   // Back up, the photo is whole again and its stage buttons work.
   await p.evaluate(()=>document.querySelector('.kc3').scrollIntoView({block:'start'}));await p.evaluate(()=>scrollBy(0,-300));await p.waitForTimeout(400);
   assert.equal(await p.evaluate(()=>+getComputedStyle(document.querySelector('.kc3-stage')).getPropertyValue('--e')),0,'scrolled back, the photo is whole');
   await p.locator('.kb-rail button',{hasText:'Prepare'}).click();
   // The mission and the closing motto.
   assert.equal(await p.locator('#kh-mission').innerText(),'We make buying and selling a business as frictionless as possible.');
   assert.equal(await p.locator('.kh-end h2').innerText(),'Here to help you find your Kalling.');
   await p.context().close();}

  {// Reduced motion: nothing starts by itself, but Play still works.
   const p=await open({reducedMotion:'reduce'});await p.evaluate(()=>document.querySelector('.kf').scrollIntoView({block:'center'}));await p.mouse.move(5,5);
   assert.equal(await p.getByRole('button',{name:'Play the example sale'}).count(),1,'reduced motion starts paused');
   await p.waitForTimeout(7000);assert.equal(await stage(p),'Getting ready','reduced motion never moves by itself');
   assert.equal(await p.locator('.kw').getAttribute('class'),'kw','the offers belt and drifting cards stay still');
   assert.equal(await p.locator('.kb-notes li.on').count(),3,'with reduced motion the photo notes are all shown at once');
   assert.equal(await p.getByRole('button',{name:'Play the sale stages'}).count(),1,'with reduced motion the stages start paused');
   assert.equal(await p.locator('.kb-rail [aria-pressed="true"]').innerText(),'Value','and never move on by themselves');
   assert.equal(await p.locator('.kc3-static .kc3-row .kc3-card').count(),3,'with reduced motion the three cards sit in a row under the photo');
   await p.getByRole('button',{name:'Play the example sale'}).click();await p.waitForFunction(()=>document.querySelector('.kf-steps [aria-pressed="true"]').innerText!=='Getting ready',null,{timeout:9000});
   await p.context().close();}

  for(const [w,h] of [[320,640],[390,844],[768,1024]]){const p=await open({viewport:{width:w,height:h}});
   for(const s of ['.kf','.kw'])await p.evaluate(s=>document.querySelector(s).scrollIntoView({block:'center'}),s);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w,`no sideways scroll at ${w}px`);
   const out=await p.evaluate(()=>[...document.querySelectorAll('.kf-company,.kf-hub,.kf-outcomes li,.kf-status,.kw-offer,.kw-pill')].filter(e=>{const r=e.getBoundingClientRect(),box=e.closest('.kf,.kw-panel').getBoundingClientRect();return r.left<box.left-1||r.right>box.right+1;}).map(e=>e.className));
   assert.deepEqual(out,[],`every card stays inside its panel at ${w}px`);
   const small=await p.evaluate(()=>[...document.querySelectorAll('.kf-steps button,.kf-play')].filter(e=>e.getBoundingClientRect().height<44).length);
   assert.equal(small,0,`stage buttons are at least 44px tall at ${w}px`);
   // The opening photograph: notes and stage buttons stay inside it, never overlap, and are big enough to tap.
   await p.evaluate(()=>(()=>{const w=document.querySelector('.kc3');scrollTo(0,w.getBoundingClientRect().top+scrollY-120);})());
   await p.locator('.kb-rail button',{hasText:'Meet buyers'}).click();await p.waitForFunction(()=>document.querySelectorAll('.kb-notes li.on').length===3,null,{timeout:8000});
   const fit=await p.evaluate(()=>{const box=document.querySelector('.kb').getBoundingClientRect(),notes=document.querySelector('.kb-notes').getBoundingClientRect(),rail=document.querySelector('.kb-rail').getBoundingClientRect();
     const inside=r=>r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1;
     return {notes:inside(notes),rail:inside(rail),apart:notes.bottom<=rail.top,small:[...document.querySelectorAll('.kb-rail button')].filter(e=>e.getBoundingClientRect().height<44||e.getBoundingClientRect().width<44).length};});
   assert.deepEqual(fit,{notes:true,rail:true,apart:true,small:0},`the opening photograph fits together at ${w}px`);
   if(w<900){assert.equal(await p.locator('.kc3-static .kc3-card').count(),3,`phones get the cards in a row at ${w}px`);
     const row=await p.evaluate(()=>{const r=document.querySelector('.kc3-row');return {scrolls:r.scrollWidth>r.clientWidth,snap:getComputedStyle(r).scrollSnapType};});
     assert.ok(row.scrolls&&/x/.test(row.snap),`the cards swipe sideways inside their row at ${w}px`);}
   // The stage list keeps the same height whichever stage is shown, so the page does not jump.
   const heights=[];for(const n of ['Getting ready','Sold']){await p.getByRole('button',{name:n}).click();await p.waitForTimeout(200);heights.push(await p.evaluate(()=>document.querySelector('.kf').getBoundingClientRect().height));}
   assert.ok(Math.abs(heights[0]-heights[1])<2,`the flow keeps its height at ${w}px (${heights})`);
   await p.context().close();}

  // The home estimate card keeps its size while its sliders move (Karan, Dec 1: it jumped between one line and two).
  for(const [w,h] of [[1440,900],[390,844],[320,640]]){const p=await open({viewport:{width:w,height:h}});
   await p.evaluate(()=>document.querySelector('.kh-value-card').scrollIntoView({block:'center'}));await p.waitForTimeout(300);
   const look=()=>p.evaluate(()=>{const c=document.querySelector('.kh-value-card'),f=document.querySelector('.kh-value-card .ks-gauge strong');const r=c.getBoundingClientRect();
     return {h:Math.round(r.height),top:Math.round(r.top),lines:Math.round(f.getBoundingClientRect().height/parseFloat(getComputedStyle(f).lineHeight)),fits:[...f.children].every(x=>x.scrollWidth<=f.clientWidth+1),text:f.textContent};});
   const first=await look(),seen=[first];
   for(const k of [0,1,2]){const s=p.locator('.kh-value-card input[type=range]').nth(k);await s.focus();
     for(const key of ['Home','End','Home'])await s.press(key),seen.push(await look());
     for(let n=0;n<12;n++)await s.press('PageUp'),seen.push(await look());}
   const texts=new Set(seen.map(x=>x.text));assert.ok(texts.size>5,`the estimate changes as the sliders move at ${w}px`);
   for(const x of seen){assert.ok(Math.abs(x.h-first.h)<=1&&Math.abs(x.top-first.top)<=1,`the card stays put at ${w}px: ${x.text} is ${x.h}px tall at ${x.top}, first was ${first.h} at ${first.top}`);
     assert.ok(x.fits,`${x.text} fits the card at ${w}px`);}
   await p.context().close();}

  assert.deepEqual(errs,[]);console.log('showcase: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
