import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const html = readFileSync('public/payment-plan.html', 'utf8');
const indexHtml = readFileSync('public/index.html', 'utf8');
const propertyHtml = readFileSync('public/property.html', 'utf8');

const expectedPlans = {
  'eighth-acre': [
    ['Cash price', '4,100,000', '1,230,000', '2,870,000*'],
    ['3 months', '4,200,000', '1,260,000', '980,000'],
    ['6 months', '4,300,000', '1,290,000', '501,667'],
    ['9 months', '4,400,000', '1,320,000', '342,222'],
    ['12 months', '4,500,000', '1,350,000', '262,500'],
  ],
  'quarter-acre': [
    ['Cash price', '7,900,000', '2,370,000', '5,530,000*'],
    ['3 months', '8,000,000', '2,400,000', '1,866,667'],
    ['6 months', '8,100,000', '2,430,000', '945,000'],
    ['9 months', '8,200,000', '2,460,000', '637,778'],
    ['12 months', '8,300,000', '2,490,000', '484,167'],
  ],
  'commercial-acre': [
    ['Cash price', '26,000,000', '7,800,000', '18,200,000*'],
    ['3 months', '26,500,000', '7,950,000', '6,183,333'],
    ['6 months', '27,000,000', '8,100,000', '3,150,000'],
    ['9 months', '27,500,000', '8,250,000', '2,138,889'],
    ['12 months', '28,000,000', '8,400,000', '1,633,333'],
  ],
};

test('payment plan page lists all Thika Grove plans from the schedule', () => {
  const dom = new JSDOM(html);
  const { document } = dom.window;

  for (const [id, rows] of Object.entries(expectedPlans)) {
    const card = document.getElementById(id);
    assert.ok(card, `missing plan card ${id}`);
    const actualRows = [...card.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.children].map((cell) => cell.textContent.replace(/\s+/g, '').trim())
    );
    const normalizedExpected = rows.map((row) => row.map((cell) => cell.replace(/\s+/g, '')));
    assert.deepEqual(actualRows, normalizedExpected);
  }
});

test('payment plans are linked from the main navigation and footer', () => {
  for (const markup of [html, indexHtml, propertyHtml]) {
    const { document } = new JSDOM(markup).window;
    const navLink = document.querySelector('.main-nav a[href="/payment-plan.html"]');
    const footerLink = document.querySelector('.site-footer a[href="/payment-plan.html"]');
    assert.ok(navLink, 'missing payment plans nav link');
    assert.ok(footerLink, 'missing payment plans footer link');
  }
});

test('homepage promotes the Thika Grove payment plans', () => {
  const { document } = new JSDOM(indexHtml).window;
  const promo = document.querySelector('[data-component="payment-plan-promo"]');
  assert.ok(promo);
  assert.match(promo.textContent, /Ksh 4,100,000/);
  assert.match(promo.textContent, /Ksh 7,900,000/);
  assert.match(promo.textContent, /Ksh 26,000,000/);
  assert.ok(promo.querySelector('a[href="/payment-plan.html"]'));
});
