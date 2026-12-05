import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS } from '../data/mockData.ts';
import {
  buildPostSubmitBulkWhatsAppUrl,
  clampBulkQuantity,
  computeBulkQuoteEstimate,
  getBulkProductThumbnail,
  getBulkSliderBounds,
  getCorporateBulkPresets,
  getQuickSlabPresets,
  getShortBulkProductLabel,
} from './bulkQuoteHelpers.ts';

test('getQuickSlabPresets enforces product MOQ for every product (never offers below-MOQ buttons)', () => {
  for (const product of PRODUCTS) {
    const presets = getQuickSlabPresets(product.id);
    assert.ok(presets.length >= 3, `Expected at least 3 presets for ${product.id}`);
    const bounds = getBulkSliderBounds(product.id);
    for (const qty of presets) {
      assert.ok(
        qty >= bounds.min,
        `Preset ${qty} for ${product.id} must be >= MOQ ${bounds.min}`
      );
    }
  }

  // Visiting cards must start at >= 100 and never include 2 or 5
  const cardPresets = getQuickSlabPresets('prod-visiting-card-300gsm');
  assert.equal(cardPresets.includes(2), false);
  assert.equal(cardPresets.includes(5), false);
  assert.ok(cardPresets.includes(500));
  assert.ok(cardPresets.includes(1000));
});

test('clampBulkQuantity auto-upgrades invalid low quantities when switching to higher-MOQ products', () => {
  // Switching from 50 polos to 300 GSM visiting cards (min 100, default 500)
  assert.equal(clampBulkQuantity('prod-visiting-card-300gsm', 50), 500);
  // Switching from 2 polos to ceramic mugs (MOQ 5, default 50)
  assert.equal(clampBulkQuantity('prod-ceramic-mug', 2), 50);
  // Valid quantities stay preserved
  assert.equal(clampBulkQuantity('prod-polo-01', 75), 75);
});

test('computeBulkQuoteEstimate keeps grossInclusiveTotal === grandTotal === unitPrice * qty (fixes Cart subtotal mismatch)', () => {
  const polo = PRODUCTS.find((p) => p.id === 'prod-polo-01')!;
  const est = computeBulkQuoteEstimate({
    product: polo,
    quantity: 50,
    includePolybag: true,
    includeExpressDispatch: false,
    includeCustomNeckLabel: false,
    stateCode: '36',
  });

  // 50 pcs cotton 230 polo = ₹550 + ₹8 polybag = ₹558/pc -> ₹27,900 inclusive
  assert.equal(est.baseUnitPrice, 550);
  assert.equal(est.addonPerUnit, 8);
  assert.equal(est.unitPrice, 558);
  assert.equal(est.grossInclusiveTotal, 27900);
  assert.equal(est.grandTotal, 27900);
  assert.equal(est.gstRatePercent, 5);
  assert.equal(est.isIntrastate, true);
  assert.ok(est.taxableSubtotal < est.grandTotal);
  assert.ok(Math.abs(est.taxableSubtotal + est.cgst + est.sgst - est.grandTotal) <= 0.05);

  // Next slab nudge from 50 pcs should suggest +1 pc -> 51 pcs at ₹500/pc
  assert.ok(est.nextSlabNudge, 'Expected next slab nudge at 50 pcs');
  assert.equal(est.nextSlabNudge.deltaToAdd, 1);
  assert.equal(est.nextSlabNudge.targetQty, 51);
  assert.equal(est.nextSlabNudge.newUnitPrice, 500);
});

test('computeBulkQuoteEstimate ignores garment add-ons on visiting cards and applies 18% GST accurately', () => {
  const cards = PRODUCTS.find((p) => p.id === 'prod-visiting-card-300gsm')!;
  const est = computeBulkQuoteEstimate({
    product: cards,
    quantity: 500,
    includePolybag: true,
    includeCustomNeckLabel: true,
    includeExpressDispatch: true,
    stateCode: '29', // Interstate Karnataka -> IGST
  });

  assert.equal(est.addonPerUnit, 0);
  assert.equal(est.unitPrice, 1.5);
  assert.equal(est.grandTotal, 750);
  assert.equal(est.gstRatePercent, 18);
  assert.equal(est.isIntrastate, false);
  assert.equal(est.cgst, 0);
  assert.ok(est.igst > 0);
  assert.ok(est.nextSlabNudge);
  assert.equal(est.nextSlabNudge.targetQty, 1001);
});

test('getBulkProductThumbnail resolves a real local asset path for every catalog product', () => {
  for (const product of PRODUCTS) {
    const thumb = getBulkProductThumbnail(product);
    assert.ok(thumb.startsWith('/assets/'), `Expected real /assets/ thumbnail for ${product.id}, got ${thumb}`);
  }
});

test('buildPostSubmitBulkWhatsAppUrl encodes reference ID, GST total, and company details cleanly', () => {
  const url = buildPostSubmitBulkWhatsAppUrl({
    referenceId: 'TQ-RFQ-88412',
    productTitle: 'Cotton 230 GSM Polo T-Shirt',
    quantity: 100,
    unitLabel: 'pc',
    unitPrice: 450,
    totalPrice: 45000,
    gstRatePercent: 5,
    customerName: 'Aarav Mehta',
    companyName: 'Mehta Logistics',
  });

  assert.ok(url.startsWith('https://wa.me/'));
  const decoded = decodeURIComponent(url);
  assert.ok(decoded.includes('TQ-RFQ-88412'));
  assert.ok(decoded.includes('Cotton 230 GSM Polo T-Shirt'));
  assert.ok(decoded.includes('₹45,000'));
  assert.ok(decoded.includes('5% GST'));
  assert.ok(decoded.includes('Mehta Logistics'));
});

test('getShortBulkProductLabel returns concise non-empty labels and getCorporateBulkPresets includes bulk volumes', () => {
  for (const product of PRODUCTS) {
    const shortLabel = getShortBulkProductLabel(product);
    assert.ok(shortLabel.length >= 6 && shortLabel.length <= 28, `Unexpected label length for ${product.id}: "${shortLabel}"`);
  }
  const mugCorporate = getCorporateBulkPresets('prod-ceramic-mug');
  assert.ok(mugCorporate.includes(5));
  assert.ok(mugCorporate.includes(100));
  assert.ok(mugCorporate.includes(250));
});
