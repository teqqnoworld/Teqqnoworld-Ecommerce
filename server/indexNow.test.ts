import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIndexNowPayload,
  extractLocUrlsFromSitemapXml,
  getIndexNowKey,
  getIndexNowKeyLocation,
  getIndexNowKeyPath,
  normalizeIndexNowUrls,
  submitUrlsToIndexNow,
} from './indexNow.ts';

test('getIndexNowKey validates env override and falls back cleanly to public verification key', () => {
  const defaultKey = getIndexNowKey('');
  assert.match(defaultKey, /^[A-Za-z0-9-]{8,128}$/);
  assert.equal(getIndexNowKey('invalid key with spaces!'), defaultKey);
  assert.equal(getIndexNowKey('custom-bing-key-2026'), 'custom-bing-key-2026');
  assert.equal(getIndexNowKeyPath('custom-bing-key-2026'), '/custom-bing-key-2026.txt');
  assert.equal(
    getIndexNowKeyLocation('custom-bing-key-2026'),
    'https://teqqnoworld.com/custom-bing-key-2026.txt'
  );
});

test('normalizeIndexNowUrls strictly restricts to public https://teqqnoworld.com URLs and drops private/other-domain paths', () => {
  const normalized = normalizeIndexNowUrls([
    '/',
    'https://teqqnoworld.com/catalog/',
    'https://teqqnoworld.com/catalog',
    '/product/promotional-ceramic-mug',
    'https://teqqnoworld.in/catalog',
    'http://localhost:3000/catalog',
    'https://teqqnoworld.com/admin',
    'https://teqqnoworld.com/checkout',
    'https://teqqnoworld.com/api/orders',
    'not-a-url',
  ]);

  assert.deepEqual(normalized, [
    'https://teqqnoworld.com/',
    'https://teqqnoworld.com/catalog',
    'https://teqqnoworld.com/product/promotional-ceramic-mug',
  ]);
});

test('extractLocUrlsFromSitemapXml extracts canonical teqqnoworld.com URLs cleanly', () => {
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
  <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
    <url><loc>https://teqqnoworld.com/</loc></url>
    <url><loc>https://teqqnoworld.com/custom-printing-hyderabad</loc></url>
    <url><loc>https://teqqnoworld.in/ignore-me</loc></url>
  </urlset>`;

  assert.deepEqual(extractLocUrlsFromSitemapXml(sampleXml), [
    'https://teqqnoworld.com/',
    'https://teqqnoworld.com/custom-printing-hyderabad',
  ]);
});

test('submitUrlsToIndexNow sends spec-compliant payload and handles 200/202 responses', async () => {
  let capturedUrl = '';
  let capturedBody = '';
  const mockFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(url);
    capturedBody = String(init?.body || '');
    return new Response('', { status: 202 });
  }) as typeof fetch;

  const payload = buildIndexNowPayload(['/', '/catalog'], 'test-indexnow-key-1234');
  assert.equal(payload.host, 'teqqnoworld.com');
  assert.equal(payload.keyLocation, 'https://teqqnoworld.com/test-indexnow-key-1234.txt');

  const res = await submitUrlsToIndexNow(['/', '/catalog'], {
    envKey: 'test-indexnow-key-1234',
    fetchImpl: mockFetch,
  });

  assert.equal(res.ok, true);
  assert.equal(res.status, 202);
  assert.equal(res.submittedCount, 2);
  assert.equal(capturedUrl, 'https://api.indexnow.org/indexnow');
  const parsed = JSON.parse(capturedBody);
  assert.equal(parsed.host, 'teqqnoworld.com');
  assert.equal(parsed.key, 'test-indexnow-key-1234');
  assert.deepEqual(parsed.urlList, [
    'https://teqqnoworld.com/',
    'https://teqqnoworld.com/catalog',
  ]);
});
