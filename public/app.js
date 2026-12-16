/**
 * World Class Properties Kenya - Homepage
 * Handles property listing, filtering, and lead capture.
 */
(() => {
  const state = {
    properties: [],
    filters: {
      q: '',
      location: '',
      type: '',
      status: '',
      minPrice: '',
      maxPrice: '',
      minBeds: '',
      minBaths: '',
      minArea: '',
      sort: 'featured'
    }
  };

  const $ = (id) => document.getElementById(id);
  const grid = $('property-grid');
  const emptyState = $('empty-state');
  const resultsCount = $('results-count');
  const statCount = $('stat-count');

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatPrice(price, status, period) {
    const n = Number(price) || 0;
    const formatted = n.toLocaleString('en-KE', { style: 'currency', currency: 'KES', maximumFractionDigits: 0 });
    if (status === 'For Rent' || period === 'month') {
      return `${formatted}<span class="price-period">/mo</span>`;
    }
    return formatted;
  }

  function formatNumber(n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return '0';
    return num.toLocaleString('en-US');
  }

  function propertyUrl(id) {
    return `/property.html?id=${encodeURIComponent(id)}`;
  }

  function bedBathArea(p) {
    const items = [];
    if (p.type !== 'Land') {
      items.push(`
        <span class="card-feature" title="Bedrooms">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 18v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5M3 18v2m18-2v2M7 11V8a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          <span>${Number(p.bedrooms) || 0} bd</span>
        </span>
      `);
      items.push(`
        <span class="card-feature" title="Bathrooms">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h16M6 12V7a2 2 0 0 1 4 0v1m-4 4 1.2 5h9.6L18 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <span>${Number(p.bathrooms) || 0} ba</span>
        </span>
      `);
    }
    if (p.area > 0) {
      items.push(`
        <span class="card-feature" title="Area">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          <span>${formatNumber(p.area)} sqft</span>
        </span>
      `);
    } else if (p.lotSize) {
      items.push(`
        <span class="card-feature" title="Lot size">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          <span>${p.lotSize} acres</span>
        </span>
      `);
    }
    return items.join('');
  }

  function renderSkeletons(count = 6) {
    grid.innerHTML = Array.from({ length: count }).map(() => `
      <div class="skeleton-card" aria-hidden="true">
        <div class="skeleton skeleton-media"></div>
        <div class="skeleton-body">
          <div class="skeleton skeleton-line lg"></div>
          <div class="skeleton skeleton-line md"></div>
          <div class="skeleton skeleton-line sm"></div>
        </div>
      </div>
    `).join('');
  }

  function renderProperties(items) {
    resultsCount.textContent = String(items.length);
    statCount.textContent = String(Math.max(items.length, state.properties.length)) + '+';

    if (!items.length) {
      grid.innerHTML = '';
      emptyState.hidden = false;
      return;
    }

    emptyState.hidden = true;
    grid.innerHTML = items.map((p) => {
      const img = (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1200&q=80&auto=format&fit=crop';
      const statusClass = p.status === 'For Rent' ? 'rent' : '';
      return `
        <article class="property-card" data-id="${escapeHtml(p.id)}">
          <a class="card-media" href="${propertyUrl(p.id)}" aria-label="View ${escapeHtml(p.title)}">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(p.title)}" loading="lazy">
            <div class="card-badges">
              <span class="badge badge-status ${statusClass}">${escapeHtml(p.status)}</span>
              <span class="badge badge-type">${escapeHtml(p.type)}</span>
            </div>
          </a>
          <div class="card-body">
            <h3 class="card-title"><a href="${propertyUrl(p.id)}">${escapeHtml(p.title)}</a></h3>
            <p class="card-location">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11Z" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="10" r="2.7" stroke="currentColor" stroke-width="1.5"/></svg>
              <span>${escapeHtml(p.location)}</span>
            </p>
            <div class="card-features">
              ${bedBathArea(p)}
            </div>
          </div>
          <div class="card-footer">
            <a class="card-link" href="${propertyUrl(p.id)}">
              <span>View details</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-5 5 5-5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </a>
          </div>
        </article>
      `;
    }).join('');
  }

  function buildQuery() {
    const params = new URLSearchParams();
    const f = state.filters;
    if (f.q) params.set('q', f.q);
    if (f.location) params.set('location', f.location);
    if (f.type) params.set('type', f.type);
    if (f.status) params.set('status', f.status);
    if (f.minPrice) params.set('minPrice', f.minPrice);
    if (f.maxPrice) params.set('maxPrice', f.maxPrice);
    if (f.minBeds) params.set('minBeds', f.minBeds);
    if (f.minBaths) params.set('minBaths', f.minBaths);
    if (f.minArea) params.set('minArea', f.minArea);
    if (f.sort) params.set('sort', f.sort);
    return params.toString();
  }

  async function loadProperties() {
    renderSkeletons();
    try {
      const qs = buildQuery();
      const res = await fetch('/api/properties' + (qs ? '?' + qs : ''));
      const data = await res.json();
      const items = data.items || [];
      // keep a copy of unfiltered total for stat when first load
      if (!state._loadedOnce) {
        state.allProperties = items;
        state._loadedOnce = true;
        populateLocationSuggestions(items);
        populatePropertySelect(items);
      }
      state.properties = items;
      renderProperties(items);
      renderActiveFilters();
    } catch (err) {
      console.error(err);
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <h3>Unable to load listings</h3>
          <p>Please check your connection and try again.</p>
          <button type="button" class="btn btn-outline" id="retry-load">Try again</button>
        </div>
      `;
      const retry = document.getElementById('retry-load');
      if (retry) retry.addEventListener('click', loadProperties);
    }
  }

  async function loadAllForMeta() {
    try {
      const res = await fetch('/api/properties?sort=newest');
      const data = await res.json();
      const items = data.items || [];
      state.allProperties = items;
      statCount.textContent = String(items.length) + '+';
      populateLocationSuggestions(items);
      populatePropertySelect(items);
    } catch (e) {
      // non-fatal
    }
  }

  function populateLocationSuggestions(items) {
    const datalist = $('location-suggestions');
    if (!datalist) return;
    const locations = [...new Set(items.map(p => p.location).filter(Boolean))].sort();
    datalist.innerHTML = locations.map(l => `<option value="${escapeHtml(l)}"></option>`).join('');
  }

  function populatePropertySelect(items) {
    const select = $('lead-property');
    if (!select) return;
    const current = select.value;
    const options = ['<option value="">Select a property (optional)...</option>']
      .concat(items.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.title)} — ${escapeHtml(p.location)}</option>`));
    select.innerHTML = options.join('');
    if (current) select.value = current;
  }

  function readFiltersFromUI() {
    state.filters.q = $('filter-search').value.trim();
    state.filters.location = $('filter-location').value.trim();
    state.filters.type = $('filter-type').value;
    state.filters.status = $('filter-status').value;
    state.filters.minPrice = $('filter-min-price').value;
    state.filters.maxPrice = $('filter-max-price').value;
    state.filters.minBeds = $('filter-beds').value;
    state.filters.minBaths = $('filter-baths').value;
    state.filters.minArea = $('filter-min-area').value;
    state.filters.sort = $('filter-sort').value || 'featured';
  }

  function writeFiltersToUI() {
    $('filter-search').value = state.filters.q;
    $('filter-location').value = state.filters.location;
    $('filter-type').value = state.filters.type;
    $('filter-status').value = state.filters.status;
    $('filter-min-price').value = state.filters.minPrice;
    $('filter-max-price').value = state.filters.maxPrice;
    $('filter-beds').value = state.filters.minBeds;
    $('filter-baths').value = state.filters.minBaths;
    $('filter-min-area').value = state.filters.minArea;
    $('filter-sort').value = state.filters.sort;
  }

  function clearFilters() {
    state.filters = { q: '', location: '', type: '', status: '', minPrice: '', maxPrice: '', minBeds: '', minBaths: '', minArea: '', sort: 'featured' };
    writeFiltersToUI();
    // also clear hero
    $('q-location').value = '';
    $('q-type').value = '';
    $('q-max-price').value = '';
    loadProperties();
  }

  function renderActiveFilters() {
    const container = $('active-filters');
    const f = state.filters;
    const chips = [];
    const add = (key, label, value) => {
      if (!value) return;
      chips.push(`<span class="filter-chip"><span>${label}: ${escapeHtml(value)}</span><button type="button" data-clear-filter="${key}" aria-label="Remove ${escapeHtml(label)} filter">&times;</button></span>`);
    };
    add('q', 'Search', f.q);
    add('location', 'Location', f.location);
    add('type', 'Type', f.type);
    add('status', 'Status', f.status);
    add('minPrice', 'Min price', f.minPrice ? 'KES ' + Number(f.minPrice).toLocaleString() : '');
    add('maxPrice', 'Max price', f.maxPrice ? 'KES ' + Number(f.maxPrice).toLocaleString() : '');
    add('minBeds', 'Min beds', f.minBeds ? f.minBeds + '+' : '');
    add('minBaths', 'Min baths', f.minBaths ? f.minBaths + '+' : '');
    add('minArea', 'Min area', f.minArea ? Number(f.minArea).toLocaleString() + ' sqft' : '');

    container.innerHTML = chips.join('');
    container.querySelectorAll('[data-clear-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-clear-filter');
        state.filters[key] = '';
        writeFiltersToUI();
        // sync hero if relevant
        if (key === 'location') $('q-location').value = '';
        if (key === 'type') $('q-type').value = '';
        if (key === 'maxPrice') $('q-max-price').value = '';
        loadProperties();
      });
    });
  }

  // Hero search
  function handleHeroSearch(e) {
    e.preventDefault();
    state.filters.location = $('q-location').value.trim();
    state.filters.type = $('q-type').value;
    state.filters.maxPrice = $('q-max-price').value;
    writeFiltersToUI();
    loadProperties();
    document.getElementById('listings').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Lead form
  async function handleLeadSubmit(e) {
    e.preventDefault();
    const feedback = $('lead-feedback');
    const submitBtn = $('lead-submit');
    feedback.className = 'form-feedback';
    feedback.textContent = '';

    const payload = {
      name: $('lead-name').value.trim(),
      email: $('lead-email').value.trim(),
      phone: $('lead-phone').value.trim(),
      type: $('lead-type').value,
      propertyId: $('lead-property').value || null,
      message: $('lead-message').value.trim()
    };

    // basic client validation
    const errors = [];
    if (payload.name.length < 2) errors.push('Please enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) errors.push('Please enter a valid email address.');
    if (payload.message.length < 5) errors.push('Please enter a short message.');
    if (errors.length) {
      feedback.className = 'form-feedback error';
      feedback.textContent = errors[0];
      return;
    }

    submitBtn.disabled = true;
    submitBtn.querySelector('.btn-label').textContent = 'Sending...';

    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error((data.errors && data.errors[0]) || data.error || 'Something went wrong.');
      }
      feedback.className = 'form-feedback success';
      feedback.textContent = 'Thank you — your message has been sent. We\'ll be in touch soon.';
      $('lead-form').reset();
    } catch (err) {
      feedback.className = 'form-feedback error';
      feedback.textContent = err.message || 'Unable to send your message. Please try again.';
    } finally {
      submitBtn.disabled = false;
      submitBtn.querySelector('.btn-label').textContent = 'Send message';
    }
  }

  // Mobile nav
  function initMobileNav() {
    const toggle = $('mobile-nav-toggle');
    const nav = $('main-nav');
    if (!toggle || !nav) return;
    toggle.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      toggle.classList.toggle('active', isOpen);
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
      document.body.classList.toggle('nav-open', isOpen);
    });
    nav.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        nav.classList.remove('open');
        toggle.classList.remove('active');
        toggle.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('nav-open');
      });
    });
    document.addEventListener('click', (e) => {
      if (!nav.classList.contains('open')) return;
      if (toggle.contains(e.target) || nav.contains(e.target)) return;
      nav.classList.remove('open');
      toggle.classList.remove('active');
      toggle.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('nav-open');
    });
  }

  // Header scroll
  function initHeaderScroll() {
    const header = $('site-header');
    if (!header) return;
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // Back to top
  function initBackToTop() {
    const btn = $('back-to-top');
    if (!btn) return;
    const toggle = () => btn.classList.toggle('visible', window.scrollY > 600);
    window.addEventListener('scroll', toggle, { passive: true });
    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    toggle();
  }

  // Footer type links
  function initFooterTypeLinks() {
    document.querySelectorAll('[data-footer-type]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const type = link.getAttribute('data-footer-type');
        state.filters.type = type;
        writeFiltersToUI();
        loadProperties();
        document.getElementById('listings').scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  function init() {
    // Footer year
    const year = $('footer-year');
    if (year) year.textContent = String(new Date().getFullYear());

    initMobileNav();
    initHeaderScroll();
    initBackToTop();
    initFooterTypeLinks();

    // Hero search
    const heroSearch = $('hero-search');
    if (heroSearch) heroSearch.addEventListener('submit', handleHeroSearch);

    // Filters
    $('apply-filters').addEventListener('click', () => { readFiltersFromUI(); loadProperties(); });
    $('clear-filters').addEventListener('click', clearFilters);
    $('empty-clear').addEventListener('click', clearFilters);

    // Apply on Enter in text filters
    ['filter-search', 'filter-location', 'filter-min-price', 'filter-max-price', 'filter-min-area'].forEach(id => {
      const el = $(id);
      if (el) el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); readFiltersFromUI(); loadProperties(); }
      });
    });
    // Auto-apply on select changes
    ['filter-type', 'filter-status', 'filter-beds', 'filter-baths', 'filter-sort'].forEach(id => {
      const el = $(id);
      if (el) el.addEventListener('change', () => { readFiltersFromUI(); loadProperties(); });
    });

    // Lead form
    const leadForm = $('lead-form');
    if (leadForm) leadForm.addEventListener('submit', handleLeadSubmit);

    // Pre-fill from URL params
    const params = new URLSearchParams(window.location.search);
    if (params.get('type')) state.filters.type = params.get('type');
    if (params.get('location')) state.filters.location = params.get('location');
    if (params.get('status')) state.filters.status = params.get('status');
    if (params.get('maxPrice')) state.filters.maxPrice = params.get('maxPrice');
    writeFiltersToUI();
    // sync hero
    $('q-location').value = state.filters.location;
    $('q-type').value = state.filters.type;
    $('q-max-price').value = state.filters.maxPrice;

    loadProperties().then(() => {
      // if we came in with no filter, make sure meta is populated
      if (!state.allProperties || state.allProperties.length === 0) loadAllForMeta();
    });

    // If a property was pre-selected via query (e.g. from detail page)
    const preselect = params.get('propertyId');
    if (preselect) {
      const sel = $('lead-property');
      if (sel) sel.value = preselect;
      // also set message hint
      const msg = $('lead-message');
      if (msg && !msg.value) msg.placeholder = 'I\'d like to know more about this property...';
      // scroll to contact if hash
      if (window.location.hash === '#contact') {
        setTimeout(() => { const c = document.getElementById('contact'); if (c) c.scrollIntoView({behavior:'smooth'}); }, 200);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
