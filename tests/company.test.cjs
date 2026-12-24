const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const profile = require('../seo/outreach/company-profile.json');

test('all indexed pages identify the manufacturer and cite the exhibitor directory', () => {
  const root = path.resolve(__dirname, '..');
  const [record] = profile.publicRecords;
  const urls = [...fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)];
  assert.ok(urls.length >= 48);
  for (const [,url] of urls) {
    const route = new URL(url).pathname;
    const file = path.join(root, route + (route.endsWith('/') ? 'index.html' : '.html'));
    const html = fs.readFileSync(file, 'utf8');
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const org = graph.find(item => item['@type'] === 'Organization');
    assert.equal(org.name, profile.name, url);
    assert.equal(org.legalName, profile.chineseName, url);
    assert.deepEqual(org.alternateName, [profile.brand, record.listedName.split(' / ')[0]], url);
    assert.deepEqual(org.subjectOf, {'@type':'DigitalDocument', name:record.title, url:record.url}, url);
  }
});
