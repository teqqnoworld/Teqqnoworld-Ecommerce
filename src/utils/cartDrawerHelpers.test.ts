import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS } from '../data/mockData.ts';
import type { CartItem } from '../types/index.ts';
import {
  buildCartWhatsAppQuoteMessage,
  getCartItemNextTierNudge,
  getCartItemThumbnail,
  getEmptyCartBestsellers,
} from './cartDrawerHelpers.ts';

function makeCartItem(productId: string, quantity: number, unitPrice: number, size?: string): CartItem {
  const product = PRODUCTS.find((p) => p.id === productId);
  assert.ok(product, `Expected product ${productId} in PRODUCTS`);
  return {
    id: `cart-${productId}-${quantity}`,
    product,
    color: product.colors[0],
    size,
    quantity,
    printMethod: product.printMethods[0],
    printPlacement: 'Left Chest',
    unitPrice,
    totalPrice: Math.round(unitPrice * quantity * 100) / 100,
  };
}

test('getCartItemNextTierNudge computes exact next bulk slab upgrade and savings for polo and mug', () => {
  const poloItem = makeCartItem('prod-polo-01', 2, 700);
  const poloNudge = getCartItemNextTierNudge(poloItem);
  assert.ok(poloNudge);
  assert.equal(poloNudge.deltaToAdd, 1);
  assert.equal(poloNudge.targetQty, 3);
  assert.equal(poloNudge.newUnitPrice, 670);
  assert.equal(poloNudge.totalSavingsAtTarget, 90);
  assert.match(poloNudge.actionLabel, /\+1 pc → ₹670\/pc/);
  assert.equal(poloNudge.savingsBadge, 'Save ₹90');

  const mugItem = makeCartItem('prod-ceramic-mug', 5, 249);
  const mugNudge = getCartItemNextTierNudge(mugItem);
  assert.ok(mugNudge);
  assert.equal(mugNudge.deltaToAdd, 1);
  assert.equal(mugNudge.targetQty, 6);
  assert.equal(mugNudge.newUnitPrice, 230);
  assert.equal(mugNudge.totalSavingsAtTarget, 114);
});

test('getCartItemNextTierNudge returns null when already at highest bulk tier', () => {
  const maxPolo = makeCartItem('prod-polo-01', 76, 450);
  assert.equal(getCartItemNextTierNudge(maxPolo), null);

  const maxStandee = makeCartItem('prod-rollup-standee', 11, 1399);
  assert.equal(getCartItemNextTierNudge(maxStandee), null);
});

test('getCartItemThumbnail resolves real non-empty assets for every catalog product', () => {
  for (const product of PRODUCTS) {
    const item = makeCartItem(product.id, product.moq, product.basePrice);
    const thumb = getCartItemThumbnail(item);
    assert.ok(thumb.startsWith('/assets/'), `Expected real /assets/ thumbnail for ${product.id}, got ${thumb}`);
  }
});

test('buildCartWhatsAppQuoteMessage formats clean B2B proforma quote with items, coupon, pincode, and GST total', () => {
  const poloItem = makeCartItem('prod-polo-01', 3, 670);
  const mugItem = makeCartItem('prod-ceramic-mug', 11, 199);
  const msg = buildCartWhatsAppQuoteMessage({
    items: [poloItem, mugItem],
    totalPayable: 3779,
    couponCode: 'WELCOME10',
    couponDiscount: 420,
    deliveryPincode: '500090',
    deliveryCity: 'Hyderabad',
  });

  assert.match(msg, /GST Proforma Invoice \/ PO Quote/);
  assert.match(msg, /230 GSM 100% Cotton Tipping Polo T-Shirt with Logo/);
  assert.doesNotMatch(msg, /Order Logo Printed Tees/);
  assert.match(msg, /Qty: 3 × ₹670\/pc = ₹2,010/);
  assert.match(msg, /Coupon Applied: WELCOME10 \(-₹420\)/);
  assert.match(msg, /Total Payable \(Incl\. GST & FREE Delivery\): ₹3,779/);
  assert.match(msg, /Delivery Location: Hyderabad \(500090\)/);
});

test('getEmptyCartBestsellers returns 4 featured ready-to-print bestsellers with real thumbnails and pricing', () => {
  const bestsellers = getEmptyCartBestsellers(PRODUCTS);
  assert.equal(bestsellers.length, 4);
  for (const b of bestsellers) {
    assert.ok(b.displayTitle.length > 5);
    assert.ok(b.thumbnailSrc.startsWith('/assets/'));
    assert.ok(b.startingPrice > 0);
    assert.ok(b.moqText.length > 0);
  }
});
