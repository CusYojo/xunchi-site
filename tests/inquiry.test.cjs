const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
test('all canonical pages include one buyer-controlled WhatsApp inquiry with source', () => {
  const urls = [...fs.readFileSync('sitemap.xml','utf8').matchAll(/<loc>([^<]+)<\/loc>/g)];
  assert.ok(urls.length >= 57);
  for (const [,url] of urls) {
    const path = new URL(url).pathname.slice(1);
    const html = fs.readFileSync(path + (url.endsWith('/') ? 'index.html' : '.html'),'utf8');
    const links = [...html.matchAll(/href="(https:\/\/wa\.me\/[^"]+)"/g)];
    assert.equal(links.length,1,url);
    const target = new URL(links[0][1]);
    assert.equal(target.pathname,'/447421728433');
    assert.ok(target.searchParams.get('text').endsWith(url),url);
    assert.doesNotMatch(html,/\+86 0575/);
  }
});

test('all eight product and manufacturing locales offer the English RFQ directly', () => {
  for (const locale of ['en','de','es','fr','ja','ko','zh-CN','zh-HK']) {
    const prefix = locale === 'en' ? '' : locale.toLowerCase() + '/';
    for (const page of ['products','custom-blanket-manufacturing']) {
      const file = prefix + page + '.html';
      const source = fs.readFileSync(file, 'utf8');
      const links = [...source.matchAll(/<a [^>]*href="\/resources\/blanket-rfq.csv" download hreflang="en">([^<]+)<\/a>/g)];
      assert.equal(links.length, 1, file);
      if (page === 'products' && locale === 'en') {
        assert.ok(links[0].index < source.indexOf('class="controls reveal"'));
      }
      const label = JSON.parse(fs.readFileSync('seo/locales/' + locale + '.json', 'utf8')).common.rfqDownload;
      assert.match(label, /CSV/);
      assert.equal(links[0][1], label);
    }
  }
});
