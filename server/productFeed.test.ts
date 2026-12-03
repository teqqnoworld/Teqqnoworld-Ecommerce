import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  buildDynamicProductFeed,
  buildMerchantPartNumber,
  formatGoogleMerchantXml,
  formatProductsCsv,
  formatProductsJsonl,
  isGarmentApparelProduct,
  resolveSanitizedProductSize,
} from './productFeed.ts';

const ROOT_DIR = process.cwd();

test('resolveSanitizedProductSize strips leaked apparel defaults from non-garment items', () => {
  const leakedDefaults = ['S', 'M', 'L', 'XL', '2XL'];

  assert.equal(
    resolveSanitizedProductSize({
      category: 'drinkware',
      productType: 'mug',
      title: 'Promotional Ceramic Mug',
      overrideSizes: leakedDefaults,
    }),
    undefined
  );

  assert.equal(
    resolveSanitizedProductSize({
      category: 'stationery',
      productType: 'visiting-card',
      title: 'Premium 300 GSM Visiting Card',
      overrideSizes: leakedDefaults,
    }),
    undefined
  );

  assert.equal(
    resolveSanitizedProductSize({
      category: 'signage',
      productType: 'display',
      title: 'Promo Table',
      overrideSizes: leakedDefaults,
    }),
    undefined
  );

  assert.equal(
    resolveSanitizedProductSize({
      category: 'signage',
      productType: 'umbrella',
      title: '5 Feet Promotional Umbrella',
      overrideSizes: leakedDefaults,
    }),
    undefined
  );

  assert.equal(
    resolveSanitizedProductSize({
      category: 'apparel',
      productType: 'cap',
      title: 'Cotton Flexi Caps',
      overrideSizes: leakedDefaults,
    }),
    'One Size (Adjustable)'
  );

  assert.equal(
    resolveSanitizedProductSize({
      category: 'signage',
      productType: 'canopy',
      title: 'Promotional Canopy Kiosk',
      baseSizes: ['4 × 4 ft', '8 × 8 ft'],
      overrideSizes: leakedDefaults,
    }),
    '4 × 4 ft, 8 × 8 ft'
  );

  assert.equal(
    resolveSanitizedProductSize({
      category: 'signage',
      productType: 'standee',
      title: 'Rollup Standee',
      baseSizes: ['3 ft × 6 ft (36 × 72 in)'],
      overrideSizes: leakedDefaults,
    }),
    '3 ft × 6 ft (36 × 72 in)'
  );
});

test('resolveSanitizedProductSize preserves detailed chest measurements for garment polos', () => {
  const poloSizes = ['S (36)', 'M (38)', 'L (40)', 'XL (42)', '2XL (44)', '3XL (46)', '4XL (48)'];

  assert.equal(isGarmentApparelProduct('apparel', 'polo', 'Cotton 230 GSM Plain Polo'), true);
  assert.equal(isGarmentApparelProduct('apparel', 'cap', 'Cotton Flexi Caps'), false);

  // Generic 5-size fallback from Supabase should not downgrade richer catalog chest measurements
  assert.equal(
    resolveSanitizedProductSize({
      category: 'apparel',
      productType: 'polo',
      title: 'Cotton 230 GSM Plain Polo',
      baseSizes: poloSizes,
      overrideSizes: ['S', 'M', 'L', 'XL', '2XL'],
    }),
    'S (36), M (38), L (40), XL (42), 2XL (44), 3XL (46), 4XL (48)'
  );

  // Explicit custom garment override should still be honored
  assert.equal(
    resolveSanitizedProductSize({
      category: 'apparel',
      productType: 'polo',
      title: 'Cotton 230 GSM Plain Polo',
      baseSizes: poloSizes,
      overrideSizes: ['M', 'L', 'XL'],
    }),
    'M, L, XL'
  );
});

test('buildMerchantPartNumber produces deterministic clean MPNs', () => {
  assert.equal(buildMerchantPartNumber('prod-ceramic-mug'), 'TW-CERAMIC-MUG');
  assert.equal(buildMerchantPartNumber('prod-visiting-card-300gsm'), 'TW-VISITING-CARD-300GSM');
  assert.equal(buildMerchantPartNumber('prod-promo-table'), 'TW-PROMO-TABLE');
});

test('buildDynamicProductFeed enforces schema parity: zero unverified ratings, valid sizes, shipping & clean hero images', async () => {
  const items = await buildDynamicProductFeed({
    rootDir: path.resolve(ROOT_DIR),
    getSupabaseConfig: () => ({ url: '', apiKey: '' }),
    getVerifiedReviewAggregate: () => undefined,
  });

  assert.equal(items.length, 11);

  const byId = new Map(items.map((item) => [item.item_id, item]));

  for (const item of items) {
    assert.equal(item.shipping, 'IN:::0.00 INR', `missing free shipping on ${item.item_id}`);
    assert.equal(item.identifier_exists, false, `identifier_exists should be false on ${item.item_id}`);
    assert.ok(item.mpn.startsWith('TW-'), `invalid mpn on ${item.item_id}`);
    assert.equal(item.review_count, undefined, `unverified review_count leaked on ${item.item_id}`);
    assert.equal(item.star_rating, undefined, `unverified star_rating leaked on ${item.item_id}`);
    assert.equal(
      /dimensions/i.test(item.image_url),
      false,
      `dimension infographic should not be primary image_url on ${item.item_id}: ${item.image_url}`
    );
  }

  assert.equal(byId.get('prod-ceramic-mug')?.size, undefined);
  assert.equal(byId.get('prod-visiting-card-300gsm')?.size, undefined);
  assert.equal(byId.get('prod-promo-table')?.size, undefined);
  assert.equal(byId.get('prod-branding-umbrella')?.size, undefined);
  assert.equal(byId.get('prod-cotton-flexi-caps')?.size, 'One Size (Adjustable)');
  assert.equal(byId.get('prod-canopy-kiosk')?.size, '4 × 4 ft, 8 × 8 ft');
  assert.equal(byId.get('prod-rollup-standee')?.size, '3 ft × 6 ft (36 × 72 in)');
  assert.ok(byId.get('prod-plain-polo')?.size?.includes('S (36)'));
});

test('buildDynamicProductFeed emits review_count and star_rating strictly when verified DB reviews exist', async () => {
  const items = await buildDynamicProductFeed({
    rootDir: path.resolve(ROOT_DIR),
    getSupabaseConfig: () => ({ url: '', apiKey: '' }),
    getVerifiedReviewAggregate: (productId) =>
      productId === 'prod-promo-table' ? { ratingValue: 4.8, reviewCount: 7 } : undefined,
  });

  const promoTable = items.find((i) => i.item_id === 'prod-promo-table');
  const mug = items.find((i) => i.item_id === 'prod-ceramic-mug');

  assert.equal(promoTable?.review_count, 7);
  assert.equal(promoTable?.star_rating, '4.80');
  assert.equal(mug?.review_count, undefined);
  assert.equal(mug?.star_rating, undefined);

  const csv = formatProductsCsv(items);
  const header = csv.split('\n')[0];
  assert.ok(header.includes(',mpn,identifier_exists,shipping,review_count,star_rating'));

  const jsonlLines = formatProductsJsonl(items).trim().split('\n').map((line) => JSON.parse(line));
  const promoRecord = jsonlLines.find((r) => r.item_id === 'prod-promo-table');
  const mugRecord = jsonlLines.find((r) => r.item_id === 'prod-ceramic-mug');

  assert.equal(promoRecord.review_count, 7);
  assert.equal(promoRecord.star_rating, '4.80');
  assert.equal(promoRecord.shipping, 'IN:::0.00 INR');
  assert.equal(promoRecord.identifier_exists, false);
  assert.equal(promoRecord.mpn, 'TW-PROMO-TABLE');
  assert.equal('review_count' in mugRecord, false);
  assert.equal('star_rating' in mugRecord, false);
});

test('formatGoogleMerchantXml outputs valid RSS 2.0 GMC feed with free India shipping and product_detail specs', async () => {
  const items = await buildDynamicProductFeed({
    rootDir: path.resolve(ROOT_DIR),
    getSupabaseConfig: () => ({ url: '', apiKey: '' }),
    getVerifiedReviewAggregate: () => undefined,
  });

  const xml = formatGoogleMerchantXml(items);
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">'));
  assert.equal((xml.match(/<item>/g) || []).length, 11);
  assert.ok(xml.includes('<g:id>prod-promo-table</g:id>'));
  assert.ok(xml.includes('<g:mpn>TW-PROMO-TABLE</g:mpn>'));
  assert.ok(xml.includes('<g:identifier_exists>no</g:identifier_exists>'));
  assert.ok(xml.includes('<g:country>IN</g:country>'));
  assert.ok(xml.includes('<g:price>0.00 INR</g:price>'));
  assert.ok(xml.includes('<g:product_detail>'));
  assert.ok(xml.includes('<g:size>One Size (Adjustable)</g:size>'));
  assert.equal(xml.includes('<g:size>S, M, L, XL, 2XL</g:size>'), false);
});
