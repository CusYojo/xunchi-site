const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium } = require('playwright');

const catalog = process.env.CATALOG_URL || 'http://localhost:8765/products.html?year=2026';

test('HD loading, fallback, changing view and closing while loading', async t => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(10000);
  const gates = Array.from({ length: 3 }, () => Promise.withResolvers());
  t.after(() => gates.forEach(gate => gate.resolve()));
  await page.route(/\/ribbed-05-0[123]\.webp(?:\?.*)?$/, async route => {
    const index = Number(route.request().url().match(/ribbed-05-0(\d)/)[1]) - 1;
    await gates[index].promise;
    if (index === 1) await route.abort();
    else await route.continue();
  });
  await page.goto(catalog, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('#grid button.tile').filter({ hasText: 'XC-RIBBED-2026-005' }).click();
  const status = page.locator('#lightbox-status');
  const loading = async () => {
    await status.waitFor({ state: 'visible', timeout: 3000 });
    assert.match(await status.innerText(), /Loading HD image…/);
  };
  await loading();
  gates[0].resolve();
  await page.waitForFunction(() => {
    const img = document.querySelector('#lightbox-img');
    return img.naturalWidth && img.src.includes('ribbed-05-01.webp');
  });
  await status.waitFor({ state: 'hidden' });
  assert.equal(await status.evaluate(el => el.hidden), true);

  await page.keyboard.press('ArrowRight');
  await loading();
  gates[1].resolve();
  await status.filter({ hasText: 'HD image unavailable' }).waitFor({ state: 'visible' });
  assert.match(await page.locator('#lightbox-img').getAttribute('src'), /ribbed-05-02-sm\.webp/);
  await page.keyboard.press('ArrowRight');
  await loading();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#lightbox').getAttribute('aria-hidden'), 'true');
  gates[2].resolve();
  await status.waitFor({ state: 'hidden' });
  assert.equal(await status.evaluate(el => el.hidden), true);
});
