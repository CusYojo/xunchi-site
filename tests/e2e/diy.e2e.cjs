const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
for (const width of [390,1280]) {
  test('DIY catalog and image switching at ' + width, async t => {
    const browser = await chromium.launch({channel:'chrome'});
    t.after(() => browser.close());
    const page = await browser.newPage({viewport:{width,height:844}});
    page.setDefaultTimeout(12000);
    await page.goto((process.env.DIY_URL || 'http://localhost:8765/products.html') + '?category=diy-blanket#catalog',{waitUntil:'domcontentloaded'});
    const cards = page.locator('#grid button.tile');
    await cards.first().waitFor({state:'attached'});
    assert.equal(await cards.count(),12);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await cards.first().click();
    await page.locator('#view-strip button').nth(1).click();
    assert.match(await page.locator('#download').getAttribute('href'), /-print.webp/);
    await page.waitForFunction(() => {
      const img = document.querySelector('#lightbox img:not(#view-strip img)');
      return img && img.naturalWidth > 540 && img.src.endsWith('-print.webp');
    });
  });
}
