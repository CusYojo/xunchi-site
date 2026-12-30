(() => {
  const sourceGallery = Array.isArray(window.__GALLERY__) ? window.__GALLERY__ : [];
  const photos = [...new Map(sourceGallery.map(item => [item.src, item])).values()];
  const grid = document.getElementById('grid');
  const isShowcase = Boolean(grid?.dataset.limit);
  // The catalog import stores each angle as a separate photo under the same SKU.
  const groupProducts = (images, combineYears = false) => {
    const groups = new Map();
    for (const photo of images) {
      const sku = photo.title?.match(/^XC-[A-Z-]+-\d{4}-\d+ (?=·)/)?.[0].trim();
      const key = (combineYears && photo.familyId) || photo.productId || sku || photo.src;
      groups.set(key, [...(groups.get(key) || []), photo]);
    }
    return Array.from(groups.values(), group => {
      if (group.length === 1 && group[0].year !== 2026) return group[0];
      const references = [...group].sort((a, b) =>
        b.year - a.year || (a.viewOrder || 0) - (b.viewOrder || 0)
      );
      // Keep old reference numbers searchable even when two records use the same picture.
      const views = references.filter((photo, i) => !photo.imageId ||
        references.findIndex(v => v.imageId === photo.imageId) === i);
      const cover = views.find(v => / · (Open view|Front) /.test(v.title)) || views[0];
      const title = cover.title?.split(' · ').slice(0, 2).join(' · ');
      return { ...cover, title, references, views: [cover, ...views.filter(v => v !== cover)] };
    });
  };
  const uniquePhotos = new Set(photos);
  const catalogPhotos = sourceGallery.filter(photo => photo.imageId || uniquePhotos.has(photo));
  const gallery = isShowcase ? photos : groupProducts(catalogPhotos, true);
  const annualGallery = isShowcase ? [] : groupProducts(catalogPhotos);
  const showcaseLead = isShowcase && gallery[0]?.showcaseImage ? gallery[0] : null;
  const searchInput = document.getElementById('search-input');
  const THUMB_BASE_PATH = 'assets/img/product-thumbs/';
  const PAGE_SIZE = 24;
  let currentItems = [];
  let renderedCount = 0;
  let yearNotice = '';
  let pagination, resultCount, moreButton;
  const updatePagination = () => {
    if (!grid || grid.dataset.limit) return;
    if (!pagination) {
      pagination = document.createElement('div');
      pagination.className = 'catalog-progress';
      resultCount = document.createElement('p');
      resultCount.id = 'catalog-results';
      resultCount.className = 'catalog-result-count';
      resultCount.setAttribute('role', 'status');
      resultCount.setAttribute('aria-live', 'polite');
      moreButton = document.createElement('button');
      moreButton.id = 'catalog-more';
      moreButton.type = 'button';
      moreButton.className = 'btn btn-ghost';
      moreButton.addEventListener('click', () => {
        const firstNew = renderedCount;
        buildTiles(currentItems, true);
        grid.children[firstNew]?.focus({ preventScroll: true });
      });
      pagination.append(resultCount, moreButton);
      grid.after(pagination);
    }
    resultCount.textContent = `Showing ${renderedCount} of ${currentItems.length} products.${yearNotice ? ` ${yearNotice}` : ''}`;
    moreButton.hidden = renderedCount >= currentItems.length;
    moreButton.textContent = `Show ${Math.min(PAGE_SIZE, currentItems.length - renderedCount)} more products`;
  };

  // State for filters
  let activeFilters = new Set(['all']);
  let activeYear = 'all';
  let searchTerm = '';

  const CATEGORY_NAMES = {
    'double-ply': 'Double Ply Blanket',
    'sherpa': 'Sherpa Blanket',
    'flannel': 'Flannel Blanket',
    'coral-fleece': 'Coral Fleece Blanket',
    'polar-fleece': 'Polar Fleece Blanket',
    'fleece': 'Fleece Blanket',
    'diy-blanket': 'DIY Blanket',
    'digital-printing': 'Digital Print Blanket',
    'picnic': 'Picnic Mat',
    'jacquard-sherpa': 'Jacquard Sherpa Blanket',
    'jacquard-polar-fleece': 'Jacquard Polar Fleece Blanket',
    'bubble-fleece': 'Bubble Fleece Blanket',
    'glow-in-the-dark': 'Glow-in-the-Dark Blanket',
    'composite-blanket': 'Composite Blanket',
    'tv-blanket': 'TV Blanket',
    'sewn-blanket': 'Sewn Blanket',
    'bath-towel': 'Bath Towel',
    'face-mask': 'Face Mask',
    'apron': 'Apron',
    'cushion': 'Cushion',
    'shawl': 'Shawl',
    'others': 'Other Textile'
  };

  const getCategoryLabel = (cat) => {
    return CATEGORY_NAMES[cat] || cat.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  };

  const getDisplayTitle = (item) => {
    const rawTitle = (item.title || '').trim();
    const genericFileName = /\.(jpg|jpeg|png|webp)$/i.test(rawTitle) || /^dsc[_-]?\d+/i.test(rawTitle);
    const categoryLabel = getCategoryLabel(classify(item));

    if (!rawTitle || genericFileName) {
      return item.year ? `${categoryLabel} Collection ${item.year}` : categoryLabel;
    }

    return rawTitle;
  };

  const getDisplayAlt = (item) => {
    const categoryLabel = getCategoryLabel(classify(item));
    const yearLabel = item.year ? ` ${item.year}` : '';
    return item.alt || `${categoryLabel}${yearLabel} by Xunchi Textiles`;
  };

  const classify = (item) => {
    return item.category || 'others';
  };

  const getThumbnailSrc = (item) => {
    if (!item?.src) return '';
    if (item.thumb) return item.thumb;

    const remoteMatch = item.src.match(/\/img\/products\/(.+?)\.(?:jpe?g|png|webp)$/i);
    if (remoteMatch) {
      return `${THUMB_BASE_PATH}${remoteMatch[1]}.jpg`;
    }

    const localMatch = item.src.match(/assets\/img\/products\/(.+?)\.(?:jpe?g|png|webp)$/i);
    if (localMatch) {
      return `${THUMB_BASE_PATH}${localMatch[1]}.jpg`;
    }

    return item.src;
  };

  // Keep the static category destinations when the homepage adds its image viewer.
  const showcaseLinks = new Map();
  if (isShowcase) {
    grid.querySelectorAll('a.tile[href]').forEach(link => {
      const match = link.getAttribute('href').match(/^\/products\?category=([a-z0-9-]+)#[a-z0-9-]+$/);
      if (match) showcaseLinks.set(match[1], match[0]);
    });
  }

  const buildTiles = (items, append = false, notice = '') => {
    if (!grid) return;
    if (!append) {
      grid.querySelectorAll('.reveal').forEach(el => io?.unobserve(el));
      grid.replaceChildren();
      currentItems = items;
      renderedCount = 0;
      yearNotice = notice;
    }

    // Check for data-limit attribute (for Homepage Showcase)
    const limit = grid.dataset.limit ? parseInt(grid.dataset.limit, 10) : null;
    const start = renderedCount;
    const end = limit && limit > 0 ? Math.min(limit, items.length) : Math.min(start + PAGE_SIZE, items.length);
    const displayItems = items.slice(start, end);
    renderedCount = end;
    updatePagination();

    // If empty
    if (displayItems.length === 0) {
      grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; color: var(--text-light);">
        <p style="font-size: 18px; margin-bottom: 16px;">No products match your search or filters.</p>
        <a href="#contact" class="btn btn-primary">Contact us for full catalog</a>
      </div>`;
      return;
    }

    const fragment = document.createDocumentFragment();
    const newTiles = [];
    displayItems.forEach((item, offset) => {
      const idx = start + offset;

      const type = classify(item);
      const categoryLabel = getCategoryLabel(type);
      const displayTitle = isShowcase ? (item.showcaseLabel || categoryLabel) : getDisplayTitle(item);
      const thumbSrc = getThumbnailSrc(item);
      const leadImage = item === showcaseLead ? item.showcaseImage : '';
      const el = document.createElement(isShowcase ? 'div' : 'button');
      el.className = 'tile reveal';
      if (!isShowcase) el.type = 'button';
      el.setAttribute('data-idx', String(idx));
      el.setAttribute('data-type', type);

      const image = `<img src="${leadImage || thumbSrc}" alt="${getDisplayAlt(item)}" width="480" height="320" loading="lazy" decoding="${leadImage ? 'auto' : 'async'}" />`;
      if (isShowcase) {
        const href = item.showcaseSku
          ? `/products?year=${item.year}&q=${encodeURIComponent(item.showcaseSku)}#catalog`
          : showcaseLinks.get(type) || `/products?category=${encodeURIComponent(type)}#catalog`;
        el.innerHTML = `
          <button type="button" style="padding:0;border:0;cursor:zoom-in;width:100%;height:100%;outline-offset:-4px">${image}</button>
          <div class="meta" style="pointer-events:none">
            <a href="${href}" style="pointer-events:auto;outline-offset:-2px"><strong>${displayTitle} →</strong></a>
          </div>`;
      } else {
        el.innerHTML = `
          <span class="badge">${categoryLabel}${item.views?.length > 1 ? ' · ' + item.views.length + ' photos' : ''}</span>${image}
          <div class="meta"><strong>${displayTitle}</strong><span>${item.year || ''}</span></div>`;
      }

      const tileImg = el.querySelector('img');
      if (tileImg && thumbSrc !== item.src) {
        const showUnavailable = () => {
          tileImg.src = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320"><rect width="480" height="320" fill="#f2f1ee"/><text x="240" y="165" text-anchor="middle" fill="#666" font-family="sans-serif" font-size="18">Preview unavailable</text></svg>')}`;
          el.classList.add('preview-unavailable');
        };
        tileImg.addEventListener('error', () => {
          if (leadImage) {
            tileImg.addEventListener('error', showUnavailable, { once: true });
            tileImg.src = thumbSrc;
          } else {
            showUnavailable();
          }
        }, { once: true });
      }


      el.addEventListener('click', event => {
        if (event.target.closest?.('a')) return;
        if (item.views && viewStrip) openLightbox(item.views, 0, true);
        else openLightbox(limit ? items.slice(0, limit) : items, idx);
      });
      fragment.appendChild(el);
      newTiles.push(el);
    });

    grid.appendChild(fragment);
    // Observe only the new tiles; existing cards keep their image and focus state.
    revealObserve(newTiles);
  };

  const CATEGORY_PRIORITY = [
    'ribbed',
    'printed',
    'animal-print',
    'floral',
    'lined',
    'outdoor',
    'packable',
    'plush-mat',
    'boxed',
    'double-ply',
    'sherpa',
    'flannel',
    'coral-fleece',
    'polar-fleece',
    'fleece',
    'diy-blanket',
    'digital-printing',
    'picnic',
    'jacquard-sherpa',
    'jacquard-polar-fleece',
    'bubble-fleece',
    'glow-in-the-dark',
    'composite-blanket',
    'tv-blanket',
    'sewn-blanket',
    'bath-towel',
    'face-mask',
    'apron',
    'cushion',
    'shawl',
    'others'
  ];

  // Sort helper:
  // If "All" years/categories: Group by Category Priority, then Year Desc.
  // Else: Just Year Desc.
  const sortItems = (items) => {
    return [...items].sort((a, b) => {
      // 1. If "All Categories" is active, prioritize by Category Order
      if (activeFilters.has('all')) {
        const idxA = CATEGORY_PRIORITY.indexOf(a.category);
        const idxB = CATEGORY_PRIORITY.indexOf(b.category);
        // Put unknown items at the end
        const safeIdxA = idxA === -1 ? 999 : idxA;
        const safeIdxB = idxB === -1 ? 999 : idxB;

        if (safeIdxA !== safeIdxB) {
          return safeIdxA - safeIdxB;
        }
      }

      // 2. Secondary Sort: Year Descending
      const yearA = parseInt(a.year) || 0;
      const yearB = parseInt(b.year) || 0;
      return yearB - yearA;
    });
  };

  const matchesFilters = item => {
    const views = item.references || [item];
    const inCategory = activeFilters.has('all') ||
      views.some(view => activeFilters.has(classify(view)));
    return inCategory && (!searchTerm || views.some(view =>
      [getDisplayTitle(view), getCategoryLabel(classify(view)), view.title || '']
        .join(' ').toLowerCase().includes(searchTerm)
    ));
  };

  const updateGrid = () => {
    // ----- Fallback Logic -----
    let effectiveYear = activeYear;

    // If searching by year (and not 'all'), check if we have results
    if (activeYear !== 'all') {
      // Get all items matching CURRENT CATEGORY (ignore year for a moment)
      const categoryMatches = annualGallery.filter(matchesFilters);

      // Check if any match the requested year
      const hasStrictMatch = categoryMatches.some(item => String(item.year) === activeYear);

      if (!hasStrictMatch && categoryMatches.length > 0) {
        // No match for this year? Find previous available year
        // Get all unique years available for this category
        const availableYears = [...new Set(categoryMatches.map(i => parseInt(i.year) || 0))].sort((a, b) => b - a);
        const targetYearInt = parseInt(activeYear);

        // Find first year SMALLER than target
        const fallback = availableYears.find(y => y < targetYearInt);

        if (fallback) {
          effectiveYear = String(fallback);
        } else {
          // If no previous year (e.g. we are at oldest), maybe show *any* newest?
          // Or just let it be empty. Requirement said "Show previous", if undefined, maybe Show Newest?
          // Let's stick to "Previous". If none, maybe keep activeYear (empty) or show availableYears[0]?
          // Let's fallback to the *closest available* if previous fails? 
          // Requirement: "Show previous available".
          if (availableYears.length > 0) {
            effectiveYear = String(availableYears[0]); // Just show *something* (Newest available) if we can't find older?
            // Or stick to strict "Previous". If I select 2020 and only 2025 exists, "Previous" is impossible.
            // Let's assume they want to see *some* data. I'll default to the newest available if strictly previous fails.
          }
        }
      }
    }

    // Now filter using effectiveYear
    const filtered = (effectiveYear === 'all' ? gallery : annualGallery).filter(item =>
      (effectiveYear === 'all' || String(item.year) === effectiveYear) && matchesFilters(item)
    );

    const sorted = sortItems(filtered);
    const notice = effectiveYear !== activeYear ? `No products match ${activeYear}; showing the ${effectiveYear} collection instead.` : '';
    buildTiles(sorted, false, notice);
  };

  // ----- Lightbox -----
  const lb = document.getElementById('lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbCap = document.getElementById('lightbox-cap');
  const dl = document.getElementById('download');
  const zoomBtn = document.getElementById('zoom');

  let currentList = [];
  let currentIndex = 0;
  let lightboxRequestId = 0;
  let pendingImage;
  const imageStatus = document.getElementById('lightbox-status');
  const showImageStatus = (message = '', loading = false) => {
    if (!imageStatus) return;
    imageStatus.hidden = !message;
    imageStatus.textContent = message;
    imageStatus.classList.toggle('loading', loading);
    lbImg.setAttribute('aria-busy', String(loading));
  };
  let previousFocus;
  let previousOverflow = '';
  let backgroundState = [];
  const invalidateImage = () => {
    lightboxRequestId += 1;
    showImageStatus();
    if (pendingImage) { pendingImage.onload = null; pendingImage.onerror = null; }
    pendingImage = null;
  };
  const toggleZoom = () => {
    const zoomed = lbImg.classList.toggle('is-zoom');
    zoomBtn?.setAttribute('aria-pressed', String(zoomed));
    lbImg.parentElement?.classList.toggle('is-zoomed', zoomed);
  };

  const viewStrip = document.getElementById('view-strip');
  const renderViews = list => {
    if (!viewStrip) return;
    viewStrip.hidden = list.length < 2;
    lb.classList.toggle('has-views', !viewStrip.hidden);
    viewStrip.replaceChildren();
    if (viewStrip.hidden) return;
    list.forEach((photo, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', getDisplayTitle(photo));
      const image = document.createElement('img');
      image.src = getThumbnailSrc(photo);
      image.alt = '';
      button.appendChild(image);
      button.addEventListener('click', () => setImage(list, index));
      viewStrip.appendChild(button);
    });
  };

  const setImage = (list, index) => {
    currentList = list;
    currentIndex = (index + list.length) % list.length;
    const item = list[currentIndex];

    if (!item) return;

    invalidateImage();
    lbImg.onload = null;
    lbImg.onerror = null;
    const requestId = lightboxRequestId;
    const thumbSrc = getThumbnailSrc(item);

    lbImg.classList.remove('is-zoom');
    lbImg.parentElement?.classList.remove('is-zoomed');
    zoomBtn?.setAttribute('aria-pressed', 'false');
    lbImg.alt = getDisplayAlt(item);
    lbCap.textContent = getDisplayTitle(item);
    dl.href = item.src;
    if (viewStrip && !viewStrip.hidden) {
      Array.from(viewStrip.children).forEach((button, i) => {
        button.setAttribute('aria-pressed', String(i === currentIndex));
      });
      viewStrip.children[currentIndex]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      lbCap.textContent += '  (' + (currentIndex + 1) + '/' + list.length + ')';
    }

    if (thumbSrc && thumbSrc !== item.src) {
      if (item === showcaseLead) {
        lbImg.onerror = () => {
          lbImg.onerror = null;
          lbImg.src = thumbSrc;
        };
      }
      lbImg.src = item === showcaseLead ? item.showcaseImage : thumbSrc;
      showImageStatus('Loading HD image…', true);
      const fullImage = new Image();
      pendingImage = fullImage;
      fullImage.decoding = 'async';
      fullImage.onload = () => {
        if (requestId === lightboxRequestId && lb.classList.contains('is-open')) {
          lbImg.onerror = null;
          lbImg.src = item.src;
          showImageStatus();
        }
      };
      // Keep the usable local preview if the original is slow or unavailable.
      fullImage.onerror = () => {
        if (requestId === lightboxRequestId && lb.classList.contains('is-open')) {
          showImageStatus('HD image unavailable');
        }
      };
      fullImage.src = item.src;
      return;
    }

    lbImg.src = item.src;
  };

  const openLightbox = (list, index, productOnly = false) => {
    if (!lb || !lbImg) return;
    previousFocus = document.activeElement;
    previousOverflow = document.documentElement.style.overflow;
    backgroundState = Array.from(document.body.children).filter(el => el !== lb && el.tagName !== 'SCRIPT').map(el => ({ el, inert: el.inert }));
    backgroundState.forEach(({ el }) => { el.inert = true; });
    lb.classList.add('is-open');
    lb.classList.toggle('single-photo', list.length === 1);
    renderViews(productOnly ? list : []);
    setImage(list, index);
    lb.setAttribute('aria-hidden', 'false');
    document.documentElement.style.overflow = 'hidden';
    lb.querySelector('button[data-close]')?.focus();
  };

  const closeLightbox = () => {
    invalidateImage();
    lbImg.onerror = null;
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    document.documentElement.style.overflow = previousOverflow;
    backgroundState.forEach(({ el, inert }) => { el.inert = inert; });
    previousFocus?.focus({ preventScroll: true });
  };

  const prev = () => setImage(currentList, currentIndex - 1);
  const next = () => setImage(currentList, currentIndex + 1);

  if (lb) {
    lb.setAttribute('aria-modal', 'true');
    zoomBtn?.setAttribute('aria-pressed', 'false');
    lb.addEventListener('click', (e) => {
      const t = e.target;
      if (t && t.hasAttribute && t.hasAttribute('data-close')) closeLightbox();
    });
    document.querySelector('[data-prev]')?.addEventListener('click', prev);
    document.querySelector('[data-next]')?.addEventListener('click', next);

    zoomBtn?.addEventListener('click', toggleZoom);
    lbImg?.addEventListener('click', toggleZoom);

    document.addEventListener('keydown', (e) => {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') { e.preventDefault(); closeLightbox(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      if (e.key === 'Tab') {
        const controls = Array.from(lb.querySelectorAll('button:not([disabled]), a[href]')).filter(el => el.getClientRects().length);
        const first = controls[0], last = controls[controls.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    });

    // touch swipe
    let x0 = null;
    let y0 = null;
    lbImg.addEventListener('touchstart', (e) => {
      x0 = e.touches?.[0]?.clientX ?? null;
      y0 = e.touches?.[0]?.clientY ?? null;
    }, { passive: true });
    lbImg.addEventListener('touchend', (e) => {
      const x1 = e.changedTouches?.[0]?.clientX ?? null;
      const y1 = e.changedTouches?.[0]?.clientY ?? null;
      if (x0 == null || x1 == null || y0 == null || y1 == null) return;
      const dx = x1 - x0;
      const dy = y1 - y0;
      if (!lbImg.classList.contains('is-zoom') && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) (dx > 0 ? prev : next)();
      x0 = null;
    }, { passive: true });
  }

  // ----- Filters (Multi-select Category & Single-select Year) -----
  const categoryChips = Array.from(document.querySelectorAll('#category-filters .chip'));
  const yearChips = Array.from(document.querySelectorAll('#year-filters .chip'));

  // Category Filter Handler
  const handleCategoryClick = (clickedChip) => {
    const filter = clickedChip.dataset.filter;

    if (filter === 'all') {
      activeFilters.clear();
      activeFilters.add('all');
    } else {
      activeFilters.delete('all');
      if (activeFilters.has(filter)) {
        activeFilters.delete(filter);
      } else {
        activeFilters.add(filter);
      }
      if (activeFilters.size === 0) {
        activeFilters.add('all');
      }
    }
    updateCategoryUI();
    updateGrid();
  };

  const updateCategoryUI = () => {
    categoryChips.forEach(c => {
      const f = c.dataset.filter;
      const isActive = activeFilters.has(f);
      c.classList.toggle('is-active', isActive);
      c.setAttribute('aria-pressed', String(isActive));
    });
  };

  categoryChips.forEach(c => c.addEventListener('click', () => handleCategoryClick(c)));

  // Year Filter Handler
  const handleYearClick = (clickedChip) => {
    const year = clickedChip.dataset.year;
    activeYear = year;
    updateYearUI();
    updateGrid();
  };

  const updateYearUI = () => {
    yearChips.forEach(c => {
      const y = c.dataset.year;
      const isActive = (y === activeYear);
      c.classList.toggle('is-active', isActive);
      c.setAttribute('aria-pressed', String(isActive));
    });
  };

  yearChips.forEach(c => c.addEventListener('click', () => handleYearClick(c)));

  // ----- Search -----
  if (searchInput) {
    let searchTimer;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        searchTerm = e.target.value.toLowerCase().trim();
        updateGrid();
      }, 180);
    });
  }

  // ----- Reveal animations -----
  let io;
  const observed = new WeakSet();
  const revealObserve = (root = document) => {
    const els = Array.isArray(root) ? root : root.querySelectorAll('.reveal:not(.is-in)');
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!('IntersectionObserver' in window) || reducedMotion) {
      els.forEach(el => { el.classList.add('is-in'); el.classList.remove('reveal-pending'); });
      return;
    }
    if (!io) io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        entry.target.classList.remove('reveal-pending');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px' });
    els.forEach(el => {
      if (observed.has(el)) return;
      const bounds = el.getBoundingClientRect();
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 800;
      if (bounds.top < viewportHeight && bounds.bottom > 0) {
        el.classList.add('is-in'); el.classList.remove('reveal-pending'); io.unobserve(el);
      } else if (!observed.has(el)) {
        observed.add(el); el.classList.add('reveal-pending'); io.observe(el);
      }
    });
  };

  // ----- Mobile nav -----
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.nav-toggle');
  if (toggle && header) {
    const nav = header.querySelector('.nav');
    if (nav && !nav.id) nav.id = 'site-nav';
    if (nav) toggle.setAttribute('aria-controls', nav.id);
    const setMenu = open => {
      header.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? (toggle.dataset.closeLabel || 'Close menu') : (toggle.dataset.openLabel || 'Open menu'));
    };
    setMenu(false);
    toggle.addEventListener('click', () => setMenu(!header.classList.contains('is-open')));
    document.querySelectorAll('.nav a').forEach(a => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('click', event => { if (!header.contains(event.target)) setMenu(false); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && header.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
    });
    window.matchMedia?.('(min-width: 1101px)').addEventListener?.('change', event => { if (event.matches) setMenu(false); });
  }

  // footer year
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // init
  const initialQuery = typeof URLSearchParams === 'function' && window.location?.search
    ? new URLSearchParams(window.location.search)
    : null;
  const requestedYear = initialQuery?.get('year');
  if (!isShowcase && requestedYear && yearChips.some(c => c.dataset.year === requestedYear)) {
    activeYear = requestedYear;
    updateYearUI();
  }
  const requestedCategory = initialQuery?.get('category')?.trim().toLowerCase();
  const requestedQuery = initialQuery?.get('q')?.trim().toLowerCase();
  if (!isShowcase && requestedCategory && categoryChips.some(c => c.dataset.filter === requestedCategory)) {
    activeFilters.clear();
    activeFilters.add(requestedCategory);
    updateCategoryUI();
  }
  if (!isShowcase && requestedQuery) {
    searchTerm = requestedQuery;
    if (searchInput) searchInput.value = initialQuery.get('q').trim();
  }
  if (!isShowcase && (activeYear !== 'all' || !activeFilters.has('all') || searchTerm)) {
    updateGrid();
  } else {
    const initialItems = isShowcase
      ? gallery
      : [...gallery].sort((a, b) => (parseInt(b.year) || 0) - (parseInt(a.year) || 0));
    buildTiles(initialItems);
  }
  revealObserve();

  // Homepage images change only when requested, keeping reading and network traffic stable.
  if (isShowcase) {
    const collageSize = 5;
    const fixedPhotos = showcaseLead ? gallery.slice(0, 2) : [];
    const curatedPhotos = new Set(gallery.slice(fixedPhotos.length, Number(grid.dataset.limit)));
    document.getElementById('refresh-showcase')?.addEventListener('click', () => {
      const shuffled = gallery.slice(fixedPhotos.length);
      for (let i = shuffled.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const collage = new Set([
        ...fixedPhotos,
        ...shuffled.filter(item => curatedPhotos.has(item)).slice(0, collageSize - fixedPhotos.length)
      ]);
      buildTiles([...collage, ...shuffled.filter(item => !collage.has(item))]);
    });
  }

  // ----- Copy to clipboard (Robust) -----
  const copyText = (text, btn) => {
    const originalIcon = btn.innerHTML;
    const showSuccess = () => {
      btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
      btn.classList.add('copied');
      setTimeout(() => {
        btn.innerHTML = originalIcon;
        btn.classList.remove('copied');
      }, 2000);
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(showSuccess).catch(err => {
        console.error('Async copy failed', err);
        fallbackCopy(text, btn, showSuccess);
      });
    } else {
      fallbackCopy(text, btn, showSuccess);
    }
  };

  const fallbackCopy = (text, btn, onSuccess) => {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.top = "0";
    textArea.style.left = "0";
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      const successful = document.execCommand('copy');
      if (successful) onSuccess();
    } catch (err) {
      console.error('Fallback copy failed', err);
    }
    document.body.removeChild(textArea);
  };

  document.querySelectorAll('.btn-copy').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const textToCopy = btn.getAttribute('data-copy');
      if (textToCopy) copyText(textToCopy, btn);
    });
  });
})();
