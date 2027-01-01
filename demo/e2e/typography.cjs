// The four-font system (docs/typography.md) on the public site and the sample owner portal, at desktop, tablet
// and phone widths: every rule in helpers.typeAudit, the fonts really loaded, the logo, and no text cut off.
const {chromium}=require('playwright');const assert=require('node:assert/strict');const H=require('./helpers.cjs');
const BASE=process.env.BASE||'http://127.0.0.1:4173/';
const pages=['','sell','maximize','buy','plans','value','listings','listings/KL-1047','account','sample'];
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
  // The fonts that are really in use (aurora, Karan Dec 31): Manrope, Overused Grotesk and
  // Hedvig Letters Serif, all webfonts.
  // A broken or wrong file fails here instead of quietly falling back to a system face.
  const p=await b.newPage();await p.goto(BASE);await p.waitForSelector('.kh-title');await p.evaluate(()=>document.fonts.ready);
  const loaded=await p.evaluate(async()=>{await Promise.all(['16px "Manrope"','500 30px "Manrope"','500 11px "Overused Grotesk"','40px "Hedvig Letters Serif"'].map(f=>document.fonts.load(f).catch(()=>[])));
    return [...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family.replace(/"/g,'')+' '+f.weight);});
  for(const f of ['Manrope','Overused Grotesk','Hedvig Letters Serif'])assert.ok(loaded.some(l=>l.startsWith(f)),f+' loads: '+loaded.join(', '));
  assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--k-font-figure').trim().split(',')[0].replace(/[\'\"]/g,'')),'Hedvig Letters Serif','the figure role is Hedvig Letters Serif');
  assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.kh-title')).fontFamily.split(',')[0].replace(/["']/g,'').trim()),'Manrope');
  // The logo: the emblem and the wordmark in one labelled image, and the hero headline leads: Manrope Medium (500),
  // 52 to 92px on a laptop: the split hero (Dec 31) holds the headline in a narrower left column,
  // so it runs smaller than the old centered hero; short phones step down further (see e2e/sample.cjs).
  assert.equal(await p.locator('.ks-header .ks-logo').getAttribute('aria-label'),'Kalling home');
  const hero=await p.evaluate(()=>{const c=getComputedStyle(document.querySelector('.kh-title'));return {size:parseFloat(c.fontSize),wt:c.fontWeight};});
  assert.ok(hero.size>=52&&hero.size<=92&&hero.wt==='500',`hero headline is Medium (500) at 52 to 92px on a laptop (${hero.size}px, ${hero.wt})`);
  assert.deepEqual(errs,[]);console.log('typography: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
