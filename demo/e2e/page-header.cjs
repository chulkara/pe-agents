// The shared subpage header (aurora subpage template, Karan Dec 29, after Harvey's platform page), checked
// on one owners page (/sell), one buyers page (/buy) and the marketplace (/listings): a small-caps overline
// above the title, the very large title on the left, the description with exactly one button in the right
// column at 1440px, a single stacked column at 390px with no sideways scroll, and plain dashes only.
// Fictional site only.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
const pages=[
  {path:'sell',overline:'FOR OWNERS',title:'Selling your HVAC company'},
  {path:'buy',overline:'FOR BUYERS',title:'Buying an HVAC company'},
  {path:'listings',overline:'THE MARKETPLACE',title:'HVAC companies for sale'},
];
(async()=>{const b=await chromium.launch(),errs=[];
  try{
    // 1440px: overline above, title left, description and one button right, roughly on one line.
    const ctx=await b.newContext({viewport:{width:1440,height:900}});
    await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    for(const pg of pages){
      await p.goto(U+pg.path);const head=p.locator('.k-pagehead');await head.waitFor();
      assert.equal(await head.count(),1,'one shared header on /'+pg.path);
      // The overline names the page area in small caps (innerText comes back uppercase), above the title.
      assert.equal(await head.locator('.k-pagehead-overline').innerText(),pg.overline,'/'+pg.path+' overline');
      assert.equal(await head.locator('h1').innerText(),pg.title,'/'+pg.path+' title');
      const r=await p.evaluate(()=>{const g=s=>document.querySelector(s).getBoundingClientRect();
        return {over:g('.k-pagehead-overline'),title:g('.k-pagehead-title'),side:g('.k-pagehead-side'),
          buttons:document.querySelectorAll('.k-pagehead-side .ks-btn').length,
          lede:document.querySelector('.k-pagehead-lede').innerText};});
      assert.ok(r.over.bottom<=r.title.top+1,'/'+pg.path+': the overline sits above the title');
      assert.ok(r.title.left<r.side.left&&r.title.right<=r.side.left+1,'/'+pg.path+': the title is left of the description column');
      assert.ok(r.side.top<r.title.bottom&&r.side.bottom>r.title.top,'/'+pg.path+': the description column sits beside the title, not stacked');
      assert.ok(r.lede.length>20,'/'+pg.path+': the description says something');
      assert.equal(r.buttons,1,'/'+pg.path+': exactly one button in the right column');
      const text=await head.innerText();
      assert.ok(!text.includes('--'),'/'+pg.path+': plain dashes only in the header');
      if(OUT)await head.screenshot({path:`${OUT}/page-header-${pg.path}-1440.png`});
    }
    await ctx.close();
    // 390px: the header stacks (description below the title) and nothing scrolls sideways.
    const m=await b.newContext({...devices['iPhone 13']});
    await m.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    const q=await m.newPage();q.on('pageerror',e=>errs.push(e.message));
    for(const pg of pages){
      await q.goto(U+pg.path);await q.locator('.k-pagehead').waitFor();
      const r=await q.evaluate(()=>{const g=s=>document.querySelector(s).getBoundingClientRect();
        return {title:g('.k-pagehead-title'),side:g('.k-pagehead-side'),sw:document.documentElement.scrollWidth};});
      assert.ok(r.side.top>=r.title.bottom-1,'/'+pg.path+': the description stacks under the title at 390px');
      assert.equal(r.sw,390,'/'+pg.path+': no sideways scroll at 390px');
      if(OUT)await q.locator('.k-pagehead').screenshot({path:`${OUT}/page-header-${pg.path}-390.png`});
    }
    await m.close();
    assert.deepEqual(errs,[]);console.log('page header: passed on /sell, /buy and /listings at 1440px and 390px');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
