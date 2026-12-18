// Owner marks on sale-ready fixes (Dec 5, from Shopify's setup checklist): in the one-tap sample portal on a phone,
// the owner marks the top fix started, then done, then undoes it. Nothing changes a figure, nothing is saved in the
// browser, the buttons are big enough to tap and nothing scrolls sideways.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const BASE=process.env.BASE||'http://127.0.0.1:4173/';
(async()=>{const b=await chromium.launch();const p=await b.newPage({...devices['iPhone 13']});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  // Dec 15: the estimate and its fixes are on the Your business page.
  await p.goto(BASE+'#sample');await p.waitForSelector('.oh-next');await require('./helpers.cjs').ownerPage(p,'Your business');await p.waitForSelector('#portal-sale-ready');
  const sr=p.locator('#portal-sale-ready'),first=sr.locator('.sr-drags>li').first();
  const range=await sr.locator('.sr-range').innerText();
  assert.match(await first.innerText(),/master HVACR license is only in your name/);
  const sizes=await first.locator('.sr-mark-btn').evaluateAll(bs=>bs.map(b=>[b.textContent,Math.round(b.getBoundingClientRect().height)]));
  assert.deepEqual(sizes.map(s=>s[0]),['I’m working on this','It’s done']);assert.ok(sizes.every(s=>s[1]>=44),'tappable');
  await first.getByRole('button',{name:'I’m working on this'}).click();
  await first.getByText('You’re working on this.').waitFor();
  await first.getByRole('button',{name:'It’s done'}).click();
  await first.getByText(/You marked this done\. .+ will confirm it and update your estimate\./).waitFor();
  assert.equal(await sr.locator('.sr-range').innerText(),range,'a mark never changes the estimate');
  await first.getByRole('button',{name:'Undo'}).click();await first.getByRole('button',{name:'I’m working on this'}).waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,'no sideways scroll');
  assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage)),[],'nothing saved in the browser');
  assert.ok(!(await sr.innerText()).includes('--'));
  assert.deepEqual(errs,[]);console.log('fix marks: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
