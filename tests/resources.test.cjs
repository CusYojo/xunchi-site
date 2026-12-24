const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const articles = JSON.parse(fs.readFileSync(path.join(root, 'seo/outreach/articles.json'), 'utf8')).articles;

test('published buyer articles retain company attribution, complete text, sources and honest language scope', () => {
  const hub = fs.readFileSync(path.join(root, 'resources/index.html'), 'utf8');
  const feed = fs.readFileSync(path.join(root, 'resources/feed.xml'), 'utf8');
  for (const a of articles) {
    const source = fs.readFileSync(path.join(root, `resources/${a.slug}.html`), 'utf8');
    assert.match(source, /<html lang="en">/);
    assert.match(source, /Prepared with AI assistance for Xunchi Textiles/);
    assert.ok(!source.includes('hreflang="de"'), 'No uncreated article translations advertised');
    assert.ok(source.includes(`href="https://xunchitextile.com/resources/${a.slug}"`));
    const graph = JSON.parse(source.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const article = graph.find(x => x['@type'] === 'Article');
    assert.equal(article.author['@id'], 'https://xunchitextile.com/#organization');
    assert.equal(article.headline, a.title);
    const esc = str => str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
    for (const s of a.sections) {
      assert.ok(source.includes(esc(s.heading)), s.heading);
      if (s.table) {
        assert.ok(source.includes('<table class="seo-table">'));
        for (const h of s.table.headers) assert.ok(source.includes(esc(h)), h);
      }
    }
    if (a.faq) {
      const faqSchema = graph.find(x => x['@type'] === 'FAQPage');
      assert.ok(faqSchema && faqSchema.mainEntity.length === a.faq.length);
    }
    for (const s of a.sources) assert.ok(source.includes(s.url.replace(/&/g, '&amp;')));
    assert.ok(hub.includes(a.slug)); assert.ok(feed.includes(a.slug));
  }
});

test('resources have no broken local asset/navigation links and expose the reading hub', () => {
  const files = ['resources/index.html', ...articles.map(a => `resources/${a.slug}.html`)];
  for (const filename of files) {
    const source = fs.readFileSync(path.join(root, filename), 'utf8');
    for (const m of source.matchAll(/(?:src|href)="([^"#]+)(?:#[^"]*)?"/g)) {
      let ref = m[1].split('?')[0];
      if (/^(https?:|mailto:|tel:)/.test(ref)) continue;
      let target = ref.startsWith('/') ? path.join(root, ref) : path.resolve(root, path.dirname(filename), ref);
      if (ref.endsWith('/')) target = path.join(target, 'index.html');
      assert.ok(!ref.endsWith('.html'), ref);
      if (!path.extname(target)) target += '.html';
      assert.ok(fs.existsSync(target), `${filename} → ${ref}`);
    }
  }
  assert.match(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), /href="\/resources\/"/);
});

test('the Cloudflare not-found page is noindex and links to the homepage and catalog', () => {
  const source = fs.readFileSync(path.join(root, '404.html'), 'utf8');
  assert.match(source, /<meta name="robots" content="noindex"/);
  assert.match(source, /<h1[^>]*>Page not found<\/h1>/);
  assert.match(source, /<a[^>]*href="\/"/);
  assert.match(source, /<a[^>]*href="\/products\.html"/);
});

test('buyer answers and citations are visible and match structured data', () => {
  for (const a of articles) {
    const page = fs.readFileSync(path.join(root, 'resources', a.slug + '.html'), 'utf8');
    assert.ok(a.faq?.length >= 2);
    const graph = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const entry = graph.find(x => x['@type'] === 'Article');
    assert.deepEqual(entry.citation, a.sources.map(s => s.url));
    assert.equal(entry.dateModified, a.modified || a.published);
    const answers = graph.find(x => x['@type'] === 'FAQPage').mainEntity;
    a.faq.forEach(({q,a},i) => {
      assert.equal(answers[i].name,q);
      assert.equal(answers[i].acceptedAnswer.text,a);
      assert.ok(page.split('<body')[1].includes(a.replaceAll('&','&amp;').replaceAll("'",'&#x27;')));
    });
  }
});

test('private label guide and public repository share a usable RFQ template', () => {
  const file = 'blanket-rfq.csv';
  const guide = articles.find(item => item.slug.startsWith('private-label-'));
  for (const page of ['resources/' + guide.slug + '.html', 'README.md', 'llms.txt']) {
    assert.ok(fs.readFileSync(path.join(root,page),'utf8').includes('/resources/' + file));
  }
  const rows = fs.readFileSync(path.join(root,'resources',file),'utf8').trim().split(/\r?\n/);
  assert.ok(rows.length >= 15);
  for (const row of rows) assert.equal(row.split(',').length,4);
});
