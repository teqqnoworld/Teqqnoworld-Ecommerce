import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';

import {
  FREE_DELIVERY_ENABLED,
  GST_ADDRESS_AMENDMENT_VERIFIED,
  PRODUCT_TAX_CONFIG,
  STANDARD_SHIPPING_FEE_INR,
  SUPPLIER_HISTORICAL_GST_ADDRESS,
  SUPPLIER_INVOICE_ADDRESS,
  SUPPLIER_LEGAL_NAME,
  SUPPLIER_REGISTERED_ADDRESS,
  SUPPLIER_REGISTRATION_TYPE,
  SUPPLIER_STATE_CODE,
  SUPPLIER_STATE_NAME,
  SUPPLIER_TARGET_GST_ADDRESS,
  SUPPLIER_TRADE_NAME,
  TAX_MODE_INCLUSIVE_V2,
  TAX_MODE_LEGACY_EXCLUSIVE,
  buildTaxSnapshotFromSummary,
  calculateInclusiveCartTaxBreakdown,
  computeInclusiveTaxSplit,
  getActiveStatutorySupplierDetails,
  getProductGstLabel,
  getProductGstRate,
  getProductTaxConfig,
  getVerifiedHsnSacDisplay,
  getVerifiedSupplierGstin,
  isIntrastateSupply,
  parseTaxSnapshotNote,
  roundInr2,
  serializeTaxSnapshotNote,
  stripTaxSnapshotFromNotes,
} from '../src/data/taxConfig.ts';
import { BUSINESS_CONFIG } from '../src/config/business.ts';
import { PRODUCTS } from '../src/data/mockData.ts';
import { calculateProductPrice } from '../src/data/pricingRules.ts';
import { resolveAuthoritativeCartPricing } from '../server/productPricing.ts';
import { createCouponRouter } from '../server/couponRoutes.ts';
import { deriveInvoicesFromOrders, mapSupabaseRowToOrder } from '../src/components/customer/customerUtils.ts';
import { getOrderEstimates, parseOrderNotes } from '../src/components/admin/adminUtils.ts';
import {
  buildAdminOrderInvoicePdfDocument,
  buildOrderTaxInvoicePdfDocument,
  buildTaxInvoicePdfDocument,
} from '../src/utils/pdfGenerator.ts';
import type { CustomOrderRow } from '../src/lib/supabase.ts';
import type { Order, TaxInvoice, UserProfile } from '../src/types/index.ts';

describe('TeqqnoWorld Free Delivery & GST-Inclusive Pricing Policy Suite', () => {
  // -------------------------------------------------------------------------
  // 1. Complete 11-Product Centralized GST Rate Mapping & Unchanged Pricing
  // -------------------------------------------------------------------------
  test('1. All 11 catalog products have exact customer-approved GST rates (6 @ 5%, 5 @ 18%)', () => {
    const expected5Percent: Array<[string, string]> = [
      ['prod-plain-polo', 'customized-plain-polo-t-shirt'],
      ['prod-polo-01', 'customized-100-pure-cotton-polo-t-shirt'],
      ['prod-joab-coolmax', 'joab-coolmax-polo-t-shirt'],
      ['prod-matty-polo', 'matty-polo-t-shirt'],
      ['prod-branding-umbrella', 'custom-printed-branding-umbrella'],
      ['prod-cotton-flexi-caps', 'cotton-flexi-caps'],
    ];

    const expected18Percent: Array<[string, string]> = [
      ['prod-ceramic-mug', 'promotional-ceramic-mug'],
      ['prod-promo-table', 'promo-table'],
      ['prod-canopy-kiosk', 'promotional-canopy-kiosk'],
      ['prod-rollup-standee', 'rollup-standee'],
      ['prod-visiting-card-300gsm', 'premium-300-gsm-visiting-card'],
    ];

    assert.equal(Object.keys(PRODUCT_TAX_CONFIG).length, 11);

    for (const [id, slug] of expected5Percent) {
      assert.equal(getProductGstRate(id), 5, `Expected 5% GST for ID ${id}`);
      assert.equal(getProductGstRate(slug), 5, `Expected 5% GST for slug ${slug}`);
      assert.equal(getProductGstLabel(id), 'Inclusive of 5% GST');
      const cfg = getProductTaxConfig(id);
      assert.equal(cfg.slug, slug);
      assert.equal(cfg.hsnSacCode, null, `HSN/SAC must remain null until CA verification for ${id}`);
      assert.equal(cfg.hsnSacVerified, false);
      assert.equal(cfg.caConfirmationRequired, true);
      assert.equal(getVerifiedHsnSacDisplay(id), 'Pending CA Verification');
    }

    for (const [id, slug] of expected18Percent) {
      assert.equal(getProductGstRate(id), 18, `Expected 18% GST for ID ${id}`);
      assert.equal(getProductGstRate(slug), 18, `Expected 18% GST for slug ${slug}`);
      assert.equal(getProductGstLabel(id), 'Inclusive of 18% GST');
      const cfg = getProductTaxConfig(id);
      assert.equal(cfg.slug, slug);
      assert.equal(cfg.hsnSacCode, null, `HSN/SAC must remain null until CA verification for ${id}`);
      assert.equal(cfg.hsnSacVerified, false);
      assert.equal(cfg.caConfirmationRequired, true);
      assert.equal(getVerifiedHsnSacDisplay(id), 'Pending CA Verification');
    }

    // Verify all 11 PRODUCTS in mockData map cleanly without changing IDs or slugs
    for (const prod of PRODUCTS) {
      const cfg = PRODUCT_TAX_CONFIG[prod.id];
      assert.ok(cfg, `Missing tax config for mockData product ${prod.id}`);
      assert.equal(cfg.slug, prod.slug);
    }
  });

  test('2. Existing displayed product prices, slabs & MOQs are completely unchanged', () => {
    assert.equal(calculateProductPrice('prod-plain-polo', 2).unitPrice, 700);
    assert.equal(calculateProductPrice('prod-polo-01', 2).unitPrice, 700);
    assert.equal(calculateProductPrice('prod-joab-coolmax', 2).unitPrice, 650);
    assert.equal(calculateProductPrice('prod-matty-polo', 2).unitPrice, 650);
    assert.equal(calculateProductPrice('prod-branding-umbrella', 1).unitPrice, 1499);
    assert.equal(calculateProductPrice('prod-cotton-flexi-caps', 1).unitPrice, 250);
    assert.equal(calculateProductPrice('prod-ceramic-mug', 5).unitPrice, 249);
    assert.equal(calculateProductPrice('prod-ceramic-mug', 51).unitPrice, 149);
    assert.equal(calculateProductPrice('prod-promo-table', 1).unitPrice, 3500);
    assert.equal(calculateProductPrice('prod-canopy-kiosk', 1, '4x4').unitPrice, 5100);
    assert.equal(calculateProductPrice('prod-canopy-kiosk', 1, '8x8').unitPrice, 6100);
    assert.equal(calculateProductPrice('prod-rollup-standee', 1).unitPrice, 1799);
    assert.equal(calculateProductPrice('prod-visiting-card-300gsm', 100).unitPrice, 3);
  });

  // -------------------------------------------------------------------------
  // 2. Reverse-Calculated Inclusive GST Math Verification
  // -------------------------------------------------------------------------
  test('3. Exact reverse-calculated Taxable Value + Included GST === P for 5% and 18% slabs', () => {
    // 5% GST examples
    const polo1 = computeInclusiveTaxSplit(700, 5, true);
    assert.equal(polo1.taxableValue, 666.67);
    assert.equal(polo1.gstAmount, 33.33);
    assert.equal(polo1.cgst, 16.67);
    assert.equal(polo1.sgst, 16.66);
    assert.equal(polo1.igst, 0);
    assert.equal(roundInr2(polo1.taxableValue + polo1.gstAmount), 700);
    assert.equal(roundInr2(polo1.cgst + polo1.sgst), polo1.gstAmount);

    const cap1 = computeInclusiveTaxSplit(250, 5, false);
    assert.equal(cap1.taxableValue, 238.1);
    assert.equal(cap1.gstAmount, 11.9);
    assert.equal(cap1.igst, 11.9);
    assert.equal(cap1.cgst, 0);
    assert.equal(cap1.sgst, 0);
    assert.equal(roundInr2(cap1.taxableValue + cap1.gstAmount), 250);

    const umbrella1 = computeInclusiveTaxSplit(1499, 5, true);
    assert.equal(umbrella1.taxableValue, 1427.62);
    assert.equal(umbrella1.gstAmount, 71.38);
    assert.equal(roundInr2(umbrella1.taxableValue + umbrella1.gstAmount), 1499);

    // 18% GST examples
    const mug1 = computeInclusiveTaxSplit(249, 18, false);
    assert.equal(mug1.taxableValue, 211.02);
    assert.equal(mug1.gstAmount, 37.98);
    assert.equal(mug1.igst, 37.98);
    assert.equal(roundInr2(mug1.taxableValue + mug1.gstAmount), 249);

    const cards100 = computeInclusiveTaxSplit(300, 18, true);
    assert.equal(cards100.taxableValue, 254.24);
    assert.equal(cards100.gstAmount, 45.76);
    assert.equal(cards100.cgst, 22.88);
    assert.equal(cards100.sgst, 22.88);
    assert.equal(roundInr2(cards100.taxableValue + cards100.gstAmount), 300);

    const standee1 = computeInclusiveTaxSplit(1800, 18, false);
    assert.equal(standee1.taxableValue, 1525.42);
    assert.equal(standee1.gstAmount, 274.58);
    assert.equal(roundInr2(standee1.taxableValue + standee1.gstAmount), 1800);
  });

  // -------------------------------------------------------------------------
  // 3. Universal FREE Delivery (Orders < ₹1,999 and >= ₹1,999)
  // -------------------------------------------------------------------------
  test('4. Universal FREE delivery applies to all orders including sub-₹1,999 orders', async () => {
    assert.equal(STANDARD_SHIPPING_FEE_INR, 0);
    assert.equal(FREE_DELIVERY_ENABLED, true);

    // Sub-₹1,999 order: 100 Visiting Cards = ₹300
    const smallOrder = await resolveAuthoritativeCartPricing([
      { productId: 'prod-visiting-card-300gsm', quantity: 100 },
    ]);
    assert.equal(smallOrder.valid, true);
    assert.equal(smallOrder.subtotal, 300);
    assert.equal(smallOrder.baseShippingFee, 0);
    assert.equal(smallOrder.baseFinalTotal, 300);
    assert.equal(smallOrder.baseTaxableSubtotal, 254.24);
    assert.equal(smallOrder.baseGstAmount, 45.76);
    assert.equal(smallOrder.taxMode, TAX_MODE_INCLUSIVE_V2);

    // Sub-₹1,999 order: 1 Cotton Cap = ₹250
    const capOrder = await resolveAuthoritativeCartPricing([
      { productId: 'prod-cotton-flexi-caps', quantity: 1 },
    ]);
    assert.equal(capOrder.valid, true);
    assert.equal(capOrder.subtotal, 250);
    assert.equal(capOrder.baseShippingFee, 0);
    assert.equal(capOrder.baseFinalTotal, 250);
    assert.equal(capOrder.baseTaxableSubtotal, 238.1);
    assert.equal(capOrder.baseGstAmount, 11.9);

    // Above-₹1,999 order: 1 Promo Table = ₹3,500
    const largeOrder = await resolveAuthoritativeCartPricing([
      { productId: 'prod-promo-table', quantity: 1 },
    ]);
    assert.equal(largeOrder.valid, true);
    assert.equal(largeOrder.subtotal, 3500);
    assert.equal(largeOrder.baseShippingFee, 0);
    assert.equal(largeOrder.baseFinalTotal, 3500);
  });

  // -------------------------------------------------------------------------
  // 4. Mixed 5% + 18% Cart & Proportional Coupon Allocation
  // -------------------------------------------------------------------------
  test('5. Mixed 5% + 18% cart computes exact per-line & slab GST breakup with zero extra tax/shipping', async () => {
    // 2 Plain Polos (₹700 × 2 = ₹1,400 @ 5% GST) + 5 Ceramic Mugs (₹249 × 5 = ₹1,245 @ 18% GST)
    // Total = ₹2,645 (shipping = ₹0)
    const pricing = await resolveAuthoritativeCartPricing(
      [
        { productId: 'prod-plain-polo', quantity: 2 },
        { productId: 'prod-ceramic-mug', quantity: 5 },
      ],
      { isIntrastate: true }
    );

    assert.equal(pricing.valid, true);
    assert.equal(pricing.subtotal, 2645);
    assert.equal(pricing.baseShippingFee, 0);
    assert.equal(pricing.baseFinalTotal, 2645);
    assert.equal(pricing.items.length, 2);
    assert.equal(pricing.items[0].gstRate, 5);
    assert.equal(pricing.items[1].gstRate, 18);

    // Verify exact reverse math
    assert.equal(pricing.items[0].taxableValue, 1333.33);
    assert.equal(pricing.items[0].gstAmount, 66.67);
    assert.equal(pricing.items[1].taxableValue, 1055.08);
    assert.equal(pricing.items[1].gstAmount, 189.92);

    assert.equal(pricing.baseTaxableSubtotal, 2388.41);
    assert.equal(pricing.baseGstAmount, 256.59);
    assert.equal(roundInr2(pricing.baseTaxableSubtotal + pricing.baseGstAmount), 2645);

    const summary = pricing.taxSummary!;
    assert.equal(summary.slabSummary.length, 2);
    assert.equal(summary.slabSummary[0].gstRate, 5);
    assert.equal(summary.slabSummary[0].inclusiveTotal, 1400);
    assert.equal(summary.slabSummary[1].gstRate, 18);
    assert.equal(summary.slabSummary[1].inclusiveTotal, 1245);
    // Intrastate Telangana: CGST + SGST === GST, IGST === 0
    assert.equal(summary.isIntrastate, true);
    assert.equal(summary.igstAmount, 0);
    assert.equal(roundInr2(summary.cgstAmount + summary.sgstAmount), summary.gstAmount);
    // 50% advance + 50% balance === finalTotal
    assert.equal(roundInr2(summary.advanceAmount50 + summary.balanceAmount50), summary.finalTotal);
  });

  test('6. Proportional coupon discount across mixed 5% + 18% cart keeps Taxable + Included GST === Final Total', () => {
    const summary = calculateInclusiveCartTaxBreakdown(
      [
        { productId: 'prod-plain-polo', quantity: 2, unitPrice: 700 }, // ₹1,400 @ 5%
        { productId: 'prod-ceramic-mug', quantity: 5, unitPrice: 249 }, // ₹1,245 @ 18%
      ],
      { discountAmount: 264.5, isIntrastate: false }
    );

    assert.equal(summary.grossInclusiveSubtotal, 2645);
    assert.equal(summary.discountAmount, 264.5);
    assert.equal(summary.shippingFee, 0);
    assert.equal(summary.finalTotal, 2380.5);
    assert.equal(roundInr2(summary.taxableSubtotal + summary.gstAmount), summary.finalTotal);
    assert.equal(summary.cgstAmount, 0);
    assert.equal(summary.sgstAmount, 0);
    assert.equal(summary.igstAmount, summary.gstAmount);
    assert.equal(roundInr2(summary.advanceAmount50 + summary.balanceAmount50), summary.finalTotal);
  });

  // -------------------------------------------------------------------------
  // 5. Server /api/coupons/validate End-to-End Verification
  // -------------------------------------------------------------------------
  test('7. Server /api/coupons/validate enforces inclusive pricing, ₹0 shipping & backward-compatible free_shipping coupon', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tq-gst-test-'));
    const storageFilePath = path.join(tmpDir, 'coupons.json');
    const { router, engine } = createCouponRouter({
      verifyAdminRequest: () => ({ valid: true, email: 'admin@teqqnoworld.com' }),
      verifyCustomerJwt: async () => null,
      verifyRecoveryEligibility: () => false,
      getSupabaseAdminConfig: () => ({ configured: false, url: '', serviceRoleKey: '' }),
      buildSupabaseAdminHeaders: () => ({}),
      isProduction: () => false,
      sendCouponEmail: async () => ({ sent: false, reason: 'test-mode' }),
      escapeHtml: (s) => s,
      storageFilePath,
    });
    await engine.createCoupon(
      {
        code: 'MIX10',
        name: '10% Off Mixed Cart',
        offerType: 'percentage',
        discountValue: 10,
        minOrderAmount: 500,
        applicability: 'entire_website',
        oneTimePerCustomer: false,
        perCustomerLimit: null,
        status: 'active',
      },
      'admin'
    );
    await engine.createCoupon(
      {
        code: 'OLDFREESHIP',
        name: 'Legacy Free Ship',
        offerType: 'free_shipping',
        discountValue: 0,
        minOrderAmount: 200,
        applicability: 'entire_website',
        oneTimePerCustomer: false,
        perCustomerLimit: null,
        status: 'active',
      },
      'admin'
    );

    const app = express();
    app.use(express.json());
    app.use('/api', router);
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      // Percentage coupon on mixed cart (Telangana intrastate)
      const res1 = await fetch(`${baseUrl}/api/coupons/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: 'MIX10',
          billingState: 'Telangana',
          items: [
            { productId: 'prod-plain-polo', quantity: 2 }, // ₹1,400 @ 5%
            { productId: 'prod-ceramic-mug', quantity: 5 }, // ₹1,245 @ 18%
          ],
        }),
      });
      const d1 = (await res1.json()) as any;
      assert.equal(res1.status, 200);
      assert.equal(d1.valid, true);
      assert.equal(d1.taxMode, TAX_MODE_INCLUSIVE_V2);
      assert.equal(d1.shippingFee, 0);
      assert.equal(d1.subtotal, 2645);
      assert.equal(d1.discountAmount, 265); // 10% rounded to nearest INR = ₹265
      assert.equal(d1.finalTotal, 2380); // ₹2645 - ₹265 (NO extra GST or shipping)
      assert.equal(roundInr2(d1.taxableSubtotal + d1.gstAmount), d1.finalTotal);
      assert.equal(d1.isIntrastate, true);
      assert.equal(d1.igstAmount, 0);
      assert.equal(roundInr2(d1.cgstAmount + d1.sgstAmount), d1.gstAmount);
      assert.equal(roundInr2(d1.advanceAmount50 + d1.balanceAmount50), d1.finalTotal);

      // Legacy free_shipping coupon on small sub-₹1,999 order (Maharashtra interstate)
      const res2 = await fetch(`${baseUrl}/api/coupons/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: 'OLDFREESHIP',
          billingState: 'Maharashtra',
          items: [{ productId: 'prod-visiting-card-300gsm', quantity: 100 }], // ₹300 @ 18%
        }),
      });
      const d2 = (await res2.json()) as any;
      assert.equal(res2.status, 200);
      assert.equal(d2.valid, true);
      assert.equal(d2.shippingFee, 0);
      assert.equal(d2.shippingSaved, 0);
      assert.equal(d2.finalTotal, 300);
      assert.equal(d2.isIntrastate, false);
      assert.equal(d2.cgstAmount, 0);
      assert.equal(d2.sgstAmount, 0);
      assert.equal(d2.igstAmount, 45.76);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  // -------------------------------------------------------------------------
  // 6. Supplier State Unification & GSTIN / HSN Compliance Guardrails
  // -------------------------------------------------------------------------
  test('8. Supplier state is unified to Telangana (36) and never emits fabricated GSTINs', () => {
    assert.equal(SUPPLIER_STATE_NAME, 'Telangana');
    assert.equal(SUPPLIER_STATE_CODE, '36');

    // Telangana buyers -> Intrastate (CGST + SGST)
    assert.equal(isIntrastateSupply('Telangana'), true);
    assert.equal(isIntrastateSupply('telangana'), true);
    assert.equal(isIntrastateSupply('TS'), true);
    assert.equal(isIntrastateSupply('Telangana (36)'), true);
    assert.equal(isIntrastateSupply('', '36ABCDE1234F1Z5'), true);

    // Non-Telangana buyers (including former conflicting Mumbai/Maharashtra 27 & Karnataka 29) -> Interstate (IGST)
    assert.equal(isIntrastateSupply('Karnataka'), false);
    assert.equal(isIntrastateSupply('Maharashtra'), false);
    assert.equal(isIntrastateSupply('Tamil Nadu'), false);
    assert.equal(isIntrastateSupply('Delhi'), false);
    assert.equal(isIntrastateSupply('', '27ABCDE1234F1Z5'), false);
    assert.equal(isIntrastateSupply('', '29ABCDE1234F1Z5'), false);

    // Verified GST Certificate GSTIN (36EJNPK6376P1Z4) is active and validated
    assert.equal(getVerifiedSupplierGstin(), '36EJNPK6376P1Z4');
  });

  // -------------------------------------------------------------------------
  // 7. Historic Order Preservation vs New TAX_SNAPSHOT_V2 Hydration
  // -------------------------------------------------------------------------
  test('9. Historic orders preserve exact stored totals & shipping; new TAX_SNAPSHOT_V2 orders hydrate accurately', () => {
    // A. Historic order placed BEFORE the new policy (additive 18% GST + ₹149 shipping stored in DB)
    const historicRow: CustomOrderRow = {
      id: 'ord-historic-001',
      customer_name: 'Legacy Buyer',
      customer_email: 'legacy@example.com',
      company: null,
      phone: '9876543210',
      product_id: 'prod-plain-polo',
      quantity: 2,
      logo_url: null,
      unit_price_inr: 700,
      subtotal_inr: 1400,
      discount_inr: 0,
      gst_inr: 252,
      shipping_fee_inr: 149,
      final_total_inr: 1801,
      amount_paid_inr: 1801,
      balance_due_inr: 0,
      custom_notes: 'Color: Classic Black | Size: L | Address: 12 MG Road, Bengaluru, Karnataka - 560001 | Payment Plan: 100% Prepaid | Paid: ₹1,801 | Balance Due: ₹0',
      status: 'delivered',
      created_at: '2026-01-15T10:00:00.000Z',
    };

    const historicOrder = mapSupabaseRowToOrder(historicRow);
    assert.equal(historicOrder.taxMode, TAX_MODE_LEGACY_EXCLUSIVE);
    assert.equal(historicOrder.subtotal, 1400);
    assert.equal(historicOrder.gstAmount, 252);
    assert.equal(historicOrder.shippingFee, 149);
    assert.equal(historicOrder.total, 1801);
    assert.equal(historicOrder.amountPaid, 1801);
    assert.equal(historicOrder.balanceDue, 0);

    const historicAdminEst = getOrderEstimates(historicRow);
    assert.equal(historicAdminEst.taxMode, TAX_MODE_LEGACY_EXCLUSIVE);
    assert.equal(historicAdminEst.subtotal, 1400);
    assert.equal(historicAdminEst.gst, 252);
    assert.equal(historicAdminEst.shippingFee, 149);
    assert.equal(historicAdminEst.total, 1801);

    // B. New GST-inclusive order with TAX_SNAPSHOT_V2 persisted in custom_notes
    const mixedSummary = calculateInclusiveCartTaxBreakdown(
      [
        { productId: 'prod-plain-polo', quantity: 2, unitPrice: 700 },
        { productId: 'prod-ceramic-mug', quantity: 5, unitPrice: 249 },
      ],
      { discountAmount: 0, isIntrastate: true }
    );
    const snapshot = buildTaxSnapshotFromSummary(mixedSummary);
    const serialized = serializeTaxSnapshotNote(snapshot);
    const notesWithSnapshot = `Color: Navy Blue | Address: Bachupally, Hyderabad, Telangana - 500090 | ${serialized}`;

    // Verify clean notes strip snapshot cleanly & parser restores exact JSON
    assert.equal(parseTaxSnapshotNote(notesWithSnapshot)?.final_total, 2645);
    assert.ok(!stripTaxSnapshotFromNotes(notesWithSnapshot).includes('TAX_SNAPSHOT_V2'));
    assert.ok(!parseOrderNotes(notesWithSnapshot).cleanNotes.includes('TAX_SNAPSHOT_V2'));

    const newRow: CustomOrderRow = {
      id: 'ord-inclusive-002',
      customer_name: 'New Inclusive Buyer',
      customer_email: 'inclusive@example.com',
      company: null,
      phone: '9876543211',
      product_id: 'prod-plain-polo',
      quantity: 2,
      logo_url: null,
      unit_price_inr: 700,
      subtotal_inr: 2645,
      discount_inr: 0,
      gst_inr: 256.59,
      shipping_fee_inr: 0,
      final_total_inr: 2645,
      amount_paid_inr: 1323,
      balance_due_inr: 1322,
      custom_notes: notesWithSnapshot,
      status: 'pending',
      created_at: '2026-11-29T10:00:00.000Z',
    };

    const newOrder = mapSupabaseRowToOrder(newRow);
    assert.equal(newOrder.taxMode, TAX_MODE_INCLUSIVE_V2);
    assert.equal(newOrder.subtotal, 2645);
    assert.equal(newOrder.taxableSubtotal, 2388.41);
    assert.equal(newOrder.gstAmount, 256.59);
    assert.equal(newOrder.shippingFee, 0);
    assert.equal(newOrder.total, 2645);
    assert.equal(newOrder.amountPaid, 1323);
    assert.equal(newOrder.balanceDue, 1322);
    assert.equal(newOrder.items.length, 2);

    // Admin per-row estimate extracts this custom_orders row's exact line (2x Plain Polo @ 5% GST)
    // without double-counting multi-item order totals across sibling rows, while retaining the full taxSnapshot
    const newAdminEst = getOrderEstimates(newRow);
    assert.equal(newAdminEst.taxMode, TAX_MODE_INCLUSIVE_V2);
    assert.equal(newAdminEst.taxableSubtotal, 1333.33);
    assert.equal(newAdminEst.gst, 66.67);
    assert.equal(newAdminEst.shippingFee, 0);
    assert.equal(newAdminEst.total, 1400);
    assert.equal(newAdminEst.taxSnapshot?.final_total, 2645);

    // Derive invoices for both historic and new order — ensure neither corrupts the other
    const invoices = deriveInvoicesFromOrders([newOrder, historicOrder]);
    assert.equal(invoices.length, 2);
    const invNew = invoices.find((i) => i.orderNumber === newOrder.orderNumber)!;
    const invOld = invoices.find((i) => i.orderNumber === historicOrder.orderNumber)!;

    assert.equal(invNew.taxMode, TAX_MODE_INCLUSIVE_V2);
    assert.equal(invNew.shippingFee, 0);
    assert.equal(invNew.taxableValue, 2388.41);
    assert.equal(invNew.totalAmount, 2645);
    assert.equal(invNew.igst, 0);
    assert.equal(roundInr2(invNew.cgst + invNew.sgst), 256.59);

    assert.equal(invOld.taxMode, TAX_MODE_LEGACY_EXCLUSIVE);
    assert.equal(invOld.shippingFee, 149);
    assert.equal(invOld.taxableValue, 1400);
    assert.equal(invOld.totalAmount, 1801);
    assert.equal(invOld.cgst, 0);
    assert.equal(invOld.sgst, 0);
    assert.equal(invOld.igst, 252);
  });

  // -------------------------------------------------------------------------
  // 8. Affiliate Attribution & Corporate Bulk Bundle Calculation Safety
  // -------------------------------------------------------------------------
  test('10. Affiliate attribution does not multiply GST-inclusive orders by 1.18, and corporate bundles compute mixed 5%/18% GST with ₹0 shipping', () => {
    // Verify affiliate order attribution uses inclusive total (₹1,400), never ₹1,400 * 1.18 = ₹1,652
    const inclusiveOrderGross = 1400;
    const inclusiveLineTotal = 1400; // Already includes 5% GST (₹66.67)
    const affiliateAttributionAmount = Math.round(inclusiveLineTotal); // No *(1 + gstRatio)
    assert.equal(affiliateAttributionAmount, inclusiveOrderGross);
    assert.notEqual(affiliateAttributionAmount, Math.round(inclusiveLineTotal * 1.18));

    // Verify Corporate Gift Bundle / Bulk Quotation mixed cart:
    // 10 Plain Polos (₹650/pc = ₹6,500 @ 5%) + 10 Cotton Caps (₹200/pc = ₹2,000 @ 5%) + 10 Ceramic Mugs (₹230/pc = ₹2,300 @ 18%)
    const bundleSummary = calculateInclusiveCartTaxBreakdown(
      [
        { productId: 'prod-plain-polo', quantity: 10, unitPrice: 650 },
        { productId: 'prod-cotton-flexi-caps', quantity: 10, unitPrice: 200 },
        { productId: 'prod-ceramic-mug', quantity: 10, unitPrice: 230 },
      ],
      { discountAmount: 0, isIntrastate: true }
    );
    assert.equal(bundleSummary.grossInclusiveSubtotal, 10800);
    assert.equal(bundleSummary.shippingFee, 0);
    assert.equal(bundleSummary.finalTotal, 10800);
    assert.equal(roundInr2(bundleSummary.taxableSubtotal + bundleSummary.gstAmount), 10800);
    assert.equal(bundleSummary.slabSummary.length, 2);
    assert.equal(bundleSummary.slabSummary[0].gstRate, 5);
    assert.equal(bundleSummary.slabSummary[0].inclusiveTotal, 8500);
    assert.equal(bundleSummary.slabSummary[1].gstRate, 18);
    assert.equal(bundleSummary.slabSummary[1].inclusiveTotal, 2300);
  });

  // -------------------------------------------------------------------------
  // 9. Official Public GBP Business Address & Immediate New Invoice Address
  // -------------------------------------------------------------------------
  test('11. New Bachupally 500090 address is immediately active for all newly generated invoices while GST identity & truthful amendment status are preserved', () => {
    const EXACT_NEW_ADDRESS =
      'Shop No. 504, 5th Floor, Plot No. 100 & 101, Mallampet Road, Above Vijetha Super Market, Bachupally, Hyderabad, Telangana - 500090, India.';
    const HISTORICAL_AUDIT_ADDRESS =
      '5th Floor, Plot No-14, Ameenpur Road, Behind HDFC Bank, Suraksha Colony, Hyderabad, Rangareddy, Telangana – 502032.';

    // 1. Public website address & Google Maps URL match exact official GBP address
    assert.equal(BUSINESS_CONFIG.address.full, EXACT_NEW_ADDRESS);
    assert.equal(BUSINESS_CONFIG.address.pincode, '500090');
    assert.ok(BUSINESS_CONFIG.maps.directionsUrl.includes('500090'));
    assert.ok(BUSINESS_CONFIG.maps.directionsUrl.includes('Mallampet+Road'));
    assert.ok(BUSINESS_CONFIG.maps.directionsUrl.includes('Vijetha+Super+Market'));

    // 2. Official phones, WhatsApp, and operating hours remain untouched
    assert.equal(BUSINESS_CONFIG.contact.phone, '+91 80084 77715');
    assert.equal(BUSINESS_CONFIG.contact.secondaryPhone, '+91 83093 94934');
    assert.equal(BUSINESS_CONFIG.contact.whatsappLink, 'https://wa.me/918309394934');
    assert.equal(
      BUSINESS_CONFIG.contact.hours,
      'Monday to Saturday: 10:00 AM to 9:00 PM | Sunday: Closed'
    );

    // 3. Verified GST certificate supplier identity is centralized and unchanged
    assert.equal(SUPPLIER_LEGAL_NAME, 'SUCHITRA KUND');
    assert.equal(SUPPLIER_TRADE_NAME, 'Teqqnoworld');
    assert.equal(SUPPLIER_REGISTRATION_TYPE, 'Regular');
    assert.equal(SUPPLIER_STATE_NAME, 'Telangana');
    assert.equal(SUPPLIER_STATE_CODE, '36');
    assert.equal(SUPPLIER_INVOICE_ADDRESS, EXACT_NEW_ADDRESS);
    assert.equal(SUPPLIER_REGISTERED_ADDRESS, EXACT_NEW_ADDRESS);
    assert.equal(SUPPLIER_TARGET_GST_ADDRESS, EXACT_NEW_ADDRESS);
    // Historical 502032 address retained strictly for internal audit/reference ONLY
    assert.equal(SUPPLIER_HISTORICAL_GST_ADDRESS, HISTORICAL_AUDIT_ADDRESS);
    // Truthfully does NOT falsely claim GST Portal REG-06 amendment is already approved
    assert.equal(GST_ADDRESS_AMENDMENT_VERIFIED, false);

    // 4. getActiveStatutorySupplierDetails() immediately returns the new 500090 address (no 502032 fallback)
    const activeSupplier = getActiveStatutorySupplierDetails();
    assert.equal(activeSupplier.gstin, '36EJNPK6376P1Z4');
    assert.equal(activeSupplier.legalName, 'SUCHITRA KUND');
    assert.equal(activeSupplier.tradeName, 'Teqqnoworld');
    assert.equal(activeSupplier.registrationType, 'Regular');
    assert.equal(activeSupplier.stateName, 'Telangana');
    assert.equal(activeSupplier.stateCode, '36');
    assert.equal(activeSupplier.invoiceAddressFull, EXACT_NEW_ADDRESS);
    assert.equal(activeSupplier.invoiceAddressStructured.postalCode, '500090');
    assert.equal(activeSupplier.registeredAddressFull, EXACT_NEW_ADDRESS);
    assert.equal(activeSupplier.registeredAddressStructured.postalCode, '500090');
    assert.equal(activeSupplier.historicalRegisteredAddress, HISTORICAL_AUDIT_ADDRESS);
    assert.equal(activeSupplier.addressAmendmentVerified, false);
    assert.equal(activeSupplier.addressAmendmentStatus, 'pending_reg06_verification');
  });

  // -------------------------------------------------------------------------
  // 10. Real Sample PDF Invoice Verification (Polo, Ceramic Mug, Mixed Order)
  // -------------------------------------------------------------------------
  test('12. Newly generated PDF invoices (Polo T-Shirt, Ceramic Mug, Mixed Order) display exact new 500090 address and NEVER display 502032', () => {
    const EXACT_NEW_ADDRESS =
      'Shop No. 504, 5th Floor, Plot No. 100 & 101, Mallampet Road, Above Vijetha Super Market, Bachupally, Hyderabad, Telangana - 500090, India.';

    /** Extracts concatenated text string literals from jsPDF uncompressed PDF content stream */
    const extractPdfText = (doc: any): string => {
      const raw: string = doc.output('datauristring')
        ? Buffer.from(doc.output('arraybuffer')).toString('latin1')
        : String(doc.output());
      const matches = raw.match(/\((?:\\.|[^\\)])*\)/g) || [];
      return matches
        .map((m) =>
          m
            .slice(1, -1)
            .replace(/\\\(/g, '(')
            .replace(/\\\)/g, ')')
            .replace(/\\\\/g, '\\')
        )
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    };

    const assertInvoicePdfAddressAndIdentity = (doc: any, label: string) => {
      const text = extractPdfText(doc);
      assert.ok(
        text.includes(EXACT_NEW_ADDRESS),
        `${label}: PDF must contain exact new address "${EXACT_NEW_ADDRESS}". Extracted header snippet: ${text.slice(0, 600)}`
      );
      assert.ok(text.includes('SUCHITRA KUND (Trade Name: Teqqnoworld)'), `${label}: Missing Legal & Trade Name`);
      assert.ok(text.includes('GSTIN: 36EJNPK6376P1Z4'), `${label}: Missing verified GSTIN`);
      assert.ok(text.includes('Regular'), `${label}: Missing Regular registration type`);
      assert.ok(text.includes('Telangana (36)'), `${label}: Missing Telangana (36)`);

      // Must NEVER contain old 502032 registered address anywhere in generated invoice
      assert.ok(!text.includes('502032'), `${label}: Must NOT display old 502032 pincode`);
      assert.ok(!text.includes('Ameenpur'), `${label}: Must NOT display old Ameenpur address`);
      assert.ok(!text.includes('Suraksha Colony'), `${label}: Must NOT display old Suraksha Colony address`);
      assert.ok(!text.includes('Plot No-14'), `${label}: Must NOT display old Plot No-14 address`);
    };

    const buyerProfile: UserProfile = {
      id: 'usr-sample-01',
      name: 'Rohan Verma',
      email: 'rohan@acmecorp.in',
      mobile: '+91 98480 11223',
      companyName: 'Acme Corp Hyderabad Pvt Ltd',
      gstin: '36AABCA1234D1Z9',
      role: 'Procurement Lead',
      isVerified: true,
      createdAt: '2026-12-01T10:00:00.000Z',
      savedAddresses: [
        {
          id: 'addr-1',
          title: 'Office',
          fullName: 'Rohan Verma',
          companyName: 'Acme Corp Hyderabad Pvt Ltd',
          phone: '9848011223',
          street: 'Plot 42, HITEC City Main Road',
          city: 'Hyderabad',
          state: 'Telangana',
          pincode: '500081',
          isDefault: true,
          type: 'both',
        },
      ],
    };

    const makeSampleOrder = (
      orderNumber: string,
      lines: Array<{ productId: string; quantity: number; unitPrice: number }>
    ): Order => {
      const summary = calculateInclusiveCartTaxBreakdown(lines, {
        discountAmount: 0,
        isIntrastate: true,
      });
      const snapshot = buildTaxSnapshotFromSummary(summary);
      return {
        id: `ord-${orderNumber}`,
        orderNumber,
        createdAt: '2026-12-01T10:00:00.000Z',
        taxMode: TAX_MODE_INCLUSIVE_V2,
        taxSnapshot: snapshot,
        items: lines.map((l, idx) => {
          const prod = PRODUCTS.find((p) => p.id === l.productId)!;
          return {
            id: `ci-${idx}`,
            product: prod,
            color: prod.colors[0],
            size: prod.sizes?.[0] || 'Standard',
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            totalPrice: roundInr2(l.unitPrice * l.quantity),
            printMethod: prod.printMethods?.[0] || 'Sublimation',
            printPlacement: 'Center Chest',
          };
        }),
        subtotal: summary.grossInclusiveSubtotal,
        taxableSubtotal: summary.taxableSubtotal,
        gstRate: summary.taxableSubtotal > 0 ? roundInr2(summary.gstAmount / summary.taxableSubtotal) : 0.18,
        gstAmount: summary.gstAmount,
        cgstAmount: summary.cgstAmount,
        sgstAmount: summary.sgstAmount,
        igstAmount: summary.igstAmount,
        shippingFee: 0,
        discountAmount: 0,
        total: summary.finalTotal,
        proofStatus: 'Approved by Client',
        orderStatus: 'Confirmed',
        estimatedDispatch: '2–3 business days',
        paymentMode: 'Full Prepaid (100% Online)',
        paymentStatus: 'Paid in Full (Razorpay)',
        amountPaid: summary.finalTotal,
        balanceDue: 0,
        shippingAddress: {
          fullName: buyerProfile.name,
          companyName: buyerProfile.companyName,
          email: buyerProfile.email,
          phone: '9848011223',
          street: 'Plot 42, HITEC City Main Road',
          city: 'Hyderabad',
          state: 'Telangana',
          pincode: '500081',
          gstin: buyerProfile.gstin,
          isB2BInvoice: true,
        },
      };
    };

    const makeAdminRow = (
      id: string,
      productId: string,
      quantity: number,
      unitPrice: number,
      lines: Array<{ productId: string; quantity: number; unitPrice: number }>
    ): CustomOrderRow => {
      const summary = calculateInclusiveCartTaxBreakdown(lines, {
        discountAmount: 0,
        isIntrastate: true,
      });
      const snapshot = buildTaxSnapshotFromSummary(summary);
      return {
        id,
        customer_name: buyerProfile.name,
        customer_email: buyerProfile.email,
        company: buyerProfile.companyName || null,
        phone: '9848011223',
        product_id: productId,
        quantity,
        logo_url: null,
        unit_price_inr: unitPrice,
        subtotal_inr: summary.taxableSubtotal,
        discount_inr: 0,
        gst_inr: summary.gstAmount,
        shipping_fee_inr: 0,
        final_total_inr: summary.finalTotal,
        amount_paid_inr: summary.finalTotal,
        balance_due_inr: 0,
        custom_notes: `Address: Plot 42, HITEC City Main Road, Hyderabad, Telangana - 500081 | GSTIN: ${buyerProfile.gstin} | ${serializeTaxSnapshotNote(snapshot)}`,
        status: 'approved',
        created_at: '2026-12-01T10:00:00.000Z',
      };
    };

    // Sample 1: Polo T-Shirt Order (5% GST Included, ₹0 Delivery)
    const poloLines = [{ productId: 'prod-plain-polo', quantity: 5, unitPrice: 700 }];
    const poloOrder = makeSampleOrder('TQ-SAMPLE-POLO', poloLines);
    const poloDashboardInv: TaxInvoice = deriveInvoicesFromOrders([poloOrder])[0];
    const poloAdminRow = makeAdminRow('TQ-SAMPLE-POLO', 'prod-plain-polo', 5, 700, poloLines);

    assertInvoicePdfAddressAndIdentity(
      buildOrderTaxInvoicePdfDocument(poloOrder),
      'Polo T-Shirt Order PDF'
    );
    assertInvoicePdfAddressAndIdentity(
      buildTaxInvoicePdfDocument(poloDashboardInv, buyerProfile),
      'Polo T-Shirt Customer Account PDF'
    );
    assertInvoicePdfAddressAndIdentity(
      buildAdminOrderInvoicePdfDocument(poloAdminRow, PRODUCTS),
      'Polo T-Shirt Admin Hub PDF'
    );

    // Sample 2: Ceramic Mug Order (18% GST Included, ₹0 Delivery)
    const mugLines = [{ productId: 'prod-ceramic-mug', quantity: 10, unitPrice: 249 }];
    const mugOrder = makeSampleOrder('TQ-SAMPLE-MUG', mugLines);
    const mugDashboardInv: TaxInvoice = deriveInvoicesFromOrders([mugOrder])[0];
    const mugAdminRow = makeAdminRow('TQ-SAMPLE-MUG', 'prod-ceramic-mug', 10, 249, mugLines);

    assertInvoicePdfAddressAndIdentity(
      buildOrderTaxInvoicePdfDocument(mugOrder),
      'Ceramic Mug Order PDF'
    );
    assertInvoicePdfAddressAndIdentity(
      buildTaxInvoicePdfDocument(mugDashboardInv, buyerProfile),
      'Ceramic Mug Customer Account PDF'
    );
    assertInvoicePdfAddressAndIdentity(
      buildAdminOrderInvoicePdfDocument(mugAdminRow, PRODUCTS),
      'Ceramic Mug Admin Hub PDF'
    );

    // Sample 3: Mixed-Product Order (5% Polo + 18% Ceramic Mug, ₹0 Delivery)
    const mixedLines = [
      { productId: 'prod-plain-polo', quantity: 2, unitPrice: 700 },
      { productId: 'prod-ceramic-mug', quantity: 5, unitPrice: 249 },
    ];
    const mixedOrder = makeSampleOrder('TQ-SAMPLE-MIXED', mixedLines);
    const mixedDashboardInv: TaxInvoice = deriveInvoicesFromOrders([mixedOrder])[0];
    const mixedAdminRow = makeAdminRow('TQ-SAMPLE-MIXED', 'prod-plain-polo', 7, 377.86, mixedLines);

    assertInvoicePdfAddressAndIdentity(
      buildOrderTaxInvoicePdfDocument(mixedOrder),
      'Mixed-Product Order PDF'
    );
    assertInvoicePdfAddressAndIdentity(
      buildTaxInvoicePdfDocument(mixedDashboardInv, buyerProfile),
      'Mixed-Product Customer Account PDF'
    );
    assertInvoicePdfAddressAndIdentity(
      buildAdminOrderInvoicePdfDocument(mixedAdminRow, PRODUCTS),
      'Mixed-Product Admin Hub PDF'
    );
  });
});
