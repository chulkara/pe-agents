// The corner tools (Karan's Dec 28 IA): the free-valuation popup on the public pages and the
// Exit Engine concierge on /maximize. One corner per page: the valuation pill shows on / and
// /sell but not on /listings (Your buying power keeps that corner) or /maximize (the concierge
// keeps it); the concierge shows only on /maximize. Both open with dialog semantics, close on
// Escape with focus returned to their pill, and a session dismissal hides a pill. The concierge
// is fully scripted - a suggested question yields its canned answer, the contact step is a
// mailto draft to hello@kalling.co, and no network request leaves the page while it is used.
// No "--" in any tool text, no sideways scroll at 390px, and both work under reduced motion.
// Fictional site only.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
(async()=>{const b=await chromium.launch(),errs=[];
  try{
    for(const [name,opts] of [['1440',{viewport:{width:1440,height:900}}],['390',{...devices['iPhone 13']}]]){
      const ctx=await b.newContext(opts);
      await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
      const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));

      // The corner assignment: the valuation pill on / and /sell, neither pill where another
      // corner tool (or none) belongs.
      for(const [path,value,engine,power] of [['',1,0,0],['sell',1,0,0],['listings',0,0,1],['maximize',0,1,0]]){
        await p.goto(U+path);await p.waitForSelector('main');await p.waitForTimeout(200);
        assert.equal(await p.locator('.kc-pill-value').count(),value,`the valuation pill on /${path} at ${name}`);
        assert.equal(await p.locator('.kc-pill-engine').count(),engine,`the concierge pill on /${path} at ${name}`);
        assert.equal(await p.locator('.ks-power-pill').count(),power,`the buying-power pill on /${path} at ${name}`);
        assert.ok(await p.locator('.kc-pill,.ks-power-pill').count()<=1,`never two corner tools on /${path}`);
      }

      // The free-valuation popup on the home page: dialog semantics, the promise in plain words,
      // the sliders compute a range in code, and Escape hands focus back to the pill.
      await p.goto(U);const pill=p.locator('.kc-pill-value');await pill.waitFor();
      const pin=await p.evaluate(()=>{const r=document.querySelector('.kc-pill-value').getBoundingClientRect();return {right:innerWidth-r.right,bottom:innerHeight-r.bottom,position:getComputedStyle(document.querySelector('.kc-corner')).position};});
      assert.equal(pin.position,'fixed','the pill stays in the corner');
      assert.ok(pin.right>=8&&pin.right<=64&&pin.bottom>=8&&pin.bottom<=64,'pinned bottom right: '+JSON.stringify(pin));
      assert.equal(await pill.innerText(),'Free valuation');
      assert.equal(await p.locator('.kc-card').count(),0,'the popup starts closed');
      await pill.click();const card=p.locator('.kc-card');await card.waitFor();
      assert.equal(await card.getAttribute('role'),'dialog');
      assert.equal(await pill.getAttribute('aria-expanded'),'true');
      assert.match(await card.innerText(),/An estimate in about two minutes\. Nobody sees your numbers unless you ask for a review\./);
      const gauge=card.locator('.ks-gauge strong');
      const before=(await gauge.innerText()).replace(/\s+/g,' ');
      assert.match(before,/^\$[\d.]+M to \$[\d.]+M$/,'the sliders open with a computed range');
      await card.locator('input[type=range]').first().fill('9000000');
      const after=(await gauge.innerText()).replace(/\s+/g,' ');
      assert.notEqual(after,before,'the range moved with the slider');
      assert.match(await card.locator('a.ks-btn').getAttribute('href'),/\/value/,'the card hands over to the full valuation page');
      assert.ok(!(await card.innerText()).includes('--'),'plain dashes only in the popup');
      if(OUT)await p.screenshot({path:`${OUT}/corner-value-${name}.png`});
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' home with the popup open: no sideways scroll');
      await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('.kc-card'));
      assert.equal(await p.evaluate(()=>document.activeElement.classList.contains('kc-pill-value')),true,'Escape returns focus to the pill');
      // An outside click closes it too ((10,100) sits above the 390px bottom sheet).
      await pill.click();await card.waitFor();await p.mouse.click(10,100);
      await p.waitForFunction(()=>!document.querySelector('.kc-card'));
      // Dismissed for the session: the pill goes, stays gone on another public page, and a fresh
      // session brings it back.
      await p.locator('.kc-hide').click();await p.waitForFunction(()=>!document.querySelector('.kc-pill-value'));
      await p.goto(U+'sell');await p.waitForSelector('main');await p.waitForTimeout(200);
      assert.equal(await p.locator('.kc-pill-value').count(),0,'the dismissal holds for the session');
      assert.equal(await p.evaluate(()=>sessionStorage.getItem('kalling-corner-value-hidden')),'1');
      await p.evaluate(()=>sessionStorage.clear());await p.reload();await p.waitForSelector('.kc-pill-value');

      // The Exit Engine concierge on /maximize: the branded panel, the scripted answers, the
      // mailto contact step - and not one network request while it is used.
      await p.goto(U+'maximize');await p.waitForSelector('.km');
      const requests=[];p.on('request',r=>requests.push(r.url()));
      const engine=p.locator('.kc-pill-engine');
      assert.match(await engine.innerText(),/Exit Engine/);
      await engine.click();const panel=p.locator('.kc-panel');await panel.waitFor();
      assert.equal(await panel.getAttribute('role'),'dialog');
      assert.match(await panel.locator('.kc-panel-head').innerText(),/Exit Engine[\s\S]*Kalling guide/i);
      assert.equal(await panel.locator('.kc-panel-head .kc-mark svg').count(),1,'the North Star emblem heads the panel');
      assert.match(await panel.locator('.kc-opening').innerText(),/what raises a company’s value before a sale/);
      assert.deepEqual(await panel.locator('.kc-suggestion').allInnerTexts(),
        ['What would raise my company’s value the most?','What does the monthly improvement plan include?','How do I talk to a person?']);
      // A suggested question yields its scripted answer, ending in a next step.
      await panel.locator('.kc-suggestion').first().click();
      await panel.locator('.kc-turn').first().waitFor();
      assert.match(await panel.locator('.kc-a').first().innerText(),/Recurring revenue is the first thing a buyer prices/);
      assert.match(await panel.locator('.kc-a .kc-step').first().innerText(),/See the plans/);
      // The contact step is a mailto draft to the firm - nothing is collected or sent by the page.
      await panel.locator('.kc-suggestion').nth(2).click();
      await p.waitForFunction(()=>document.querySelectorAll('.kc-turn').length===2);
      const mail=panel.locator('.kc-a a.kc-step').last();
      assert.match(await mail.getAttribute('href'),/^mailto:hello@kalling\.co\?/,'the contact step is a mailto draft');
      // A typed question off the script gets the honest fallback with the contact step.
      await panel.locator('.kc-ask input').fill('Can you fix my furnace?');
      await panel.locator('.kc-send').click();
      await p.waitForFunction(()=>document.querySelectorAll('.kc-turn').length===3);
      assert.match(await panel.locator('.kc-a').last().innerText(),/This guide is scripted[\s\S]*Talk to a person/);
      assert.match(await panel.locator('.kc-foot').innerText(),/^Scripted guide - no AI, nothing you type leaves this page\.$/);
      assert.ok(!(await panel.innerText()).includes('--'),'plain dashes only in the panel');
      assert.deepEqual(requests.filter(u=>!u.startsWith(U)),[],'the concierge makes no network request at all');
      if(OUT)await p.screenshot({path:`${OUT}/corner-engine-${name}.png`});
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' maximize with the panel open: no sideways scroll');
      await H.assertType(p,'/maximize with the concierge open at '+name);
      await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('.kc-panel'));
      assert.equal(await p.evaluate(()=>document.activeElement.classList.contains('kc-pill-engine')),true,'Escape returns focus to the launcher');
      await ctx.close();
    }

    // Reduced motion: both tools appear in place and work the same.
    const rm=await b.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    await rm.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    const q=await rm.newPage();q.on('pageerror',e=>errs.push(e.message));
    await q.goto(U);await q.locator('.kc-pill-value').click();await q.locator('.kc-card').waitFor();
    assert.match(await q.locator('.kc-card').innerText(),/An estimate in about two minutes/);
    await q.keyboard.press('Escape');await q.waitForFunction(()=>!document.querySelector('.kc-card'));
    await q.goto(U+'maximize');await q.locator('.kc-pill-engine').click();await q.locator('.kc-panel').waitFor();
    await q.locator('.kc-suggestion').nth(1).click();
    assert.match(await q.locator('.kc-a').first().innerText(),/social posts drafted from your real jobs/);
    await q.keyboard.press('Escape');await q.waitForFunction(()=>!document.querySelector('.kc-panel'));
    await rm.close();

    assert.deepEqual(errs,[]);console.log('corner tools: passed at 1440px and 390px, and under reduced motion');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
