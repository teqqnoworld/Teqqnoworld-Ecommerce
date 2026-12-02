import { BUSINESS_CONFIG } from '../config/business.ts';

/**
 * ============================================================================
 * TEQQNOWORLD — CENTRALIZED PRODUCT-WISE GST & FREE DELIVERY CONFIGURATION
 * ============================================================================
 *
 * Pricing Policy Version: inclusive_v2
 * - All displayed product prices are FINAL GST-INCLUSIVE prices (INR).
 * - Delivery charge on all new website orders is ₹0 (FREE Delivery on All Orders).
 * - Product-wise GST rates follow the customer-approved mapping (5% / 18%).
 * - HSN/SAC codes are intentionally kept separately configurable and unverified
 *   until formally confirmed by the business / Chartered Accountant (CA).
 *   Never invent or hardcode unverified HSN/SAC codes or placeholder GSTINs on
 *   new invoices.
 */

export const TAX_MODE_INCLUSIVE_V2 = 'inclusive_v2' as const;
export const TAX_MODE_LEGACY_EXCLUSIVE = 'legacy_exclusive' as const;
export type OrderTaxMode = typeof TAX_MODE_INCLUSIVE_V2 | typeof TAX_MODE_LEGACY_EXCLUSIVE;

/**
 * Global Free Delivery Policy — applies to all new website orders.
 */
export const STANDARD_SHIPPING_FEE_INR = 0;
export const FREE_DELIVERY_ENABLED = true;
export const FREE_DELIVERY_LABEL = 'FREE Delivery on All Orders';
export const FREE_DELIVERY_SHORT_LABEL = 'FREE (₹0.00)';
export const FREE_DELIVERY_PAN_INDIA_LABEL = 'Pan-India Delivery – FREE';

/**
 * Supplier GST Identity & Active Invoice Address Source of Truth (derived from BUSINESS_CONFIG.gstSupplier).
 * Verified GST Certificate details:
 *   - GSTIN: 36EJNPK6376P1Z4
 *   - Legal Name: SUCHITRA KUND
 *   - Trade Name: Teqqnoworld
 *   - Registration Type: Regular
 *   - State: Telangana (36)
 *
 * All newly generated customer & admin invoices immediately display the official
 * Google Business Profile address (Bachupally - 500090). The historical 502032
 * address is retained strictly for internal audit/reference only. The separate
 * GST Portal REG-06 amendment status remains truthfully tracked as pending.
 */
export const SUPPLIER_STATE_NAME = BUSINESS_CONFIG.gstSupplier.state; // 'Telangana'
export const SUPPLIER_STATE_CODE = BUSINESS_CONFIG.gstSupplier.stateCode; // '36'
export const SUPPLIER_LEGAL_NAME = BUSINESS_CONFIG.gstSupplier.legalName; // 'SUCHITRA KUND'
export const SUPPLIER_TRADE_NAME = BUSINESS_CONFIG.gstSupplier.tradeName; // 'Teqqnoworld'
export const SUPPLIER_REGISTRATION_TYPE = BUSINESS_CONFIG.gstSupplier.registrationType; // 'Regular'
export const SUPPLIER_INVOICE_ADDRESS = BUSINESS_CONFIG.gstSupplier.invoiceAddress;
export const SUPPLIER_REGISTERED_ADDRESS = BUSINESS_CONFIG.gstSupplier.invoiceAddress;
export const SUPPLIER_HISTORICAL_GST_ADDRESS = BUSINESS_CONFIG.gstSupplier.historicalRegisteredAddress;
export const SUPPLIER_TARGET_GST_ADDRESS = BUSINESS_CONFIG.gstSupplier.targetRegisteredAddress;
export const GST_ADDRESS_AMENDMENT_VERIFIED = BUSINESS_CONFIG.gstSupplier.gstAddressAmendmentVerified;

const INDIAN_GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export function isValidIndianGstin(value?: string | null): boolean {
  if (!value) return false;
  const cleaned = String(value).trim().toUpperCase();
  return INDIAN_GSTIN_REGEX.test(cleaned);
}

/**
 * Returns the verified live supplier GSTIN ONLY if configured with a valid 15-character GSTIN
 * (never returns bracketed placeholders or fabricated test GSTINs).
 */
export function getVerifiedSupplierGstin(): string | null {
  const configured =
    BUSINESS_CONFIG.gstSupplier?.gstin || BUSINESS_CONFIG.legal.gstinPlaceholder;
  if (isValidIndianGstin(configured)) {
    return configured.trim().toUpperCase();
  }
  return null;
}

export function isSupplierGstinVerified(): boolean {
  return getVerifiedSupplierGstin() !== null;
}

export interface StatutorySupplierDetails {
  gstin: string | null;
  legalName: string;
  tradeName: string;
  registrationType: string;
  stateName: string;
  stateCode: string;
  /** Active supplier/business address displayed on ALL newly generated invoices (500090). */
  invoiceAddressFull: string;
  invoiceAddressLine1: string;
  invoiceAddressLine2: string;
  invoiceAddressStructured: {
    streetAddress: string;
    addressLocality: string;
    addressRegion: string;
    postalCode: string;
    addressCountry: string;
  };
  /** Aliases pointing to the active new invoice address (500090) so no new invoice renders 502032. */
  registeredAddressFull: string;
  registeredAddressLine1: string;
  registeredAddressLine2: string;
  registeredAddressStructured: {
    streetAddress: string;
    addressLocality: string;
    addressRegion: string;
    postalCode: string;
    addressCountry: string;
  };
  /** Historical 502032 GST certificate address — INTERNAL AUDIT / REFERENCE ONLY. */
  historicalRegisteredAddress: string;
  targetRegisteredAddress: string;
  /** Truthfully reflects separate GST Portal REG-06 amendment approval status. */
  addressAmendmentVerified: boolean;
  addressAmendmentStatus: 'pending_reg06_verification' | 'verified';
}

/**
 * Resolves the active supplier identity and invoice address for ALL newly generated
 * customer, order confirmation, customer dashboard, and admin invoices.
 *
 * - Always returns the exact new Google Business Profile address (Bachupally - 500090)
 *   for newly generated invoices (no old 502032 fallback in invoice rendering).
 * - Preserves verified GST identity (SUCHITRA KUND / Teqqnoworld / 36EJNPK6376P1Z4 / Regular / Telangana 36).
 * - Keeps the historical 502032 address only under `historicalRegisteredAddress` for internal audit/reference.
 * - Truthfully keeps `addressAmendmentStatus` aligned with `gstAddressAmendmentVerified` (false / pending)
 *   until the separate GST Portal amendment is officially approved.
 */
export function getActiveStatutorySupplierDetails(): StatutorySupplierDetails {
  const cfg = BUSINESS_CONFIG.gstSupplier;
  const isAmendmentVerified = Boolean(cfg.gstAddressAmendmentVerified);

  return {
    gstin: getVerifiedSupplierGstin(),
    legalName: cfg.legalName,
    tradeName: cfg.tradeName,
    registrationType: cfg.registrationType,
    stateName: cfg.state,
    stateCode: cfg.stateCode,
    invoiceAddressFull: cfg.invoiceAddress,
    invoiceAddressLine1: cfg.invoiceAddressLine1,
    invoiceAddressLine2: cfg.invoiceAddressLine2,
    invoiceAddressStructured: { ...cfg.invoiceAddressStructured },
    registeredAddressFull: cfg.invoiceAddress,
    registeredAddressLine1: cfg.invoiceAddressLine1,
    registeredAddressLine2: cfg.invoiceAddressLine2,
    registeredAddressStructured: { ...cfg.invoiceAddressStructured },
    historicalRegisteredAddress: cfg.historicalRegisteredAddress,
    targetRegisteredAddress: cfg.targetRegisteredAddress,
    addressAmendmentVerified: isAmendmentVerified,
    addressAmendmentStatus: isAmendmentVerified ? 'verified' : 'pending_reg06_verification',
  };
}

/**
 * Determines whether a transaction is intrastate (CGST + SGST) or interstate (IGST)
 * using the verified supplier state in BUSINESS_CONFIG (Telangana — State Code 36).
 */
export function isIntrastateSupply(
  buyerState?: string | null,
  buyerGstin?: string | null
): boolean {
  const cleanGstin = String(buyerGstin || '').trim().toUpperCase();
  if (cleanGstin.length >= 2 && /^\d{2}/.test(cleanGstin)) {
    return cleanGstin.slice(0, 2) === SUPPLIER_STATE_CODE;
  }
  const normalizedState = String(buyerState || '').trim().toLowerCase();
  if (!normalizedState) {
    // Default when state has not yet been selected: treat as intrastate only if unknown?
    // Conservative default: interstate unless buyer explicitly selects Telangana (36).
    return false;
  }
  return (
    normalizedState === SUPPLIER_STATE_NAME.toLowerCase() ||
    normalizedState === 'ts' ||
    normalizedState === SUPPLIER_STATE_CODE ||
    normalizedState.includes('telangana') ||
    normalizedState.includes(`(${SUPPLIER_STATE_CODE})`)
  );
}

export type ConfiguredGstRate = 5 | 18;

export interface ProductTaxConfig {
  productId: string;
  slug: string;
  displayName: string;
  gstRate: ConfiguredGstRate; // Percentage: 5 or 18 (GST INCLUDED in displayed price)
  hsnSacCode: string | null; // Strictly null until CA-verified
  hsnSacVerified: boolean;
  caConfirmationRequired: boolean;
  caConfirmationNote: string;
}

/**
 * Centralized Product-Wise GST Configuration for all 11 TeqqnoWorld Catalog Products.
 *
 * 5% GST INCLUDED (6 products):
 *   1. prod-plain-polo (customized-plain-polo-t-shirt)
 *   2. prod-polo-01 (customized-100-pure-cotton-polo-t-shirt)
 *   3. prod-joab-coolmax (joab-coolmax-polo-t-shirt)
 *   4. prod-matty-polo (matty-polo-t-shirt)
 *   5. prod-branding-umbrella (custom-printed-branding-umbrella)
 *   6. prod-cotton-flexi-caps (cotton-flexi-caps)
 *
 * 18% GST INCLUDED (5 products):
 *   7. prod-ceramic-mug (promotional-ceramic-mug)
 *   8. prod-promo-table (promo-table)
 *   9. prod-canopy-kiosk (promotional-canopy-kiosk)
 *   10. prod-rollup-standee (rollup-standee)
 *   11. prod-visiting-card-300gsm (premium-300-gsm-visiting-card)
 */
export const PRODUCT_TAX_CONFIG: Record<string, ProductTaxConfig> = {
  // ---- 5% GST INCLUDED ----
  'prod-plain-polo': {
    productId: 'prod-plain-polo',
    slug: 'customized-plain-polo-t-shirt',
    displayName: 'Plain Cotton Polo T-Shirt',
    gstRate: 5,
    hsnSacCode: null,
    hsnSacVerified: false,
    caConfirmationRequired: true,
    caConfirmationNote:
      'Customer-requested 5% GST. Confirm exact HSN code (e.g., 6105/6109) with CA before live tax invoicing.',
  },
  'prod-polo-01': {
    productId: 'prod-polo-01',
    slug: 'customized-100-pure-cotton-polo-t-shirt',
    displayName: 'Cotton Tipping Polo T-Shirt',
    gstRate: 5,
    hsnSacCode: null,
    hsnSacVerified: false,
    caConfirmationRequired: true,
    caConfirmationNote:
      'Customer-requested 5% GST. Confirm exact HSN code (e.g., 6105/6109) with CA before live tax invoicing.',
  },
  'prod-joab-coolmax': {
    productId: 'prod-joab-coolmax',
    slug: 'joab-coolmax-polo-t-shirt',
    displayName: 'JOAB Mars COOLMAX Polo T-Shirt',
    gstRate: 5,
    hsnSacCode: null,
    hsnSacVerified: false,
    caConfirmationRequired: true,
    caConfirmationNote:
      'Customer-requested 5% GST. Confirm exact HSN code (e.g., 6105/6109) with CA before live tax invoicing.',
  },
  'prod-matty-polo': {
    productId: 'prod-matty-polo',
    slug: 'matty-polo-t-shirt',
    displayName: 'Fine Matty Polo T-Shirt',
    gstRate: 5,
    hsnSacCode: null,
    hsnSacVerified: false,
    caConfirmationRequired: true,
    caConfirmationNote:
      'Customer-requested 5% GST. Confirm exact HSN code (e.g., 6105/6109) with CA before live tax invoicing.',
  },
  'prod-branding-umbrella': {
    productId: 'prod-branding-umbrella',
    slug: 'custom-printed-branding-umbrella',
    displayName: 'Promotional Umbrella',
    gstRate: 5,
    hsnSacCode: null,
    hsnSacVerified: false,
    caConfirmationRequired: true,
    caConfirmationNote:
      'Customer-requested 5% GST. Confirm exact HSN code (e.g., 6601) and custom-branding classification with CA.',
  },
  'prod-cotton-flexi-caps': {
    productId: 'prod-cotton-flexi-caps',
    slug: 'cotton-flexi-caps',
    displayName: 'Cotton Flexi Caps',
    gstRate: 5,
    hsnSacCode: null,
    hsnSacVerified: false,
    caConfirmationRequired: true,
    caConfirmationNote:
      'Customer-requested 5% GST. Confirm exact HSN code (e.g., 6505) and custom-branding classification with CA.',
  },

  // ---- 18% GST INCLUDED ----
  'prod-ceramic-mug': {
    productId: 'prod-ceramic-mug',
    slug: 'promotional-ceramic-mug',
    displayName: 'Promotional Ceramic Coffee Mug',
    gstRate: 18,
    hsnSacCode: null,
    hsnSacVerified: false,
    caConfirmationRequired: true,
    caConfirmationNote:
      'Customer-requested 18% GST. Confirm HSN/SAC classification (ceramic tableware vs composite print supply) with CA.',
  },
  'prod-promo-table': {
    productId: 'prod-promo-table',
    slug: 'promo-table',
    displayName: 'Portable Promo Table',
    gstRate: 18,
    hsnSacCode: null,
    hsnSacVerified: false,
    caConfirmationRequired: true,
    caConfirmationNote:
      'Customer-requested 18% GST. Confirm exact HSN/SAC code with CA before live tax invoicing.',
  },
  'prod-canopy-kiosk': {
    productId: 'prod-canopy-kiosk',
    slug: 'promotional-canopy-kiosk',
    displayName: 'Promotional Canopy Kiosk',
    gstRate: 18,
    hsnSacCode: null,
    hsnSacVerified: false,
    caConfirmationRequired: true,
    caConfirmationNote:
      'Customer-requested 18% GST. Confirm exact HSN/SAC code (e.g., 6306 above ₹2,500) with CA.',
  },
  'prod-rollup-standee': {
    productId: 'prod-rollup-standee',
    slug: 'rollup-standee',
    displayName: 'Rollup Standee',
    gstRate: 18,
    hsnSacCode: null,
    hsnSacVerified: false,
    caConfirmationRequired: true,
    caConfirmationNote:
      'Customer-requested 18% GST. Confirm exact HSN/SAC code with CA before live tax invoicing.',
  },
  'prod-visiting-card-300gsm': {
    productId: 'prod-visiting-card-300gsm',
    slug: 'premium-300-gsm-visiting-card',
    displayName: 'Premium 300 GSM Visiting Cards',
    gstRate: 18,
    hsnSacCode: null,
    hsnSacVerified: false,
    caConfirmationRequired: true,
    caConfirmationNote:
      'Customer-requested 18% GST. Confirm exact HSN/SAC code (e.g., 4911 vs 9989) with CA.',
  },
};

const SLUG_TO_PRODUCT_ID: Record<string, string> = Object.values(PRODUCT_TAX_CONFIG).reduce(
  (acc, item) => {
    acc[item.slug] = item.productId;
    return acc;
  },
  {} as Record<string, string>
);

const DEFAULT_FALLBACK_TAX_CONFIG: ProductTaxConfig = {
  productId: 'default',
  slug: 'default',
  displayName: 'Custom Merchandise',
  gstRate: 18,
  hsnSacCode: null,
  hsnSacVerified: false,
  caConfirmationRequired: true,
  caConfirmationNote: 'Unmapped product — defaults to 18% GST included pending CA classification.',
};

/**
 * Resolves the centralized ProductTaxConfig by productId or slug.
 * Also supports variant IDs / bundle prefixes safely.
 */
export function getProductTaxConfig(
  productIdOrSlug?: string | null,
  fallbackSlug?: string | null
): ProductTaxConfig {
  const key = String(productIdOrSlug || '').trim();
  if (key && PRODUCT_TAX_CONFIG[key]) {
    return PRODUCT_TAX_CONFIG[key];
  }
  if (key && SLUG_TO_PRODUCT_ID[key]) {
    return PRODUCT_TAX_CONFIG[SLUG_TO_PRODUCT_ID[key]];
  }
  const slugKey = String(fallbackSlug || '').trim();
  if (slugKey && SLUG_TO_PRODUCT_ID[slugKey]) {
    return PRODUCT_TAX_CONFIG[SLUG_TO_PRODUCT_ID[slugKey]];
  }
  return {
    ...DEFAULT_FALLBACK_TAX_CONFIG,
    productId: key || 'default',
    slug: slugKey || key || 'default',
  };
}

export function getProductGstRate(
  productIdOrSlug?: string | null,
  fallbackSlug?: string | null
): ConfiguredGstRate {
  return getProductTaxConfig(productIdOrSlug, fallbackSlug).gstRate;
}

export function getProductGstLabel(
  productIdOrSlug?: string | null,
  fallbackSlug?: string | null
): string {
  const rate = getProductGstRate(productIdOrSlug, fallbackSlug);
  return `Inclusive of ${rate}% GST`;
}

export function getVerifiedHsnSacDisplay(
  productIdOrSlug?: string | null,
  fallbackSlug?: string | null
): string {
  const cfg = getProductTaxConfig(productIdOrSlug, fallbackSlug);
  if (cfg.hsnSacVerified && cfg.hsnSacCode) {
    return cfg.hsnSacCode;
  }
  return 'Pending CA Verification';
}

export function roundInr2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface InclusiveLineTaxInput {
  productId: string;
  productSlug?: string;
  productName?: string;
  quantity: number;
  unitPrice: number; // GST-inclusive displayed unit price
  lineTotal?: number; // Optional precomputed gross line total (unitPrice * quantity)
  eligibleForDiscount?: boolean;
  gstRateOverride?: ConfiguredGstRate;
}

export interface InclusiveLineTaxBreakdown {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  grossLineTotal: number;
  discountAllocated: number;
  netInclusiveTotal: number;
  gstRate: ConfiguredGstRate;
  hsnSacCode: string | null;
  hsnSacVerified: boolean;
  taxableValue: number;
  gstAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
}

export interface GstSlabSummary {
  gstRate: ConfiguredGstRate;
  taxableValue: number;
  gstAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  inclusiveTotal: number;
}

export interface InclusiveCartTaxSummary {
  taxMode: typeof TAX_MODE_INCLUSIVE_V2;
  grossInclusiveSubtotal: number; // Original displayed total before coupon discount
  discountAmount: number; // Coupon discount allocated across lines
  shippingFee: 0; // Always ₹0 under free delivery policy
  taxableSubtotal: number; // Sum of reverse-calculated taxable values
  gstAmount: number; // Sum of included GST across all lines
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  finalTotal: number; // Exact customer payable = grossInclusiveSubtotal - discountAmount
  advanceAmount50: number;
  balanceAmount50: number;
  isIntrastate: boolean;
  supplierStateName: string;
  supplierStateCode: string;
  supplierGstinVerified: boolean;
  lines: InclusiveLineTaxBreakdown[];
  slabSummary: GstSlabSummary[];
}

/**
 * Pure tax-inclusive reverse calculation for a single line item:
 *   Taxable Value = round2(P / (1 + r / 100))
 *   Included GST  = round2(P - Taxable Value)
 * Guarantees Taxable Value + Included GST === P to exact 2 decimal places.
 */
export function computeInclusiveTaxSplit(
  inclusiveAmount: number,
  gstRate: number,
  isIntrastate: boolean
): {
  inclusiveTotal: number;
  taxableValue: number;
  gstAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
} {
  const inclusiveTotal = roundInr2(Math.max(0, inclusiveAmount));
  if (inclusiveTotal <= 0 || gstRate <= 0) {
    return {
      inclusiveTotal,
      taxableValue: inclusiveTotal,
      gstAmount: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
    };
  }
  const taxableValue = roundInr2(inclusiveTotal / (1 + gstRate / 100));
  const gstAmount = roundInr2(inclusiveTotal - taxableValue);
  if (isIntrastate) {
    const cgst = roundInr2(gstAmount / 2);
    const sgst = roundInr2(gstAmount - cgst);
    return { inclusiveTotal, taxableValue, gstAmount, cgst, sgst, igst: 0 };
  }
  return { inclusiveTotal, taxableValue, gstAmount, cgst: 0, sgst: 0, igst: gstAmount };
}

/**
 * Computes exact per-line and order-level GST-inclusive totals for single or mixed-rate carts
 * (e.g., 5% Polo T-Shirts + 18% Ceramic Mugs) with proportional coupon discount allocation.
 *
 * Guarantees:
 * - Zero additional GST is added on top of displayed product prices.
 * - Shipping fee is always ₹0.
 * - sum(line.netInclusiveTotal) === finalTotal === grossInclusiveSubtotal - discountAmount.
 * - sum(line.taxableValue) + sum(line.gstAmount) === finalTotal (exact to 2 decimals).
 * - advanceAmount50 + balanceAmount50 === finalTotal.
 */
export function calculateInclusiveCartTaxBreakdown(
  rawLines: InclusiveLineTaxInput[],
  options?: {
    discountAmount?: number;
    isIntrastate?: boolean;
  }
): InclusiveCartTaxSummary {
  const isIntrastate = Boolean(options?.isIntrastate);

  const normalized = rawLines.map((line) => {
    const qty = Math.max(0, Number(line.quantity) || 0);
    const unitPrice = roundInr2(Math.max(0, Number(line.unitPrice) || 0));
    const grossLineTotal =
      line.lineTotal !== undefined && Number.isFinite(line.lineTotal)
        ? roundInr2(Math.max(0, line.lineTotal))
        : roundInr2(unitPrice * qty);
    const taxCfg = getProductTaxConfig(line.productId, line.productSlug);
    return {
      productId: line.productId,
      productName: line.productName || taxCfg.displayName,
      quantity: qty,
      unitPrice,
      grossLineTotal,
      eligibleForDiscount: line.eligibleForDiscount !== false,
      gstRate: line.gstRateOverride ?? taxCfg.gstRate,
      hsnSacCode: taxCfg.hsnSacCode,
      hsnSacVerified: taxCfg.hsnSacVerified,
    };
  });

  const grossInclusiveSubtotal = roundInr2(
    normalized.reduce((sum, l) => sum + l.grossLineTotal, 0)
  );
  const eligibleGrossTotal = roundInr2(
    normalized
      .filter((l) => l.eligibleForDiscount)
      .reduce((sum, l) => sum + l.grossLineTotal, 0)
  );

  const requestedDiscount = roundInr2(Math.max(0, Number(options?.discountAmount) || 0));
  const effectiveDiscount = roundInr2(
    Math.min(requestedDiscount, eligibleGrossTotal > 0 ? eligibleGrossTotal : grossInclusiveSubtotal)
  );

  // Allocate coupon discount proportionally across eligible lines with exact paisa reconciliation
  const allocatedDiscounts: number[] = normalized.map(() => 0);
  if (effectiveDiscount > 0) {
    const eligibleIndices = normalized
      .map((l, idx) => (l.eligibleForDiscount && l.grossLineTotal > 0 ? idx : -1))
      .filter((idx) => idx >= 0);

    const targetIndices =
      eligibleIndices.length > 0
        ? eligibleIndices
        : normalized
            .map((l, idx) => (l.grossLineTotal > 0 ? idx : -1))
            .filter((idx) => idx >= 0);

    const basePool = roundInr2(
      targetIndices.reduce((s, idx) => s + normalized[idx].grossLineTotal, 0)
    );

    if (basePool > 0 && targetIndices.length > 0) {
      let runningAllocated = 0;
      targetIndices.forEach((idx, pos) => {
        if (pos === targetIndices.length - 1) {
          const remainder = roundInr2(effectiveDiscount - runningAllocated);
          allocatedDiscounts[idx] = Math.min(
            normalized[idx].grossLineTotal,
            Math.max(0, remainder)
          );
        } else {
          const share = roundInr2(
            (normalized[idx].grossLineTotal / basePool) * effectiveDiscount
          );
          const clamped = Math.min(normalized[idx].grossLineTotal, Math.max(0, share));
          allocatedDiscounts[idx] = clamped;
          runningAllocated = roundInr2(runningAllocated + clamped);
        }
      });
    }
  }

  const lines: InclusiveLineTaxBreakdown[] = normalized.map((l, idx) => {
    const discountAllocated = allocatedDiscounts[idx] || 0;
    const netInclusiveTotal = roundInr2(Math.max(0, l.grossLineTotal - discountAllocated));
    const split = computeInclusiveTaxSplit(netInclusiveTotal, l.gstRate, isIntrastate);
    return {
      productId: l.productId,
      productName: l.productName,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      grossLineTotal: l.grossLineTotal,
      discountAllocated,
      netInclusiveTotal: split.inclusiveTotal,
      gstRate: l.gstRate,
      hsnSacCode: l.hsnSacCode,
      hsnSacVerified: l.hsnSacVerified,
      taxableValue: split.taxableValue,
      gstAmount: split.gstAmount,
      cgst: split.cgst,
      sgst: split.sgst,
      igst: split.igst,
    };
  });

  const actualDiscountAmount = roundInr2(
    lines.reduce((s, l) => s + l.discountAllocated, 0)
  );
  const taxableSubtotal = roundInr2(lines.reduce((s, l) => s + l.taxableValue, 0));
  const gstAmount = roundInr2(lines.reduce((s, l) => s + l.gstAmount, 0));
  const cgstAmount = roundInr2(lines.reduce((s, l) => s + l.cgst, 0));
  const sgstAmount = roundInr2(lines.reduce((s, l) => s + l.sgst, 0));
  const igstAmount = roundInr2(lines.reduce((s, l) => s + l.igst, 0));
  const finalTotal = roundInr2(lines.reduce((s, l) => s + l.netInclusiveTotal, 0));

  const advanceAmount50 = Math.round(finalTotal * 0.5);
  const balanceAmount50 = roundInr2(Math.max(0, finalTotal - advanceAmount50));

  // Group slab summary by GST rate (5%, 18%)
  const slabMap = new Map<ConfiguredGstRate, GstSlabSummary>();
  for (const l of lines) {
    const existing = slabMap.get(l.gstRate);
    if (existing) {
      existing.taxableValue = roundInr2(existing.taxableValue + l.taxableValue);
      existing.gstAmount = roundInr2(existing.gstAmount + l.gstAmount);
      existing.cgst = roundInr2(existing.cgst + l.cgst);
      existing.sgst = roundInr2(existing.sgst + l.sgst);
      existing.igst = roundInr2(existing.igst + l.igst);
      existing.inclusiveTotal = roundInr2(existing.inclusiveTotal + l.netInclusiveTotal);
    } else {
      slabMap.set(l.gstRate, {
        gstRate: l.gstRate,
        taxableValue: l.taxableValue,
        gstAmount: l.gstAmount,
        cgst: l.cgst,
        sgst: l.sgst,
        igst: l.igst,
        inclusiveTotal: l.netInclusiveTotal,
      });
    }
  }
  const slabSummary = Array.from(slabMap.values()).sort((a, b) => a.gstRate - b.gstRate);

  return {
    taxMode: TAX_MODE_INCLUSIVE_V2,
    grossInclusiveSubtotal,
    discountAmount: actualDiscountAmount,
    shippingFee: 0,
    taxableSubtotal,
    gstAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    finalTotal,
    advanceAmount50,
    balanceAmount50,
    isIntrastate,
    supplierStateName: SUPPLIER_STATE_NAME,
    supplierStateCode: SUPPLIER_STATE_CODE,
    supplierGstinVerified: isSupplierGstinVerified(),
    lines,
    slabSummary,
  };
}

/**
 * ============================================================================
 * HISTORIC ORDER PROTECTION — SERIALIZED TAX SNAPSHOT FOR NEW ORDERS
 * ============================================================================
 * Stored additively in custom_orders.custom_notes so existing DB schema & rows
 * remain 100% untouched and backward-compatible.
 */
export interface StoredOrderTaxSnapshot {
  tax_mode: typeof TAX_MODE_INCLUSIVE_V2;
  shipping_fee: number;
  gross_inclusive_subtotal: number;
  discount_amount: number;
  taxable_value: number;
  gst_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  final_total: number;
  is_intrastate: boolean;
  supplier_state_code: string;
  lines: Array<{
    product_id: string;
    product_name: string;
    qty: number;
    unit_price: number;
    gst_rate: ConfiguredGstRate;
    hsn_sac: string | null;
    hsn_verified: boolean;
    taxable_value: number;
    gst_amount: number;
    net_total: number;
  }>;
}

const TAX_SNAPSHOT_MARKER = 'TAX_SNAPSHOT_V2:';

export function buildTaxSnapshotFromSummary(
  summary: InclusiveCartTaxSummary
): StoredOrderTaxSnapshot {
  return {
    tax_mode: TAX_MODE_INCLUSIVE_V2,
    shipping_fee: summary.shippingFee,
    gross_inclusive_subtotal: summary.grossInclusiveSubtotal,
    discount_amount: summary.discountAmount,
    taxable_value: summary.taxableSubtotal,
    gst_amount: summary.gstAmount,
    cgst_amount: summary.cgstAmount,
    sgst_amount: summary.sgstAmount,
    igst_amount: summary.igstAmount,
    final_total: summary.finalTotal,
    is_intrastate: summary.isIntrastate,
    supplier_state_code: summary.supplierStateCode,
    lines: summary.lines.map((l) => ({
      product_id: l.productId,
      product_name: l.productName,
      qty: l.quantity,
      unit_price: l.unitPrice,
      gst_rate: l.gstRate,
      hsn_sac: l.hsnSacVerified ? l.hsnSacCode : null,
      hsn_verified: l.hsnSacVerified,
      taxable_value: l.taxableValue,
      gst_amount: l.gstAmount,
      net_total: l.netInclusiveTotal,
    })),
  };
}

export function serializeTaxSnapshotNote(snapshot: StoredOrderTaxSnapshot): string {
  return `${TAX_SNAPSHOT_MARKER} ${JSON.stringify(snapshot)}`;
}

export function parseTaxSnapshotNote(
  notes?: string | null
): StoredOrderTaxSnapshot | null {
  if (!notes) return null;
  const idx = notes.indexOf(TAX_SNAPSHOT_MARKER);
  if (idx === -1) return null;
  const after = notes.slice(idx + TAX_SNAPSHOT_MARKER.length).trim();
  // Extract balanced JSON object starting at first '{'
  const start = after.indexOf('{');
  if (start === -1) return null;
  let depth = 0;
  let inStr = false;
  let escaped = false;
  let end = -1;
  for (let i = start; i < after.length; i++) {
    const ch = after[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && inStr) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inStr = !inStr;
      continue;
    }
    if (!inStr) {
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
  }
  if (end === -1) return null;
  try {
    const parsed = JSON.parse(after.slice(start, end + 1));
    if (parsed && parsed.tax_mode === TAX_MODE_INCLUSIVE_V2) {
      return parsed as StoredOrderTaxSnapshot;
    }
    return null;
  } catch {
    return null;
  }
}

export function stripTaxSnapshotFromNotes(notes?: string | null): string {
  if (!notes) return '';
  const idx = notes.indexOf(TAX_SNAPSHOT_MARKER);
  if (idx === -1) return notes;
  const before = notes.slice(0, idx).replace(/\|\s*$/, '').trim();
  return before;
}
