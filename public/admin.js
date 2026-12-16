/**
 * World Class Properties Kenya - Admin dashboard
 * Handles auth, listing CRUD, image uploads, and lead management.
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = 'world-class-properties-admin-key';

  const state = {
    key: sessionStorage.getItem(STORAGE_KEY) || '',
    properties: [],
    leads: [],
    view: 'listings',
    editingId: null,
    formImages: [], // { url, name, uploading, error }
    search: '',
    leadStatusFilter: ''
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtPrice(price, status) {
    const n = Number(price) || 0;
    const base = n.toLocaleString('en-KE', { style: 'currency', currency: 'KES', maximumFractionDigits: 0 });
    return status === 'For Rent' ? base + '/mo' : base;
  }

  function fmtDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function toast(message, type = '') {
    const container = $('toast-container');
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      setTimeout(() => el.remove(), 200);
    }, 2800);
  }

  function apiHeaders() {
    return {
      'Content-Type': 'application/json',
      'x-admin-key': state.key
    };
  }

  async function api(path, options = {}) {
    const opts = { ...options };
    opts.headers = { ...(options.headers || {}), 'x-admin-key': state.key };
    if (opts.body && !(opts.body instanceof FormData) && !opts.headers['Content-Type']) {
      opts.headers['Content-Type'] = 'application/json';
    }
    // don't set content-type for FormData
    if (opts.body instanceof FormData) {
      delete opts.headers['Content-Type'];
    }
    const res = await fetch(path, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (data.errors && data.errors[0]) || data.error || 'Request failed.';
      const err = new Error(msg);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  /* ---------- Auth ---------- */
  async function login(key) {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Invalid admin key.');
    state.key = key;
    sessionStorage.setItem(STORAGE_KEY, key);
    return true;
  }

  function logout() {
    state.key = '';
    sessionStorage.removeItem(STORAGE_KEY);
    $('admin-gate').hidden = false;
    $('admin-dashboard').hidden = true;
    $('admin-topbar-actions').style.display = 'none';
    $('admin-key').value = '';
  }

  function showDashboard() {
    $('admin-gate').hidden = true;
    $('admin-dashboard').hidden = false;
    $('admin-topbar-actions').style.display = '';
  }

  /* ---------- Navigation ---------- */
  function setView(view) {
    state.view = view;
    document.querySelectorAll('.admin-view').forEach(v => v.hidden = true);
    document.querySelectorAll('.admin-nav-item[data-view]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });

    const titles = {
      listings: ['Listings', 'Manage your property listings, photos, and details.'],
      leads: ['Leads', 'Review and manage inquiries and viewing requests.'],
      form: [state.editingId ? 'Edit property' : 'Add property', state.editingId ? 'Update the listing details below.' : 'Fill in the details below to publish a new listing.']
    };
    const t = titles[view] || titles.listings;
    $('admin-page-title').textContent = t[0];
    $('admin-page-sub').textContent = t[1];

    $('view-' + view).hidden = false;
    $('add-property-btn').style.display = view === 'form' ? 'none' : '';

    if (view === 'listings') renderListings();
    if (view === 'leads') { renderLeads(); loadLeads(); }
  }

  /* ---------- Data loading ---------- */
  async function loadProperties() {
    try {
      const data = await api('/api/admin/properties');
      state.properties = data.items || [];
      renderListings();
      renderStats();
    } catch (err) {
      if (err.status === 401) { logout(); toast('Session expired. Please sign in again.', 'error'); return; }
      toast(err.message, 'error');
    }
  }

  async function loadLeads() {
    try {
      const data = await api('/api/admin/leads');
      state.leads = data.items || [];
      renderLeads();
      renderStats();
      updateLeadsBadge();
    } catch (err) {
      if (err.status === 401) { logout(); return; }
      // non-fatal
    }
  }

  function renderStats() {
    const props = state.properties;
    $('stat-total').textContent = String(props.length);
    $('stat-sale').textContent = String(props.filter(p => p.status === 'For Sale').length);
    $('stat-rent').textContent = String(props.filter(p => p.status === 'For Rent').length);
    const newLeads = state.leads.filter(l => l.status === 'new').length;
    $('stat-leads').textContent = String(newLeads);
  }

  function updateLeadsBadge() {
    const count = state.leads.filter(l => l.status === 'new').length;
    const badge = $('nav-leads-count');
    badge.textContent = String(count);
    badge.style.display = count > 0 ? '' : 'none';
  }

  /* ---------- Listings table ---------- */
  function renderListings() {
    const tbody = $('listings-table-body');
    const q = state.search.toLowerCase().trim();
    let items = [...state.properties];
    if (q) {
      items = items.filter(p => [p.title, p.location, p.address, p.type, p.status, p.id].join(' ').toLowerCase().includes(q));
    }

    if (!items.length) {
      tbody.innerHTML = '';
      $('listings-empty').hidden = false;
      $('listings-empty').textContent = state.properties.length
        ? 'No listings match your search.'
        : 'No listings yet. Click “Add property” to create your first listing.';
      return;
    }

    $('listings-empty').hidden = true;
    tbody.innerHTML = items.map(p => {
      const img = (p.images && p.images[0]) || '';
      const statusPill = p.status === 'For Rent'
        ? '<span class="pill pill-amber">For Rent</span>'
        : '<span class="pill pill-green">For Sale</span>';
      const typePill = `<span class="pill pill-gray">${escapeHtml(p.type)}</span>`;
      return `
        <tr>
          <td>
            <div class="table-prop">
              ${img ? `<img class="table-prop-img" src="${escapeHtml(img)}" alt="">` : `<div class="table-prop-img" style="display:flex;align-items:center;justify-content:center;color:#9aa5a1;"><svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M3 10.5 12 3l9 7.5V21H3V10.5Z" stroke="currentColor" stroke-width="1.5"/></svg></div>`}
              <div>
                <span class="table-prop-title">${escapeHtml(p.title)}</span>
                <span class="table-prop-sub">${escapeHtml(p.address || '')}</span>
              </div>
            </div>
          </td>
          <td>${typePill}</td>
          <td>${statusPill}</td>
          <td class="table-price">${escapeHtml(fmtPrice(p.price, p.status))}</td>
          <td>${escapeHtml(p.location)}</td>
          <td>
            <div class="table-actions">
              <a class="btn btn-ghost btn-small" href="/property.html?id=${encodeURIComponent(p.id)}" target="_blank" rel="noopener" title="View">View</a>
              <button class="btn btn-outline btn-small" data-edit="${escapeHtml(p.id)}">Edit</button>
              <button class="btn btn-danger btn-small" data-delete="${escapeHtml(p.id)}">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-edit]').forEach(btn => {
      btn.addEventListener('click', () => openEditForm(btn.getAttribute('data-edit')));
    });
    tbody.querySelectorAll('[data-delete]').forEach(btn => {
      btn.addEventListener('click', () => confirmDelete(btn.getAttribute('data-delete')));
    });
  }

  /* ---------- Form ---------- */
  function resetForm() {
    state.editingId = null;
    state.formImages = [];
    $('prop-id').value = '';
    $('property-form').reset();
    $('prop-type').value = 'House';
    $('prop-status').value = 'For Sale';
    $('prop-featured').checked = false;
    $('form-title').textContent = 'Add new property';
    $('form-sub').textContent = 'Fill in the details below. Fields marked with * are required.';
    $('delete-property-btn').style.display = 'none';
    $('form-feedback').textContent = '';
    $('form-feedback').className = 'form-feedback';
    $('save-property-btn').querySelector('.btn-label').textContent = 'Save property';
    renderImagePreviews();
  }

  function openNewForm() {
    resetForm();
    setView('form');
  }

  function openEditForm(id) {
    const p = state.properties.find(x => x.id === id);
    if (!p) { toast('Property not found.', 'error'); return; }
    resetForm();
    state.editingId = id;
    $('prop-id').value = p.id;
    $('prop-title').value = p.title || '';
    $('prop-type').value = p.type || 'House';
    $('prop-status').value = p.status || 'For Sale';
    $('prop-price').value = p.price ?? '';
    $('prop-location').value = p.location || '';
    $('prop-address').value = p.address || '';
    $('prop-description').value = p.description || '';
    $('prop-beds').value = p.bedrooms ?? '';
    $('prop-baths').value = p.bathrooms ?? '';
    $('prop-area').value = p.area ?? '';
    $('prop-lot').value = p.lotSize ?? '';
    $('prop-featured').checked = !!p.featured;
    $('prop-features').value = Array.isArray(p.features) ? p.features.join(', ') : '';
    state.formImages = (p.images || []).map(url => ({ url, name: url.split('/').pop() }));

    $('form-title').textContent = 'Edit property';
    $('form-sub').textContent = 'Update the listing details and save your changes.';
    $('delete-property-btn').style.display = '';
    $('save-property-btn').querySelector('.btn-label').textContent = 'Save changes';
    renderImagePreviews();
    setView('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderImagePreviews() {
    const grid = $('image-preview-grid');
    if (!state.formImages.length) {
      grid.innerHTML = '<p style="grid-column:1/-1; font-size:13px; color:#7a8682; padding:8px 0;">No images added yet. Add at least one image to publish the listing.</p>';
      return;
    }
    grid.innerHTML = state.formImages.map((img, i) => `
      <div class="preview-item">
        <img src="${escapeHtml(img.url)}" alt="Property image ${i + 1}" onerror="this.style.opacity='0.3'">
        <button type="button" class="preview-remove" data-remove-image="${i}" aria-label="Remove image">&times;</button>
        ${i === 0 ? '<span class="preview-badge">Cover</span>' : ''}
      </div>
    `).join('');
    grid.querySelectorAll('[data-remove-image]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-remove-image'));
        state.formImages.splice(idx, 1);
        renderImagePreviews();
      });
    });
  }

  function addImageUrl(url) {
    const u = String(url || '').trim();
    if (!u) return;
    if (!/^https?:\/\/.+/i.test(u) && !u.startsWith('/uploads/')) {
      toast('Please enter a valid image URL (https://...).', 'error');
      return;
    }
    state.formImages.push({ url: u, name: u.split('/').pop() });
    renderImagePreviews();
  }

  async function handleImageFiles(fileList) {
    const files = Array.from(fileList || []).filter(f => f.type.startsWith('image/'));
    if (!files.length) { toast('Please select image files.', 'error'); return; }

    // Validate size
    const tooBig = files.find(f => f.size > 5 * 1024 * 1024);
    if (tooBig) { toast(`"${tooBig.name}" is too large (max 5MB).`, 'error'); return; }

    const fd = new FormData();
    files.forEach(f => fd.append('images', f));

    toast('Uploading images...');
    try {
      const data = await api('/api/admin/upload', { method: 'POST', body: fd });
      const uploaded = (data.files || []);
      uploaded.forEach(f => state.formImages.push({ url: f.url, name: f.name }));
      renderImagePreviews();
      toast(`${uploaded.length} image${uploaded.length === 1 ? '' : 's'} uploaded.`, 'success');
    } catch (err) {
      if (err.status === 401) { logout(); toast('Session expired. Please sign in again.', 'error'); return; }
      toast(err.message || 'Upload failed.', 'error');
    }
  }

  function collectFormData() {
    const featuresRaw = $('prop-features').value;
    const features = featuresRaw.split(',').map(s => s.trim()).filter(Boolean);
    return {
      title: $('prop-title').value.trim(),
      type: $('prop-type').value,
      status: $('prop-status').value,
      price: Number($('prop-price').value),
      location: $('prop-location').value.trim(),
      address: $('prop-address').value.trim(),
      description: $('prop-description').value.trim(),
      bedrooms: Number($('prop-beds').value || 0),
      bathrooms: Number($('prop-baths').value || 0),
      area: Number($('prop-area').value || 0),
      lotSize: $('prop-lot').value === '' ? null : Number($('prop-lot').value),
      featured: $('prop-featured').checked,
      features,
      images: state.formImages.map(i => i.url)
    };
  }

  function validateFormData(data) {
    const errors = [];
    if (!data.title) errors.push('Title is required.');
    if (!data.location) errors.push('Location is required.');
    if (!data.address) errors.push('Address is required.');
    if (!(data.price > 0)) errors.push('Price must be greater than 0.');
    if (!data.description) errors.push('Description is required.');
    if (!data.images.length) errors.push('Please add at least one image.');
    return errors;
  }

  async function handleSaveProperty(e) {
    e.preventDefault();
    const feedback = $('form-feedback');
    feedback.className = 'form-feedback';
    feedback.textContent = '';

    const data = collectFormData();
    const errors = validateFormData(data);
    if (errors.length) {
      feedback.className = 'form-feedback error';
      feedback.textContent = errors[0];
      // scroll to feedback
      feedback.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const saveBtn = $('save-property-btn');
    saveBtn.disabled = true;
    saveBtn.querySelector('.btn-label').textContent = 'Saving...';

    try {
      if (state.editingId) {
        await api('/api/admin/properties/' + encodeURIComponent(state.editingId), {
          method: 'PUT',
          body: JSON.stringify(data)
        });
        toast('Property updated.', 'success');
      } else {
        await api('/api/admin/properties', {
          method: 'POST',
          body: JSON.stringify(data)
        });
        toast('Property created.', 'success');
      }
      await loadProperties();
      setView('listings');
    } catch (err) {
      if (err.status === 401) { logout(); toast('Session expired. Please sign in again.', 'error'); return; }
      feedback.className = 'form-feedback error';
      feedback.textContent = err.message || 'Could not save the property.';
    } finally {
      saveBtn.disabled = false;
      saveBtn.querySelector('.btn-label').textContent = state.editingId ? 'Save changes' : 'Save property';
    }
  }

  async function confirmDelete(id) {
    const p = state.properties.find(x => x.id === id);
    const name = p ? p.title : 'this listing';
    const ok = await showConfirm({
      title: 'Delete listing',
      message: `Are you sure you want to delete “${name}”? This will remove it from the website. This action cannot be undone.`,
      okText: 'Delete listing',
      danger: true
    });
    if (!ok) return;
    try {
      await api('/api/admin/properties/' + encodeURIComponent(id), { method: 'DELETE' });
      toast('Listing deleted.', 'success');
      await loadProperties();
      if (state.view === 'form' && state.editingId === id) {
        setView('listings');
      }
    } catch (err) {
      if (err.status === 401) { logout(); return; }
      toast(err.message || 'Could not delete listing.', 'error');
    }
  }

  /* ---------- Leads ---------- */
  function renderLeads() {
    const tbody = $('leads-table-body');
    let items = [...state.leads];
    if (state.leadStatusFilter) {
      items = items.filter(l => l.status === state.leadStatusFilter);
    }

    if (!items.length) {
      tbody.innerHTML = '';
      $('leads-empty').hidden = false;
      $('leads-empty').textContent = state.leads.length
        ? 'No leads match this filter.'
        : 'No leads yet. When visitors submit a form, their inquiries will appear here.';
      return;
    }

    $('leads-empty').hidden = true;
    tbody.innerHTML = '';

    // Leads are attacker-controlled input: build the DOM with
    // createElement/textContent only — never innerHTML.
    const el = (tag, className, text) => {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    };

    items.forEach(l => {
      const typeLabel = l.type === 'viewing' ? 'Viewing' : l.type === 'valuation' ? 'Valuation' : 'Inquiry';
      const typePill = l.type === 'viewing' ? 'pill-blue' : (l.type === 'valuation' ? 'pill-amber' : 'pill-gray');
      const tr = document.createElement('tr');

      // Contact cell
      const contactTd = document.createElement('td');
      const contact = el('div', 'lead-contact');
      contact.appendChild(el('strong', null, l.name || ''));
      const mail = el('a', null, l.email || '');
      mail.href = 'mailto:' + String(l.email || '');
      contact.appendChild(mail);
      if (l.phone) contact.appendChild(el('div', null, l.phone));
      contactTd.appendChild(contact);
      tr.appendChild(contactTd);

      // Property cell
      const propertyTd = document.createElement('td');
      if (l.propertyTitle) {
        const link = el('a', null, l.propertyTitle);
        link.href = '/property.html?id=' + encodeURIComponent(l.propertyId || '');
        link.target = '_blank';
        link.rel = 'noopener';
        link.style.cssText = 'color:var(--blue); font-weight:600; text-decoration:underline; text-underline-offset:3px;';
        propertyTd.appendChild(link);
      } else {
        const general = el('span', null, 'General');
        general.style.color = '#8a9591';
        propertyTd.appendChild(general);
      }
      tr.appendChild(propertyTd);

      // Type pill cell
      const typeTd = document.createElement('td');
      typeTd.appendChild(el('span', 'pill ' + typePill, typeLabel));
      tr.appendChild(typeTd);

      // Message cell
      const msgTd = document.createElement('td');
      msgTd.appendChild(el('div', 'lead-message', l.message || ''));
      tr.appendChild(msgTd);

      // Date cell
      const dateTd = document.createElement('td');
      dateTd.style.cssText = 'white-space:nowrap; color:var(--ink-muted);';
      dateTd.textContent = fmtDate(l.createdAt);
      tr.appendChild(dateTd);

      // Status select cell
      const statusTd = document.createElement('td');
      const select = el('select', 'status-select');
      select.dataset.leadStatus = l.id || '';
      [['new', 'New'], ['contacted', 'Contacted'], ['closed', 'Closed']].forEach(([value, label]) => {
        const opt = el('option', null, label);
        opt.value = value;
        if (l.status === value) opt.selected = true;
        select.appendChild(opt);
      });
      statusTd.appendChild(select);
      tr.appendChild(statusTd);

      // Delete button cell
      const actionsTd = document.createElement('td');
      const actions = el('div', 'table-actions');
      const del = el('button', 'btn btn-danger btn-small', 'Delete');
      del.type = 'button';
      del.dataset.deleteLead = l.id || '';
      actions.appendChild(del);
      actionsTd.appendChild(actions);
      tr.appendChild(actionsTd);

      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('[data-lead-status]').forEach(sel => {
      sel.addEventListener('change', async () => {
        const id = sel.getAttribute('data-lead-status');
        try {
          await api('/api/admin/leads/' + encodeURIComponent(id), {
            method: 'PATCH',
            body: JSON.stringify({ status: sel.value })
          });
          const lead = state.leads.find(x => x.id === id);
          if (lead) lead.status = sel.value;
          renderStats();
          updateLeadsBadge();
          toast('Lead status updated.', 'success');
        } catch (err) {
          toast(err.message || 'Could not update lead.', 'error');
          loadLeads();
        }
      });
    });

    tbody.querySelectorAll('[data-delete-lead]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-delete-lead');
        const ok = await showConfirm({
          title: 'Delete lead',
          message: 'Delete this inquiry? This cannot be undone.',
          okText: 'Delete',
          danger: true
        });
        if (!ok) return;
        try {
          await api('/api/admin/leads/' + encodeURIComponent(id), { method: 'DELETE' });
          state.leads = state.leads.filter(l => l.id !== id);
          renderLeads();
          renderStats();
          updateLeadsBadge();
          toast('Lead deleted.', 'success');
        } catch (err) {
          toast(err.message || 'Could not delete lead.', 'error');
        }
      });
    });
  }

  /* ---------- Modal ---------- */
  function showConfirm({ title, message, okText = 'Confirm', cancelText = 'Cancel', danger = false }) {
    return new Promise((resolve) => {
      const overlay = $('confirm-modal');
      $('confirm-title').textContent = title;
      $('confirm-message').textContent = message;
      const okBtn = $('confirm-ok');
      const cancelBtn = $('confirm-cancel');
      okBtn.textContent = okText;
      cancelBtn.textContent = cancelText;
      okBtn.className = 'btn ' + (danger ? 'btn-danger' : 'btn-primary');

      overlay.classList.add('open');
      overlay.setAttribute('aria-hidden', 'false');

      const cleanup = (result) => {
        overlay.classList.remove('open');
        overlay.setAttribute('aria-hidden', 'true');
        okBtn.replaceWith(okBtn.cloneNode(true));
        cancelBtn.replaceWith(cancelBtn.cloneNode(true));
        overlay.removeEventListener('click', onOverlay);
        document.removeEventListener('keydown', onKey);
        // rebind refs
        $('confirm-ok').addEventListener('click', () => {});
        resolve(result);
      };

      const onOverlay = (e) => { if (e.target === overlay) cleanup(false); };
      const onKey = (e) => { if (e.key === 'Escape') cleanup(false); };

      // Fresh bindings
      const newOk = okBtn.cloneNode(true);
      const newCancel = cancelBtn.cloneNode(true);
      okBtn.parentNode.replaceChild(newOk, okBtn);
      cancelBtn.parentNode.replaceChild(newCancel, cancelBtn);
      newOk.addEventListener('click', () => cleanup(true));
      newCancel.addEventListener('click', () => cleanup(false));
      overlay.addEventListener('click', onOverlay);
      document.addEventListener('keydown', onKey);
      newCancel.focus();
    });
  }

  /* ---------- Events ---------- */
  function bindEvents() {
    // Login
    $('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const feedback = $('login-feedback');
      feedback.className = 'form-feedback';
      feedback.textContent = '';
      const key = $('admin-key').value.trim();
      if (!key) { feedback.className = 'form-feedback error'; feedback.textContent = 'Please enter your admin key.'; return; }
      const btn = $('login-btn');
      btn.disabled = true;
      btn.textContent = 'Signing in...';
      try {
        await login(key);
        showDashboard();
        await loadProperties();
        await loadLeads();
        toast('Signed in.', 'success');
      } catch (err) {
        feedback.className = 'form-feedback error';
        feedback.textContent = err.message || 'Invalid key.';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Sign in';
      }
    });

    $('logout-btn').addEventListener('click', () => {
      logout();
      toast('Signed out.');
    });

    // Nav
    document.querySelectorAll('.admin-nav-item[data-view]').forEach(btn => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });

    // Add property
    $('add-property-btn').addEventListener('click', openNewForm);
    $('cancel-form-btn').addEventListener('click', () => setView('listings'));
    $('cancel-form-btn-2').addEventListener('click', () => setView('listings'));

    // Search
    $('admin-search').addEventListener('input', (e) => {
      state.search = e.target.value;
      renderListings();
    });

    // Lead filter
    $('lead-status-filter').addEventListener('change', (e) => {
      state.leadStatusFilter = e.target.value;
      renderLeads();
    });

    // Image upload
    const uploadZone = $('upload-zone');
    const fileInput = $('prop-images-input');
    uploadZone.addEventListener('click', () => fileInput.click());
    uploadZone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
    fileInput.addEventListener('change', (e) => { handleImageFiles(e.target.files); fileInput.value = ''; });

    ['dragenter', 'dragover'].forEach(evt => {
      uploadZone.addEventListener(evt, (e) => { e.preventDefault(); uploadZone.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach(evt => {
      uploadZone.addEventListener(evt, (e) => { e.preventDefault(); uploadZone.classList.remove('dragover'); });
    });
    uploadZone.addEventListener('drop', (e) => {
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length) handleImageFiles(files);
    });

    // URL add
    $('add-image-url-btn').addEventListener('click', () => {
      addImageUrl($('prop-image-url').value);
      $('prop-image-url').value = '';
    });
    $('prop-image-url').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addImageUrl($('prop-image-url').value); $('prop-image-url').value = ''; }
    });

    // Save
    $('property-form').addEventListener('submit', handleSaveProperty);

    // Delete from form
    $('delete-property-btn').addEventListener('click', () => {
      if (state.editingId) confirmDelete(state.editingId);
    });

    // Price hint toggle
    $('prop-status').addEventListener('change', () => {
      $('price-hint').textContent = $('prop-status').value === 'For Rent'
        ? 'For rentals, enter the monthly price.'
        : 'Enter the full sale price.';
    });
  }

  async function init() {
    bindEvents();

    // Try to restore session
    if (state.key) {
      try {
        // validate key by fetching properties
        await api('/api/admin/properties');
        showDashboard();
        await loadProperties();
        await loadLeads();
        // support deep links like /admin.html?new=1
        const params = new URLSearchParams(window.location.search);
        if (params.get('new') === '1') openNewForm();
        return;
      } catch (err) {
        // invalid/expired key
        state.key = '';
        sessionStorage.removeItem(STORAGE_KEY);
      }
    }

    // show gate
    $('admin-topbar-actions').style.display = 'none';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
