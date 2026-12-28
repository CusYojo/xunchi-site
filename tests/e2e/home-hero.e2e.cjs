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
    const rail = hero.locator('.blanket-photos');
    const photos = rail.locator('a[href*="q=XC-"] img');
    assert.equal(await photos.count(), 6);
    const bounds = await rail.boundingBox();
    assert.ok(await rail.evaluate(el => el.scrollWidth > el.clientWidth &&
      ['auto', 'scroll'].includes(getComputedStyle(el).overflowX)), 'native horizontal scrolling');
    const visibleArea = [];
    for (const number of ['010', '002', '008', '006', '001', '007']) {
      const sku = 'XC-RIBBED-2026-' + number;
      const link = rail.locator('a[href*="' + sku + '"]');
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
      const w = Math.min(width, bounds.x + bounds.width, rect.x + rect.width) - Math.max(0, bounds.x, rect.x);
      const h = Math.min(844, bounds.y + bounds.height, rect.y + rect.height) - Math.max(0, bounds.y, rect.y);
      visibleArea.push(Math.max(0, w) * Math.max(0, h));
    }
    assert.ok(visibleArea.filter(area => area > 10000).length >= 2, 'two products visible before scrolling');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const offset = () => rail.evaluate(el => el.scrollLeft);
    const move = async selector => {
      await rail.evaluate(el => {
        el.dataset.scrollSettled = 'false';
        el.addEventListener('scrollend', () => { el.dataset.scrollSettled = 'true'; }, { once: true });
      });
      await hero.locator(selector).click({ timeout: 5000 });
      await hero.locator('.blanket-photos[data-scroll-settled="true"]').waitFor({ timeout: 5000 });
      return offset();
    };
    const start = await offset();
    assert.ok((await move('[data-hero-next]')) > start + 20, 'next moves the rail forward');
    assert.ok(Math.abs((await move('[data-hero-prev]')) - start) <= 2, 'previous restores the first products');
    assert.ok(await hero.locator('a[href^="/products"]:not([href*="q="])').first().isVisible());
    assert.ok(await hero.locator('a[href="#contact"]').isVisible());
    assert.equal(await page.locator('#contact').count(), 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  });
}
