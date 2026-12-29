// Maximize your valuation (/maximize) and the buyer Plans page (/plans), aurora PR 2 (Dec 29, from the
// approved canvas). Both pages at 1440px and 390px with no sideways scroll, the Owners and Buyers menus
// and footer columns carry the new links, the quick estimate computes a range when a slider moves, no
// prices are shown (every tier's action is an email), and no "--" anywhere. Fictional site only.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
(async()=>{const b=await chromium.launch(),errs=[];
  try{
    const p=await b.newPage({viewport:{width:1440,height:900}});p.on('pageerror',e=>errs.push(e.message));

    // The Owners menu lists the page, and its entry opens /maximize.
    await p.goto(U);await p.getByRole('button',{name:'Owners'}).click();
    assert.match(await p.locator('.ks-navpanel:visible').innerText(),/Sell your business[\s\S]*Maximize your valuation[\s\S]*Free valuation/,'the Owners menu carries Maximize your valuation after Sell your business');
    await p.locator('.ks-navpanel:visible a',{hasText:'Maximize your valuation'}).click();await p.waitForSelector('.km');
    assert.match(p.url(),/\/maximize$/);
    assert.equal(await p.title(),'Maximize your HVAC company\u2019s value | Kalling');
    assert.equal(await p.locator('h1').innerText(),'Raise what it\u2019s worth before you sell');

    // The Buyers menu lists Plans.
    await p.getByRole('button',{name:'Buyers',exact:true}).click();
    assert.match(await p.locator('.ks-navpanel:visible').innerText(),/The marketplace[\s\S]*Plans/,'the Buyers menu carries Plans');
    await p.keyboard.press('Escape');

    // The header: headline, the one-line sub, the action, then the media block, then the five features in order.
    assert.match(await p.locator('.km-head').innerText(),/recurring revenue, visibility and clean operations/);
    assert.equal(await p.locator('.km-media .km-media-photo').count(),1,'the media block follows the header');
    assert.deepEqual(await p.locator('.km-feature h2').allInnerTexts(),
      ['Your work, posted without you','The office runs itself','Found where buyers search','Look like the company you are','A website that wins the neighborhood']);
    assert.equal(await p.locator('.km-reco-card .km-reco-row').count(),3,'the recommendations card lists three actions');

    // A recommended action scrolls to the plans, where the contact actions live.
    await p.locator('.km-reco-row').first().click();
    await p.waitForFunction(()=>{const r=document.getElementById('km-plans')?.getBoundingClientRect();return r&&r.top>=-80&&r.top<innerHeight;},null,{timeout:5000});

    // The meadow valuation card reuses the quick estimate: moving a slider computes a new range in code.
    const gauge=p.locator('.km-quick .ks-gauge strong');
    const before=await gauge.innerText().then(t=>t.replace(/\s+/g,' '));
    assert.match(before,/^\$[\d.]+M to \$[\d.]+M$/,'the quick estimate opens with a computed range');
    assert.match(await p.locator('.km-meadow').innerText(),/Nobody sees your numbers unless you ask for a review\./);
    await p.locator('.km-quick input[type=range]').first().fill('8000000');
    const after=await gauge.innerText().then(t=>t.replace(/\s+/g,' '));
    assert.match(after,/^\$[\d.]+M to \$[\d.]+M$/,'the gauge still shows a range');
    assert.notEqual(after,before,'the range moved with the slider');

    // Tiers: Individual, Pro and Ultra, no dollar prices, every action an email to a person.
    assert.deepEqual(await p.locator('.km-tier h3').allInnerTexts(),['Individual','Pro','Ultra']);
    assert.ok(!(await p.locator('.km-tiers').innerText()).match(/\$\d|\bper month\b|\/mo/i),'no invented prices on the tiers');
    for(const a of await p.locator('.km-tier a.ks-btn').all()){
      assert.equal(await a.innerText(),'Get in touch');assert.equal(await a.getAttribute('href'),'mailto:hello@kalling.co');
    }
    assert.match(await p.locator('.km-next').innerText(),/a person replies with what fits your company/,'the page says what happens next');

    // The footer columns on both sides carry the new pages.
    assert.deepEqual(await p.locator('footer h2:text-is("Owners") ~ a').allInnerTexts(),['Sell your business','Maximize your valuation','Guide to selling in NJ and NY','Free valuation','Owner portal']);
    assert.deepEqual(await p.locator('footer h2:text-is("Buyers") ~ a').allInnerTexts(),['Buy an HVAC business','The marketplace','Plans','Buyer account']);

    // Plans: two cards, Free browses teasers, Plus is the whole marketplace plus requesting, no invented prices.
    await p.locator('footer').getByRole('link',{name:'Plans'}).click();await p.waitForSelector('.kpl');
    assert.match(p.url(),/\/plans$/);
    assert.equal(await p.title(),'Buyer plans: Free and Plus | Kalling');
    assert.equal(await p.locator('h1').innerText(),'Free to look. Plus to go deep.');
    assert.equal(await p.locator('.kpl-card').count(),2);
    const free=await p.locator('.kpl-card').first().innerText(),plus=await p.locator('.kpl-card-plus').innerText();
    assert.match(free,/Browse teaser listings/);assert.match(plus,/The whole marketplace[\s\S]*Request information on any listing/);
    assert.ok(!plus.match(/\$\d/),'Plus shows no invented price');
    assert.ok(!free.replace('$0','').match(/\$\d/),'Free shows no price but $0');
    for(const a of await p.locator('.kpl-foot a.ks-btn').all()){
      assert.equal(await a.innerText(),'Get in touch');assert.equal(await a.getAttribute('href'),'mailto:hello@kalling.co');
    }
    assert.equal(await p.locator('.kpl-foot a.ks-link').getAttribute('href'),'/listings','Free links to the teaser listings');
    assert.match(plus,/a person replies with the price and sets you up/,'the page says what happens next');
    assert.match(await p.locator('.kpl-sell').innerText(),/One fee\.\s*8%\s*at closing\./,'the sellers note quotes the firm fee');

    // Both pages at 1440px and 390px: no sideways scroll, no "--", the aurora type rules hold.
    for(const [name,opts] of [['1440',{viewport:{width:1440,height:900}}],['390',{...devices['iPhone 13']}]]){
      const ctx=await b.newContext(opts);const q=await ctx.newPage();q.on('pageerror',e=>errs.push(e.message));
      for(const path of ['maximize','plans']){
        await q.goto(U+path);await q.waitForSelector(path==='maximize'?'.km':'.kpl');await q.waitForTimeout(400);
        assert.equal(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`/${path} at ${name}: no sideways scroll`);
        assert.ok(!(await q.innerText('body')).includes('--'),`/${path} at ${name}: plain dashes only`);
        await H.assertType(q,'/'+path+' at '+name);
        if(OUT)await q.screenshot({path:`${OUT}/${path}-${name}.png`,fullPage:true});
      }
      await ctx.close();
    }
    assert.deepEqual(errs,[]);console.log('maximize and plans: passed at 1440px and 390px');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
