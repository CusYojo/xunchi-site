const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

test('archived angles share one card and remain searchable by old reference', async t => {
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const catalog = process.env.ARCHIVE_URL || 'http://localhost:8765/products.html';
  await page.goto(catalog + '?year=2024', { waitUntil: 'domcontentloaded' });
  const items = await page.evaluate(() => window.__GALLERY__.filter(x => x.year === 2024));
  const cover = items[0].title.split(' · ')[0];
  const second = items[1].title.split(' · ')[0];
  const cards = page.locator('#grid .tile');
  assert.equal(await cards.filter({hasText:second}).count(), 0);
  await page.locator('#search-input').fill(second);
  await page.waitForFunction(() => document.querySelectorAll('#grid .tile').length === 1);
  assert.match(await cards.innerText(), new RegExp(cover));
  await cards.click();
  const views = page.locator('.view-strip button');
  assert.equal(await views.count(), 4);
  await views.nth(1).click();
  assert.equal(await page.locator('#download').getAttribute('href'), items[1].src);
});
