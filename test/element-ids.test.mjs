import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Every $('id') a page script uses must exist in its HTML (or be guarded as optional).
const optional = new Set(['detail-price']);
for (const [html, js] of [['index', 'app'], ['property', 'property'], ['payment-plan', 'payment-plan'], ['admin', 'admin']]) {
  test(`${js}.js only uses ids that exist in ${html}.html`, () => {
    const markup = readFileSync(`public/${html}.html`, 'utf8') + readFileSync(`public/${js}.js`, 'utf8');
    const ids = new Set([...markup.matchAll(/id="([\w-]+)"/g)].map((m) => m[1]));
    const used = [...readFileSync(`public/${js}.js`, 'utf8').matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(used)].filter((id) => !ids.has(id) && !optional.has(id)), []);
  });
}
