import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS } from '../data/mockData';
import {
  smartSearchProducts,
  levenshteinDistance,
  normalizeSearchText,
} from './smartProductSearch';

test('normalizeSearchText unifies hyphenated and spaced printing terms', () => {
  assert.equal(normalizeSearchText('T-Shirt'), 'tshirt');
  assert.equal(normalizeSearchText('t shirts'), 'tshirt');
  assert.equal(normalizeSearchText('Roll-Up Standee'), 'rollup standee');
  assert.equal(normalizeSearchText('Dri-Fit Polo!'), 'drifit polo');
});

test('levenshteinDistance computes accurate edit distances with early cutoff', () => {
  assert.equal(levenshteinDistance('standee', 'stndee', 2), 1);
  assert.equal(levenshteinDistance('business', 'bussiness', 2), 1);
  assert.equal(levenshteinDistance('ceramic', 'ceremic', 2), 1);
  assert.ok(levenshteinDistance('hoodie', 'umbrella', 2) > 2);
});

test('exact catalog searches rank relevant products first', () => {
  const res = smartSearchProducts(PRODUCTS, 'Visiting Card');
  assert.ok(res.hits.length >= 1);
  assert.match(res.hits[0].product.name, /Visiting Card/i);
  assert.equal(res.hits[0].matchReason, 'exact');
});

test('typo-tolerant search rescues common Indian buyer spelling mistakes', () => {
  const standee = smartSearchProducts(PRODUCTS, 'stndee');
  assert.ok(standee.hits.some((h) => /Standee/i.test(h.product.name)));

  const bizCard = smartSearchProducts(PRODUCTS, 'bussiness card');
  assert.ok(bizCard.hits.some((h) => /Visiting Card/i.test(h.product.name)));

  const mug = smartSearchProducts(PRODUCTS, 'ceremic mug');
  assert.ok(mug.hits.some((h) => /Mug/i.test(h.product.name)));

  const canopy = smartSearchProducts(PRODUCTS, 'canopi');
  assert.ok(canopy.hits.some((h) => /Canopy/i.test(h.product.name)));

  const umbrella = smartSearchProducts(PRODUCTS, 'umbrela');
  assert.ok(umbrella.hits.some((h) => /Umbrella/i.test(h.product.name)));
});

test('Indian B2B synonyms match the right corporate merchandise', () => {
  const cup = smartSearchProducts(PRODUCTS, 'coffee cup');
  assert.ok(cup.hits.some((h) => /Mug/i.test(h.product.name)));

  const topi = smartSearchProducts(PRODUCTS, 'topi');
  assert.ok(topi.hits.some((h) => /Cap/i.test(h.product.name)));

  const chhata = smartSearchProducts(PRODUCTS, 'chhata');
  assert.ok(chhata.hits.some((h) => /Umbrella/i.test(h.product.name)));

  const tent = smartSearchProducts(PRODUCTS, 'event tent');
  assert.ok(tent.hits.some((h) => /Canopy/i.test(h.product.name)));

  const uniform = smartSearchProducts(PRODUCTS, 'staff uniform');
  assert.ok(uniform.hits.some((h) => /Polo/i.test(h.product.name)));
});

test('out-of-catalog queries honestly return zero matches so Bulk RFQ recovery triggers', () => {
  for (const query of ['hoodies', 'leather laptop bag', 'power bank', 'custom lanyards', 'metal pen diary']) {
    const res = smartSearchProducts(PRODUCTS, query);
    assert.equal(
      res.hits.length,
      0,
      `Expected 0 matches for out-of-catalog query "${query}", got: ${res.hits.map((h) => h.product.name).join(', ')}`
    );
  }
});
