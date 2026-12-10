// The NJ and NY sale guide (Dec 5): a page owners can read, and save as a PDF from the
// browser's print window. Every reference mark lands on a listed source, the printed copy drops the site's header and
// footer, and the page fits a phone.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2]||'';
(async()=>{const b=await chromium.launch(),errs=[];
  const ctx=await b.newContext({viewport:{width:1440,height:900}});
  await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.goto(U+'sell');await p.getByRole('link',{name:'Read the guide to selling in New Jersey and New York'}).click();
  await p.waitForSelector('.ks-guide');assert.match(p.url(),/\/guide$/);
  assert.equal(await p.title(),'Selling an HVAC company in NJ and NY: the guide | Kalling');
  const heads=await p.locator('.ks-guide-main h2').allInnerTexts();
  assert.deepEqual(heads,['What your company is worth','What to gather first','Your license, in New Jersey','Licenses in New York','State tax filings before closing','How buyers pay','How Kalling runs the sale','Sources']);
  assert.equal(await p.locator('.ks-guide-table tbody tr').count(),4);assert.equal(await p.locator('.ks-guide-records li').count(),6);
  const refs=await p.$$eval('.ks-guide-ref',as=>as.map(a=>a.getAttribute('href')));assert.ok(refs.length>=10,'the rules carry reference marks');
  for(const r of new Set(refs))assert.equal(await p.locator(new URL(r,p.url()).hash).count(),1,`${r} is a listed source`);
  const links=await p.$$eval('.ks-guide-sources li a',as=>as.map(a=>a.href));assert.ok(links.every(h=>h.startsWith('https://')));
  assert.equal(new Set(links).size,links.length,'each source listed once');
  const text=await p.innerText('.ks-guide');assert.ok(!text.includes('--'));assert.ok(!/offdeal/i.test(text+links.join(' ')),'no competitor named or linked');
  assert.match(text,/at least 10 business days before closing/);assert.match(text,/Form AU-196\.10 at least 10 days before paying/);
  // Dec 10 (Karan): no print-window hint under the buttons, and no "Checked …" line above the sources; the sources stay.
  const guideText=await p.innerText('.ks-guide');for(const t of ['The print window opens','Save as PDF','Checked December','Rules change; your attorney'])assert.ok(!guideText.includes(t),'removed: '+t);
  assert.ok(await p.locator('.ks-guide-sources li').count()>=10,'the sources list stays');
  // The download: the browser's print window. Printed, the site's header, footer and buttons drop away.
  let printed=false;await p.exposeFunction('__printed',()=>{printed=true;});await p.evaluate(()=>{window.print=()=>window.__printed();});
  await p.getByRole('button',{name:'Download as PDF'}).click();await p.waitForTimeout(200);assert.ok(printed,'the button opens the print window');
  await p.emulateMedia({media:'print'});
  assert.deepEqual(await p.evaluate(()=>[document.documentElement,document.body].map(e=>getComputedStyle(e).backgroundColor)),['rgb(255, 255, 255)','rgb(255, 255, 255)'],'no page tint prints behind the text');
  for(const sel of ['.ks-header','.ks-footer','.ks-guide-actions','.ks-guide-toc'])assert.ok(!(await p.locator(sel).first().isVisible()),`${sel} is hidden when printed`);
  for(const sel of ['.ks-guide-cover','.ks-guide-contents'])assert.ok(await p.locator(sel).isVisible(),`${sel} prints`);
  assert.ok(await p.$eval('.ks-guide-cover-photo',i=>i.complete&&i.naturalWidth>0),'the title page photo has loaded before printing');
  assert.match(await p.innerText('.ks-guide-cover'),/Selling an\s+HVAC company\s+in New Jersey\s+and New York/);
  const contents=await p.locator('.ks-guide-contents li').allInnerTexts();assert.equal(contents.length,8);assert.match(contents[0],/^3\s+What your company is worth/);assert.match(contents[7],/^6\s+Sources/);assert.match(contents[6],/^5\s+How Kalling runs the sale/);
  // Title page, contents, three pages of sections, then sources: the contents page numbers hold on Letter and A4.
  const pages=buf=>(buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length;
  for(const format of ['Letter','A4']){const pdf=await p.pdf({format});assert.equal(pages(pdf),6,`${format}: 6 pages, as the contents say`);if(OUT&&format==='Letter')require('fs').writeFileSync(OUT+'/sale-guide.pdf',pdf);}
  await p.emulateMedia({media:'screen'});for(const sel of ['.ks-guide-cover','.ks-guide-contents'])assert.ok(!(await p.locator(sel).isVisible()),`${sel} is for the printed copy only`);
  const m=await b.newPage({...devices['iPhone 13']});m.on('pageerror',e=>errs.push(e.message));await m.goto(U+'guide');await m.waitForSelector('.ks-guide-table');
  assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth),390,'the guide fits a phone');if(OUT)await m.screenshot({path:OUT+'/sale-guide-390.png',fullPage:true});
  // Owners find it where they wait: after asking for a review, and on the first screen of their portal.
  const site=await ctx.newPage();site.on('pageerror',e=>errs.push(e.message));await require('./helpers.cjs').submitLead(site,U);
  await site.locator('.ks-thanks').getByRole('link',{name:'Read the guide to selling in NJ and NY'}).click();await site.waitForSelector('.ks-guide');
  const portal=await b.newPage({...devices['iPhone 13']});portal.on('pageerror',e=>errs.push(e.message));await portal.goto(U+'#sample');await portal.waitForSelector('.oh');
  const g=portal.locator('.oh-guide a');assert.equal(await g.getAttribute('href'),'/guide');assert.equal(await g.getAttribute('target'),'_blank');
  assert.equal(await portal.evaluate(()=>document.documentElement.scrollWidth),390,'the portal still fits a phone');
  assert.deepEqual(errs,[]);console.log('sale guide: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
