// A buyer saves a full box (regions, budget, kind of work, earnings floor, recurring, seller
// financing) and the feed shows every listing that fits, each line saying why it fits.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/';
(async()=>{const b=await chromium.launch();const p=await b.newPage({...devices['iPhone 13']});await p.addInitScript(()=>localStorage.setItem('kalling-marketplace-demo-v1','true'));const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(U+'account');await p.fill('input[name=email]','box@buyer.test');await p.getByRole('button',{name:'Continue'}).click();
  await p.fill('input[name=name]','Box Buyer');await p.selectOption('select[name=type]','Owner-operator');await p.selectOption('select[name=funds]','$250K to $500K');await p.selectOption('select[name=timeline]','Ready now');await p.fill('input[name=maxPrice]','4,000,000');
  await p.check('input[value="Central Jersey"]');
  await p.fill('textarea[name=experience]','Fictional HVAC service manager used only by the automated tests.');
  await p.getByRole('button',{name:'Save profile'}).click();await p.waitForTimeout(600);
  // The box at the door: the first profile save seeds the box from the profile's regions and
  // budget, so the feed is live before any alert preference is touched - with email off.
  await p.goto(U+'account');const panel=p.locator('#buyer-alerts');await panel.waitFor();
  await panel.locator('.buyer-matches').getByRole('heading',{name:'Fits your box'}).waitFor();
  const seeded=await panel.locator('.buyer-matches').innerText();
  assert.match(seeded,/fits? your box today/);
  assert.doesNotMatch(seeded,/and in your email alerts/,'email stays off until explicit consent');
  assert.equal(await panel.locator('select[name=frequency]').inputValue(),'Off');
  assert.equal(await panel.locator('input[name=maxPrice]').inputValue(),'4000000');
  // Save a full box.
  await panel.locator('select[name=frequency]').selectOption('Individual alerts');
  await panel.locator('input[name=maxPrice]').fill('4000000');
  await panel.locator('select[name=focus]').selectOption('Residential service & replacement');
  await panel.locator('input[name=minSde]').fill('500000');
  await panel.locator('input[name=recurringOnly]').check();
  await panel.locator('input[name=sellerFinancing]').check();
  await panel.locator('input[value="Central Jersey"]').check();
  await panel.locator('input[name=consent]').check();
  await panel.getByRole('button',{name:'Save alert preferences'}).click();
  await panel.locator('[role=status]').filter({hasText:'Preferences saved'}).waitFor();
  // The feed counts what fits and each line explains itself with the box's own criteria.
  const feed=panel.locator('.buyer-matches');
  await feed.getByRole('heading',{name:'Fits your box'}).waitFor();
  const text=await feed.innerText();
  assert.match(text,/\d+ listings? fits? your box today/);
  assert.match(text,/and in your email alerts/);
  assert.match(text,/% recurring revenue/);
  assert.match(text,/seller financing offered/);
  assert.match(text,/Residential service & replacement/);
  // Every feed line scores the fit in code and carries the two verbs; Pursue opens the
  // listing with the request card already up, one click from the agreement.
  assert.match(text,/(Strong|Possible) fit, \d+ of 100\./);
  const firstItem=feed.locator('ul li').first();
  await firstItem.getByRole('link',{name:'Pursue'}).click();
  await p.getByRole('heading',{name:'Confidentiality agreement'}).waitFor();
  await p.goBack();await panel.waitFor();
  // Narrow the box until nothing fits: the empty state says so in plain words.
  await panel.locator('input[name=minSde]').fill('900000000');
  await panel.getByRole('button',{name:'Save alert preferences'}).click();
  await feed.locator('p').filter({hasText:'Nothing on the market fits your box today'}).waitFor();
  // The form reads back what was saved.
  assert.equal(await panel.locator('select[name=focus]').inputValue(),'Residential service & replacement');
  assert.equal(await panel.locator('input[name=minSde]').inputValue(),'900000000');
  assert.ok(await panel.locator('input[name=recurringOnly]').isChecked());
  // Editing the profile later never overwrites a box that exists: re-save with a new budget
  // and the customized box stands untouched.
  await p.getByRole('link',{name:'Edit profile'}).click();
  await p.waitForSelector('input[name=maxPrice]');
  await p.fill('input[name=maxPrice]','5,000,000');
  await p.getByRole('button',{name:'Save profile'}).click();
  await p.waitForTimeout(600);
  await p.goto(U+'account');await panel.waitFor();
  assert.equal(await panel.locator('input[name=maxPrice]').inputValue(),'4000000','the box kept its own budget');
  assert.equal(await panel.locator('input[name=minSde]').inputValue(),'900000000');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
  assert.deepEqual(errs,[]);console.log('saved search: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
