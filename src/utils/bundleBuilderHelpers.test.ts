import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS } from '../data/mockData.ts';
import {
  GIFT_BOX_OPTIONS,
  buildBundleWhatsAppUrl,
  calculateBundleItemUnitRate,
  clampBundleKitQuantity,
  computeCorporateBundleQuote,
  getBundleEligibleProducts,
  getDefaultBundleSelections,
} from './bundleBuilderHelpers.ts';
import { getCartItemNextTierNudge } from './cartDrawerHelpers.ts';

test('getBundleEligibleProducts returns only gift-box-ready items and excludes umbrellas, standees, canopies, and promo tables', () => {
  const eligible = getBundleEligibleProducts(PRODUCTS);
  assert.equal(eligible.length, 6);
  const ids = eligible.map((p) => p.id);
  assert.ok(ids.includes('prod-plain-polo'));
  assert.ok(ids.includes('prod-ceramic-mug'));
  assert.ok(ids.includes('prod-cotton-flexi-caps'));
  assert.ok(ids.includes('prod-visiting-card-300gsm'));
  assert.ok(!ids.includes('prod-branding-umbrella'));
  assert.ok(!ids.includes('prod-rollup-standee'));
  assert.ok(!ids.includes('prod-promo-table'));
  assert.ok(!ids.includes('prod-canopy-kiosk'));
});

test('getDefaultBundleSelections picks 3 realistic onboarding hamper items (Polo + Mug + Cap)', () => {
  const eligible = getBundleEligibleProducts(PRODUCTS);
  const defaults = getDefaultBundleSelections(eligible);
  assert.equal(defaults.length, 3);
  assert.deepEqual(
    defaults.map((d) => d.product.id),
    ['prod-plain-polo', 'prod-ceramic-mug', 'prod-cotton-flexi-caps']
  );
  assert.ok(
    defaults[0].size === 'L' || defaults[0].size?.startsWith('L '),
    `Expected default polo size L, got ${defaults[0].size}`
  );
});

test('calculateBundleItemUnitRate prices 300 GSM Visiting Cards as a 100-card pack per kit (never ₹3 for 1 card)', () => {
  const visitingCard = PRODUCTS.find((p) => p.id === 'prod-visiting-card-300gsm')!;
  const at25Kits = calculateBundleItemUnitRate(visitingCard, 25);
  assert.equal(at25Kits.packLabel, '100-card pack');
  assert.ok(
    at25Kits.unitRatePerKit >= 100 && at25Kits.unitRatePerKit <= 300,
    `Expected 100-card pack rate between ₹100 and ₹300, got ₹${at25Kits.unitRatePerKit}`
  );
});

test('computeCorporateBundleQuote guarantees GST-inclusive grandTotal === discountedKitPrice * kitQuantity (fixing Cart subtotal bug)', () => {
  const eligible = getBundleEligibleProducts(PRODUCTS);
  const selections = getDefaultBundleSelections(eligible);
  const quote = computeCorporateBundleQuote({
    selectedItems: selections,
    selectedBox: GIFT_BOX_OPTIONS[0],
    kitQuantity: 50,
  });

  assert.equal(quote.grandTotal, quote.discountedKitPrice * 50);
  assert.ok(quote.taxableSubtotal < quote.grandTotal, 'Taxable subtotal must be strictly below GST-inclusive grandTotal');
  assert.equal(
    Math.round((quote.taxableSubtotal + quote.gstAmount) * 100) / 100,
    quote.grandTotal
  );
  // Mixed-rate GST: Polos & Caps at 5%, Ceramic Mug & Rigid Box at 18%
  const rates = quote.slabSummary.map((s) => s.gstRate).sort((a, b) => a - b);
  assert.deepEqual(rates, [5, 18]);
});

test('computeCorporateBundleQuote surfaces a valid nextTierNudge at 25 kits when higher kit volumes drop per-kit price', () => {
  const eligible = getBundleEligibleProducts(PRODUCTS);
  const selections = getDefaultBundleSelections(eligible);
  const quoteAt25 = computeCorporateBundleQuote({
    selectedItems: selections,
    selectedBox: GIFT_BOX_OPTIONS[0],
    kitQuantity: 25,
  });

  assert.ok(quoteAt25.nextTierNudge, 'Expected next-tier nudge at 25 kits');
  assert.ok(quoteAt25.nextTierNudge!.targetKits > 25);
  assert.ok(quoteAt25.nextTierNudge!.newKitPrice < quoteAt25.discountedKitPrice);
  assert.equal(
    quoteAt25.nextTierNudge!.totalExtraSavings,
    quoteAt25.nextTierNudge!.savingsPerKit * quoteAt25.nextTierNudge!.targetKits
  );
});

test('clampBundleKitQuantity enforces minimum 25 kits MOQ and buildBundleWhatsAppUrl omits blank company name', () => {
  assert.equal(clampBundleKitQuantity(5), 25);
  assert.equal(clampBundleKitQuantity(NaN), 25);
  assert.equal(clampBundleKitQuantity(120), 120);

  const eligible = getBundleEligibleProducts(PRODUCTS);
  const selections = getDefaultBundleSelections(eligible);
  const quote = computeCorporateBundleQuote({
    selectedItems: selections,
    selectedBox: GIFT_BOX_OPTIONS[1],
    kitQuantity: 50,
  });

  const urlWithoutCompany = buildBundleWhatsAppUrl({
    selectedItems: selections,
    selectedBox: GIFT_BOX_OPTIONS[1],
    kitQuantity: 50,
    quote,
    companyName: '   ',
  });
  const decoded = decodeURIComponent(urlWithoutCompany);
  assert.ok(!decoded.includes('Acme Global'));
  assert.ok(!decoded.includes('Company:'));
  assert.ok(decoded.includes('50 Kits'));
  assert.ok(decoded.includes('Eco-Friendly Kraft Natural Box'));
});

test('getCartItemNextTierNudge returns null for corporate gift kit items so CartDrawer never shows spurious polo nudges', () => {
  const eligible = getBundleEligibleProducts(PRODUCTS);
  const sampleKitItem: any = {
    id: 'cart-bundle-1',
    product: {
      ...eligible[0],
      id: 'bundle-kit-12345',
      productType: 'kit',
    },
    color: eligible[0].colors[0],
    quantity: 25,
    unitPrice: 720,
    totalPrice: 18000,
  };
  assert.equal(getCartItemNextTierNudge(sampleKitItem), null);
});
