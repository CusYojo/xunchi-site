// With Playwright installed, run against python3 -B scripts/build_seo.py --preview:
// node --test tests/e2e/showcase-links.e2e.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const origin = 'http://127.0.0.1:8765';
const launchOptions = process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};

test('showcase photos open the viewer while captions navigate to filtered products', async t => {
  const browser = await chromium.launch(launchOptions);
  t.after(() => browser.close());
  for (const width of [390, 1366]) {
    const page = await browser.newPage({ viewport: {width, height: 860}, reducedMotion: 'reduce' });
    await page.route('**/*', route => {
      const req = route.request();
      if (!req.url().startsWith(origin + '/') || req.resourceType() === 'image') return route.abort();
      return route.continue();
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + '/');
    const cards = page.locator('#grid > .tile');
    const captions = page.locator('#grid a[href^="/products?category="]');
    assert.equal(await captions.count(), 9);
    assert.equal(await page.locator('#grid button a, #grid a button').count(), 0);
    const overflow = await cards.evaluateAll(tiles => tiles.filter(tile => {
      const caption = tile.querySelector('a').getBoundingClientRect();
      const bounds = tile.getBoundingClientRect();
      return caption.width < 1 || caption.left < bounds.left - 1 || caption.right > bounds.right + 1 ||
        caption.top < bounds.top - 1 || caption.bottom > bounds.bottom + 1;
    }).map(tile => tile.dataset.type));
    assert.deepEqual(overflow, [], 'clipped captions at ' + width);
    await cards.first().locator('button').click({ position: { x: 25, y: 25 } });
    assert.equal(await page.locator('#lightbox').getAttribute('aria-hidden'), 'false');
    await page.keyboard.press('Escape');
    await page.locator('#refresh-showcase').click();
    assert.equal(await captions.count(), 9);
    for (const card of await cards.all()) {
      const link = new URL(await card.locator('a').getAttribute('href'), origin);
      assert.equal(link.searchParams.get('category'), await card.getAttribute('data-type'));
      assert.ok(link.hash);
    }
    const response = page.waitForResponse(r => r.request().isNavigationRequest());
    await captions.first().click();
    assert.equal((await response).status(), 200);
    await page.waitForLoadState('domcontentloaded');
    assert.equal(await page.locator('#category-filters .is-active').getAttribute('data-filter'), 'double-ply');
    assert.equal(await page.locator('#grid [data-type="double-ply"]').count(), 24);
    assert.deepEqual(errors, []);
    await page.close();
  }
});
