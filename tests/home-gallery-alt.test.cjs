const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const data = {window: {}};
vm.runInNewContext(fs.readFileSync(require.resolve('../home-gallery.js'), 'utf8'), data);
const items = data.window.__GALLERY__;

function verifyAlt(item) {
  assert.equal(typeof item.alt, 'string', item.src);
  assert.ok(item.alt.trim().split(/\s+/).length >= 5, item.src);
  assert.doesNotMatch(item.alt, /[<>"&]|DSC_\d+|\.jpe?g\b|by Xunchi Textiles/i);
}

test('all nine initial homepage photos have descriptive English alternatives', () => {
  const page = fs.readFileSync(require.resolve('../index.html'), 'utf8');
  assert.match(page, /id="grid"[^>]*data-limit="9"/);
  const initial = items.slice(0, 9);
  assert.equal(initial.length, 9);
  initial.forEach(verifyAlt);
  for (const item of initial.slice(0, 5)) {
    assert.ok(page.includes('alt="' + item.alt + '"'), item.src);
  }
});

test('all photos eligible for homepage refresh have distinct alternatives', () => {
  items.forEach(verifyAlt);
  assert.equal(new Set(items.map(item => item.alt)).size, items.length);
});
