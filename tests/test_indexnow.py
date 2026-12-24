import json
import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('indexnow', Path(__file__).resolve().parents[1] / 'scripts' / 'submit_indexnow.py')
indexnow = importlib.util.module_from_spec(spec)
spec.loader.exec_module(indexnow)


class IndexNowTest(unittest.TestCase):
    def test_uses_only_canonical_owned_urls_and_root_verification(self):
        payload = indexnow.build_payload()
        self.assertEqual(payload['host'], 'xunchitextile.com')
        articles = json.loads((indexnow.ROOT / 'seo/outreach/articles.json').read_text())['articles']
        resources = {'https://xunchitextile.com/resources/' + a['slug'] for a in articles}
        self.assertTrue(resources.issubset(payload['urlList']))
        self.assertEqual(len(payload['urlList']), 8 * 6 + 1 + len(articles))
        self.assertEqual(len(set(payload['urlList'])), len(payload['urlList']))
        self.assertIn('https://xunchitextile.com/zh-cn/custom-blanket-programs', payload['urlList'])
        self.assertEqual(payload['keyLocation'], 'https://xunchitextile.com/indexnow-key.txt')
        self.assertTrue(all(u.startswith('https://xunchitextile.com/') and not u.endswith('.html') for u in payload['urlList']))

    def test_rejects_external_urls_and_invalid_keys(self):
        with self.assertRaises(ValueError):
            indexnow.build_payload(urls=['https://other.example/'])
        with self.assertRaises(ValueError):
            indexnow.build_payload(key='not a valid key!')


if __name__ == '__main__':
    unittest.main()
