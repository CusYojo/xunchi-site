const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const domain = 'https://xunchitextile.com';
const languages = ['en', 'de', 'fr', 'es', 'ja', 'ko', 'zh-CN', 'zh-HK'];
const langDir = lang => lang.toLowerCase();
const programsRoute = 'custom-blanket-programs';
const routes = ['', 'products', 'fabrics-and-textiles', 'factory', 'custom-blanket-manufacturing', programsRoute];
const urlFor = (lang, route) => domain + (lang === 'en' ? '/' : `/${langDir(lang)}/`) + route;
const fileFor = (lang, route) => path.join(root, lang === 'en' ? '' : langDir(lang), route ? `${route}.html` : 'index.html');
const read = (lang, route) => fs.readFileSync(fileFor(lang, route), 'utf8');

test('all 48 core pages have self canonicals and reciprocal eight-language alternates', () => {
  for (const lang of languages) for (const route of routes) {
    const html = read(lang, route);
    assert.match(html, new RegExp(`<html lang="${lang}">`));
    const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
    assert.equal(canonical.length, 1);
    assert.equal(canonical[0][1], urlFor(lang, route));
    const alternates = new Map([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m => [m[1], m[2]]));
    assert.equal(alternates.size, languages.length + 1);
    for (const other of languages) assert.equal(alternates.get(other), urlFor(other, route));
    assert.equal(alternates.get('x-default'), urlFor('en', route));
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    assert.match(html, /<meta name="description"\s+content="[^\"]{35,}"/);
    assert.match(html, /class="language-switcher"/);
    assert.match(html, /mailto:xunwzy@zjxcfzp.com/);
  }
});

test('sitemap contains exactly the final canonical URLs and robots exposes it', () => {
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const articles = JSON.parse(fs.readFileSync(path.join(root, 'seo/outreach/articles.json'), 'utf8')).articles;
  const expected = languages.flatMap(lang => routes.map(route => urlFor(lang, route))).concat(
    `${domain}/resources/`, ...articles.map(a => `${domain}/resources/${a.slug}`));
  assert.deepEqual(urls.sort(), expected.sort());
  assert.match(fs.readFileSync(path.join(root, 'robots.txt'), 'utf8'), /Sitemap: https:\/\/xunchitextile.com\/sitemap.xml/);
});

test('structured data is valid and FAQs match visible answers', () => {
  for (const lang of languages) for (const route of routes) {
    const html = read(lang, route);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.ok(blocks.length > 0);
    const entities = blocks.flatMap(m => { const data = JSON.parse(m[1]); return data['@graph'] || [data]; });
    const organization = entities.find(e => e['@type'] === 'Organization');
    assert.equal(organization['@id'], domain + '/#organization');
    assert.equal(organization.address.streetAddress, 'Room 704, Huaxin Building, Paojiang');
    for (const e of entities.filter(e => e['@type'] === 'FAQPage')) for (const question of e.mainEntity) {
      const text = html.replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      const decode = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
      assert.ok(decode(text).includes(question.name), question.name);
      assert.ok(decode(text).includes(question.acceptedAnswer.text), question.acceptedAnswer.text);
    }
  }
});

test('localized main content is static, assets exist, and internal links resolve', () => {
  for (const lang of languages) for (const route of routes) {
    const file = fileFor(lang, route), html = fs.readFileSync(file, 'utf8');
    if (lang !== 'en') {
      const main = html.match(/<main[\s\S]*?<\/main>/)[0];
      assert.ok(main.length > (lang.startsWith('zh-') ? 2000 : 3000), file);
      assert.ok(!main.includes('This extra context helps buyers and AI-driven search tools'));
      if (route === 'products') assert.equal((main.match(/class="seo-product"/g) || []).length, 6);
    }
    for (const match of html.matchAll(/(?:href|src)="([^"#]+)(?:#[^"]*)?"/g)) {
      const ref = match[1].split('?')[0];
      if (/^(?:https?:|mailto:|tel:|data:)/.test(ref)) continue;
      let resolved = ref.startsWith('/') ? path.join(root, ref) : path.resolve(path.dirname(file), ref);
      if (ref.endsWith('/')) resolved = path.join(resolved, 'index.html');
      else if (!path.extname(ref)) resolved += '.html';
      assert.ok(fs.existsSync(resolved), `${file}: ${ref}`);
    }
  }
});

test('GEO assets: llms.txt exists and product and fabric pages expose comparison tables and schema', () => {
  const llms = fs.readFileSync(path.join(root, 'llms.txt'), 'utf8');
  assert.match(llms, /https:\/\/xunchitextile\.com\/products/);
  assert.match(llms, /https:\/\/xunchitextile\.com\/fabrics-and-textiles/);
  assert.match(llms, /https:\/\/xunchitextile\.com\/zh-hk\//);
  assert.match(llms, /https:\/\/xunchitextile\.com\/resources\//);
  for (const lang of languages) {
    const html = read(lang, 'products');
    assert.match(html, /<table class="seo-table">/);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    const entities = blocks.flatMap(m => { const data = JSON.parse(m[1]); return data['@graph'] || [data]; });
    const itemList = entities.find(e => e['@type'] === 'ItemList');
    assert.ok(itemList && itemList.itemListElement.length === 6, `${lang}/products missing 6-family ItemList`);
    const collection = entities.find(e => e['@type'] === 'CollectionPage');
    assert.equal(collection.mainEntity['@id'], itemList['@id']);
    for (const [i, entry] of itemList.itemListElement.entries()) {
      assert.equal(entry['@type'], 'ListItem');
      assert.equal(entry.position, i + 1);
      assert.ok(entry.name && entry.description && entry.image && entry.url);
      assert.equal(entry.item?.['@type'], undefined, 'Category lists must name product families');
      const familyUrl = new URL(entry.url);
      assert.equal(familyUrl.origin + familyUrl.pathname, urlFor(lang, 'products'));
      assert.ok(html.includes(`id="${familyUrl.hash.slice(1)}"`), entry.url);
    }
    const fabricsHtml = read(lang, 'fabrics-and-textiles');
    assert.match(fabricsHtml, /<table class="seo-table">/);
  }
});

test('localized product terminology and custom programs are visible without JavaScript', () => {
  for (const lang of languages) {
    const href = `/${lang === 'en' ? '' : langDir(lang) + '/'}${programsRoute}`;
    const catalog = read(lang, 'products');
    const guide = read(lang, 'custom-blanket-manufacturing');
    const program = read(lang, programsRoute);
    const terms = catalog.match(/<div id="blanket-types"[\s\S]*?<\/div>/)?.[0];
    assert.ok(terms, `${lang} catalog must expose buyer terminology and applications`);
    assert.ok((terms.match(/<h2>/g) || []).length >= 4, lang);
    assert.ok(catalog.includes(`href="${href}"`), lang);
    assert.ok(guide.includes(`href="${href}"`), lang);
    assert.match(program, /id="documentation"/);
    assert.match(program, /href="\/#certificates"/);
    assert.match(program, /Facility and Merchandise Authorization/);
    assert.match(program, /href="https:\/\/impact\.disney\.com\//);
    const schema = JSON.parse(program.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const service = schema['@graph'].find(entity => entity['@type'] === 'Service');
    assert.equal(service.provider['@id'], `${domain}/#organization`);
    assert.equal(service.url, urlFor(lang, programsRoute));
  }
  const llms = fs.readFileSync(path.join(root, 'llms.txt'), 'utf8');
  for (const lang of languages) assert.ok(llms.includes(urlFor(lang, programsRoute)), lang);
});

test('homepage HTML exposes the first five curated showcase images and category links', () => {
  const source = fs.readFileSync(path.join(root, 'home-gallery.js'), 'utf8');
  const curated = JSON.parse(source.match(/window\.__GALLERY__\s*=\s*(\[[\s\S]*\]);/)[1]).slice(0, 5);
  const showcase = read('en', '').match(/<section id="catalog"[\s\S]*?<\/section>/)[0];
  const cards = [...showcase.matchAll(/<a class="tile" href="([^"]+)">\s*<img src="([^"]+)" alt="([^"]+)"[^>]*>\s*<div class="meta"><strong>([^<]+)<\/strong><\/div>\s*<\/a>/g)];
  assert.equal(cards.length, 5);
  for (const [i, [, href, src, alt, caption]] of cards.entries()) {
    const item = curated[i];
    const categoryUrl = new URL(href, domain);
    assert.equal(categoryUrl.pathname, '/products');
    assert.equal(categoryUrl.searchParams.get('category'), item.category);
    const expectedPhoto = item.showcaseImage || 'assets/img/product-thumbs/' + item.src.split('/img/products/')[1];
    assert.equal(src, '/' + expectedPhoto);
    assert.equal(alt, item.alt);
    assert.ok(caption.trim());
  }
});

test('core anchors use canonical routes and keep working filters and fragments', () => {
  const pages = new Map(languages.flatMap(lang => routes.map(route =>
    [urlFor(lang, route), read(lang, route)])));
  pages.set(domain + '/resources/', fs.readFileSync(path.join(root, 'resources/index.html'), 'utf8'));
  pages.set(domain + '/resources/blanket-rfq.csv', fs.readFileSync(path.join(root, 'resources/blanket-rfq.csv'), 'utf8'));
  for (const [page, source] of pages) {
    if (page.endsWith('/resources/')) continue;
    for (const [, ref] of source.matchAll(/<a\s[^>]*?href="([^"]+)"/g)) {
      const link = new URL(ref, page);
      if (link.origin !== domain) continue;
      const target = pages.get(link.origin + link.pathname);
      assert.ok(target, page + ' → ' + ref);
      if (link.hash) assert.ok(target.includes('id="' + link.hash.slice(1) + '"'), page + ' → ' + ref);
      if (link.searchParams.has('category')) assert.equal(link.pathname, '/products');
    }
  }
  for (const lang of languages) {
    const html = read(lang, 'products');
    if (lang !== 'en') {
      assert.ok(html.includes('href="/products#catalog"'), lang);
      continue;
    }
    for (const family of ['flannel', 'sherpa', 'polar-fleece', 'coral-fleece', 'double-ply', 'picnic']) {
      assert.ok(html.includes('href="/products?category=' + family + '#catalog"'), lang + ': ' + family);
    }
  }
});

test('localized factory galleries show all six workshop photos with descriptive alternatives', () => {
  const unique = new Set();
  for (const lang of languages.filter(code => code !== 'en')) {
    const source = read(lang, 'factory');
    const pictures = [...source.matchAll(/<img src="\/(assets\/img\/factory\/img_fac(\d+)\.jpg)" alt="([^"]*)"([^>]+)>/g)];
    assert.deepEqual(pictures.map(m => Number(m[2])), [0,1,2,3,4,6],lang);
    for (const [,file,,alt,attrs] of pictures) {
      assert.ok(fs.existsSync(path.join(root,file)));
      assert.ok(alt.length >= 6 && !/— \d+$/.test(alt) && !unique.has(alt), alt);
      unique.add(alt);
      for (const attr of ['loading="lazy"', 'width="1024"', 'height="768"']) assert.ok(attrs.includes(attr));
    }
  }
});
