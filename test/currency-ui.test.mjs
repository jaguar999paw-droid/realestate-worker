import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const html = readFileSync('public/index.html', 'utf8');
const script = readFileSync('public/app.js', 'utf8');

test('homepage price controls and active filters use KES', async () => {
  const dom = new JSDOM(html, { url: 'https://site.test/', runScripts: 'outside-only' });
  dom.window.fetch = async () => ({ ok: true, json: async () => ({ items: [], total: 0 }) });
  dom.window.console.error = () => {};
  dom.window.eval(script);
  await new Promise((resolve) => setTimeout(resolve, 20));

  const options = [...dom.window.document.querySelectorAll('#q-max-price option')];
  assert.ok(options.slice(1).every((option) => option.textContent.startsWith('KES ')));

  dom.window.document.getElementById('filter-min-price').value = '200000';
  dom.window.document.getElementById('apply-filters').click();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.match(dom.window.document.getElementById('active-filters').textContent, /KES 200,000/);
});
