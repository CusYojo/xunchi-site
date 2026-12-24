#!/usr/bin/env python3
"""Publish the six factory photos and nine product images displayed on the English homepage."""
import json
import re
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
HOME = 'https://xunchitextile.com/'
FACTORY_PHOTOS = tuple(f'assets/img/factory/img_fac{n}.jpg' for n in (0, 1, 2, 3, 4, 6))
CARD_COUNT = 9
SITEMAP = 'http://www.sitemaps.org/schemas/sitemap/0.9'
IMAGE = 'http://www.google.com/schemas/sitemap-image/1.1'


def display_path(item, *, lead):
    """Match script.js without publishing the external lightbox URLs."""
    path = (item.get('showcaseImage') if lead else None) or item.get('thumb')
    if not path:
        match = re.search(r'/img/products/(.+)\.(?:jpe?g|webp|png)$', item['src'], re.I)
        if not match:
            raise ValueError('No local thumbnail mapping for this gallery image')
        path = f'assets/img/product-thumbs/{match[1]}.jpg'
    if not re.fullmatch(r'/?assets/img/(?:showcase|product-thumbs)/(?:[\w-]+/)*[\w-]+\.(?:jpe?g|webp|png)', path):
        raise ValueError('Expected a same-origin homepage image path')
    return path.removeprefix('/')


def render_sitemap(root):
    homepage = (root / 'index.html').read_text()
    if f'<link rel="canonical" href="{HOME}"' not in homepage:
        raise ValueError('Unexpected homepage canonical')
    if not re.search(rf'<div [^>]*id="grid"[^>]*data-limit="{CARD_COUNT}"', homepage):
        raise ValueError('Homepage gallery size changed; review the image sitemap')
    source = (root / 'home-gallery.js').read_text()
    match = re.search(r'window\.__GALLERY__\s*=\s*(\[.*\]);\s*$', source, re.S)
    if not match:
        raise ValueError('Expected a JSON array in home-gallery.js')
    # Mirror JS Map order and deduplication before taking the initial view.
    unique = {item['src']: item for item in json.loads(match[1])}
    paths = [display_path(item, lead=i == 0) for i, item in enumerate(list(unique.values())[:CARD_COUNT])]
    if len(set(paths)) != CARD_COUNT:
        raise ValueError('Homepage requires nine distinct local images')
    for photo in FACTORY_PHOTOS:
        if not re.search(rf'<img\s[^>]*?src="/?{re.escape(photo)}"', homepage):
            raise ValueError(f'Factory image is no longer on the homepage: {photo}')
    doc = ET.Element('urlset', {'xmlns': SITEMAP, 'xmlns:image': IMAGE})
    url = ET.SubElement(doc, 'url')
    ET.SubElement(url, 'loc').text = HOME
    for path in (*FACTORY_PHOTOS, *paths):
        ET.SubElement(ET.SubElement(url, 'image:image'), 'image:loc').text = HOME + path
    ET.indent(doc)
    return ET.tostring(doc, encoding='unicode', xml_declaration=True) + '\n'


if __name__ == '__main__':
    (ROOT / 'image-sitemap.xml').write_text(render_sitemap(ROOT))
