// "Your plan" for buyers (Dec 8, after Zillow's Plan tab): a new buyer sees one next step; signing a listing's
// confidentiality agreement moves the plan on; the next step's button goes where the work is. 1440px and 390px.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
(async()=>{const b=await chromium.launch(),errs=[];
  try{for(const [name,opts] of [['1440',{viewport:{width:1440,height:900}}],['390',{...devices['iPhone 13']}]]){
    const ctx=await b.newContext(opts);await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await p.goto(U+'account');await p.fill('input[name=email]','wren@halloway.test');await p.getByRole('button',{name:'Continue'}).click();
    await p.fill('input[name=name]','Wren Halloway');await p.selectOption('select[name=funds]','$500K to $1M');await p.fill('input[name=maxPrice]','3,000,000');
    await p.check('input[value="SBA 7(a) loan"]');await p.check('input[value="Central Jersey"]');await p.selectOption('select[name=timeline]','Ready now');
    await p.fill('textarea[name=experience]','Twelve years as a service manager at a fictional NJ heating and cooling contractor.');
    await p.getByRole('button',{name:'Save profile'}).click();
    const plan=p.locator('.ks-plan');await plan.waitFor();
    // Saving the profile also seeds the box from its regions and budget (the saved-search
    // feed goes live at once), so two steps complete together.
    assert.match(await plan.locator('.ks-plan-head').innerText(),/Your plan\s+2 of 7 done/);
    assert.equal(await plan.locator('li.next').count(),1);
    assert.match(await plan.locator('li.next').innerText(),/^Show how you’d pay\s*Next\s+Upload proof of funds/);
    assert.deepEqual(await plan.locator('li strong').allInnerTexts(),['Create your buyer profile','Show how you’d pay','Save what you’re looking for','Request a company','Get approved','Make an offer','Close with your advisor']);
    // The next step's button goes to the financing panel on this page.
    await plan.getByRole('link',{name:'Add financing evidence'}).click();
    await p.waitForFunction(()=>{const r=document.getElementById('buyer-verification')?.getBoundingClientRect();return r&&r.top<innerHeight&&r.bottom>0;});
    if(OUT)await plan.screenshot({path:`${OUT}/plan-${name}.png`});
    // Sign a listing's confidentiality agreement: Request a company is done; Get approved waits on the advisor.
    await p.goto(U+'listings');await p.locator('.ks-plate:not(.sold)').first().click();
    await p.getByRole('button',{name:'Review and sign the NDA'}).click();await p.check('.ks-nda input[type=checkbox]');await p.fill('.ks-nda input:not([type=checkbox])','Wren Halloway');
    await p.getByRole('button',{name:'Sign and request access'}).click();await p.waitForSelector('text=Request received');
    await p.goto(U+'account');await plan.waitFor();
    assert.match(await plan.locator('.ks-plan-head').innerText(),/3 of 7 done/);
    assert.match(await plan.locator('li',{hasText:'Request a company'}).innerText(),/Done/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' no sideways scroll');
    await H.assertType(p,'/account with the plan at '+name);assert.ok(!(await plan.innerText()).includes('--'));
    await ctx.close();}
    assert.deepEqual(errs,[]);console.log('buyer plan: passed at 1440px and 390px');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
