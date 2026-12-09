// Track your company's value (Dec 8, after Zillow's Zestimate). A returning owner finds last quarter's numbers filled
// in, updates them, saves, and sees how the value moved; a home-page link still wins; forgetting clears the browser.
// At 1440px and 390px with no sideways scroll. Fictional figures only; nothing leaves the browser.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
const earlier=[{at:'2026-09-08T15:00:00.000Z',low:1000000,mid:1150000,high:1300000,answers:{revenue:1800000,ownerPay:140000,netProfit:190000,licenseHolder:'owner-and-employee'}}];
(async()=>{const b=await chromium.launch(),errs=[];
  try{for(const [name,opts] of [['1440',{viewport:{width:1440,height:900}}],['390',{...devices['iPhone 13']}]]){
    const ctx=await b.newContext(opts);
    await ctx.addInitScript(h=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');if(!sessionStorage.getItem('seeded')){localStorage.setItem('kalling-value-history-v1',h);sessionStorage.setItem('seeded','1');}},JSON.stringify(earlier));
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    const field=l=>p.locator('.ks-field',{hasText:l}).locator('input,select').first();
    // 1. Welcome back: last quarter's own answers are filled in and the estimate shows at once.
    await p.goto(U+'#/value');await p.waitForSelector('.ks-value-form');
    assert.match(await p.locator('.ks-page-head').innerText(),/Welcome back\. Your numbers from September 2026 are filled in\./);
    assert.equal(await field('Revenue last year').inputValue(),'1,800,000');assert.equal(await field('Who holds the master HVACR license').inputValue(),'owner-and-employee');
    assert.equal(await field('Field technicians, not counting you').inputValue(),'','questions they never answered stay blank');
    const track=p.locator('.ks-track');await track.waitFor();
    assert.match(await track.innerText(),/Sep 8, 2026\s+\$1M to \$1\.3M/);
    // 2. Profit went up; save, and see the change.
    await field('Pre-tax profit').fill('260,000');await p.waitForTimeout(150);
    const range=(await p.locator('.ks-value-result .ks-gauge strong').innerText()).trim();
    await track.getByRole('button',{name:'Save this estimate'}).click();
    assert.match(await track.innerText(),/^Track your value\s+Up \$[\d.]+[KM] since September 2026\.\s+Saved\. Come back next quarter/);
    assert.equal(await track.locator('.ks-track-list li').count(),2);assert.match(await track.locator('.ks-track-list li').first().innerText(),new RegExp(range.replace(/\$/g,'\\$')));
    assert.equal(await track.getByRole('button',{name:/Save/}).count(),0,'nothing new to save');
    if(OUT)await track.screenshot({path:`${OUT}/track-${name}.png`});
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' no sideways scroll');
    // 3. A home-page link still wins over the saved answers.
    await p.goto(U+'#/value?service=70');await p.waitForSelector('.ks-value-form');
    assert.match(await p.locator('.ks-page-head').innerText(),/Your answers from the home page are filled in/);
    assert.equal(await field('Revenue last year').inputValue(),'');
    // 4. Forget clears this browser.
    await p.goto(U+'#/value');await p.reload();await p.waitForSelector('.ks-track');
    await p.locator('.ks-track').getByRole('button',{name:'Forget my saved estimates'}).click();
    assert.equal(await p.evaluate(()=>localStorage.getItem('kalling-value-history-v1')),null);
    assert.equal(await p.locator('.ks-track-list').count(),0);
    await H.assertType(p,'#/value with tracking at '+name);assert.ok(!(await p.innerText('body')).includes('--'));
    await ctx.close();}
    assert.deepEqual(errs,[]);console.log('track your value: passed at 1440px and 390px');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
