// Aurora motion (PR 5 of 5): everything moving is really behind the reduced-motion guard.
// With reduced motion: counted figures stand at their final computed value at once (no count-up
// mid-state), a sampled hero element's transform does not change over a 2-second window, the
// gradient layers render as static gradients, and there is no sideways scroll on a laptop or a
// phone. With motion allowed: the hero wash drifts, the mega-menu opens and closes, the counts
// settle at the exact computed figures, and the page scrolls to the end without console errors.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const BASE=process.env.BASE||'http://127.0.0.1:4173/';
const init=()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');};
(async()=>{const b=await chromium.launch(),errs=[];
  // 1. Reduced motion on a laptop.
  {const ctx=await b.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
   await ctx.addInitScript(init);const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
   await p.goto(BASE);await p.waitForSelector('.kh-title');
   // Counted figures are whole the moment their band is in view, and stay exactly the same after.
   await p.evaluate(()=>document.querySelector('.kw-chips').scrollIntoView({block:'center'}));
   const chips=await p.evaluate(()=>document.querySelector('.kw-chips').innerText);
   assert.match(chips,/Offers\s*[1-9]/,'the chips carry whole figures at once');
   await p.waitForTimeout(1500);
   assert.equal(await p.evaluate(()=>document.querySelector('.kw-chips').innerText),chips,'no count-up mid-state under reduced motion');
   // No GSAP-driven transform or opacity changes on a sampled hero element over a 2s window.
   await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(100);
   const sample=()=>p.evaluate(()=>{const e=document.querySelector('.kh-title');const c=getComputedStyle(e);return c.transform+'|'+c.opacity;});
   const t0=await sample();
   for(let i=0;i<8;i++){await p.waitForTimeout(250);assert.equal(await sample(),t0,'the hero holds still under reduced motion');}
   // The gradient wash renders as a static gradient.
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.kh-drift .kd-a')).animationName),'none','the hero wash stands still');
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),1440,'no sideways scroll at 1440');
   // The valuation numbers band shows the pinned computed figures immediately.
   await p.goto(BASE+'value');await p.waitForSelector('.kv-numbers');
   await p.evaluate(()=>document.querySelector('.kv-numbers').scrollIntoView({block:'center'}));
   assert.match(await p.evaluate(()=>document.querySelector('.kv-numbers').innerText),/\$1\.15M to \$1\.52M/,'the band shows its final computed figures at once');
   await ctx.close();}
  // 2. Reduced motion on a phone: still no sideways scroll.
  {const ctx=await b.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
   await ctx.addInitScript(init);const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
   await p.goto(BASE);await p.waitForSelector('.kh-title');
   await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await p.waitForTimeout(300);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,'no sideways scroll at 390');
   await ctx.close();}
  // 3. Motion allowed.
  {const ctx=await b.newContext({viewport:{width:1440,height:900}});
   await ctx.addInitScript(init);const p=await ctx.newPage();
   p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
   await p.goto(BASE);await p.waitForSelector('.kh-title');
   assert.notEqual(await p.evaluate(()=>getComputedStyle(document.querySelector('.kh-drift .kd-a')).animationName),'none','the hero wash drifts when motion is allowed');
   // The mega-menu still opens and closes.
   await p.getByRole('button',{name:'Owners'}).click();
   await p.waitForSelector('.ks-navpanel:visible');
   assert.match(await p.locator('.ks-navpanel:visible').innerText(),/Sell your business/);
   await p.keyboard.press('Escape');
   await p.waitForFunction(()=>[...document.querySelectorAll('.ks-navpanel')].every(e=>e.hidden),null,{timeout:3000});
   // The whole page scrolls to the end, and the chip counts settle at whole figures.
   const H=await p.evaluate(()=>document.documentElement.scrollHeight);
   for(let y=0;y<H;y+=500){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(60);}
   await p.evaluate(()=>document.querySelector('.kw-chips').scrollIntoView({block:'center'}));
   await p.waitForTimeout(1600);
   const settled=await p.evaluate(()=>document.querySelector('.kw-chips').innerText);
   assert.match(settled,/Offers\s*[1-9]/,'the counts end at whole figures');
   await p.waitForTimeout(300);
   assert.equal(await p.evaluate(()=>document.querySelector('.kw-chips').innerText),settled,'the counts have settled');
   // The valuation band counts up to the exact computed string.
   await p.goto(BASE+'value');await p.waitForSelector('.kv-numbers');
   await p.evaluate(()=>document.querySelector('.kv-numbers').scrollIntoView({block:'center'}));
   await p.waitForFunction(()=>document.querySelector('.kv-numbers').innerText.includes('$1.15M to $1.52M'),null,{timeout:5000});
   await ctx.close();}
  assert.deepEqual(errs,[]);console.log('motion: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
