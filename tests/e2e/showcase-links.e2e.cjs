// With Playwright installed, run against python3 -B scripts/build_seo.py --preview:
// node --test tests/e2e/showcase-links.e2e.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const origin = process.env.SHOWCASE_ORIGIN || 'http://127.0.0.1:8765';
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
    const captions = page.locator('#grid a[href^="/products?year=2026&q="]');
    assert.equal(await captions.count(), 9);
    const checkLinks = async () => {
      const expected = await page.evaluate(() => window.__GALLERY__.map(item => ({
        alt: item.alt, sku: item.src.match(/collection-2026\/([a-z-]+)-(\d+)-\d+\.webp$/)?.slice(1)
      })));
      for (const card of await cards.all()) {
        const alt = await card.locator('img').getAttribute('alt');
        const [family, number] = expected.find(item => item.alt === alt).sku;
        const sku = 'XC-' + family.toUpperCase() + '-2026-' + number.padStart(3, '0');
        assert.equal(await card.locator('a').getAttribute('href'), '/products?year=2026&q=' + sku + '#catalog');
      }
    };
    await checkLinks();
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
    await checkLinks();
    assert.equal(await captions.first().getAttribute('href'), '/products?year=2026&q=XC-RIBBED-2026-010#catalog');
    const response = page.waitForResponse(r => r.request().isNavigationRequest());
    await captions.first().click();
    assert.equal((await response).status(), 200);
    await page.waitForLoadState('domcontentloaded');
    assert.equal(await page.locator('#year-filters .is-active').getAttribute('data-year'), '2026');
    assert.equal(await page.locator('#search-input').inputValue(), 'XC-RIBBED-2026-010');
    assert.equal(await page.locator('#grid > .tile').count(), 1);
    assert.match(await page.locator('#grid > .tile').innerText(), /XC-RIBBED-2026-010/);
    assert.deepEqual(errors, []);
    await page.close();
  }
});
