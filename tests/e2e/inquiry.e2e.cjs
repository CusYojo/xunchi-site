// With Playwright installed, run against python3 -B scripts/build_seo.py --preview:
// node --test tests/e2e/inquiry.e2e.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const origin = 'http://127.0.0.1:8765';
const launchOptions = process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
test('WhatsApp quotes work on mobile and desktop without sharing tracking data', async t => {
  const browser = await chromium.launch(launchOptions);
  t.after(() => browser.close());
  for (const width of [375, 1366]) {
    const page = await browser.newPage({viewport:{width,height:850}, reducedMotion:'reduce'});
    await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    for (const path of ['/', '/products', '/de/factory', '/zh-cn/', '/resources/', '/resources/private-label-blanket-rfq-sample-approval-checklist']) {
      await page.goto(origin + path + '?utm_source=example');
      const link = page.locator('a[href^="https://wa.me/"]');
      await link.click({trial:true,timeout:4500});
      const box = await link.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width, path);
      const href = new URL(await link.getAttribute('href'));
      assert.equal(href.searchParams.get('text'), 'https://xunchitextile.com' + path);
    }
    await page.close();
  }
});
