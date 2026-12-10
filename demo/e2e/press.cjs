// The footer reaches the press and brand kit; the page offers the description, logo files, colours and type, at 1440px
// and 390px with no sideways scroll, and passes the four-font rules (Dec 8, after Plasma's footer). Fictional site only.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
(async()=>{const b=await chromium.launch(),errs=[];
  try{for(const [name,opts] of [['1440',{viewport:{width:1440,height:900}}],['390',{...devices['iPhone 13']}]]){
    const ctx=await b.newContext(opts);await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await p.goto(U);await p.waitForSelector('footer');
    const company=p.locator('footer .ks-footer-grid > div',{hasText:'Company'});
    assert.deepEqual(await company.locator('a').allInnerTexts(),['Resources','Press and brand kit']);
    await company.getByText('Press and brand kit').click();await p.waitForSelector('.ks-press');
    assert.equal(await p.title(),'Press and brand kit | Kalling');
    const body=await p.innerText('.ks-press');
    for(const t of ['About Kalling','Logo','Colours','Type','Press questions','#39449D','Overused Grotesk','Write to arylamgt@gmail.com.'])assert.ok(body.includes(t),t);
    assert.equal(await p.locator('#press-contact ~ p a, section[aria-labelledby=press-contact] a').first().getAttribute('href'),'mailto:arylamgt@gmail.com');
    const files=p.locator('.ks-press-files a');assert.equal(await files.count(),4);
    for(const a of await files.all()){assert.match(await a.getAttribute('href'),/^data:image\/svg\+xml/);assert.match(await a.getAttribute('download'),/^kalling-(logo|mark)-(black|porcelain)\.svg$/);}
    const [dl]=await Promise.all([p.waitForEvent('download'),files.first().click()]);assert.equal(dl.suggestedFilename(),'kalling-logo-black.svg');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' no sideways scroll');
    assert.ok(!body.includes('--'));await H.assertType(p,'/press at '+name);
    if(OUT)await p.screenshot({path:`${OUT}/press-${name}.png`,fullPage:true});
    await ctx.close();}
    assert.deepEqual(errs,[]);console.log('press and brand kit: passed at 1440px and 390px');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
