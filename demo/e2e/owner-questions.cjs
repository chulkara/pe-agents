// Plain answers to owners' questions (Dec 8, after The Advisory IB): who we are, who we work with, the fee from the
// firm default, how buyers are found, and timing as steps rather than an average. Home page and selling guide, 1440px and 390px.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
(async()=>{const b=await chromium.launch(),errs=[];
  try{for(const [name,opts] of [['1440',{viewport:{width:1440,height:900}}],['390',{...devices['iPhone 13']}]]){
    const ctx=await b.newContext(opts);await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    for(const page of ['#/','#/sell']){
      await p.goto(U+page);const faq=p.locator('.ks-acc-faq');await faq.waitFor();
      assert.deepEqual(await faq.locator('summary').allInnerTexts(),['Who is Kalling?','Who do you work with?','What does it cost?','How do you find buyers?','Will my employees or customers find out?','I hold the master HVACR license. Can I still sell?','How long does a sale take?','What if I’m not ready yet?','Who buys HVAC companies?']);
      const open=async q=>{const d=faq.locator('details',{hasText:q});await d.locator('summary').click();return d.locator('.ks-acc-body').innerText();};
      assert.match(await open('What does it cost?'),/^You pay only if your company sells\. Our standard success fee is 8% of the sale, paid at closing\./);
      assert.match(await open('Who do you work with?'),/New Jersey and New York, usually with \$1 million to \$5 million in yearly revenue/);
      const timing=await open('How long does a sale take?');
      assert.match(timing,/won’t quote an average until we have closed enough sales to count/);assert.doesNotMatch(timing,/months|\d/,'no average or number of months');
      assert.equal(await faq.locator('details',{hasText:'How long does a sale take?'}).locator('p').count(),3);
      assert.ok(!(await p.innerText('body')).includes('--'));
      assert.doesNotMatch(await p.innerText('body'),/six to nine months/i);
      assert.deepEqual(await p.locator('footer h2:text-is("Owners") + a, footer h2:text-is("Owners") ~ a').allInnerTexts(),['Sell your business','Maximize your valuation','Guide to selling in NJ and NY','Free valuation','Owner portal'],'the footer keeps the Free valuation link');
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,page+' '+name+' no sideways scroll');
      await H.assertType(p,page+' questions at '+name);
      if(OUT&&page==='#/sell')await faq.screenshot({path:`${OUT}/owner-questions-${name}.png`});
    }
    await ctx.close();}
    assert.deepEqual(errs,[]);console.log('owner questions: passed on the home page and selling guide at 1440px and 390px');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
