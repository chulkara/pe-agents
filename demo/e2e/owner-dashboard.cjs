// The owner dashboard (Dec 15), built for older owners on phones and computers alike.
// Checks: one next step on Home; five pages in a plain menu (top on a computer, bottom on a phone);
// every page fits without sideways scroll; nothing smaller than 15px; every button at least 48px tall;
// the text size buttons enlarge everything and still fit at the largest size; the sample keeps nothing in the browser.
const {chromium}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const BASE=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2];
const pages=[['Home','home'],['Your business','business'],['Documents','documents'],['Buyers and offers','buyers'],['Messages','messages']];
const short={'Your business':'Business','Buyers and offers':'Buyers'};

// Visible text and controls in the owner's view, measured as drawn (font size times the page zoom).
async function measure(p){return p.evaluate(()=>{
  const shown=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>1&&r.height>1&&c.visibility!=='hidden'&&!e.closest('details:not([open]) > :not(summary)')&&!e.closest('.sr-only,.visually-hidden');};
  const zoomOf=e=>{let z=1;for(let n=e;n;n=n.parentElement){const v=parseFloat(getComputedStyle(n).zoom||'1');if(v&&v!==1)z*=v;}return z;};
  const small=[],tiny=[];
  for(const e of document.querySelectorAll('.pp-head *, .pp-menu *, .pp-body *')){
    if(!shown(e))continue;const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!own)continue;
    const px=parseFloat(getComputedStyle(e).fontSize)*zoomOf(e);if(px<15-0.01)small.push((e.className||e.tagName)+' '+px.toFixed(1)+'px: '+e.textContent.trim().slice(0,30));}
  for(const e of document.querySelectorAll('.pp button, .pp .btn, .pp summary')){
    if(!shown(e))continue;const h=e.getBoundingClientRect().height;if(h<48-0.5)tiny.push((e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,30)+' '+h.toFixed(0)+'px');}
  return {small,tiny,wide:document.documentElement.scrollWidth>innerWidth};});}

async function walk(p,where){
  for(const [name,id] of pages){
    await H.ownerPage(p,name);
    assert.equal(await p.locator('.pp-body').getAttribute('data-page'),id,where+': '+name+' opens its page');
    assert.equal(await p.locator('.pp-body h1').count(),1,where+': '+name+' has one page heading');
    const on=p.locator('.pp-menu .pp-tab[aria-current=page]').locator('visible=true');
    assert.match(await on.getAttribute('aria-label'),new RegExp('^'+(where.includes('390')?(short[name]||name):name)),where+': the menu marks '+name+' as the page you are on');
    const m=await measure(p);
    assert.equal(m.wide,false,where+': '+name+' scrolls sideways');
    assert.deepEqual(m.small,[],where+': '+name+' has text under 15px');
    assert.deepEqual(m.tiny,[],where+': '+name+' has buttons under 48px');
    if(OUT)await p.screenshot({path:`${OUT}/dashboard-${id}-${where}.png`,fullPage:true});
  }
}

(async()=>{const b=await chromium.launch();const errs=[];
  try{
    for(const [w,h] of [[1440,900],[390,844]]){
      const where=w+'px';const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:w<500?3:1});
      const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
      await p.goto(BASE+'sample');await p.waitForSelector('.oh-next');

      // Home: exactly one next step, with one main button, at the top of the page.
      assert.equal(await p.locator('.pp-body').getAttribute('data-page'),'home',where+': opens on Home');
      assert.equal(await p.locator('.oh-next').count(),1,where+': one next step');
      assert.equal(await p.locator('.oh-next .btn.primary').count(),1,where+': one main button');
      assert.match(await p.locator('.oh-next').innerText(),/^Your next step\n/,where+': the card says what it is');
      const top=await p.locator('.oh-next').boundingBox();assert.ok(top.y+top.height<h,where+': the next step is on the first screen');

      // One menu at a time: along the top on a computer, along the bottom on a phone.
      const topMenu=await p.locator('.pp-menu-top').isVisible(),bottomMenu=await p.locator('.pp-menu-bottom').isVisible();
      assert.deepEqual([topMenu,bottomMenu],w<500?[false,true]:[true,false],where+': the right menu shows');
      assert.equal(await p.locator('.pp-menu .pp-tab').locator('visible=true').count(),5,where+': five pages');
      if(w<500){const r=await p.locator('.pp-menu-bottom').boundingBox();assert.ok(Math.abs(r.y+r.height-h)<1,'the phone menu sits on the bottom edge');}

      await walk(p,where);

      // (The sample is a fresh portal on every load, so reloading it starts on Home. Owner path checks that a real
      // owner's portal keeps the page across a reload.)
      await H.ownerPage(p,'Documents');

      // Text size: three buttons; the largest enlarges everything by 30%, is remembered, and still fits.
      const sizes=p.locator('.pp-size button');assert.equal(await sizes.count(),3);
      assert.equal(await sizes.nth(0).getAttribute('aria-pressed'),'true',where+': standard size to start');
      const before=await p.locator('.pp-body h1').evaluate(e=>e.getBoundingClientRect().height);
      await sizes.nth(2).click();
      assert.equal(await sizes.nth(2).getAttribute('aria-pressed'),'true');
      assert.equal(await p.locator('.pp-body').evaluate(e=>getComputedStyle(e).zoom),'1.3',where+': largest is 130%');
      const after=await p.locator('.pp-body h1').evaluate(e=>e.getBoundingClientRect().height);
      assert.ok(after>before*1.2,where+': the heading grows');
      // The sample keeps nothing in the browser, so a reload starts at the standard size. (Owner path checks that a
      // real owner's portal remembers it.)
      await p.reload();await p.waitForSelector('.pp-body[data-page]');
      assert.equal(await p.locator('.pp-size button').nth(0).getAttribute('aria-pressed'),'true',where+': the sample forgets the size on reload');
      assert.deepEqual(await p.evaluate(()=>[...Object.keys(localStorage),...Object.keys(sessionStorage)]),[],where+': the sample saved nothing');
      await p.locator('.pp-size button').nth(2).click();
      await walk(p,where+'-largest');
      await p.locator('.pp-size button').nth(0).click();

      // Home's next step takes you straight to the thing to do.
      await H.ownerPage(p,'Home');await p.locator('.oh-next .btn.primary').click();await p.waitForTimeout(700);
      assert.equal(await p.locator('.pp-body').getAttribute('data-page'),'documents',where+': the next step opens Documents');
      assert.match(await p.locator('.portal-request.open').first().innerText(),/Year-to-date financials for 2026/);
      await ctx.close();console.log('owner dashboard: passed at '+where);
    }
  }finally{await b.close();}
  assert.deepEqual(errs,[]);console.log('owner dashboard: passed');
})().catch(e=>{console.error(e);process.exit(1);});
