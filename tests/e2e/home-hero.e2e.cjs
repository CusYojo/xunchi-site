const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const origin = process.env.SHOWCASE_ORIGIN || 'http://127.0.0.1:8766';
const launchOptions = process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};

for (const width of [390, 1280]) {
  test(`homepage hero shows real 2026 products with catalog and inquiry links at ${width}px`, async t => {
    const browser = await chromium.launch(launchOptions);
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    await page.route('**/*', route => {
      if (new URL(route.request().url()).origin !== new URL(origin).origin) return route.abort();
      return route.continue();
    });
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    const hero = page.locator('.hero');
    const photos = hero.locator('a[href*="q=XC-"] img');
    assert.equal(await photos.count(), 3);
    const visibleArea = [];
    for (const number of ['010', '002', '008']) {
      const sku = 'XC-RIBBED-2026-' + number;
      const link = hero.locator('a[href*="' + sku + '"]');
      const target = new URL(await link.getAttribute('href'), origin);
      assert.equal(target.pathname, '/products');
      assert.equal(target.searchParams.get('year'), '2026');
      assert.equal(target.searchParams.get('q'), sku);
      assert.equal(target.hash, '#catalog');
      const image = link.locator('img');
      const src = await image.evaluate(async img => {
        await img.decode();
        return new URL(img.currentSrc).pathname;
      });
      assert.match(src, new RegExp('/collection-2026/ribbed-' + number.slice(1) + '-[0-9]{2}(-sm)?[.]webp$'));
      assert.ok(await image.isVisible(), sku);
      const rect = await image.boundingBox();
      const w = Math.min(width, rect.x + rect.width) - Math.max(0, rect.x);
      const h = Math.min(844, rect.y + rect.height) - Math.max(0, rect.y);
      visibleArea.push(Math.max(0, w) * Math.max(0, h));
    }
    assert.ok(Math.max(...visibleArea) > 10000, 'first viewport should show a product before scrolling');
    assert.ok(await hero.locator('a[href^="/products"]:not([href*="q="])').first().isVisible());
    assert.ok(await hero.locator('a[href="#contact"]').isVisible());
    assert.equal(await page.locator('#contact').count(), 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  });
}
