// License check (Dec 14): reached from the sellers menu and Resources; the questions follow the state chosen; the plan
// changes with the answers, cites the guide's sources and copies as text. 1440px and 390px, no sideways scroll.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
(async()=>{const b=await chromium.launch(),errs=[];
  try{for(const [name,opts] of [['1440',{viewport:{width:1440,height:900}}],['390',{...devices['iPhone 13']}]]){
    const ctx=await b.newContext({...opts,permissions:['clipboard-read','clipboard-write']});await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    if(name==='1440'){await p.goto(U);await p.getByRole('button',{name:'For sellers'}).click();await p.locator('.ks-navpanel:visible a',{hasText:'License check'}).click();}
    else{await p.goto(U+'resources');await p.locator('.ks-resources a',{hasText:'License check'}).first().click();}
    await p.waitForURL(/\/license-check$/);assert.equal(await p.title(),'Who holds the license after you sell? | Kalling');
    const plan=p.locator('.ks-lc-plan');assert.match(await plan.innerText(),/Answer the questions and your plan appears here\./);
    // New Jersey only: three more questions appear, and the plan waits for them.
    await p.getByLabel('New Jersey',{exact:true}).check();
    assert.deepEqual(await p.locator('.ks-lc-q legend').allInnerTexts(),['Where does your company work?','Who is your company’s bona fide representative today?','Does anyone else at the company hold a New Jersey master HVACR license?','After the sale, would you stay on for a while?']);
    assert.match(await plan.innerText(),/Still to answer: who your bona fide representative is, whether anyone else holds a master license, whether you would stay on after the sale\./);
    await p.locator('input[name=holder][value=me]').check();await p.locator('input[name=other][value=no]').check();await p.locator('input[name=stay][value=no]').check();
    let text=await plan.innerText();
    assert.match(text,/Your New Jersey license/);assert.match(text,/Today that is you/);assert.match(text,/one of these has to be in place on the closing day/);
    assert.equal(await plan.locator('.ks-lc-line-option').count(),2);assert.equal(await plan.locator('.ks-lc-line-warning').count(),1);
    assert.match(await plan.locator('.ks-lc-line-warning').innerText(),/60 days/);
    assert.deepEqual(await plan.locator('.ks-lc-sources li').allInnerTexts(),['NJ Division of Consumer Affairs: HVACR rule proposal citing N.J.S.A. 45:16A-2','N.J.S.A. 45:16A-2, definitions (Justia)','N.J.A.C. 13:32A-5.2, bona fide representative reporting (Cornell LII)']);
    assert.equal(await plan.locator('.ks-lc-sources a').first().getAttribute('href'),'https://njconsumeraffairs.gov/Proposals/Pages/HVACR-06172019-proposal.aspx');
    // Staying on adds the third option and drops the warning.
    await p.locator('input[name=stay][value=yes]').check();
    assert.equal(await plan.locator('.ks-lc-line-option').count(),3);assert.equal(await plan.locator('.ks-lc-line-warning').count(),0);
    // Both states: the New York question appears; Buffalo cites the Department of State.
    await p.getByLabel('Both',{exact:true}).check();assert.match(await plan.innerText(),/Still to answer: where in new york you work\./);
    await p.getByLabel('Buffalo').check();text=await plan.innerText();assert.match(text,/Your New York licenses[\s\S]*The City of Buffalo licenses home-improvement contractors too\./);
    // On a phone, a button under the questions jumps to the plan; on a wide screen the plan sits beside them.
    assert.equal(await p.getByRole('link',{name:'See your plan'}).isVisible(),name==='390');
    if(name==='390'){await p.getByRole('link',{name:'See your plan'}).click();await p.waitForTimeout(700);assert.ok(await p.evaluate(()=>{const r=document.getElementById('lc-plan-h').getBoundingClientRect();return r.top>=0&&r.top<innerHeight/2;}),'the plan heading is in view');}
    // Copy: the plan as text with the sources spelled out.
    await p.getByRole('button',{name:'Copy this plan'}).click();await p.getByRole('button',{name:'Copied'}).waitFor();
    const clip=await p.evaluate(()=>navigator.clipboard.readText());
    assert.match(clip,/^License plan from Kalling’s license check\n/);assert.match(clip,/\nSources\n1\. NJ Division of Consumer Affairs/);assert.match(clip,/dos\.ny\.gov/);
    const body=await p.innerText('body');assert.ok(!body.includes('--'));
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' no sideways scroll');
    await H.assertType(p,'license check at '+name);
    if(OUT){await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:`${OUT}/license-check-${name}.png`,fullPage:true});}
    await ctx.close();}
    assert.deepEqual(errs,[]);console.log('license check: passed at 1440px and 390px');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
