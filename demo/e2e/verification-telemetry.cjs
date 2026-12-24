// Verification telemetry: the buyer always sees where their evidence stands, who holds the next
// move, and the response-time promise - submitted evidence is never a silent wait.
const {chromium, devices} = require('playwright');
const assert = require('node:assert/strict');
const U = process.env.BASE || 'http://127.0.0.1:4173/';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({...devices['iPhone 13']});
  await p.addInitScript(() => localStorage.setItem('kalling-marketplace-demo-v1', 'true'));
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(U + 'account');
  await p.fill('input[name=email]', 'telemetry@buyer.test');
  await p.getByRole('button', {name: 'Continue'}).click();
  await p.fill('input[name=name]', 'Telemetry Buyer');
  await p.selectOption('select[name=type]', 'Owner-operator');
  await p.selectOption('select[name=funds]', '$250K to $500K');
  await p.selectOption('select[name=timeline]', 'Ready now');
  await p.fill('input[name=maxPrice]', '2,000,000');
  await p.check('input[value="Central Jersey"]');
  await p.fill('textarea[name=experience]', 'Fictional service manager used only by the automated tests.');
  await p.getByRole('button', {name: 'Save profile'}).click();
  await p.waitForTimeout(600);
  await p.goto(U + 'account');
  const panel = p.locator('#buyer-verification'); await panel.waitFor();
  const strip = panel.locator('.buyer-telemetry');

  // Nothing submitted: the move is with the buyer, no clock.
  await strip.waitFor();
  assert.match(await strip.innerText(), /With you: add a proof-of-funds document or a lender letter\. Nothing starts until you submit\./);
  assert.equal(await strip.locator('li[data-state=done]').count(), 0);

  // Start a draft: still with the buyer, the clock is named but not running.
  await panel.locator('input[name=documentDate]').fill('2026-12-20');
  await panel.getByRole('button', {name: 'Save evidence draft'}).click();
  await strip.locator('li[aria-current=step]').filter({hasText: 'Evidence submitted'}).waitFor();
  assert.match(await strip.innerText(), /files saved as a draft\. Submit the version and the review clock starts\./);

  // Upload one fictional file and submit: the holder flips to Kalling with the stated promise.
  await panel.locator('input[type=file]').setInputFiles({name: 'fictional-proof.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 fictional test document for the automated suite only')});
  const send = panel.getByRole('button', {name: 'Send evidence for review'});
  await send.waitFor();
  await p.waitForFunction(() => !document.querySelector('#buyer-verification button[disabled]')?.textContent?.includes('Send evidence'));
  await send.click();
  await strip.locator('li[aria-current=step]').filter({hasText: 'Kalling review'}).waitFor();
  const text = await strip.innerText();
  assert.match(text, /With Kalling: we answer within one business day of a submission\./);
  assert.match(text, /With Kalling since \w{3} \d{1,2}, \d{4}/);
  assert.equal(await strip.locator('li[data-state=done]').count(), 1);

  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual(errs, []);
  console.log('verification telemetry: passed');
  await b.close();
})().catch(e => {console.error(e); process.exit(1);});
