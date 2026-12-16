import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const configScript = readFileSync('public/site-config.js', 'utf8');

function renderPage(name) {
  const html = readFileSync(`public/${name}.html`, 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  dom.window.eval(configScript);
  return dom;
}

test('shared brand config populates homepage contact and social links', () => {
  const dom = renderPage('index');
  const { document, WCP_BRAND } = dom.window;

  assert.equal(document.querySelector('[data-brand-text="phoneDisplay"]').textContent, WCP_BRAND.phoneDisplay);
  assert.equal(document.querySelector('[data-brand-href="phoneHref"]').getAttribute('href'), WCP_BRAND.phoneHref);
  assert.equal(document.querySelector('[data-brand-text="email"]').textContent, WCP_BRAND.email);
  assert.equal(document.querySelector('[data-brand-text="address"]').textContent, WCP_BRAND.address);
  assert.equal(document.querySelector('[data-brand-href="facebookUrl"]').getAttribute('href'), WCP_BRAND.facebookUrl);
  assert.equal(document.title, WCP_BRAND.homeTitle);
});

test('shared brand config populates property and admin shell branding', () => {
  const property = renderPage('property');
  assert.equal(property.window.document.querySelector('.btn-call').getAttribute('href'), property.window.WCP_BRAND.phoneHref);
  assert.equal(property.window.document.title, property.window.WCP_BRAND.propertyTitle);

  const admin = renderPage('admin');
  assert.equal(admin.window.document.querySelector('.admin-topbar .eyebrow span[data-brand-text="companyName"]').textContent, admin.window.WCP_BRAND.companyName);
  assert.equal(admin.window.document.title, admin.window.WCP_BRAND.adminTitle);

  const paymentPlan = renderPage('payment-plan');
  assert.equal(paymentPlan.window.document.title, paymentPlan.window.WCP_BRAND.paymentPlanTitle);
});
