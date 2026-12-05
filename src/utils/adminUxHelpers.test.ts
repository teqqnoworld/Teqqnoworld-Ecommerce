import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS } from '../data/mockData.ts';
import {
  buildAdminMobileSectionTabs,
  formatAdminBadgeCount,
  formatAdminOrderProductOptionLabel,
  resolveAdminCatalogProductRow,
} from './adminUxHelpers.ts';

test('resolveAdminCatalogProductRow resolves real thumbnails, accurate GST slabs, and pack pricing for all catalog SKUs', () => {
  for (const product of PRODUCTS) {
    const row = resolveAdminCatalogProductRow(product);
    assert.ok(row.image.length > 0, `Expected real thumbnail for ${product.id}`);
    assert.ok(row.gstRate === 5 || row.gstRate === 18, `Expected 5% or 18% GST for ${product.id}`);
    assert.ok(row.startingPrice > 0, `Expected positive startingPrice for ${product.id}`);
  }

  const cards = PRODUCTS.find((p) => p.id === 'prod-visiting-card' || p.slug === 'premium-300-gsm-visiting-card')!;
  const cardsRow = resolveAdminCatalogProductRow(cards);
  assert.equal(cardsRow.gstRate, 18);
  assert.ok(cardsRow.unitLabel.includes('card'));

  const polo = PRODUCTS.find((p) => p.id === 'prod-plain-polo')!;
  const poloRow = resolveAdminCatalogProductRow(polo);
  assert.equal(poloRow.gstRate, 5);
  assert.equal(poloRow.hasBulkDiscount, true);
  assert.ok(poloRow.maxBulkDiscountPercent > 0);
});

test('formatAdminOrderProductOptionLabel includes accurate unit and GST slab', () => {
  const standee = PRODUCTS.find((p) => p.id === 'prod-rollup-standee')!;
  const label = formatAdminOrderProductOptionLabel(standee);
  assert.ok(label.includes('18% GST'));
  assert.ok(label.includes('/unit'));
});

test('buildAdminMobileSectionTabs includes Coupons and caps badge counts cleanly at 99+', () => {
  const tabs = buildAdminMobileSectionTabs({ ordersCount: 145, readyToShipCount: 12 });
  assert.ok(tabs.some((t) => t.id === 'coupons'), 'Expected Coupons tab in mobile quick section strip');
  const ordersTab = tabs.find((t) => t.id === 'orders')!;
  assert.equal(ordersTab.label, 'Orders (99+)');
  assert.equal(formatAdminBadgeCount(0), '0');
  assert.equal(formatAdminBadgeCount(99), '99');
  assert.equal(formatAdminBadgeCount(100), '99+');
});
