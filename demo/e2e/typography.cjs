// The four-font system (docs/typography.md) on the public site and the sample owner portal, at desktop, tablet
// and phone widths: every rule in helpers.typeAudit, the fonts really loaded, the logo, and no text cut off.
const {chromium}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const BASE=process.env.BASE||'http://127.0.0.1:4173/';
const pages=['#/','#/sell','#/buy','#/value','#/listings','#/listings/KL-1047','#/account','#sample'];
(async()=>{const b=await chromium.launch(),errs=[];
  for(const [w,h] of [[1440,900],[820,1180],[390,844]]){const ctx=await b.newContext({viewport:{width:w,height:h}});
    await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
    for(const u of pages){const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(BASE+u);await p.waitForTimeout(900);await p.evaluate(()=>document.fonts.ready);
      await H.assertType(p,`${u} at ${w}px`);
      // Headlines and figures are never cut off or pushed past the page edge.
      const cut=await p.evaluate(()=>[...document.querySelectorAll('h1,h2,h3,.k-fig-n,.ks-plate-price,.ks-listing-numbers dd,.sr-range,.ks-gauge strong')].filter(e=>e.getClientRects().length&&(e.scrollWidth>e.clientWidth+2||(!e.closest('.kh-rail,.kb2-plates')&&e.getBoundingClientRect().right>innerWidth+1))).map(e=>e.textContent.trim().slice(0,40)));
      assert.deepEqual(cut,[],`no clipped headline or figure on ${u} at ${w}px`);
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w,`no sideways scroll on ${u} at ${w}px`);
      await p.close();}
    await ctx.close();}
  // The fonts that are really in use: Manrope, Instrument Serif and Forum always; Clash Grotesk whenever its file is
  // in the build (locally, or on main from the deploy secret). The wordmark weight 520 is inside the variable range.
  const p=await b.newPage();await p.goto(BASE+'#/');await p.waitForSelector('.kh-title');await p.evaluate(()=>document.fonts.ready);
  const loaded=await p.evaluate(async()=>{await Promise.all(['16px "Manrope Variable"','40px "Instrument Serif"','30px Forum','500 30px "Clash Grotesk"','400 30px "Clash Grotesk"'].map(f=>document.fonts.load(f).catch(()=>[])));
    return [...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family.replace(/"/g,'')+' '+f.weight);});
  // If this build ships the Clash Grotesk file (the app registers it, and a built page preloads it), the browser
  // must really load it: a broken or wrong file fails here instead of quietly falling back to Manrope (Codex review of #51).
  const shipped=await p.evaluate(()=>({registered:[...document.fonts].filter(f=>f.family.replace(/"/g,'')==='Clash Grotesk').map(f=>f.status),preload:!!document.querySelector('link[rel=preload][href*="ClashGrotesk"]')}));
  if(shipped.registered.length||shipped.preload)assert.ok(shipped.registered.includes('loaded'),`the shipped Clash Grotesk file loads (status ${shipped.registered.join(',')||'not registered'})`);
  for(const f of ['Manrope Variable','Instrument Serif','Forum'])assert.ok(loaded.some(l=>l.startsWith(f)),f+' loads');
  if(loaded.some(l=>l.startsWith('Clash Grotesk')))assert.ok(loaded.includes('Clash Grotesk 500')&&loaded.includes('Clash Grotesk 400'),'Clash Grotesk is the real Regular (400) and Medium (500) files');
  else console.log('typography: Clash Grotesk file not in this build; headlines use Manrope');
  // The logo: the emblem and the wordmark in one labelled image, and the hero headline leads: Clash Grotesk Regular, 72 to 96px
  // on a laptop (it scales with the screen; short phones step down so the hero still fits, see e2e/sample.cjs).
  assert.equal(await p.locator('.ks-header .ks-logo').getAttribute('aria-label'),'Kalling home');
  const hero=await p.evaluate(()=>{const c=getComputedStyle(document.querySelector('.kh-title'));return {size:parseFloat(c.fontSize),wt:c.fontWeight};});
  assert.ok(hero.size>=72&&hero.size<=96&&hero.wt==='400',`hero headline is Regular (400) at 72 to 96px on a laptop (${hero.size}px, ${hero.wt})`);
  assert.deepEqual(errs,[]);console.log('typography: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
