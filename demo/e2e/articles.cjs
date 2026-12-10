// Article pages under Resources (Dec 6; article 1 published Dec 9). Drafts preview only on the local site, marked as drafts, and never appear in
// the Resources list. Fictional site only.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2]||'';
(async()=>{const b=await chromium.launch(),errs=[];
  const p=await b.newPage({viewport:{width:1440,height:900}});p.on('pageerror',e=>errs.push(e.message));
  await p.goto(U+'resources');await p.waitForSelector('.ks-resources li');
  // Article 1 is published (Dec 9): listed in Resources and opened from there, with no draft banner. Drafts stay unlisted.
  assert.ok(!(await p.innerText('.ks-resources')).includes('How to use AI in your HVAC business'),'drafts are not listed');
  await p.locator('.ks-resources a',{hasText:'What a buyer looks for in an HVAC company'}).first().click();await p.waitForURL(/\/resources\/what-a-buyer-looks-for$/);await p.waitForSelector('.ks-article');
  assert.equal(await p.locator('.ks-article-draft').count(),0,'published, so no draft banner');
  await p.goto(U+'resources/ai-in-your-hvac-business');await p.waitForSelector('.ks-article');assert.match(await p.innerText('.ks-article-draft'),/^Draft, shown only on this computer/);
  await p.goto(U+'resources/what-a-buyer-looks-for');await p.waitForSelector('.ks-article');
  assert.equal(await p.innerText('.ks-article h1'),'What a buyer looks for in an HVAC company');
  assert.equal(await p.locator('.ks-article-table tbody tr').count(),8);assert.equal(await p.locator('.ks-article-sources li').count(),5);
  const own=p.locator('.ks-article-body a',{hasText:'free valuation'}).first();assert.equal(await own.getAttribute('href'),'/value');assert.equal(await own.getAttribute('target'),null);
  const out=p.locator('.ks-article-body a',{hasText:'EPA'}).first();assert.equal(await out.getAttribute('target'),'_blank');
  assert.ok(!(await p.innerText('main')).includes('--'));if(OUT)await p.screenshot({path:OUT+'/article-1440.png',fullPage:true});
  await p.goto(U+'resources/ai-in-your-hvac-business');await p.waitForSelector('.ks-article h1');
  await p.locator('.ks-article-body a',{hasText:'what a buyer looks for'}).click();await p.waitForURL(/\/resources\/what-a-buyer-looks-for$/);
  await p.goto(U+'resources/no-such-article');await p.getByText('Article not found').waitFor();
  const m=await b.newPage({...devices['iPhone 13']});m.on('pageerror',e=>errs.push(e.message));await m.goto(U+'resources/what-a-buyer-looks-for');await m.waitForSelector('.ks-article-table');
  assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth),390,'the page fits a phone; the table scrolls in its own box');
  assert.ok(await m.$eval('.ks-article-table',e=>e.scrollWidth>e.clientWidth),'the table scrolls sideways on a phone');
  if(OUT)await m.screenshot({path:OUT+'/article-390.png',fullPage:true});
  assert.deepEqual(errs,[]);console.log('articles: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
