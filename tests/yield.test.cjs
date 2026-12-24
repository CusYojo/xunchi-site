const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const slug = 'knit-fleece-fabric-roll-yield-kg-to-metres';
const url = 'https://xunchitextile.com/resources/' + slug;

test('fleece guide uses full width for mass and whole cut blocks for yield', () => {
  const matching = JSON.parse(read('seo/outreach/articles.json')).articles.filter(a => a.slug === slug);
  assert.equal(matching.length, 1);
  const guide = matching[0];
  const kgPerMetre = 300 * 1.80 / 1000;
  const length = 27 / kgPerMetre;
  const body = JSON.stringify(guide.sections);
  assert.ok(body.includes(kgPerMetre + ' kg/m'));
  assert.ok(body.includes(length + ' m'));
  assert.ok(body.includes('USD ' + (4 * kgPerMetre).toFixed(2) + '/m'));
  const rows = Math.floor((100 * length - 80) / 120);
  const table = guide.sections.find(s => s.table).table;
  assert.deepEqual(table.rows, [176, 174].map(width => {
    const across = Math.floor(width / 88);
    return [width + ' cm', String(across), String(rows), String(rows * across)];
  }));
});

test('the roll guide is discoverable and cites both fabric measurement standards', () => {
  for (const file of ['llms.txt', 'resources/feed.xml', 'sitemap.xml']) {
    assert.ok(read(file).includes(url), file);
  }
  const page = read('resources/' + slug + '.html');
  assert.ok(page.includes('href="https://store.astm.org/d3774-18r24.html"'));
  assert.ok(page.includes('href="https://store.astm.org/d3776_d3776m-20r25.html"'));
  assert.ok(page.includes('href="https://xunchitextile.com/fabrics-and-textiles"'));
});
