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
  maximize: 'Raise what it\u2019s worth before you sell',
  plans: 'Free to look. Plus to go deep.',
  buy: 'Buying an HVAC company',
  guide: 'Selling an HVAC company in New Jersey and New York',
  resources: 'Resources',
  press: 'Press',
  value: 'What is your HVAC company worth?',
  listings: 'HVAC companies for sale',
  account: 'Buyer sign in',
  stories: 'Accounts of completed sales',
};

// The titles the build writes into each page's own HTML file (lib/siteMeta.ts).
const doorPages = {
  'buy/search-funds': ['Buying through Kalling as a search fund', 'Buy an HVAC company as a search fund | Kalling'],
  'buy/owner-operators': ['Buying your first company', 'Buy your first business: HVAC companies in NJ and NY | Kalling'],
  'buy/hvac-companies': ['Adding a neighbor\u2019s book to yours', 'Buy another HVAC company near yours | Kalling'],
  'buy/private-equity': ['Add-ons in New Jersey and New York', 'HVAC add-on acquisitions in NJ and NY | Kalling'],
  'buy/family-offices': ['A durable company, held longer', 'Buy a durable HVAC company for the long hold | Kalling'],
  'buy/co-buyers': ['Buying together', 'Buy a business together: co-buyers | Kalling'],
};

// A published article's built file, found and cited like any page.
doorPages['resources/what-a-buyer-looks-for'] = ['What a buyer looks for in an HVAC company', 'What a buyer looks for in an HVAC company | Kalling'];

// Two area pages, one per state: built files with their own titles, found and cited like any page.
doorPages['sell/north-jersey'] = ['Sell your HVAC business in North Jersey', 'Sell an HVAC business in North Jersey | Kalling'];
doorPages['sell/long-island'] = ['Sell your HVAC business in Long Island', 'Sell an HVAC business in Long Island | Kalling'];

const pageTitles = {
  sell: 'Sell your HVAC company | Kalling',
  maximize: 'Maximize your HVAC company\u2019s value | Kalling',
  plans: 'Buyer plans: Free and Plus | Kalling',
  buy: 'Buy an HVAC company | Kalling',
  guide: 'Selling an HVAC company in NJ and NY: the guide | Kalling',
  resources: 'Resources for HVAC owners and buyers | Kalling',
  press: 'Press | Kalling',
  value: 'What is my HVAC company worth? | Kalling',
  listings: 'HVAC companies for sale in NJ and NY | Kalling',
  account: 'Your buyer account | Kalling',
  stories: 'Owner stories | Kalling',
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
    const {pathname, search} = new URL(req.url, 'http://localhost');
    let path = resolve(dist, '.' + pathname);
    let file = null;
    if (path === dist || path.startsWith(dist + sep)) {
      const entry = await stat(path).catch(() => null);
      // Pages checks the file before the folder: /buy serves buy.html even though the buy/ folder of door
      // pages exists beside it; a folder redirects only when nothing else matches.
      const sibling = !pathname.endsWith('/') && !extname(pathname) ? await stat(path + '.html').catch(() => null) : null;
      if (sibling?.isFile()) {
        path += '.html';
      } else if (entry?.isDirectory()) {
        if (!pathname.endsWith('/')) {
          res.writeHead(301, {Location: pathname + '/' + search});
          res.end();
          return;
        }
        path = resolve(path, 'index.html');
      }
      file = await readFile(path).catch(() => null);
    }
    res.writeHead(file ? 200 : 404, {'Content-Type': file ? contentTypes[extname(path)] || 'application/octet-stream' : 'text/html'});
    res.end(file || fallback);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const local = 'http://127.0.0.1:' + server.address().port;
  const projectPath = '/pe-agents';
  const project = 'https://chulkara.github.io' + projectPath;
  let browser;
  try {
    const folder = await fetch(local + '/assets?fixture=1', {redirect:'manual'});
    assert.equal(folder.status, 301, 'directory requests without a slash redirect');
    assert.equal(folder.headers.get('location'), '/assets/?fixture=1');

    browser = await chromium.launch();
    const page = await browser.newPage({viewport:{width:390,height:844}});
    await page.addInitScript(() => localStorage.setItem('kalling-marketplace-demo-v1', 'true'));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route(project + '/**', async route => {
      const url = new URL(route.request().url());
      const response = await route.fetch({url:local + url.pathname.slice(projectPath.length) + url.search, maxRedirects:0});
      const headers = response.headers();
      if (response.status() === 301) headers.location = projectPath + headers.location;
      await route.fulfill({response, headers});
    });

    const assetErrors = [];
    const recordAssetError = response => {
      const {pathname} = new URL(response.url());
      // On a page in a folder (/buy/search-funds), the browser's preload scanner guesses './assets/...' against
      // the folder before the base-setting script has run; the parser refetches the right URL at once. The guess
      // 404s harmlessly, so only misses outside a page folder count.
      if (response.status() >= 400 && pathname.includes('/assets/') && !/\/(buy|resources|sell)\/assets\//.test(pathname)) {
        assetErrors.push(response.status() + ' ' + response.url());
      }
    };
    page.on('response', recordAssetError);
    for (const base of [local, project]) {
      for (const [path, [heading, title]] of Object.entries(doorPages)) {
        const url = base + '/' + path;
        const response = await page.goto(url);
        assert.equal(response.status(), 200, url + ' served the extensionless door page');
        assert.equal(page.url(), url);
        await page.getByRole('heading', {level:1, name:heading, exact:true}).waitFor();
        assert.equal(await page.title(), title, url + ' carries its own title in the built file');
        assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), 'https://kalling.co/' + path, url);
      }
      for (const [path, heading] of Object.entries(fixedPages)) {
        const url = base + '/' + path;
        const response = await page.goto(url);
        assert.equal(response.status(), 200, url + ' served the extensionless page');
        assert.ok(!response.request().redirectedFrom(), url + ' served without a redirect');
        assert.equal(page.url(), url);
        await page.getByRole('heading', {level:1, name:heading, exact:true}).waitFor();
        assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'index,follow', url + ' is open to search engines');
        assert.equal(await page.title(), pageTitles[path], url + ' carries its own title in the built file');
        assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), 'https://kalling.co/' + path, url + ' names its one address');
      }
    }
    // The project base is served by request interception, which page.request bypasses, so the files are
    // checked on the local server alone.
    // The area page answers like a page should: question headings, the counties, the other areas, and a phone fit.
    {await page.goto(local + '/sell/north-jersey');
     const t = await page.locator('body').innerText();
     for (const q of ['What is your company worth?', 'What is different about selling in New Jersey?', 'Who buys HVAC companies in North Jersey?', 'What does it cost?']) assert.ok(t.includes(q), 'question heading: ' + q);
     assert.match(t, /Bergen, Essex, Hudson, Passaic, Morris, Sussex and Warren counties/);
     assert.match(t, /Form C-9600/);
     assert.ok(await page.locator('a', {hasText: 'Selling in '}).count() >= 7, 'links to the other areas');
     const vp = page.viewportSize();
     await page.setViewportSize({width: 390, height: 844});
     await page.waitForTimeout(300);
     assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'the area page fits a phone');
     await page.setViewportSize(vp);}
    for (const base of [local]) {
      const map = await page.request.get(base + '/sitemap.xml');
      assert.equal(map.status(), 200, 'the sitemap is served');
      assert.ok((await map.text()).includes('https://kalling.co/sell'), 'the sitemap lists the real domain');
      const robots = await page.request.get(base + '/robots.txt');
      assert.equal(robots.status(), 200, 'the robots file is served');
      assert.ok((await robots.text()).includes('Sitemap: https://kalling.co/sitemap.xml'), 'the robots file points at the sitemap');
    }
    page.off('response', recordAssetError);
    assert.deepEqual(assetErrors, [], 'fixed pages load their assets from the site root');

    for (const base of [local, project]) {
      const deepLink = base + '/resources/no-such-article';
      const response = await page.goto(deepLink);
      assert.equal(response.status(), 404, 'direct visit served the Pages fallback');
      const notFound = page.getByRole('heading', {name:'Article not found'});
      await notFound.waitFor();
      assert.equal(page.url(), deepLink);
      await page.reload();
      await notFound.waitFor();
      assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex');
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
    // Dec 15: the sample portal opens on Home, with the one next step.
    await page.locator('.oh-next').waitFor();
    await page.reload();
    await page.locator('.oh-next').waitFor();
    assert.deepEqual(errors, []);
    console.log('Fixed public pages, Pages fallback and legacy links passed.');
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch(error => {console.error(error);process.exitCode = 1;});
