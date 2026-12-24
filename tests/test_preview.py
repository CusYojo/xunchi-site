import sys
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from build_seo import PreviewHandler


class PreviewTest(unittest.TestCase):
    def test_canonical_pages_resolve_without_redirects(self):
        server = ThreadingHTTPServer(('127.0.0.1', 0), PreviewHandler)
        self.addCleanup(server.server_close)
        origin = f'http://127.0.0.1:{server.server_port}'
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join)
        self.addCleanup(server.shutdown)
        article = next((ROOT / 'resources').glob('blanket-gsm-*.html')).stem
        for path in ['/', '/zh-cn/', '/ja/factory', '/products?category=flannel',
                     '/factory.html', '/resources/' + article, '/styles.css?v=9']:
            with self.subTest(path=path), urlopen(origin + path, timeout=3) as response:
                self.assertEqual(response.geturl(), origin + path)
                self.assertEqual(response.status, 200)
                self.assertTrue(response.read())
        with self.assertRaises(HTTPError) as caught:
            urlopen(origin + '/missing-route', timeout=3)
        self.assertEqual(caught.exception.code, 404)
