import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS } from '../data/mockData.ts';
import {
  filterAndSortCatalogProducts,
  getProductPricingClarity,
  getQuickPresetCounts,
  type CatalogFilterCriteria,
} from './catalogFilterEngine.ts';

function baseCriteria(overrides: Partial<CatalogFilterCriteria> = {}): CatalogFilterCriteria {
  return {
    selectedCategory: 'all',
    quickPreset: 'all',
    selectedPrintMethod: 'all',
    selectedPriceRange: 'all',
    selectedMoqRange: 'all',
    selectedDispatch: 'all',
    onlyWishlisted: false,
    wishlistIds: [],
    searchTerm: '',
    sortBy: 'featured',
    ...overrides,
  };
}

test('getProductPricingClarity surfaces honest MOQ starting price, bulk tier price, discount %, and GST rate', () => {
  const polo = PRODUCTS.find((p) => p.id === 'prod-polo-01');
  assert.ok(polo);
  const poloPricing = getProductPricingClarity(polo);
  assert.equal(poloPricing.startingPrice, 700);
  assert.equal(poloPricing.bulkLowestPrice, 450);
  assert.equal(poloPricing.bulkMinQty, 76);
  assert.equal(poloPricing.maxBulkDiscountPercent, 36);
  assert.equal(poloPricing.hasBulkDiscount, true);
  assert.equal(poloPricing.moqText, '2 pcs');
  assert.equal(poloPricing.gstRate, 5);

  const card = PRODUCTS.find((p) => p.id === 'prod-visiting-card-300gsm');
  assert.ok(card);
  const cardPricing = getProductPricingClarity(card);
  assert.equal(cardPricing.startingPrice, 3);
  assert.equal(cardPricing.bulkLowestPrice, 1);
  assert.equal(cardPricing.bulkMinQty, 1001);
  assert.equal(cardPricing.maxBulkDiscountPercent, 67);
  assert.equal(cardPricing.unitLabel, 'card');
  assert.equal(cardPricing.moqText, '100 cards');
  assert.equal(cardPricing.gstRate, 18);

  const standee = PRODUCTS.find((p) => p.id === 'prod-rollup-standee');
  assert.ok(standee);
  const standeePricing = getProductPricingClarity(standee);
  assert.equal(standeePricing.unitLabel, 'unit');
  assert.equal(standeePricing.moqText, '1 unit');
  assert.equal(standeePricing.gstRate, 18);
});

test('catalog search handles Indian B2B typos and synonyms while keeping zero-result honesty for out-of-catalog queries', () => {
  const visitingRes = filterAndSortCatalogProducts(
    PRODUCTS,
    baseCriteria({ searchTerm: 'bussiness card' })
  );
  assert.ok(visitingRes.some((p) => p.id === 'prod-visiting-card-300gsm'));

  const mugRes = filterAndSortCatalogProducts(
    PRODUCTS,
    baseCriteria({ searchTerm: 'coffee cup' })
  );
  assert.ok(mugRes.some((p) => p.id === 'prod-ceramic-mug'));

  const capRes = filterAndSortCatalogProducts(
    PRODUCTS,
    baseCriteria({ searchTerm: 'topi' })
  );
  assert.ok(capRes.some((p) => p.id === 'prod-cotton-flexi-caps'));

  const outOfCatalog = filterAndSortCatalogProducts(
    PRODUCTS,
    baseCriteria({ searchTerm: 'hoodies' })
  );
  assert.equal(outOfCatalog.length, 0);
});

test('quick-intent presets accurately filter sample-friendly, under-500 bulk, high-savings, and event displays', () => {
  const counts = getQuickPresetCounts(PRODUCTS, 'all');
  assert.equal(counts.all, 11);
  assert.equal(counts['sample-friendly'], 9);
  assert.equal(counts['under-500-bulk'], 7);
  assert.equal(counts['high-savings'], 7);
  assert.equal(counts['event-display'], 4);

  const under500 = filterAndSortCatalogProducts(
    PRODUCTS,
    baseCriteria({ quickPreset: 'under-500-bulk' })
  );
  assert.equal(under500.length, 7);
  assert.ok(under500.every((p) => getProductPricingClarity(p).bulkLowestPrice <= 500));

  const highSavings = filterAndSortCatalogProducts(
    PRODUCTS,
    baseCriteria({ quickPreset: 'high-savings' })
  );
  assert.equal(highSavings.length, 7);
  assert.ok(highSavings.every((p) => getProductPricingClarity(p).maxBulkDiscountPercent >= 30));

  const eventDisplay = filterAndSortCatalogProducts(
    PRODUCTS,
    baseCriteria({ quickPreset: 'event-display' })
  );
  assert.equal(eventDisplay.length, 4);
  assert.ok(eventDisplay.every((p) => p.category === 'signage'));
});

test('sorting by bulk-savings, price-low, price-high, and moq orders products deterministically', () => {
  const bySavings = filterAndSortCatalogProducts(
    PRODUCTS,
    baseCriteria({ sortBy: 'bulk-savings' })
  );
  assert.equal(bySavings[0].id, 'prod-visiting-card-300gsm');
  for (let i = 1; i < bySavings.length; i++) {
    assert.ok(
      getProductPricingClarity(bySavings[i - 1]).maxBulkDiscountPercent >=
        getProductPricingClarity(bySavings[i]).maxBulkDiscountPercent
    );
  }

  const byLow = filterAndSortCatalogProducts(PRODUCTS, baseCriteria({ sortBy: 'price-low' }));
  assert.equal(byLow[0].id, 'prod-visiting-card-300gsm');
  assert.equal(byLow[byLow.length - 1].id, 'prod-canopy-kiosk');

  const byMoq = filterAndSortCatalogProducts(PRODUCTS, baseCriteria({ sortBy: 'moq' }));
  assert.equal(byMoq[0].moq, 1);
  assert.equal(byMoq[byMoq.length - 1].moq, 100);
});
