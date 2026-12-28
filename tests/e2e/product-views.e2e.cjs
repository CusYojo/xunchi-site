const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium } = require('playwright');

const catalog = process.env.CATALOG_URL || 'http://localhost:8765/products.html?year=2026';

for (const width of [390, 1280]) {
  test(`one card per style and six views inside 005 at ${width}px`, async t => {
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    page.setDefaultTimeout(10000);
    await page.goto(catalog, { waitUntil: 'domcontentloaded' });
    assert.match(await page.locator('#catalog-results').innerText(), /of 58 products/);
    const cards = page.locator('#grid button.tile');
    const more = page.locator('#catalog-more');
    await more.click();
    await more.click();
    assert.equal(await cards.count(), 58);
    assert.ok(await more.isHidden());
    const style = cards.filter({ hasText: 'XC-RIBBED-2026-005' });
    assert.equal(await style.count(), 1);
    await style.click();
    const views = page.locator('.view-strip button');
    assert.equal(await views.count(), 6);
    const selected = () => page.locator('#download').getAttribute('href');
    const first = await selected();
    assert.match(first, /ribbed-05-/);
    await views.last().click();
    assert.match(await selected(), /ribbed-05-/);
    assert.notEqual(await selected(), first);
    await page.keyboard.press('ArrowRight');
    assert.equal(await selected(), first);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#lightbox').getAttribute('aria-hidden'), 'true');
    assert.equal(await cards.count(), 58);
  });
}
