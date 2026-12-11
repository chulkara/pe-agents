// Serve the built files the way Pages does. Vite's development fallback would hide a broken 404.html.
const assert = require('node:assert/strict');
const {readFile, stat} = require('node:fs/promises');
const {createServer} = require('node:http');
const {once} = require('node:events');
const {extname, resolve, sep} = require('node:path');
const {chromium} = require('playwright');

const dist = resolve(__dirname, '../dist');
const contentTypes = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2',
};
const fixedPages = {
  sell: 'Selling your HVAC company',
  buy: 'Buying an HVAC company',
  guide: 'Selling an HVAC company in New Jersey and New York',
  resources: 'Resources',
  press: 'Press',
  value: 'What is your HVAC company worth?',
  listings: 'HVAC companies for sale',
  account: 'Buyer sign in',
  stories: 'Accounts of completed sales',
};

async function main() {
  const fallback = await readFile(resolve(dist, '404.html')).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (!fallback) {
    console.error('run npm run build first');
    process.exitCode = 1;
    return;
  }
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    let path = resolve(dist, '.' + pathname);
    let file = null;
    if (path === dist || path.startsWith(dist + sep)) {
      const entry = await stat(path).catch(() => null);
      if (entry?.isDirectory()) path = resolve(path, 'index.html');
      if (entry) file = await readFile(path).catch(() => null);
    }
    res.writeHead(file ? 200 : 404, {'Content-Type': file ? contentTypes[extname(path)] || 'application/octet-stream' : 'text/html'});
    res.end(file || fallback);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const local = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage({viewport:{width:390,height:844}});
    await page.addInitScript(() => localStorage.setItem('kalling-marketplace-demo-v1', 'true'));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://chulkara.github.io/pe-agents/**', async route => {
      const url = new URL(route.request().url());
      const response = await route.fetch({url:local + url.pathname.slice('/pe-agents'.length) + url.search});
      await route.fulfill({response});
    });

    for (const base of [local, 'https://chulkara.github.io/pe-agents']) {
      for (const [path, heading] of Object.entries(fixedPages)) {
        const url = base + '/' + path;
        const response = await page.goto(url);
        assert.equal(response.status(), 200, url + ' served a directory index');
        await page.getByRole('heading', {level:1, name:heading, exact:true}).waitFor();
        assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex,nofollow', url);
      }

      const deepLink = base + '/resources/no-such-article';
      const response = await page.goto(deepLink);
      assert.equal(response.status(), 404, 'direct visit served the Pages fallback');
      const notFound = page.getByRole('heading', {name:'Article not found'});
      await notFound.waitFor();
      assert.equal(page.url(), deepLink);
      await page.reload();
      await notFound.waitFor();
      assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex,nofollow');
      const resources = page.getByRole('link', {name:'See all resources'});
      assert.equal(new URL(await resources.getAttribute('href'), base).pathname, new URL(base + '/resources').pathname);
      await resources.click();
      await page.waitForURL(base + '/resources');
      await page.goBack();
      await notFound.waitFor();
      assert.equal(page.url(), deepLink);
    }

    await page.goto(local + '/#/listings?state=NJ');
    await page.waitForURL(local + '/listings?state=NJ');
    await page.getByRole('radio', {name:'NJ'}).waitFor();
    assert.ok(await page.getByRole('radio', {name:'NJ'}).isChecked());
    await page.getByRole('radio', {name:'NY'}).check();
    await page.waitForURL(local + '/listings?state=NY');
    await page.reload();
    assert.ok(await page.getByRole('radio', {name:'NY'}).isChecked());

    await page.goto(local + '/#/unsubscribe?token=fictional-opt-out');
    await page.waitForURL(local + '/unsubscribe#token=fictional-opt-out');
    assert.equal(new URL(page.url()).search, '', 'the legacy token stays in the fragment');
    await page.goto(local + '/#sample');
    await page.waitForURL(local + '/sample');
    await page.locator('#portal-sale-ready').waitFor();
    await page.reload();
    await page.locator('#portal-sale-ready').waitFor();
    assert.deepEqual(errors, []);
    console.log('Fixed public pages, Pages fallback and legacy links passed.');
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch(error => {console.error(error);process.exitCode = 1;});
