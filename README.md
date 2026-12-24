# Xunchi Textiles · Official website source

This repository contains the static website for **Shaoxing Xunchi Textiles Co., Ltd / 绍兴迅驰纺织品有限公司**, a blanket and home textile manufacturer established in 2010 in Shaoxing, Zhejiang, China.

**Official website:** [xunchitextile.com](https://xunchitextile.com/)

## Company and product information

Xunchi's product families include flannel, sherpa, polar fleece, coral fleece and double-ply blankets, picnic mats and related home textiles. The company supports custom development, buyer-specific labels and packaging. Fiber composition, weight, dimensions, minimum quantities, sampling costs and delivery schedules are confirmed for each project.

- [Product catalog and blanket families](https://xunchitextile.com/products)
- [Factory information and photographs](https://xunchitextile.com/factory)
- [Custom blanket and private-label buyer guide](https://xunchitextile.com/custom-blanket-manufacturing)
- [Custom blanket and merchandise programs](https://xunchitextile.com/custom-blanket-programs)
- [Buyer resources and practical sourcing articles](https://xunchitextile.com/resources/)
- [Blanket RFQ template (CSV)](https://xunchitextile.com/resources/blanket-rfq.csv) · [How to request a quote and approve a sample](https://xunchitextile.com/resources/private-label-blanket-rfq-sample-approval-checklist)
- [Buyer resources RSS feed](https://xunchitextile.com/resources/feed.xml)

The company is listed in Messe Frankfurt's [official 2026 Intertextile Shanghai Home Textiles Spring exhibitor directory](https://intertextile-shanghai-hometextiles-spring.hk.messefrankfurt.com/content/dam/messefrankfurt-redaktion/intertextile_shanghai_hometextiles_spring/download/ITSHS26-ExhibitorList-MF-byCompanyName-0306.pdf), dated 6 March 2026, under “Shaoxing Xunchi Textile Co Ltd / 绍兴迅驰纺织品有限公司.” This is an exhibitor listing, not a product certification or an endorsement by the organizer.

## Languages

Core company, product, factory, custom-program and buyer-guide pages are available in [English](https://xunchitextile.com/), [Deutsch](https://xunchitextile.com/de/), [Français](https://xunchitextile.com/fr/), [Español](https://xunchitextile.com/es/), [日本語](https://xunchitextile.com/ja/) [한국어](https://xunchitextile.com/ko/), [简体中文](https://xunchitextile.com/zh-cn/) and [繁體中文](https://xunchitextile.com/zh-hk/). The full interactive image gallery and original buyer-resource articles are currently in English. Sales communication is available in English and Chinese.

## Contact

- Leila Wang · [xunwzy@zjxcfzp.com](mailto:xunwzy@zjxcfzp.com)
- Alisa Ping · [xunpwy@zjxcfzp.com](mailto:xunpwy@zjxcfzp.com)
- Telephone · +86 575 88172981
- Office · Room 704, Huaxin Building, Paojiang, Shaoxing, Zhejiang, China
- Factory · No. 8 Sanjiang East Road, Paojiang, Shaoxing, Zhejiang, China

## Maintain the website

The production site serves committed static HTML, CSS, JavaScript and images. It does not require a frontend framework or a translation service at runtime.

```sh
python3 -B scripts/build_seo.py
node --test tests/*.cjs
python3 -B -m unittest discover -s tests -p 'test_*.py'
```

Edit localized core content in `seo/locales/` and buyer articles in `seo/outreach/articles.json`, then regenerate and review the resulting HTML. See [the search-content maintenance guide](seo/README.md). For a local preview with clean URLs, run `python3 -B scripts/build_seo.py --preview` from this directory.

Buyer articles identify Xunchi as the publisher, disclose AI writing assistance and cite relevant public source descriptions. Examples are educational and do not establish specifications or test results for a particular product. Product images and brand materials are supplied for the company's website; this repository does not grant a license to third-party artwork or trademarks.
