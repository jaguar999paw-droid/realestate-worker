/**
 * World Class Properties Kenya - Property detail page
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  // Accept both /property?id=X and the pretty form /property/X
  const pathId = (window.location.pathname.match(/^\/property\/([^/]+)/) || [])[1];
  const propertyId = params.get('id') || pathId || '';

  let property = null;
  let currentImage = 0;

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
      return `${formatted}<span class="price-period">/month</span>`;
    }
    return formatted;
  }

  function formatNumber(n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return '0';
    return num.toLocaleString('en-US');
  }

  function showNotFound() {
    $('property-loading').hidden = true;
    $('property-not-found').hidden = false;
  }

  function setGalleryImage(index) {
    if (!property || !property.images.length) return;
    const total = property.images.length;
    currentImage = (index + total) % total;
    const url = property.images[currentImage];
    const img = $('gallery-main-img');
    img.src = url;
    img.alt = `${property.title} - photo ${currentImage + 1} of ${total}`;
    $('gallery-counter').textContent = `${currentImage + 1} / ${total}`;

    document.querySelectorAll('.gallery-thumb').forEach((thumb, i) => {
      thumb.classList.toggle('active', i === currentImage);
      thumb.setAttribute('aria-current', i === currentImage ? 'true' : 'false');
    });

    // sync lightbox if open
    const lb = $('lightbox');
    if (lb.classList.contains('open')) {
      $('lightbox-img').src = url;
      $('lightbox-counter').textContent = `${currentImage + 1} / ${total}`;
    }
  }

  function openLightbox() {
    if (!property || !property.images.length) return;
    const lb = $('lightbox');
    $('lightbox-img').src = property.images[currentImage];
    $('lightbox-img').alt = `${property.title} - photo ${currentImage + 1}`;
    $('lightbox-counter').textContent = `${currentImage + 1} / ${property.images.length}`;
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    const lb = $('lightbox');
    lb.classList.remove('open');
    lb.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function renderProperty(p) {
    property = p;
    document.title = `${p.title} | ${window.WCP_BRAND?.companyName || 'World Class Properties Kenya'}`;
    $('breadcrumb-current').textContent = p.title;

    // Gallery
    const images = p.images && p.images.length ? p.images : ['https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1200&q=80&auto=format&fit=crop'];
    p.images = images;
    $('gallery-status').textContent = p.status;
    $('gallery-status').className = 'badge badge-status gallery-main-badge' + (p.status === 'For Rent' ? ' rent' : '');

    const thumbs = $('gallery-thumbs');
    thumbs.innerHTML = images.map((url, i) => `
      <button class="gallery-thumb ${i === 0 ? 'active' : ''}" data-index="${i}" aria-label="Show image ${i + 1}" aria-current="${i === 0 ? 'true' : 'false'}">
        <img src="${escapeHtml(url)}" alt="Thumbnail ${i + 1}" loading="lazy">
      </button>
    `).join('');
    thumbs.querySelectorAll('.gallery-thumb').forEach(btn => {
      btn.addEventListener('click', () => setGalleryImage(Number(btn.dataset.index)));
    });
    setGalleryImage(0);

    // show/hide nav
    const showNav = images.length > 1;
    $('gallery-prev').style.display = showNav ? '' : 'none';
    $('gallery-next').style.display = showNav ? '' : 'none';
    $('gallery-counter').style.display = showNav ? '' : 'none';

    // Header
    $('detail-type').textContent = p.type;
    $('detail-status-pill').textContent = p.status;
    $('detail-title').textContent = p.title;
    $('detail-address').textContent = `${p.address}${p.location ? (p.address.includes(p.location) ? '' : ', ' + p.location) : ''}`;
    if ($('detail-price')) $('detail-price').innerHTML = formatPrice(p.price, p.status, p.pricePeriod);

    // Facts
    const isLand = p.type === 'Land';
    $('fact-beds-val').textContent = isLand ? '—' : String(p.bedrooms || 0);
    $('fact-baths-val').textContent = isLand ? '—' : String(p.bathrooms || 0);
    $('fact-area-val').textContent = p.area > 0 ? formatNumber(p.area) : '—';
    $('fact-lot-val').textContent = p.lotSize ? String(p.lotSize) : '—';

    // Description
    $('detail-description').textContent = p.description || 'No description provided.';

    // Features
    const features = Array.isArray(p.features) ? p.features.filter(Boolean) : [];
    const featureList = $('feature-list');
    if (features.length) {
      featureList.innerHTML = features.map(f => `
        <li>
          <span class="feat-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="7.5" stroke="currentColor" stroke-width="1.5"/><path d="m9 12 2 2 4-4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
          <span>${escapeHtml(f)}</span>
        </li>
      `).join('');
      $('features-block').hidden = false;
    } else {
      $('features-block').hidden = true;
    }

    // Map
    const mapQuery = encodeURIComponent((p.address || p.location || '') + ', Kenya');
    $('detail-map').src = `https://www.google.com/maps?q=${mapQuery}&output=embed`;
    $('map-note').textContent = `Map shows the approximate area for ${p.address || p.location}.`;

    // Summary
    const summary = [
      ['Property ID', p.id],
      ['Type', p.type],
      ['Status', p.status],
      ['Price', formatPrice(p.price, p.status, p.pricePeriod).replace(/<[^>]+>/g, '')],
      ['Location', p.location],
    ];
    if (!isLand) {
      summary.push(['Bedrooms', String(p.bedrooms || 0)]);
      summary.push(['Bathrooms', String(p.bathrooms || 0)]);
    }
    if (p.area > 0) summary.push(['Area', formatNumber(p.area) + ' sq ft']);
    if (p.lotSize) summary.push(['Lot size', p.lotSize + ' acres']);

    $('summary-list').innerHTML = summary.map(([label, value]) => `
      <div class="summary-row">
        <span class="summary-label">${escapeHtml(label)}</span>
        <span class="summary-value">${escapeHtml(value)}</span>
      </div>
    `).join('');

    // Inquiry prefill
    $('inq-message').value = `Hi, I'm interested in "${p.title}" (${p.address || p.location}). I would like to schedule a viewing. Please let me know the available times.`;
    updateInquiryButton();

    // Reveal
    $('property-loading').hidden = true;
    $('property-content').hidden = false;
  }

  function updateInquiryButton() {
    const type = $('inq-type').value;
    const label = $('inq-submit').querySelector('.btn-label');
    label.textContent = type === 'viewing' ? 'Request viewing' : 'Send inquiry';
  }

  async function handleInquirySubmit(e) {
    e.preventDefault();
    const feedback = $('inq-feedback');
    const submitBtn = $('inq-submit');
    feedback.className = 'form-feedback';
    feedback.textContent = '';

    const payload = {
      name: $('inq-name').value.trim(),
      email: $('inq-email').value.trim(),
      phone: $('inq-phone').value.trim(),
      type: $('inq-type').value,
      propertyId: property ? property.id : null,
      message: $('inq-message').value.trim()
    };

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
      if (!res.ok) throw new Error((data.errors && data.errors[0]) || data.error || 'Something went wrong.');
      feedback.className = 'form-feedback success';
      feedback.textContent = 'Thank you — your request has been sent. We\'ll be in touch soon.';
      // keep details but clear personal fields
      $('inq-name').value = '';
      $('inq-email').value = '';
      $('inq-phone').value = '';
    } catch (err) {
      feedback.className = 'form-feedback error';
      feedback.textContent = err.message || 'Unable to send your request. Please try again.';
    } finally {
      submitBtn.disabled = false;
      updateInquiryButton();
    }
  }

  function initMobileNav() {
    const toggle = $('mobile-nav-toggle');
    const nav = $('main-nav');
    if (!toggle || !nav) return;
    toggle.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      toggle.classList.toggle('active', isOpen);
      toggle.setAttribute('aria-expanded', String(isOpen));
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
  }

  function initHeaderScroll() {
    const header = $('site-header');
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function showLoadError() {
    $('property-loading').hidden = true;
    $('property-error').hidden = false;
  }

  async function init() {
    const year = $('footer-year');
    if (year) year.textContent = String(new Date().getFullYear());

    initMobileNav();
    initHeaderScroll();

    // Gallery controls
    $('gallery-prev').addEventListener('click', () => setGalleryImage(currentImage - 1));
    $('gallery-next').addEventListener('click', () => setGalleryImage(currentImage + 1));
    $('gallery-main-img').addEventListener('click', openLightbox);

    // Lightbox
    $('lightbox-close').addEventListener('click', closeLightbox);
    $('lightbox-prev').addEventListener('click', () => setGalleryImage(currentImage - 1));
    $('lightbox-next').addEventListener('click', () => setGalleryImage(currentImage + 1));
    $('lightbox').addEventListener('click', (e) => {
      if (e.target === $('lightbox')) closeLightbox();
    });

    // Keyboard nav
    document.addEventListener('keydown', (e) => {
      const lbOpen = $('lightbox').classList.contains('open');
      if (e.key === 'Escape' && lbOpen) { closeLightbox(); return; }
      if (e.key === 'ArrowLeft') setGalleryImage(currentImage - 1);
      if (e.key === 'ArrowRight') setGalleryImage(currentImage + 1);
    });

    // Inquiry
    $('inq-type').addEventListener('change', updateInquiryButton);
    $('inquiry-form').addEventListener('submit', handleInquirySubmit);
    $('property-retry').addEventListener('click', () => window.location.reload());

    if (!propertyId) { showNotFound(); return; }

    try {
      const res = await fetch('/api/properties/' + encodeURIComponent(propertyId));
      if (res.status === 404) { showNotFound(); return; }
      if (!res.ok) { showLoadError(); return; }
      const data = await res.json();
      renderProperty(data);
    } catch (err) {
      console.error(err);
      showLoadError();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
