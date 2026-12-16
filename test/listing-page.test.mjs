import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const html = readFileSync('public/property.html', 'utf8');
const script = readFileSync('public/property.js', 'utf8');
const listing = {
  id: 'p1', title: 'Test Plot', type: 'Land', status: 'For Sale', price: 1500000,
  location: 'Chuka', address: 'Chuka Town', images: ['/images/properties/property1.webp'], features: [],
};

async function open(path, reply) {
  const dom = new JSDOM(html, { url: 'https://site.test' + path, runScripts: 'outside-only' });
  const requested = [];
  dom.window.fetch = async (url) => {
    requested.push(url);
    if (reply instanceof Error) throw reply;
    return { ok: reply === 200, status: reply, json: async () => listing };
  };
  dom.window.console.error = () => {};
  dom.window.eval(script);
  await new Promise((r) => setTimeout(r, 50));
  const shown = (id) => !dom.window.document.getElementById(id).hidden;
  return { dom, requested, shown };
}

for (const path of ['/property?id=p1', '/property/p1']) {
  test(`renders the listing at ${path}`, async () => {
    const page = await open(path, 200);
    assert.deepEqual(page.requested, ['/api/properties/p1']);
    assert.ok(page.shown('property-content'));
    assert.ok(!page.shown('property-not-found'));
    assert.match(page.dom.window.document.getElementById('summary-list').textContent, /Ksh|KES/);
  });
}
test('a real 404 says not found', async () => {
  assert.ok((await open('/property/nope', 404)).shown('property-not-found'));
});
for (const [name, reply] of [['429', 429], ['500', 500], ['network failure', new Error('offline')]]) {
  test(`${name} offers retry instead of not found`, async () => {
    const page = await open('/property/p1', reply);
    assert.ok(page.shown('property-error'));
    assert.ok(!page.shown('property-not-found'));
  });
}
