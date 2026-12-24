const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const enterprise = 'https://enterpriseleague.com/company/shaoxing-xunchi-textiles-co-ltd';
const profile = require('../seo/outreach/company-profile.json');

test('all indexed pages identify the manufacturer and cite verified exhibitor directories', () => {
  const root = path.resolve(__dirname, '..');
  const records = profile.publicRecords;
  assert.equal(new Set(records.map(r => r.url)).size, records.length);
  for (const booth of ['5.2K21', '5.2K32', '6.1-H27', '3C-E24']) {
    assert.ok(records.some(r => r.booth === booth), booth);
  }
  const documents = records.map(record => ({
    '@type': 'DigitalDocument',
    name: record.title,
    url: record.url,
    description: `${record.listedName}, booth ${record.booth}`
  }));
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
    assert.deepEqual(org.alternateName, [profile.brand, 'Shaoxing Xunchi Textile Co Ltd'], url);
    assert.deepEqual(org.sameAs, [enterprise], url);
    assert.deepEqual(org.subjectOf, documents, url);
  }
});

test('each factory page has one localized exhibitor list with direct PDF page links', () => {
  const root = path.resolve(__dirname, '..');
  const pages = {'5.2K21': 5, '6.1-H27': 6, '5.2K32': 8, '3C-E24': 321};
  for (const lang of ['en', 'de', 'es', 'fr', 'ja', 'ko', 'zh-CN', 'zh-HK']) {
    const folder = lang === 'en' ? '' : lang.toLowerCase();
    const html = fs.readFileSync(path.join(root, folder, 'factory.html'), 'utf8');
    const blocks = [...html.matchAll(/<section id="exhibitors"[^>]*>([\s\S]*?)<\/section>/g)];
    assert.equal(blocks.length, 1, lang);
    const body = blocks[0][1];
    const copy = require('../seo/locales/' + lang + '.json').pages.factory.exhibitors;
    const links = [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)];
    const profiles = links.filter(link => link[1] === enterprise);
    assert.equal(profiles.length, 1, lang);
    assert.equal(profiles[0][2], copy.companyProfile, lang);
    assert.ok(body.includes(copy.heading), lang);
    assert.ok(body.includes(copy.scope), lang);
    const rows = [...body.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => m[1]);
    assert.equal(rows.length, 4, lang);
    for (const {booth, url} of profile.publicRecords) {
      const href = url.split('#')[0] + '#page=' + pages[booth];
      const row = rows.find(r => r.includes('href="' + href + '"'));
      assert.ok(row && row.includes(booth) && row.includes(copy.events[booth]), lang + ' ' + booth);
    }
  }
});
