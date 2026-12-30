const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('DIY catalog covers every numbered reference with previews', () => {
  const context = {window:{}};
  vm.runInNewContext(fs.readFileSync('gallery.js','utf8'), context);
  const photos = context.window.__GALLERY__.filter(p => p.category === 'diy-blanket');
  assert.equal(new Set(photos.map(p => p.src)).size, 81);
  assert.equal(new Set(photos.map(p => p.productId)).size, 12);
  for (const photo of photos) {
    assert.ok(fs.existsSync('.' + photo.src));
    assert.ok(fs.existsSync('.' + photo.thumb));
  }
  assert.match(fs.readFileSync('products.html','utf8'), /data-filter="diy-blanket"/);
});
