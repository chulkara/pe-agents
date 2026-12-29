// The footer reaches the press page: the description to copy, the press kit as one ZIP download and a contact card, with no
// logo, colour or type sections on the page (Dec 8; reworked Dec 10). 1440px and 390px, no sideways scroll. Fictional site only.
const {chromium,devices}=require('playwright');const fs=require('node:fs');const {unzipSync}=require('fflate');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.env.SHOTS||'';
(async()=>{const b=await chromium.launch(),errs=[];
  try{for(const [name,opts] of [['1440',{viewport:{width:1440,height:900}}],['390',{...devices['iPhone 13']}]]){
    const ctx=await b.newContext(opts);await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await p.goto(U);await p.waitForSelector('footer');
    const company=p.locator('footer .ks-footer-grid > div',{hasText:'Resources'});
    assert.deepEqual(await company.locator('a').allInnerTexts(),['Guides and tools','License check','Customers','Press']);
    await company.getByText('Press',{exact:true}).click();await p.waitForSelector('.ks-press');
    assert.equal(await p.title(),'Press | Kalling');
    const body=await p.innerText('.ks-press');
    assert.deepEqual(await p.locator('.ks-press-body h2').allInnerTexts(),['About Kalling','Press kit','Contact']);
    for(const t of ['Type','Colours','#39449D','Clash Grotesk','Overused Grotesk','We answer within one business day'])assert.ok(!body.includes(t),'not on the page: '+t);
    assert.equal(await p.locator('.ks-press-logos, .ks-press-files, .ks-press-colours, .ks-press-fonts').count(),0);
    // The contact card: the address as a mail link, with a copy button.
    const card=p.locator('.ks-press-card');assert.equal(await card.locator('a').innerText(),'arylamgt@gmail.com');
    assert.equal(await card.locator('a').getAttribute('href'),'mailto:arylamgt@gmail.com');assert.equal(await card.getByRole('button',{name:'Copy the press email address'}).count(),1);
    // Centred on wide screens (Karan, Dec 10); full width on a phone.
    const box=await card.boundingBox(),sec=await p.locator('section[aria-labelledby=press-contact]').boundingBox();
    if(name==='1440')assert.ok(Math.abs((box.x-sec.x)-(sec.x+sec.width-box.x-box.width))<=2,'the contact card is centred');
    else assert.ok(Math.abs(box.width-sec.width)<=2,'the card fills the width on a phone');
    // The kit downloads as one ZIP with the guide and four logos.
    const [dl]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Download the press kit'}).click()]);
    assert.equal(dl.suggestedFilename(),'kalling-press-kit.zip');
    const files=Object.keys(unzipSync(new Uint8Array(fs.readFileSync(await dl.path())))).sort();
    assert.deepEqual(files,['Kalling press kit.txt','logo/kalling-logo-black.svg','logo/kalling-logo-porcelain.svg','logo/kalling-mark-black.svg','logo/kalling-mark-porcelain.svg']);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' no sideways scroll');
    assert.ok(!body.includes('--'));await H.assertType(p,'/press at '+name);
    if(OUT)await p.screenshot({path:`${OUT}/press-${name}.png`,fullPage:true});
    await ctx.close();}
    assert.deepEqual(errs,[]);console.log('press: passed at 1440px and 390px');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
