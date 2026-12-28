const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../script.js'), 'utf8');
const sample = (count = 60) => Array.from({ length: count }, (_, i) => ({ src: `https://cdn.example/img/products/2023/sherpa/${i}.jpg`, title: `Design ${i}`, category: 'sherpa', year: 2023 }));
function browser(items = sample(), { showcase = false, observer = true, reducedMotion = false, viewportTop = 1000 } = {}) {
  const all = [], images = [], timers = new Map(), intervals = [], observers = [];
  let document, nextTimer = 0;
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.style = {}; this.handlers = {}; this.attributes = {}; this._classes = new Set(); all.push(this);
      this.classList = { add: (...v) => v.forEach(x => this._classes.add(x)), remove: (...v) => v.forEach(x => this._classes.delete(x)), contains: v => this._classes.has(v), toggle: (v, force) => { const enabled = force ?? !this._classes.has(v); enabled ? this._classes.add(v) : this._classes.delete(v); return enabled; } };
    }
    set className(value) { this._classes = new Set(value.split(/\s+/)); }
    get className() { return [...this._classes].join(' '); }
    set innerHTML(value) { this._html = value; this.children = []; const match = value.match(/<img src="([^"]+)"/); if (match) { const image = new Element('img'); image.src = match[1]; this.appendChild(image); } }
    get innerHTML() { return this._html || ''; }
    appendChild(node) { if (node.fragment) node.children.forEach(child => this.appendChild(child)); else { this.children.push(node); node.parentNode = this; node.parentElement = this; } return node; }
    append(...nodes) { nodes.forEach(node => this.appendChild(node)); }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
    after(node) { this.parentNode?.appendChild(node); }
    setAttribute(name, value) { this.attributes[name] = String(value); if (name.startsWith('data-')) this.dataset[name.slice(5)] = String(value); }
    getAttribute(name) { return this.attributes[name] ?? null; }
    hasAttribute(name) { return name in this.attributes; }
    removeAttribute(name) { delete this.attributes[name]; if (name === 'src') delete this.src; }
    addEventListener(name, handler) { (this.handlers[name] ||= []).push(handler); }
    querySelectorAll(selector) { const descendants = this.children.flatMap(child => [child, ...child.querySelectorAll('*')]); return descendants.filter(node => selector === '*' || selector === 'img' && node.tagName === 'IMG' || selector === '.nav' && node.classList.contains('nav') || selector.includes('a[href]') && node.tagName === 'A' && node.href || selector.includes('.tile') && node.classList.contains('tile') || selector.includes('.reveal') && node.classList.contains('reveal') || selector.includes('button') && node.tagName === 'BUTTON' || selector.includes('[data-close]') && node.hasAttribute('data-close')); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    focus() { document.activeElement = this; }
    contains(node) { return node === this || this.querySelectorAll('*').includes(node); }
    getClientRects() { return [{}]; }
    getBoundingClientRect() { return { top: viewportTop, bottom: viewportTop + 320 }; }
  }
  const nodes = Object.fromEntries(['grid', 'search-input', 'lightbox', 'lightbox-img', 'lightbox-cap', 'download', 'zoom', 'refresh-showcase', 'year'].map(id => { const node = new Element(['download'].includes(id) ? 'a' : ['zoom','refresh-showcase'].includes(id) ? 'button' : 'div'); node.id = id; return [id, node]; }));
  if (showcase) nodes.grid.dataset.limit = '9';
  const header = new Element('header'), toggle = new Element('button'), nav = new Element('nav'), close = new Element('button');
  header.className = 'site-header'; toggle.className = 'nav-toggle'; nav.className = 'nav'; close.setAttribute('data-close','');
  header.append(toggle, nav); const figure = new Element('figure'); figure.append(nodes['lightbox-img']); nodes.lightbox.append(close, figure, nodes.zoom, nodes.download);
  const years = ['all','2025','2023'].map(year => { const node = new Element('button'); node.dataset.year = year; return node; });
  const categories = ['all','sherpa'].map(filter => { const node = new Element('button'); node.dataset.filter = filter; return node; });
  document = { handlers: {}, getElementById: id => all.find(node => node.id === id) || null, createElement: tag => new Element(tag), createDocumentFragment: () => Object.assign(new Element(), { fragment: true }), querySelectorAll: selector => selector === '#year-filters .chip' ? years : selector === '#category-filters .chip' ? categories : selector === '.nav a' || selector === '.btn-copy' ? [] : selector.includes('.reveal') ? all.filter(node => node.classList.contains('reveal') && (!selector.includes(':not') || !node.classList.contains('is-in'))) : [], querySelector: selector => selector === '.site-header' ? header : selector === '.nav-toggle' ? toggle : selector === '.nav' ? nav : selector.includes('[data-prev]') || selector.includes('[data-next]') ? null : null, addEventListener(name, handler) { (this.handlers[name] ||= []).push(handler); }, documentElement: new Element('html'), body: new Element('body') };
  document.body.append(header, nodes.grid, nodes['search-input'], nodes.lightbox); document.activeElement = document.body;
  class Image { constructor() { images.push(this); } }
  class IntersectionObserver { constructor(callback) { this.callback = callback; this.observed = []; observers.push(this); } observe(node) { this.observed.push(node); } unobserve(node) { this.observed = this.observed.filter(x => x !== node); } disconnect() { this.observed = []; } }
  const window = { __GALLERY__: items, matchMedia: query => ({ matches: query.includes('prefers-reduced-motion') && reducedMotion, addEventListener() {} }) };
  const context = { window, document, navigator: {}, Image, console, setTimeout: callback => { timers.set(++nextTimer, callback); return nextTimer; }, clearTimeout: id => timers.delete(id), setInterval: callback => intervals.push(callback), clearInterval() {} };
  if (observer) { window.IntersectionObserver = IntersectionObserver; context.IntersectionObserver = IntersectionObserver; }
  vm.runInNewContext(source, context);
  const fire = (node, name, event = {}) => (node.handlers[name] || []).forEach(handler => handler({ target: node, preventDefault() {}, stopPropagation() {}, ...event }));
  return { nodes, images, intervals, observers, years, header, toggle, document, fire, get: id => document.getElementById(id), flush: () => { const callbacks = [...timers.values()]; timers.clear(); callbacks.forEach(callback => callback()); } };
}
test('catalog initially renders 24 and show more preserves previous nodes', () => {
  const ui = browser();
  assert.equal(ui.nodes.grid.children.length, 24);
  const first = ui.nodes.grid.children[0];
  ui.fire(ui.get('catalog-more'), 'click');
  assert.equal(ui.nodes.grid.children.length, 48);
  assert.equal(ui.nodes.grid.children[0], first);
  assert.match(ui.get('catalog-results').textContent, /48.*60/);
});
test('gallery deduplication and sorting leave the original data untouched', () => {
  const items = [...sample(2).reverse()]; items.push(items[0]); const before = JSON.stringify(items);
  const ui = browser(items);
  assert.equal(JSON.stringify(items), before);
  assert.equal(ui.nodes.grid.children.length, 2);
});
test('search input waits until the debounce completes', () => {
  const ui = browser(); const first = ui.nodes.grid.children[0];
  ui.nodes['search-input'].value = 'missing design'; ui.fire(ui.nodes['search-input'],'input');
  assert.equal(ui.nodes.grid.children[0], first);
  ui.flush(); assert.match(ui.get('catalog-results').textContent, /0/);
});
test('year fallback still works and states the actual collection year', () => {
  const ui = browser(sample(2)); ui.fire(ui.years[1], 'click');
  assert.equal(ui.nodes.grid.children.length, 2);
  assert.match(ui.get('catalog-results').textContent, /2023/);
  assert.match(ui.get('catalog-results').textContent, /2025/);
});
test('homepage has no automatic rotation but retains manual refresh', () => {
  const ui = browser(sample(20), { showcase: true });
  assert.equal(ui.intervals.length, 0); const first = ui.nodes.grid.children[0];
  ui.fire(ui.nodes['refresh-showcase'],'click');
  assert.equal(ui.nodes.grid.children.length, 9); assert.notEqual(ui.nodes.grid.children[0], first);
});
test('showcase opens and refreshes with a collage from the curated blanket photos', () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(require.resolve('../home-gallery.js'), 'utf8'), context);
  const ui = browser(context.window.__GALLERY__, { showcase: true });
  const grid = ui.nodes.grid;
  const firstTypes = Array.from(grid.children.slice(0, 4), tile => tile.dataset.type);
  assert.deepEqual(firstTypes, Array.from(context.window.__GALLERY__.slice(0, 4), item => item.category));
  const photos = () => grid.children.map(tile => tile.querySelector('img').src);
  const initialPhotos = photos();
  const lead = grid.children[0].querySelector('img');
  const first = context.window.__GALLERY__[0];
  assert.equal(first.showcaseImage, first.src);
  assert.equal(lead.src, '/assets/img/collection-2026/ribbed-10-02.webp');
  assert.equal(first.thumb, '/assets/img/collection-2026/ribbed-10-02-sm.webp');
  ui.fire(grid.children[0], 'click');
  assert.equal(ui.nodes['lightbox-img'].src, lead.src);
  ui.nodes['lightbox-img'].onerror();
  assert.equal(ui.nodes['lightbox-img'].src, first.thumb);
  ui.fire(ui.document, 'keydown', { key: 'Escape' });
  ui.fire(lead, 'error');
  assert.equal(lead.src, first.thumb);
  ui.fire(ui.nodes['refresh-showcase'], 'click');
  assert.equal(grid.children.length, 9);
  const refreshedPhotos = photos();
  assert.deepEqual(refreshedPhotos.slice(0, 2), initialPhotos.slice(0, 2));
  assert.ok(refreshedPhotos.slice(0, 5).every(src => initialPhotos.includes(src)));
  assert.equal(new Set(refreshedPhotos).size, refreshedPhotos.length);
});
test('a failed catalog preview does not request the large original image', () => {
  const items = sample(1), ui = browser(items), img = ui.nodes.grid.children[0].querySelector('img');
  ui.fire(img, 'error'); assert.notEqual(img.src, items[0].src);
});
test('dialog preserves preview on failure, ignores stale requests and restores focus and overflow', () => {
  const items = sample(2), ui = browser(items), tile = ui.nodes.grid.children[0];
  tile.focus(); ui.document.documentElement.style.overflow = 'clip'; ui.fire(tile,'click');
  const preview = ui.nodes['lightbox-img'].src; const late = ui.images[0].onload;
  ui.images[0].onerror(); assert.equal(ui.nodes['lightbox-img'].src, preview);
  ui.fire(ui.document,'keydown',{ key: 'Escape' }); late();
  assert.equal(ui.nodes['lightbox-img'].src, preview);
  assert.equal(ui.document.documentElement.style.overflow, 'clip'); assert.equal(ui.document.activeElement, tile);
});
test('reveal reuses one observer and unobserves visible elements', () => {
  const ui = browser(); assert.equal(ui.observers.length, 1);
  const observer = ui.observers[0], node = ui.nodes.grid.children[0];
  observer.callback([{ target: node, isIntersecting: true }]);
  assert.equal(observer.observed.includes(node), false);
  ui.fire(ui.get('catalog-more'),'click'); assert.equal(ui.observers.length, 1);
});
test('pages still initialize when IntersectionObserver is unavailable', () => {
  const ui = browser(sample(2), { observer: false });
  assert.equal(ui.nodes.grid.children.length, 2); assert.ok(ui.nodes.grid.children.every(node => node.classList.contains('is-in')));
});
test('mobile navigation closes on Escape and outside click with accurate labels', () => {
  const ui = browser(); ui.fire(ui.toggle,'click'); assert.equal(ui.toggle.getAttribute('aria-expanded'), 'true');
  ui.fire(ui.document,'keydown',{ key: 'Escape' }); assert.equal(ui.toggle.getAttribute('aria-expanded'), 'false');
  ui.fire(ui.toggle,'click'); ui.fire(ui.document,'click',{ target: ui.document.body });
  assert.equal(ui.toggle.getAttribute('aria-expanded'), 'false'); assert.equal(ui.toggle.getAttribute('aria-label'), 'Open menu');
});

test('first-viewport content and reduced-motion content are visible without waiting for a reveal', () => {
  const visible = browser(sample(2), { viewportTop: 100 });
  assert.ok(visible.nodes.grid.children.every(node => node.classList.contains('is-in') && !node.classList.contains('reveal-pending')));
  const reduced = browser(sample(2), { reducedMotion: true });
  assert.ok(reduced.nodes.grid.children.every(node => node.classList.contains('is-in')));
  assert.equal(reduced.observers.length, 0);
});
test('dialog traps focus, zooms its scroll container and distinguishes a vertical touch from a swipe', () => {
  const ui = browser(sample(3)); ui.fire(ui.nodes.grid.children[0], 'click');
  const first = ui.nodes.lightbox.querySelector('button[data-close]');
  assert.equal(ui.document.activeElement, first);
  ui.fire(ui.document,'keydown',{ key: 'Tab', shiftKey: true }); assert.equal(ui.document.activeElement, ui.nodes.download);
  ui.fire(ui.document,'keydown',{ key: 'Tab' }); assert.equal(ui.document.activeElement, first);
  ui.fire(ui.nodes.zoom,'click'); assert.equal(ui.nodes.zoom.getAttribute('aria-pressed'), 'true');
  assert.ok(ui.nodes['lightbox-img'].parentElement.classList.contains('is-zoomed'));
  ui.fire(ui.nodes.zoom,'click');
  ui.fire(ui.nodes['lightbox-img'],'touchstart',{ touches: [{ clientX: 0, clientY: 0 }] });
  ui.fire(ui.nodes['lightbox-img'],'touchend',{ changedTouches: [{ clientX: 10, clientY: 100 }] }); assert.equal(ui.images.length, 1);
  const stale = ui.images[0].onload;
  ui.fire(ui.nodes['lightbox-img'],'touchstart',{ touches: [{ clientX: 0, clientY: 0 }] });
  ui.fire(ui.nodes['lightbox-img'],'touchend',{ changedTouches: [{ clientX: -100, clientY: 10 }] }); assert.equal(ui.images.length, 2);
  const nextPreview = ui.nodes['lightbox-img'].src; stale(); assert.equal(ui.nodes['lightbox-img'].src, nextPreview);
  ui.images[1].onload(); assert.match(ui.nodes['lightbox-img'].src, /^https:/);
});
