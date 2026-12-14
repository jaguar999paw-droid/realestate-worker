const nanoid = (n) => crypto.randomUUID().replace(/-/g, '').slice(0, n);

export function normalizeProperty(input, existing) {
  const now = new Date().toISOString();
  const images = Array.isArray(input.images)
    ? input.images.map(s => String(s).trim()).filter(Boolean)
    : (existing && existing.images) || [];
  const features = Array.isArray(input.features)
    ? input.features.map(s => String(s).trim()).filter(Boolean)
    : typeof input.features === 'string'
      ? input.features.split(',').map(s => s.trim()).filter(Boolean)
      : (existing && existing.features) || [];

  const toNum = (v, fallback = 0) => {
    if (v === '' || v === null || v === undefined) return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };
  const toMaybeNum = (v) => {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  return {
    id: (existing && existing.id) || input.id || nanoid(10),
    title: String(input.title || (existing && existing.title) || '').trim(),
    type: String(input.type || (existing && existing.type) || 'House').trim(),
    status: String(input.status || (existing && existing.status) || 'For Sale').trim(),
    price: toNum(input.price, existing ? existing.price : 0),
    pricePeriod: input.status === 'For Rent' || input.pricePeriod === 'month' ? (input.pricePeriod || 'month') : (input.pricePeriod || ''),
    location: String(input.location || (existing && existing.location) || '').trim(),
    address: String(input.address || (existing && existing.address) || '').trim(),
    bedrooms: toNum(input.bedrooms, existing ? existing.bedrooms : 0),
    bathrooms: toNum(input.bathrooms, existing ? existing.bathrooms : 0),
    area: toNum(input.area, existing ? existing.area : 0),
    lotSize: toMaybeNum(input.lotSize !== undefined ? input.lotSize : (existing && existing.lotSize)),
    featured: Boolean(input.featured === true || input.featured === 'true' || input.featured === 'on'),
    description: String(input.description || (existing && existing.description) || '').trim(),
    features,
    images,
    createdAt: (existing && existing.createdAt) || now,
    updatedAt: now
  };
}

export function validateProperty(p) {
  const errors = [];
  if (!p.title) errors.push('Title is required.');
  if (!p.location) errors.push('Location is required.');
  if (!p.address) errors.push('Address is required.');
  if (!p.type) errors.push('Property type is required.');
  if (!p.status) errors.push('Status is required.');
  if (!(p.price > 0)) errors.push('Price must be greater than 0.');
  if (!p.description) errors.push('Description is required.');
  if (!p.images.length) errors.push('At least one image is required.');
  return errors;
}

