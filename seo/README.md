# Search and language content

The site is static HTML. No runtime translation service or extra frontend dependency is needed.

- Edit `seo/locales/{en,de,fr,es,ja,ko,zh-CN,zh-HK}.json` for translated copy, page titles/descriptions and product-family descriptions.
- Edit `seo/product-uses/<locale>.json` for the catalog terminology and common uses. Edit `seo/custom-programs/<locale>.json` for custom development, project types and documentation. Both render as visible HTML.
- Run `python3 -B scripts/build_seo.py` from the repository root. Commit the resulting HTML, sitemap.xml and image-sitemap.xml alongside the source JSON.
- The existing English home, catalog and factory layouts remain hand-authored. The generator updates their metadata, language navigation, JSON-LD and marked SEO content blocks. Their visible FAQ is the source for their FAQ structured data.
- Other core pages are generated entirely. Edit their locale JSON rather than the generated HTML.
- Original English buyer articles live in `seo/outreach/articles.json`. The same build command renders the resource hub, article pages and RSS feed through `scripts/build_outreach.py` and includes their canonical URLs in the sitemap. Article translations are not advertised until they actually exist.
- Canonicals use the production host's clean URLs (`/products`, not `/products.html`). Use `python3 -B scripts/build_seo.py --preview` for local navigation at http://127.0.0.1:8765/ with extensionless links. Each language has its own canonical and reciprocal alternatives; no location-based redirects are used.

Checks:

```sh
node --test tests/*.cjs
python3 -B -m unittest discover -s tests -p 'test_*.py'
node --check script.js
git diff --check
```

After deployment, preview the IndexNow payload with `python3 -B scripts/submit_indexnow.py`. Use `--submit` to verify the live public key file and all canonical pages before notifying participating search engines. `--proxy http://127.0.0.1:7892` is optional for this workstation. The verification file is intentionally public; it is not an account password or API credential. A successful receipt means URLs were received, not indexed. Google submission must be handled separately through a verified Search Console property.

Keep company identity, factory/office addresses and contact information consistent. Add external `sameAs` profile links only after confirming the exact company-owned profiles. Use approved, dated project evidence for named brand, retailer, league and IP references. Record the actual buyer or licensee, facility, approved products, territory and scope. A watermarked preview is a document reference. Verify current authorization, certificates, fiber content, prices, MOQ, lead times and sales languages before public claims.
