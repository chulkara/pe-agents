// The progressive profile: three fields are enough to browse with a live feed, and the two
// answers an advisor needs (funds, background) are asked the first time they matter - right on
// the listing's request card - never earlier.
const {chromium, devices} = require('playwright');
const assert = require('node:assert/strict');
const U = process.env.BASE || 'http://127.0.0.1:4173/';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({...devices['iPhone 13']});
  await p.addInitScript(() => localStorage.setItem('kalling-marketplace-demo-v1', 'true'));
  const errs = []; p.on('pageerror', e => errs.push(e.message));

  // Quick start: name, type, budget, one region. Funds and background stay for later.
  await p.goto(U + 'account');
  await p.fill('input[name=email]', 'quickstart@buyer.test');
  await p.getByRole('button', {name: 'Continue'}).click();
  await p.fill('input[name=name]', 'Quick Start');
  await p.selectOption('select[name=type]', 'Owner-operator');
  assert.equal(await p.locator('select[name=funds]').inputValue(), '', 'funds starts on I will add this later');
  await p.selectOption('select[name=timeline]', 'Ready now');
  await p.fill('input[name=maxPrice]', '4,000,000');
  await p.check('input[value="Central Jersey"]');
  await p.getByRole('button', {name: 'Save profile'}).click();
  await p.waitForTimeout(600);

  // The account says plainly what is open and that browsing works; the feed is live.
  await p.goto(U + 'account');
  await p.locator('.ks-door-note').filter({hasText: 'Two answers are still open'}).waitFor();
  const feed = p.locator('#buyer-alerts .buyer-matches');
  await feed.getByRole('heading', {name: 'Fits your box'}).waitFor();
  assert.match(await feed.innerText(), /fits? your box today/);

  // Open a fitting listing: the request card asks the two answers inline.
  await feed.locator('ul li a').first().click();
  const aside = p.locator('.ks-access');
  await aside.getByRole('heading', {name: 'Two more answers first'}).waitFor();
  assert.match(await aside.innerText(), /sellers see a summary, never your contact details/i);
  await aside.locator('select[name=funds]').selectOption('$500K to $1M');
  await aside.locator('textarea[name=experience]').fill('Fictional field operations manager used only by the automated tests.');
  await aside.getByRole('button', {name: 'Save and continue to the agreement'}).click();

  // The agreement follows at once; signing it lands the request with an advisor.
  await aside.getByRole('heading', {name: 'Confidentiality agreement'}).waitFor();
  await aside.locator('input[type=checkbox]').first().check();
  await aside.locator('input:not([type=checkbox])').last().fill('Quick Start');
  await aside.getByRole('button', {name: 'Sign and request access'}).click();
  await aside.getByRole('heading', {name: 'Request received'}).waitFor();

  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual(errs, []);
  console.log('progressive profile: passed');
  await b.close();
})().catch(e => {console.error(e); process.exit(1);});
