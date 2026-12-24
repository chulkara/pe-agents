// Passwordless sign-in (benchmark doc, matrix 1): in cloud mode a buyer types an email, gets a
// six-digit code, and is signed in - no password, no separate confirmation step. The Supabase
// endpoints are mocked with fictional data; no real network leaves the loopback.
const assert = require('node:assert/strict');
const {chromium, devices} = require('playwright');

const base = new URL(process.env.BASE || 'http://127.0.0.1:4173/');
if (!['127.0.0.1', 'localhost'].includes(base.hostname)) throw Error('Loopback only.');

const project = 'fictional-passwordless';
const origin = `https://${project}.supabase.co`;
const email = 'code@buyer.invalid';
const goodCode = '482913';
const at = '2026-12-23T12:00:00Z';
const user = {id: 'fictional-code-buyer', email, email_confirmed_at: at, app_metadata: {}, user_metadata: {}, aud: 'authenticated', role: 'authenticated'};
const session = () => ({access_token: 'fictional-access', refresh_token: 'fictional-refresh', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user});

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({...devices['iPhone 13']});
  await ctx.addInitScript(({origin}) => {
    localStorage.setItem('kalling-cloud-public-config-v1', JSON.stringify({url: origin, publishableKey: 'sb_publishable_fictional-passwordless'}));
  }, {origin});
  const calls = [];
  const errs = [];
  await ctx.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === base.origin) return route.continue();
    if (url.origin !== origin) return route.abort();
    const headers = {
      'access-control-allow-origin': base.origin,
      'access-control-allow-headers': 'apikey, authorization, content-type, x-client-info, x-supabase-api-version',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
    };
    if (route.request().method() === 'OPTIONS') return route.fulfill({status: 204, headers});
    const path = url.pathname;
    const body = route.request().postDataJSON?.() ?? null;
    calls.push({path, body});
    if (path === '/auth/v1/otp') return route.fulfill({json: {}, headers});
    if (path === '/auth/v1/verify') {
      if (body && body.token === goodCode) return route.fulfill({json: session(), headers});
      return route.fulfill({status: 403, json: {error_code: 'otp_expired', msg: 'Token has expired or is invalid'}, headers});
    }
    if (path === '/auth/v1/user') return route.fulfill({json: user, headers});
    if (path.startsWith('/rest/v1/')) return route.fulfill({json: [], headers});
    return route.fulfill({json: {}, headers});
  });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));

  // The door carries into the cloud sign-in, and the code path is the default.
  await p.goto(base.origin + '/account?next=profile&door=search-funds');
  await p.getByRole('heading', {name: 'Buyer sign in'}).waitFor();
  const first = await p.locator('.ks-auth').innerText();
  assert.match(first, /search funds door/);
  assert.match(first, /six-digit code - no password/);
  assert.match(first, /The same code creates your account/);

  // The password path exists but is one quiet link away, and the way back works.
  await p.getByRole('button', {name: 'Use a password instead'}).click();
  await p.getByRole('heading', {name: 'Sign in with a password'}).waitFor();
  await p.getByRole('button', {name: 'Email me a code instead'}).click();
  await p.getByRole('heading', {name: 'Buyer sign in'}).waitFor();

  // Send the code.
  await p.fill('input[name=email]', email);
  await p.getByRole('button', {name: 'Email me a code'}).click();
  await p.getByRole('heading', {name: 'Enter your code'}).waitFor();
  assert.match(await p.locator('.ks-auth').innerText(), new RegExp('We emailed a six-digit code to ' + email));
  const otp = calls.filter(c => c.path === '/auth/v1/otp');
  assert.equal(otp.length, 1);
  assert.equal(otp[0].body.email, email);
  assert.equal(otp[0].body.create_user, true);

  // A wrong code fails in plain words and leaves the form standing.
  await p.fill('input[name=code]', '111111');
  await p.getByRole('button', {name: 'Sign in'}).click();
  await p.locator('.ks-error').waitFor();
  assert.equal(await p.locator('input[name=code]').count(), 1);

  // A new code can be sent.
  await p.getByRole('button', {name: 'Send a new code'}).click();
  await p.locator('.ks-ok').filter({hasText: 'We sent a new code.'}).waitFor();
  assert.equal(calls.filter(c => c.path === '/auth/v1/otp').length, 2);

  // The right code signs the buyer in; the account page follows with the door still attached.
  await p.fill('input[name=code]', goodCode);
  await p.getByRole('button', {name: 'Sign in'}).click();
  await p.getByRole('heading', {name: 'Create your buyer profile'}).waitFor();
  await p.locator('.ks-door-note').filter({hasText: 'came through the search funds door'}).waitFor();
  assert.equal(await p.locator('select[name=type]').inputValue(), 'Search fund');

  // Phone width, no sideways scroll, no page errors.
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual(errs, []);
  console.log('passwordless: passed');
  await b.close();
})().catch(e => {console.error(e); process.exit(1);});
