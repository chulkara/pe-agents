// Review form (Dec 5, from Iconic and Baton): the owner says whether they want a call or an email, and when to call;
// dollar fields read amounts like "$2.6 million". The advisor sees the preference on the inquiry. Nothing is
// scheduled or sent. Fictional owner only.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/';
if(!['127.0.0.1','localhost'].includes(new URL(U).hostname))throw Error('Fictional browser tests require a loopback preview.');
(async()=>{const b=await chromium.launch(),errs=[];
  const ctx=await b.newContext({...devices['iPhone 13']});
  await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.goto(U+'value');await p.waitForSelector('.ks-value-form');
  const revenue=p.locator('.ks-field',{hasText:'Revenue last year'}).locator('input');
  const gauge=async()=>p.locator('.ks-value-result .ks-gauge').getAttribute('aria-label');
  const before=await gauge();
  await revenue.fill('2.6 million');await p.getByText('Reads as $2,600,000').waitFor();
  const profit=p.locator('.ks-field',{hasText:'Pre-tax profit'}).locator('input');await profit.fill('350k');await p.getByText('Reads as $350,000').waitFor();
  assert.equal(await gauge(),before,'no estimate until owner pay is in too');
  await p.locator('.ks-field',{hasText:'What you pay yourself'}).locator('input').fill('120000');
  assert.notEqual(await gauge(),before,'the estimate follows the amounts');await profit.blur();assert.equal(await profit.inputValue(),'350,000');
  await revenue.blur();assert.equal(await revenue.inputValue(),'2,600,000','shown with commas after leaving the field');
  await revenue.fill('2,6');await p.getByText('Enter an amount like 2,500,000 or $2.5 million.').waitFor();
  assert.equal(await revenue.getAttribute('aria-invalid'),'true');
  await revenue.fill('$2.6M');await revenue.blur();assert.equal(await revenue.inputValue(),'2,600,000');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,'the estimate form fits a phone');

  // What the valuation leads to, with the fictional sample to try first (leapfrog plan, Dec 22).
  const next=p.locator('.ks-value-next');
  assert.match(await next.locator('h2').innerText(),/What you get, step by step/);
  assert.equal(await next.locator('.kv-steps li').count(),3,'three steps, estimate to sale-ready page');
  assert.match(await next.innerText(),/No fee, no obligation/);
  assert.match(await next.locator('.kv-sample').innerText(),/made-up company/);
  assert.match(await next.locator('.kv-sample a').getAttribute('href'),/sample$/,'the sample link opens the sample portal');

  // The worked sample, in numbers (Dec 24): figures computed from the sample's own records, headed as the sample.
  const nums=next.locator('.kv-numbers');
  assert.match(await nums.locator('h3').innerText(),/The worked sample, in numbers/);
  assert.match(await nums.innerText(),/computed from that sample’s own records/,'the band says where its figures come from');
  assert.match(await nums.innerText(),/real medians replace them after the first closings/,'and that they are not a track record');
  assert.equal(await nums.locator('li').count(),4,'four computed figures');
  for(const a of await nums.locator('li a').all())assert.match(await a.getAttribute('href'),/sample$/,'each figure opens the sample portal');
  assert.match(await nums.innerText(),/\$1\.15M to \$1\.52M/,'the estimate matches the sample portal');
  assert.match(await nums.innerText(),/4 of 6/,'the record count matches the sample request list');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,'the what-you-get section fits a phone');

  // The owner asks for a call on a Saturday morning.
  const form=p.locator('.ks-review-form');
  assert.ok(await form.getByRole('radio',{name:'Email me'}).isChecked(),'email is the default');
  assert.equal(await form.locator('select[name=bestTime]').count(),0,'no time to pick for an email');
  await form.getByText('Call me').click();
  assert.equal(await form.locator('input[name=phone]').getAttribute('required'),'','a call needs a phone');
  await form.locator('input[name=name]').fill('Rell Vantor');await form.locator('input[name=email]').fill('rell@vantor.test');
  await form.locator('select[name=region]').selectOption('Central Jersey');await form.locator('input[name=consent]').check();
  await form.locator('input[name=phone]').fill('555-0142');await form.getByRole('button',{name:'Request a confidential review'}).click();
  await form.getByText('Add a phone number so we can call you.').waitFor();
  await form.locator('input[name=phone]').fill('(201) 555-0142');await form.locator('select[name=bestTime]').selectOption('Saturday mornings');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,'the review form fits a phone');
  await form.getByRole('button',{name:'Request a confidential review'}).click();
  await p.getByText('Thank you, Rell.').waitFor();
  assert.match(await p.innerText('.ks-thanks'),/An advisor will call you on a Saturday morning to talk through your numbers\. The conversation is confidential/);

  // The advisor sees how to reach them.
  const adv=await ctx.newPage();adv.on('pageerror',e=>errs.push(e.message));await adv.setViewportSize({width:1440,height:900});
  await adv.goto(U+'#advisor/sellers');await adv.waitForSelector('text=Rell Vantor');
  const card=adv.locator('article',{hasText:'Rell Vantor'}).first();
  assert.match(await card.innerText(),/Prefers a call, Saturday mornings at \(201\) 555-0142\./);
  assert.ok(!(await p.innerText('main')).includes('--')&&!(await card.innerText()).includes('--'));

  // The smallest phones still in use: the numbers band must wrap, not widen the page.
  const sm=await ctx.newPage();sm.on('pageerror',e=>errs.push(e.message));
  await sm.setViewportSize({width:320,height:640});await sm.goto(U+'value');await sm.waitForSelector('.kv-numbers');
  assert.equal(await sm.evaluate(()=>document.documentElement.scrollWidth),320,'the valuation page fits a 320px screen');
  assert.deepEqual(errs,[]);console.log('review form: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
