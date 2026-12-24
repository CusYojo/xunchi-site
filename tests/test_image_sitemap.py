import importlib.util
import json
import unittest
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('images', ROOT / 'scripts/build_image_sitemap.py')
images = importlib.util.module_from_spec(spec)
spec.loader.exec_module(images)

HOME = 'https://xunchitextile.com/'
NS = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9',
      'img': 'http://www.google.com/schemas/sitemap-image/1.1'}


class ImageSitemapTest(unittest.TestCase):
    def test_homepage_render_order_and_robots(self):
        xml = images.render_sitemap(ROOT)
        doc = ET.fromstring(xml)
        self.assertEqual(doc.tag, '{' + NS['s'] + '}urlset')
        self.assertEqual(len(doc.findall('s:url', NS)), 1)
        self.assertEqual(doc.findtext('s:url/s:loc', namespaces=NS), HOME)
        urls = [node.text for node in doc.findall('s:url/img:image/img:loc', NS)]
        data = (ROOT / 'home-gallery.js').read_text()
        cards = json.loads(data.split('window.__GALLERY__ = ', 1)[1].strip().rstrip(';'))
        factory = [f'assets/img/factory/img_fac{n}.jpg' for n in (0, 1, 2, 3, 4, 6)]
        homepage = (ROOT / 'index.html').read_text()
        for path in factory:
            self.assertIn(f'src="{path}"', homepage)
        expected = [HOME + path for path in factory]
        expected.append(HOME + cards[0]['showcaseImage'])
        expected.extend(HOME + 'assets/img/product-thumbs/' + item['src'].split('/img/products/')[1]
                        for item in cards[1:9])
        self.assertEqual(urls, expected)
        self.assertEqual(len(set(urls)), 15)
        self.assertNotIn('r2.dev', xml)
        robots = (ROOT / 'robots.txt').read_text().splitlines()
        for filename in ['sitemap.xml', 'image-sitemap.xml']:
            self.assertEqual(robots.count('Sitemap: ' + HOME + filename), 1)
        self.assertEqual((ROOT / 'image-sitemap.xml').read_text(), xml)

    def test_reject_non_local_and_unsafe_paths(self):
        for value in ['https://other.invalid/a.jpg', '//other.invalid/a.jpg', 'assets/img/../a.jpg',
                      'assets/img/showcase/x.webp?tag=1', 'assets/img/showcase/a.png#image']:
            with self.subTest(value=value), self.assertRaises(ValueError):
                images.display_path({'showcaseImage': value}, lead=True)
        with self.assertRaises(ValueError):
            images.display_path({'src': 'https://cdn.invalid/img/products/../../a.jpg'}, lead=False)
