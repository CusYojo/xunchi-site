#!/usr/bin/env python3
"""Build static translations and shared SEO from seo/locales/*.json. No dependencies."""
import argparse
import html
import json
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://xunchitextile.com'
LANGS = ['en', 'de', 'fr', 'es', 'ja', 'ko', 'zh-CN', 'zh-HK']
LANG_DIRS = {'zh-CN': 'zh-cn', 'zh-HK': 'zh-hk'}
ROUTES = {
    'home': '',
    'products': 'products',
    'fabrics': 'fabrics-and-textiles',
    'factory': 'factory',
    'guide': 'custom-blanket-manufacturing',
    'programs': 'custom-blanket-programs',
}
HAND_AUTHORED_ENGLISH = {'home', 'products', 'factory'}
FAMA_REFERENCE = 'https://impact.disney.com/app/uploads/Current/Disney_ILSManual_final_EN.pdf#page=12'
LABELS = ['English', 'Deutsch', 'Français', 'Español', '日本語', '한국어', '简体中文', '粵語 / 繁體中文']
PHOTOS = {
    'flannel': '2020/flannel/69b030b50c86df7822c7fb14e2ffafdf.jpg',
    'sherpa': '2021/sherpa/e786d6c4361c9d808489974c994f1ee2.jpg',
    'polar-fleece': '2019/polar-fleece/a03cef2da542d745fda517bfb15439f5.jpg',
    'coral-fleece': '2023/coral-fleece/f3bb2e735a87f786f2f060762937fbae.jpg',
    'double-ply': '2024/double-ply/22b64fe5d9e3d4a4dd374909f7dbdd16.jpg',
    'picnic': '2020/picnic/de0ada221d6c8d09cc980d262df0293a.jpg',
}
OFFICE = 'Room 704, Huaxin Building, Paojiang'
FACTORY = 'No. 8 Sanjiang East Road, Paojiang'
CITY = 'Shaoxing, Zhejiang, China'
e = lambda value: html.escape(str(value), quote=True)


def lang_dir(lang):
    return LANG_DIRS.get(lang, lang)


def href(lang, page):
    return ('/' if lang == 'en' else f'/{lang_dir(lang)}/') + ROUTES[page]


def url(lang, page):
    return SITE + href(lang, page)


def normalize_english_links(text):
    # Hand-edited pages can still contain file-based links. Leave external URLs and suffixes intact.
    aliases = {f'{slug or "index"}.html': href('en', page) for page, slug in ROUTES.items()}

    def replace_link(match):
        target = aliases.get(match[2])
        return match[1] + target if target else match[0]

    return re.sub(r'(<a\s[^>]*?href=")/?([a-z-]+\.html)(?=[?#"])', replace_link, text)


def alternates(page):
    versions = [(lang, url(lang, page)) for lang in LANGS] + [('x-default', url('en', page))]
    return '\n'.join(f'<link rel="alternate" hreflang="{lang}" href="{target}" />' for lang, target in versions)


def switcher(data, page):
    links = []
    for lang, label in zip(LANGS, LABELS):
        current = ' aria-current="page"' if lang == data['lang'] else ''
        links.append(f'<a lang="{lang}" hreflang="{lang}" href="{href(lang, page)}"{current}>{label}</a>')
    return (f'<details class="language-switcher"><summary aria-label="{e(data["nav"]["languages"])}">'
            f'{e(data["label"])}</summary><div class="language-options">{"".join(links)}</div></details>')


def organization():
    profile = json.loads((ROOT / 'seo/outreach/company-profile.json').read_text())
    aliases = [profile['brand']]
    documents = []
    for record in profile['publicRecords']:
        listed_name, separator, chinese_name = record['listedName'].partition(' / ')
        if separator and chinese_name != profile['chineseName']:
            raise ValueError('Exhibitor listing does not match Chinese company name')
        if listed_name.casefold() != profile['name'].casefold():
            if not separator:
                raise ValueError('Exhibitor listing requires a matching company name')
            if listed_name not in aliases:
                aliases.append(listed_name)
        documents.append({'@type': 'DigitalDocument', 'name': record['title'], 'url': record['url'],
                          'description': f"{record['listedName']}, booth {record['booth']}"})

    def address(street):
        return {'@type': 'PostalAddress', 'streetAddress': street, 'addressLocality': 'Shaoxing',
                'addressRegion': 'Zhejiang', 'addressCountry': 'CN'}
    return {'@type': 'Organization', '@id': SITE + '/#organization',
            'name': profile['name'], 'legalName': profile['chineseName'],
            'alternateName': aliases, 'sameAs': profile['sameAs'],
            'subjectOf': documents,
            'url': SITE + '/', 'logo': SITE + '/assets/img/logo.png', 'foundingDate': '2010',
            'description': 'Blanket and home textile manufacturer in Shaoxing, Zhejiang, China.',
            'numberOfEmployees': {'@type': 'QuantitativeValue', 'minValue': 200},
            'knowsAbout': [
                'Custom blanket manufacturing',
                'Knit fleece fabrics and piece goods',
                'Private label home textiles',
                'Shaoxing and Keqiao China Textile City sourcing',
                'Flannel blankets',
                'Sherpa blankets',
                'Polar fleece blankets',
                'Coral fleece blankets',
                'Double-ply blankets',
                'Picnic mats',
                'Holiday gift and promotional blankets',
                'DIY sublimation printable white blankets',
                'Custom blanket design and product development',
                'Promotional and licensed merchandise production inquiries'
            ],
            'telephone': '+8657588172981', 'email': 'xunwzy@zjxcfzp.com', 'address': address(OFFICE),
            'location': {'@type': 'Place', 'name': 'Xunchi Textiles factory', 'address': address(FACTORY)},
            'contactPoint': [{'@type': 'ContactPoint', 'contactType': 'sales', 'email': email,
                              'telephone': '+8657588172981', 'availableLanguage': ['English', 'Chinese']}
                             for email in ['xunwzy@zjxcfzp.com', 'xunpwy@zjxcfzp.com']]}


def schema(data, page, faqs):
    content = data['pages'][page]
    website = {'@type': 'WebSite', '@id': SITE + '/#website', 'url': SITE + '/', 'name': 'Xunchi Textiles',
               'publisher': {'@id': SITE + '/#organization'}, 'inLanguage': LANGS}
    webpage = {'@type': 'CollectionPage' if page == 'products' else 'WebPage', '@id': url(data['lang'], page) + '#webpage',
               'url': url(data['lang'], page), 'name': content['title'], 'description': content['description'],
               'inLanguage': data['lang'], 'isPartOf': {'@id': SITE + '/#website'},
               'about': {'@id': SITE + '/#organization'}}
    graph = [organization(), website, webpage]
    if page != 'home':
        graph.append({'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': data['nav']['home'], 'item': url(data['lang'], 'home')},
            {'@type': 'ListItem', 'position': 2, 'name': data['nav'][page], 'item': url(data['lang'], page)}]})
    if page == 'products':
        collection_url = url(data['lang'], 'products')
        list_id = collection_url + '#families'
        webpage['mainEntity'] = {'@id': list_id}
        graph.append({'@type': 'ItemList', '@id': list_id, 'name': content['heading'],
                      'itemListElement': [
                          {'@type': 'ListItem', 'position': idx, 'name': family['name'],
                           'description': family['description'],
                           'image': f'{SITE}/assets/img/product-thumbs/{PHOTOS[family["key"]]}',
                           'url': collection_url + f'#{family["key"]}'}
                          for idx, family in enumerate(content['families'], 1)
                      ]})
    if page == 'programs':
        service_id = url(data['lang'], page) + '#service'
        webpage['mainEntity'] = {'@id': service_id}
        graph.append({'@type': 'Service', '@id': service_id, 'name': content['heading'],
                      'description': content['description'], 'url': url(data['lang'], page),
                      'provider': {'@id': SITE + '/#organization'}})
    if faqs:
        graph.append({'@type': 'FAQPage', '@id': url(data['lang'], page) + '#faq', 'inLanguage': data['lang'],
                      'mainEntity': [{'@type': 'Question', 'name': f['q'],
                                      'acceptedAnswer': {'@type': 'Answer', 'text': f['a']}} for f in faqs]})
    value = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False, indent=2)
    return '<script type="application/ld+json">\n' + value.replace('<', '\\u003c') + '\n</script>'


def families(data):
    cards = []
    cta = data['pages']['products'].get('filterCta')
    for family in data['pages']['products']['families']:
        filter_link = (f'<a class="text-link seo-product-link" href="/products?category={e(family["key"])}#catalog">'
                       f'{e(cta)} →</a>' if data['lang'] == 'en' and cta else '')
        cards.append(f'<article id="{e(family["key"])}" class="seo-product"><img src="/assets/img/product-thumbs/{PHOTOS[family["key"]]}" '
                     f'alt="{e(family["name"])} — Xunchi Textiles" width="480" height="320" loading="lazy" decoding="async" />'
                     f'<div><h3>{e(family["name"])}</h3><p>{e(family["description"])}</p>{filter_link}</div></article>')
    return '<div class="seo-products">' + ''.join(cards) + '</div>'


def comparison_table(data, page='products'):
    table = data['pages'][page].get('comparisonTable')
    if not table:
        return ''
    caption = f'<caption>{e(table["caption"])}</caption>' if table.get('caption') else ''
    headers = ''.join(f'<th scope="col">{e(col)}</th>' for col in table['headers'])
    rows = []
    for row in table['rows']:
        cells = ''.join(
            f'<th scope="row">{e(cell)}</th>' if idx == 0 else f'<td>{e(cell)}</td>'
            for idx, cell in enumerate(row)
        )
        rows.append(f'<tr>{cells}</tr>')
    return (f'<div class="seo-table-wrap"><table class="seo-table">{caption}'
            f'<thead><tr>{headers}</tr></thead><tbody>{"".join(rows)}</tbody></table></div>')


def section_body(section):
    body = ''.join(f'<p>{e(paragraph)}</p>' for paragraph in section.get('paragraphs', []))
    if section.get('bullets'):
        body += '<ul>' + ''.join(f'<li>{e(bullet)}</li>' for bullet in section['bullets']) + '</ul>'
    return body


def sections(content):
    return ''.join(f'<section class="seo-copy"><h2>{e(section["heading"])}</h2>'
                   f'{section_body(section)}</section>' for section in content['sections'])


def product_uses(data):
    return f'<div id="blanket-types">{sections(data["productUses"])}</div>'


def program_documentation(content):
    doc = content['documentation']
    return (f'<section id="documentation" class="seo-copy"><h2>{e(doc["heading"])}</h2>'
            f'{section_body(doc)}<p><a class="text-link" href="/#certificates">{e(doc["linkLabel"])}</a></p>'
            f'<p><a class="text-link" href="{FAMA_REFERENCE}">{e(content["famaSourceLabel"])}</a></p></section>')


def exhibitor_links(content):
    copy = content['exhibitors']
    profile = json.loads((ROOT / 'seo/outreach/company-profile.json').read_text())
    records = profile['publicRecords']
    company_url, = profile['sameAs']
    if not re.fullmatch(r'https://enterpriseleague\.com/company/[a-z0-9-]+', company_url):
        raise ValueError('Invalid Enterprise League company URL')
    rows = []
    for record in records:
        booth = record['booth']
        # The original 2026 source points to the complete PDF. Link to its exact page here.
        url, _, page = record['url'].partition('#page=')
        if booth == '5.2K21' and not page:
            page = '5'
        if not page.isdigit() or not url.startswith('https://') or not url.endswith('.pdf'):
            raise ValueError(f'Invalid exhibitor PDF or page for {booth}')
        label = copy['page'].replace('{page}', page)
        rows.append(f'<li><strong>{e(copy["events"][booth])}</strong><br>'
                    f'{e(copy["booth"])} {e(booth)} · '
                    f'<a class="text-link" href="{e(url)}#page={page}">'
                    f'<u>PDF · {e(label)}</u></a></li>')
    return (f'<section id="exhibitors" class="seo-copy"><h2>{e(copy["heading"])}</h2>'
            f'<p>{e(copy["scope"])}</p><ul>{"".join(rows)}</ul></section>'
            f'<p><a class="text-link" href="{e(company_url)}">{e(copy["companyProfile"])}</a></p>')


def faq_html(data, content):
    if not content.get('faq'):
        return ''
    questions = ''.join(f'<article class="faq-item"><h3>{e(f["q"])}</h3><p>{e(f["a"])}</p></article>' for f in content['faq'])
    return f'<section id="faq" class="seo-copy"><h2>{e(data["common"]["faq"])}</h2><div class="faq-grid">{questions}</div></section>'


def navigation(data, page):
    items = []
    for key in ROUTES:
        if (key == 'programs' and page != 'programs') or (key == 'guide' and page == 'programs'):
            continue
        current = ' aria-current="page"' if key == page else ''
        items.append(f'<a href="{href(data["lang"], key)}"{current}>{e(data["nav"][key])}</a>')
    return ''.join(items) + f'<a href="#contact">{e(data["nav"]["contact"])}</a>' + switcher(data, page)


def whatsapp_card(data, page):
    from build_outreach import inquiry_url
    target = inquiry_url(url(data['lang'], page))
    label = e(data['common']['quote'])
    return f'<a class="card" href="{target}"><strong>WhatsApp</strong><span>{label} →</span></a>'


def contacts(data, page):
    c = data['contact']
    return f'''<section id="contact" class="section section-alt"><div class="container seo-copy">
<h2>{e(c['heading'])}</h2><p>{e(c['intro'])}</p><div class="contact-cards">
<div class="card"><strong>{e(c['email'])}</strong><span><a href="mailto:xunwzy@zjxcfzp.com">Leila Wang: xunwzy@zjxcfzp.com</a><br /><a href="mailto:xunpwy@zjxcfzp.com">Alisa Ping: xunpwy@zjxcfzp.com</a></span></div>
{whatsapp_card(data, page)}
<div class="card"><strong>{e(c['phone'])}</strong><a href="tel:+8657588172981">+86 575 88172981</a></div>
<div class="card"><strong>{e(c['office'])}</strong><span>{OFFICE}, {CITY}</span></div>
<div class="card"><strong>{e(c['factory'])}</strong><span>{FACTORY}, {CITY}</span></div>
</div></div></section>'''


def rfq_download(data):
    label = e(data['common']['rfqDownload'])
    return f'<p><a class="text-link" style="text-decoration:underline;text-underline-offset:3px" href="/resources/blanket-rfq.csv" download hreflang="en">{label}</a></p>'


def render(data, page):
    c, lang = data['pages'][page], data['lang']
    image = '/assets/img/factory.png'
    body = sections(c)
    if page == 'products':
        body = (f'<section><h2 class="section-title">{e(data["nav"]["products"])}</h2>'
                + families(data) + comparison_table(data, 'products')
                + f'<p><a class="btn btn-ghost" href="/products?category=diy-blanket#catalog" lang="en">DIY Blanket</a> <a class="btn btn-ghost" href="/products#catalog" lang="en">{e(data["common"]["catalogLink"])}</a></p></section>'
                + product_uses(data) + body)
    elif page == 'programs':
        body += program_documentation(c)
    elif page == 'fabrics':
        body = comparison_table(data, 'fabrics') + body
    elif page in ['home', 'factory']:
        body = (f'<img class="seo-factory-photo" src="{image}" width="1024" height="477" '
                f'alt="{e(data["pages"]["factory"]["heading"])}" decoding="async" />') + body
        if page == 'factory':
            from build_image_sitemap import FACTORY_PHOTOS
            body += ('<div class="seo-factory-gallery">' + ''.join(
                f'<img src="/{photo}" alt="{e(data["factoryPhotos"][Path(photo).stem])}" '
                'width="1024" height="768" loading="lazy" decoding="async" />'
                for photo in FACTORY_PHOTOS) + '</div>')
            body += exhibitor_links(c)
    if page in ('products', 'guide'):
        body = rfq_download(data) + body
    body += faq_html(data, c)
    related = ''.join(f'<a class="text-link" href="{href(lang, key)}">{e(data["nav"][key])} →</a>' for key in ROUTES if key != page)
    return f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{e(c['title'])}</title>
<meta name="description" content="{e(c['description'])}" />
<meta name="robots" content="index,follow,max-image-preview:large" />
<meta name="theme-color" content="#2b318a" />
<link rel="canonical" href="{url(lang, page)}" />
{alternates(page)}
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Xunchi Textiles" />
<meta property="og:title" content="{e(c['title'])}" />
<meta property="og:description" content="{e(c['description'])}" />
<meta property="og:url" content="{url(lang, page)}" />
<meta property="og:image" content="{SITE}{image}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="{e(c['title'])}" />
<meta name="twitter:description" content="{e(c['description'])}" />
<meta name="twitter:image" content="{SITE}{image}" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;700&amp;family=Manrope:wght@300;400;500;600;700&amp;display=swap" rel="stylesheet" />
<link rel="stylesheet" href="/styles.css?v=9" />
{schema(data, page, c.get('faq', []))}
</head>
<body class="localized-page">
<div class="bg-noise" aria-hidden="true"></div>
<header class="site-header"><a class="brand" href="{href(lang, 'home')}"><img src="/assets/img/logo.png" alt="XC" class="brand-logo" width="338" height="260" decoding="async" /><span class="brand-text"><strong>Xunchi Textiles</strong><small>{e(data['common']['brandLine'])}</small></span></a>
<nav class="nav" id="site-nav" aria-label="{e(data['nav']['menu'])}">{navigation(data, page)}</nav>
<button class="nav-toggle" type="button" aria-label="{e(data['nav']['menu'])}" data-open-label="{e(data['nav']['menu'])}" data-close-label="{e(data['nav'].get('closeMenu', data['nav']['menu']))}" aria-controls="site-nav" aria-expanded="false"><span></span><span></span><span></span></button></header>
<main id="top">
<section class="hero seo-hero"><div class="hero-media" aria-hidden="true"></div><div class="hero-overlay"></div><div class="container hero-content"><p class="kicker">Xunchi Textiles · {e(data['common']['since'])}</p><h1>{e(c['heading'])}</h1><p class="lead">{e(c['intro'])}</p><a class="btn btn-primary" href="#contact">{e(data['common']['quote'])}</a></div></section>
<div class="container seo-body">{body}<nav class="seo-related" aria-label="{e(data['common']['learnMore'])}">{related}</nav></div>
{contacts(data, page)}
</main>
<footer class="footer"><div class="container footer-inner"><span>© <span id="year">2026</span> Xunchi Textiles</span><span>Shaoxing Xunchi Textiles Co., Ltd</span></div></footer>
<script src="/script.js?v=10" defer></script>
</body></html>
'''


def showcase_cards():
    gallery = (ROOT / 'home-gallery.js').read_text()
    selection = re.search(r'window\.__GALLERY__\s*=\s*(\[[\s\S]*\]);', gallery)
    if selection is None:
        raise ValueError('Invalid homepage gallery source')
    curated = {item['src']: item for item in json.loads(selection[1])}
    labels = {'double-ply': 'Double Ply Blanket', 'flannel': 'Flannel Blanket',
              'composite-blanket': 'Composite Blanket', 'jacquard-polar-fleece': 'Jacquard Polar Fleece Blanket'}
    cards = []
    for item in list(curated.values())[:5]:
        category = item['category']
        label = item.get('showcaseLabel') or labels.get(category, category.replace('-', ' ').title())
        anchor = category if category in PHOTOS else 'product-families'
        catalogue = f'{href("en", "products")}?category={category}#{anchor}'
        if item.get('showcaseSku'):
            catalogue = f'{href("en", "products")}?year={item["year"]}&q={item["showcaseSku"]}#catalog'
        image = item.get('showcaseImage') or item.get('thumb')
        if not image:
            thumb = re.search(r'/img/products/(.+?)\.(?:jpe?g|png|webp)$', item['src'], re.I)
            image = f'assets/img/product-thumbs/{thumb[1]}.jpg' if thumb else item['src']
        if not image.startswith(('/', 'https://', 'http://')):
            image = '/' + image
        cards.append(f'          <a class="tile" href="{e(catalogue)}">\n'
                     f'            <img src="{e(image)}" alt="{e(item.get("alt") or label)}" width="480" height="320" loading="lazy" decoding="async" />\n'
                     f'            <div class="meta"><strong>{e(label)}</strong></div>\n'
                     '          </a>')
    return '\n'.join(cards)


def update_english(data, page):
    target = ROOT / (ROUTES[page] + '.html' if ROUTES[page] else 'index.html')
    text = normalize_english_links(target.read_text())
    if page == 'home':
        text, count = re.subn(r'(<!-- BEGIN SHOWCASE CARDS -->)[\s\S]*?(<!-- END SHOWCASE CARDS -->)',
                              lambda match: f'{match[1]}\n{showcase_cards()}\n          {match[2]}', text)
        if count != 1:
            raise ValueError('Expected one homepage showcase block')
    content = data['pages'][page]
    text = re.sub(r'<title>.*?</title>', f'<title>{e(content["title"])}</title>', text)
    text = re.sub(r'(<meta name="description"\s+content=")[^"]*', lambda m: m[1] + e(content['description']), text)
    text = re.sub(r'<link rel="alternate"[^>]*>\s*', '', text)
    text = re.sub(r'<link rel="canonical"[^>]*>', f'<link rel="canonical" href="{url("en", page)}" />\n{alternates(page)}', text)
    for name, value in [('og:title', content['title']), ('og:description', content['description']),
                        ('og:url', url('en', page)), ('og:image', SITE + '/assets/img/factory.png'),
                        ('twitter:title', content['title']), ('twitter:description', content['description']),
                        ('twitter:image', SITE + '/assets/img/factory.png')]:
        text = re.sub(r'(<meta (?:property|name)="' + name + r'"\s+content=")[^"]*', lambda m: m[1] + e(value), text)
    text = re.sub(r'\s*<script type="application/ld\+json">[\s\S]*?</script>', '', text)
    strip = lambda s: html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', s))).strip()
    faqs = [{'q': strip(q), 'a': strip(a)} for q, a in re.findall(r'<article class="faq-item">\s*<h3>(.*?)</h3>\s*<p>(.*?)</p>', text, flags=re.S)]
    text = text.replace('</head>', schema(data, page, faqs) + '\n</head>')
    text = re.sub(r'<details class="language-switcher">[\s\S]*?</details>\s*', '', text)
    nav_end = text.index('</nav>')
    if 'href="/fabrics-and-textiles"' not in text[:nav_end]:
        text = text[:nav_end] + '<a href="/fabrics-and-textiles">Fabrics &amp; Hubs</a>\n' + text[nav_end:]
        nav_end = text.index('</nav>')
    if 'href="/custom-blanket-manufacturing"' not in text[:nav_end]:
        text = text[:nav_end] + '<a href="/custom-blanket-manufacturing">Buyer guide</a>\n' + text[nav_end:]
        nav_end = text.index('</nav>')
    text = text[:nav_end] + switcher(data, page) + '\n' + text[nav_end:]
    block = '<!-- BEGIN SEO CONTENT -->'
    text = re.sub(r'<!-- BEGIN SEO CONTENT -->[\s\S]*?<!-- END SEO CONTENT -->\s*', '', text)
    if page == 'products':
        marker = '<h2 class="section-title reveal">Our Products</h2>'
        text = re.sub(r'<!-- RFQ -->.*?<!-- /RFQ -->', '', text)
        text = text.replace(marker, marker + '<!-- RFQ -->' + rfq_download(data) + '<!-- /RFQ -->', 1)
        extra = (f'<h2 class="section-title">{e(content["heading"])}</h2><p>{e(content["intro"])}</p>'
                 + families(data) + comparison_table(data) + product_uses(data))
    else:
        extra = '<h2 class="section-title">Preparing a custom blanket or fabric order?</h2><p>Compare knit fleece fabrics and blanket constructions, explore Shaoxing (near Keqiao China Textile City) manufacturing for retail, supermarket, holiday gift, small-commodity and DIY printable programs, and learn what to confirm before approving a sample.</p>'
    if page == 'factory':
        extra = exhibitor_links(content) + extra
    extra += '<p><a class="text-link" href="/fabrics-and-textiles">Knit fleece fabrics, Shaoxing hub &amp; retail/gift programs →</a></p>'
    extra += '<p><a class="text-link" href="/custom-blanket-manufacturing">Custom blanket manufacturing &amp; private label buyer guide →</a></p>'
    extra += f'<p><a class="text-link" href="{href("en", "programs")}">{e(data["nav"]["programs"])} →</a></p>'
    extra += '<p><a class="text-link" href="/resources/">Blanket sourcing articles and sample-approval checklists →</a></p>'
    section_id = ' id="product-families"' if page == 'products' else ''
    text = text.replace('<section id="contact"', block + f'<section{section_id} class="section"><div class="container">' + extra + '</div></section><!-- END SEO CONTENT -->\n<section id="contact"')
    text = re.sub(r'styles\.css(?:\?v=\d+)?', 'styles.css?v=9', text)
    text = re.sub(r'script\.js(?:\?v=\d+)?', 'script.js?v=10', text)
    text = text.replace('+86 0575-', '+86 575 ')
    text = re.sub(r'(?m)^ *<a class="card" href="https://wa\.me/[^"]+">.*?</a>\n', '', text)
    text = re.sub(r'(?m)^( *)<a class="card" href="tel:', lambda m: m[1] + whatsapp_card(data, page) + '\n' + m[0], text)
    target.write_text(text)


def locale_content(folder, lang):
    return json.loads((ROOT / 'seo' / folder / f'{lang}.json').read_text())


def load_locale(lang):
    data = locale_content('locales', lang)
    programs = locale_content('custom-programs', lang)
    data = {**data, 'pages': {**data['pages'], 'programs': programs},
            'nav': {**data['nav'], 'programs': programs['label']},
            'productUses': locale_content('product-uses', lang)}
    if data['lang'] != lang or set(data['pages']) != set(ROUTES):
        raise ValueError(f'Invalid locale: {lang}')
    if {family['key'] for family in data['pages']['products']['families']} != set(PHOTOS):
        raise ValueError(f'Invalid product families: {lang}')
    return data


def main():
    locales = {lang: load_locale(lang) for lang in LANGS}
    for lang, data in locales.items():
        for page in ROUTES:
            if lang == 'en' and page in HAND_AUTHORED_ENGLISH:
                update_english(data, page)
            else:
                folder = ROOT if lang == 'en' else ROOT / lang_dir(lang)
                folder.mkdir(exist_ok=True)
                (folder / (ROUTES[page] + '.html' if ROUTES[page] else 'index.html')).write_text(render(data, page))
    from build_image_sitemap import render_sitemap
    (ROOT / 'image-sitemap.xml').write_text(render_sitemap(ROOT))
    from build_outreach import build
    resource_urls = build(organization())
    urls = [url(lang, page) for lang in LANGS for page in ROUTES] + resource_urls
    entries = '\n'.join(f'  <url><loc>{target}</loc></url>' for target in urls)
    (ROOT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + entries + '\n</urlset>\n')
    print(f'Built {len(LANGS) * len(ROUTES)} core pages, buyer resources and sitemap. English layouts preserved.')


class PreviewHandler(SimpleHTTPRequestHandler):
    """Serve the generated site locally with Cloudflare Pages-style clean URL resolution."""
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def translate_path(self, path):
        local = super().translate_path(path)
        if not local.endswith('/') and not Path(local).suffix and not Path(local).exists():
            candidate = Path(local + '.html')
            if candidate.is_file():
                return str(candidate)
        return local


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', action='store_true', help='Serve current files at http://127.0.0.1:8765/')
    if parser.parse_args().preview:
        with ThreadingHTTPServer(('127.0.0.1', 8765), PreviewHandler) as server:
            print('Preview at http://127.0.0.1:8765/')
            server.serve_forever()
    else:
        main()
