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
