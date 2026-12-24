// With Playwright installed, run against python3 -B scripts/build_seo.py --preview:
// node --test tests/e2e/factory.e2e.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const origin = 'http://127.0.0.1:8765';
const launchOptions = process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
test('factory gallery loads six full images in one or three columns', async t => {
  const browser = await chromium.launch(launchOptions);
  t.after(() => browser.close());
  for (const width of [375,1366]) {
    const page = await browser.newPage({viewport:{width,height:820}});
    await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    await page.goto(origin + '/ja/factory');
    const gallery = page.locator('.seo-factory-gallery');
    const images = gallery.locator('img');
    assert.equal(await images.count(),6);
    await images.last().scrollIntoViewIfNeeded();
    await images.evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())));
    const positions = await images.evaluateAll(nodes => nodes.map(img => {
      const r = img.getBoundingClientRect();
      return [r.x, r.right, img.naturalWidth, img.naturalHeight];
    }));
    assert.equal(new Set(positions.map(p => p[0])).size,width === 375 ? 1 : 3);
    for (const [left,right,w,h] of positions) {
      assert.ok(left >= 0 && right <= width);
      assert.deepEqual([w,h],[1024,768]);
    }
    await page.close();
  }
});
