#!/usr/bin/env python3
"""Render original buyer articles and a public RSS feed; share existing site styling."""
import html
from urllib.parse import quote
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://xunchitextile.com'
e = lambda s: html.escape(str(s), quote=True)


def rich(text):
    """Only explicit HTTPS Markdown links are rendered; other content remains text."""
    parts, last = [], 0
    for match in re.finditer(r'\[([^\]]+)\]\((https://[^\s)]+)\)', text):
        parts += [e(text[last:match.start()]), f'<a class="text-link" href="{e(match[2])}">{e(match[1])}</a>']
        last = match.end()
    return ''.join(parts) + e(text[last:])


def table_html(table):
    if not table:
        return ''
    caption = f'<caption>{e(table["caption"])}</caption>' if table.get('caption') else ''
    headers = ''.join(f'<th scope="col">{e(col)}</th>' for col in table['headers'])
    rows = []
    for row in table['rows']:
        cells = ''.join(
            f'<th scope="row">{rich(cell)}</th>' if idx == 0 else f'<td>{rich(cell)}</td>'
            for idx, cell in enumerate(row)
        )
        rows.append(f'<tr>{cells}</tr>')
    return (f'<div class="seo-table-wrap"><table class="seo-table">{caption}'
            f'<thead><tr>{headers}</tr></thead><tbody>{"".join(rows)}</tbody></table></div>')


def faq_html(faqs):
    if not faqs:
        return ''
    items = ''.join(f'<article class="faq-item"><h3>{e(f["q"])}</h3><p>{e(f["a"])}</p></article>' for f in faqs)
    return f'<section id="faq" class="seo-copy"><h2>Buyer questions</h2><div class="faq-grid">{items}</div></section>'


def article_body(article):
    output = []
    if article['slug'] == 'private-label-blanket-rfq-sample-approval-checklist':
        output.append('<p><a class="text-link" href="/resources/blanket-rfq.csv" download>'
                      'Download the private-label blanket RFQ template (CSV)</a>. '
                      'Use one copy per design and size. Fill in the buyer column and ask each supplier '
                      'to record exceptions alongside the requested specification.</p>')
    for section in article['sections']:
        body = ''.join(f'<p>{rich(p)}</p>' for p in section.get('paragraphs', []))
        if section.get('bullets'):
            body += '<ul>' + ''.join(f'<li>{rich(p)}</li>' for p in section['bullets']) + '</ul>'
        if section.get('table'):
            body += table_html(section['table'])
        output.append(f'<section class="seo-copy"><h2>{e(section["heading"])}</h2>{body}</section>')
    output.append(faq_html(article.get('faq')))
    references = ''.join(f'<li><a class="text-link" href="{e(s["url"])}">{e(s["title"])}</a></li>' for s in article['sources'])
    return ''.join(output) + f'<section class="seo-copy"><h2>References</h2><ul>{references}</ul><p>{rich(article["cta"])}</p></section>'


def inquiry_url(source):
    """Prefill only the public canonical URL, never visitor query parameters."""
    return 'https://wa.me/447421728433?text=' + quote(source, safe='')


def page(title, description, route, body, organization, article=None):
    source = (ROOT / 'factory.html').read_text()
    header = re.search(r'<header class="site-header">[\s\S]*?</header>', source)[0]
    header = re.sub(r'<details class="language-switcher">[\s\S]*?</details>', '', header)
    header = header.replace(' class="active"', '')
    for filename in ['index.html', 'factory.html', 'products.html']:
        header = header.replace(f'href="{filename}', f'href="/{filename}')
    header = header.replace('src="assets/', 'src="/assets/').replace('href="#contact"', 'href="/#contact"')
    breadcrumbs = [
        {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': SITE + '/'},
        {'@type': 'ListItem', 'position': 2, 'name': 'Buyer resources', 'item': SITE + '/resources/'},
    ]
    if article:
        breadcrumbs.append({'@type': 'ListItem', 'position': 3, 'name': title, 'item': SITE + route})
    graph = [organization, {'@type': 'WebPage', '@id': SITE + route + '#webpage', 'url': SITE + route,
                           'name': title, 'description': description, 'inLanguage': 'en',
                           'about': {'@id': SITE + '/#organization'}},
             {'@type': 'BreadcrumbList', 'itemListElement': breadcrumbs}]
    if article:
        article_schema = {'@type': 'Article', '@id': SITE + route + '#article', 'headline': title,
                          'description': description, 'inLanguage': 'en', 'datePublished': article['published'],
                          'dateModified': article.get('modified', article['published']),
                          'citation': [source['url'] for source in article['sources']], 'author': {'@id': SITE + '/#organization'},
                          'publisher': {'@id': SITE + '/#organization'}, 'mainEntityOfPage': {'@id': SITE + route + '#webpage'}}
        if article.get('keywords'):
            article_schema['keywords'] = article['keywords']
        graph.append(article_schema)
        if article.get('faq'):
            graph.append({'@type': 'FAQPage', '@id': SITE + route + '#faq', 'inLanguage': 'en',
                          'mainEntity': [{'@type': 'Question', 'name': f['q'],
                                          'acceptedAnswer': {'@type': 'Answer', 'text': f['a']}} for f in article['faq']]})
    schema = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False).replace('<', '\\u003c')
    languages = ' · '.join(f'<a href="/{path}/" lang="{lang}">{label}</a>' for path, lang, label in
                           [('de', 'de', 'Deutsch'), ('fr', 'fr', 'Français'), ('es', 'es', 'Español'),
                            ('ja', 'ja', '日本語'), ('ko', 'ko', '한국어'), ('zh-cn', 'zh-CN', '简体中文'),
                            ('zh-hk', 'zh-HK', '粵語 / 繁體中文')])
    disclosure = f'<p class="muted">{e(article["disclosure"])}</p>' if article else ''
    html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{e(title)} | Xunchi Textiles</title><meta name="description" content="{e(description)}" />
<meta name="robots" content="index,follow,max-image-preview:large" /><link rel="canonical" href="{SITE}{route}" />
<meta property="og:type" content="{'article' if article else 'website'}" /><meta property="og:title" content="{e(title)}" />
<meta property="og:description" content="{e(description)}" /><meta property="og:url" content="{SITE}{route}" />
<meta property="og:image" content="{SITE}/assets/img/factory.png" /><meta property="og:site_name" content="Xunchi Textiles" />
<meta name="twitter:card" content="summary_large_image" /><meta name="twitter:title" content="{e(title)}" />
<meta name="twitter:description" content="{e(description)}" /><meta name="twitter:image" content="{SITE}/assets/img/factory.png" />
<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;700&amp;family=Manrope:wght@300;400;500;600;700&amp;display=swap" rel="stylesheet" />
<link rel="stylesheet" href="/styles.css?v=9" /><link rel="alternate" type="application/rss+xml" title="Xunchi buyer resources" href="/resources/feed.xml" />
<script type="application/ld+json">{schema}</script></head><body class="localized-page">{header}
<main><section class="hero seo-hero"><div class="hero-overlay"></div><div class="container hero-content">
<p class="kicker">Xunchi Textiles · Buyer resources</p><h1>{e(title)}</h1><p class="lead">{e(description)}</p></div></section>
<div class="container"><article class="seo-copy">{disclosure}{body}
<p>For a quote from Xunchi in Shaoxing, Zhejiang, send the product, size, quantity and destination.</p>
<p><a class="text-link" href="{inquiry_url(SITE + route)}">Request a quotation on WhatsApp →</a></p></article>
<nav class="seo-related" aria-label="Buyer resources"><a class="text-link" href="/resources/">All buyer resources →</a><a class="text-link" href="/fabrics-and-textiles.html">Knit fabrics &amp; channels →</a><a class="text-link" href="/custom-blanket-manufacturing.html">Custom blanket buyer guide →</a><a class="text-link" href="/custom-blanket-programs.html">Custom blanket and merchandise programs →</a><a class="text-link" href="/#contact">Contact Xunchi →</a></nav>
<p>Company information in other languages: {languages}</p></div></main>
<footer class="footer"><div class="container footer-inner"><span>© <span id="year">2026</span> Xunchi Textiles</span><span>Shaoxing Xunchi Textiles Co., Ltd</span></div></footer><script src="/script.js?v=10" defer></script></body></html>'''


    # Cloudflare Pages serves extensionless routes. Preserve fragments and external URLs.
    return re.sub(r'(<a [^>]*?href="/)([a-z0-9/-]+)\.html(?=[?#"])',
                  lambda m: m[1] + ('' if m[2] == 'index' else m[2]), html)


def build(organization):
    articles = json.loads((ROOT / 'seo/outreach/articles.json').read_text())['articles']
    folder = ROOT / 'resources'
    folder.mkdir(exist_ok=True)
    cards, urls = [], [SITE + '/resources/']
    rss = ET.Element('rss', {'version': '2.0'})
    channel = ET.SubElement(rss, 'channel')
    for tag, value in [('title', 'Xunchi Textiles buyer resources'), ('link', SITE + '/resources/'),
                       ('description', 'Practical blanket sourcing, specifications and private-label guides.'), ('language', 'en')]:
        ET.SubElement(channel, tag).text = value
    for article in articles:
        if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', article['slug']):
            raise ValueError('Invalid article slug')
        route = '/resources/' + article['slug']
        body = f'<p>Published by Xunchi Textiles · <time datetime="{article["published"]}">{article["published"]}</time></p><p>{rich(article["intro"])}</p>' + article_body(article)
        (folder / (article['slug'] + '.html')).write_text(page(article['title'], article['description'], route, body, organization, article))
        cards.append(f'<section class="seo-copy"><h2><a class="text-link" href="/resources/{article["slug"]}.html">{e(article["title"])}</a></h2><p>{e(article["description"])}</p></section>')
        item = ET.SubElement(channel, 'item')
        for tag, value in [('title', article['title']), ('link', SITE + route), ('guid', SITE + route),
                           ('description', article['intro'])]:
            ET.SubElement(item, tag).text = value
        urls.append(SITE + route)
    (folder / 'index.html').write_text(page('Blanket sourcing resources', 'Practical guides to blanket specifications, private-label sampling and retail presentation, published by Xunchi Textiles in Shaoxing, China.', '/resources/', ''.join(cards), organization))
    ET.indent(rss, space='  ')
    ET.ElementTree(rss).write(folder / 'feed.xml', encoding='utf-8', xml_declaration=True)
    return urls
