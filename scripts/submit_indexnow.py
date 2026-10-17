#!/usr/bin/env python3
"""Preview by default. --submit checks live deployment, then notifies IndexNow participants."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import urllib.request
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://xunchitextile.com'
KEY_FILE = 'indexnow-key.txt'


def build_payload(urls=None, key=None):
    if urls is None:
        tree = ET.parse(ROOT / 'sitemap.xml')
        urls = [node.text for node in tree.findall('{*}url/{*}loc')]
    if key is None:
        key = (ROOT / KEY_FILE).read_text().strip()
    if not re.fullmatch(r'[a-zA-Z0-9-]{8,128}', key):
        raise ValueError('Invalid IndexNow key')
    if not urls or len(urls) > 10000:
        raise ValueError('IndexNow accepts 1–10000 URLs per submission')
    for url in urls:
        parsed = urlsplit(url)
        if parsed.scheme != 'https' or parsed.netloc != 'xunchitextile.com' or parsed.query or parsed.fragment:
            raise ValueError('Only canonical HTTPS URLs on xunchitextile.com may be submitted')
    return {'host': 'xunchitextile.com', 'key': key, 'keyLocation': SITE + '/' + KEY_FILE,
            'urlList': list(dict.fromkeys(urls))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--submit', action='store_true')
    parser.add_argument('--proxy', help='Optional HTTP(S) proxy, e.g. http://127.0.0.1:7892')
    args = parser.parse_args()
    payload = build_payload()
    print(f'{len(payload["urlList"])} canonical URLs; verification: {payload["keyLocation"]}')
    if not args.submit:
        print('Preview only. Deploy first, then run with --submit to verify live files and notify IndexNow.')
        return
    def new_opener():
        handlers = [urllib.request.ProxyHandler({'http': args.proxy, 'https': args.proxy})] if args.proxy else []
        return urllib.request.build_opener(*handlers)

    def fetch(url):
        # Each worker owns its opener; no shared mutable network state.
        opener = new_opener()
        request = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; XunchiSiteCheck/1.0)'})
        with opener.open(request, timeout=30) as response:
            if response.status != 200 or response.url != url:
                raise ValueError(f'Unexpected status or redirect: {url} → {response.url}')
            return response.read(500000).decode('utf-8')

    if fetch(payload['keyLocation']).strip() != payload['key']:
        raise ValueError('Public verification file does not match; submission cancelled')

    def check(url):
        source = fetch(url)
        if f'<link rel="canonical" href="{url}"' not in source:
            raise ValueError(f'Live canonical missing or deployment incomplete: {url}')
        return url

    with ThreadPoolExecutor(max_workers=4) as pool:
        checked = list(pool.map(check, payload['urlList']))
    print(f'Confirmed {len(checked)} live pages and the public verification file.')
    request = urllib.request.Request('https://api.indexnow.org/indexnow', method='POST',
                                     data=json.dumps(payload).encode('utf-8'),
                                     headers={'Content-Type': 'application/json; charset=utf-8'})
    with new_opener().open(request, timeout=30) as response:
        print(f'IndexNow HTTP {response.status}: ' + ('received; key validation pending.' if response.status == 202 else 'received.'))
    print('Receipt does not guarantee indexing or ranking. Google is not an IndexNow participant.')


if __name__ == '__main__':
    main()
