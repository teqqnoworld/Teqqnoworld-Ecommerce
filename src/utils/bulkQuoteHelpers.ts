import type { Product } from '../types/index.ts';
import {
  calculateProductPrice,
  formatCurrencyINR,
  PRODUCT_PRICING_RULES,
  resolvePricingRuleKey,
} from '../data/pricingRules.ts';
import {
  computeInclusiveTaxSplit,
  getProductGstRate,
  SUPPLIER_STATE_CODE,
} from '../data/taxConfig.ts';
import { getProductH1 } from '../config/seoRoutes.ts';
import { getWhatsAppLink } from '../config/business.ts';

export interface BulkNextSlabNudge {
  deltaToAdd: number;
  targetQty: number;
  newUnitPrice: number;
  savingsPerUnit: number;
  totalSavingsAtTarget: number;
  unitLabel: string;
  actionLabel: string;
  savingsBadge: string;
}

export interface BulkQuoteEstimate {
  ruleKey: string;
  productTitle: string;
  quantity: number;
  moq: number;
  maxOnlineQty: number;
  unitLabel: string;
  baseUnitPrice: number;
  addonPerUnit: number;
  unitPrice: number;
  /** Always equals unitPrice × quantity (GST-inclusive), matching CartItem.totalPrice & Grand Total */
  grossInclusiveTotal: number;
  taxableSubtotal: number;
  gstRatePercent: number;
  gstAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  isIntrastate: boolean;
  shipping: number;
  grandTotal: number;
  activeSlabLabel: string;
  isCustomEnterpriseVolume: boolean;
  savingsPerUnit: number;
  totalSavings: number;
  nextSlabNudge: BulkNextSlabNudge | null;
}

const BULK_THUMBNAIL_MAP: Record<string, string> = {
  'prod-ceramic-mug': '/assets/aistudio/Blank_White_Ceramic_Mug_b82bfadb.webp',
  'prod-promo-table': '/assets/promo-table/front.webp',
  'prod-branding-umbrella': '/assets/aistudio/Custom_Printed_Branding_Umbrella_Banner_ddb8aff0.webp',
  'prod-canopy-kiosk': '/assets/aistudio/Blue_Canopy_Booth_Dimensions_Infographic_320b507e.webp',
  'prod-rollup-standee': '/assets/aistudio/Premium_Rollup_Standee_Infographic_4941e995.webp',
  'prod-visiting-card-300gsm': '/assets/visiting-card/cover.webp',
  'prod-plain-polo': '/assets/aistudio/Classic_Plain_Polo_Color_Collection_17e25f68.webp',
  'prod-polo-01': '/assets/products/prod_tipping_polo.webp',
  'prod-joab-coolmax': '/assets/aistudio/JOAB_Coolmax_Polo_Shirt_Showcase_0673e0a4.webp',
  'prod-matty-polo': '/assets/aistudio/Premium_Matty_Polo_T-Shirt_Banner_45dae9b5.webp',
  'prod-cotton-flexi-caps': '/assets/aistudio/Cotton_Flexi_Caps_Product_Banner_7057e0bd.webp',
};

const SHORT_BULK_LABELS: Record<string, string> = {
  'prod-ceramic-mug': 'Ceramic Coffee Mug',
  'prod-promo-table': 'Promo Table',
  'prod-branding-umbrella': '5 ft Promo Umbrella',
  'prod-canopy-kiosk': 'Canopy Kiosk Booth',
  'prod-rollup-standee': 'Roll-Up Standee',
  'prod-visiting-card-300gsm': '300 GSM Visiting Cards',
  'prod-plain-polo': 'Plain 230 GSM Polo',
  'prod-polo-01': 'Tipping 230 GSM Polo',
  'prod-joab-coolmax': 'Mars Coolmax Polo',
  'prod-matty-polo': 'Matty 230 GSM Polo',
  'prod-cotton-flexi-caps': 'Cotton Flexi Caps',
};

/**
 * Concise, scannable product title for compact picker grids (prevents "Custom..." truncation on mobile/desktop).
 */
export function getShortBulkProductLabel(product: Product): string {
  return SHORT_BULK_LABELS[product.id] || getProductH1(product.id, product.name);
}

/**
 * Returns a guaranteed real thumbnail image URL for any catalog product in Bulk tools.
 */
export function getBulkProductThumbnail(product: Product, variantSize?: string): string {
  if (product.productType === 'canopy' || product.id === 'prod-canopy-kiosk') {
    if (variantSize && variantSize.includes('8')) {
      return '/assets/aistudio/7_7_ft_Blue_Canopy_Booth_Infographic_3ac991cf.webp';
    }
    return BULK_THUMBNAIL_MAP['prod-canopy-kiosk'];
  }
  if (BULK_THUMBNAIL_MAP[product.id]) {
    return BULK_THUMBNAIL_MAP[product.id];
  }
  if (product.colors?.[0]?.imageFront) {
    return product.colors[0].imageFront;
  }
  return '/assets/products/prod_tipping_polo.webp';
}

/**
 * Returns MOQ-safe, product-specific quick slab quantity presets derived from pricingRules.ts.
 * Ensures every button is >= product MOQ and hits exact discount breakpoints.
 */
export function getQuickSlabPresets(
  productIdOrSlug: string,
  variantSize?: string,
  includeEnterpriseTier = true
): number[] {
  const ruleKey = resolvePricingRuleKey(productIdOrSlug, variantSize);
  const rule = PRODUCT_PRICING_RULES[ruleKey] || PRODUCT_PRICING_RULES['cotton-230-polo'];

  const set = new Set<number>();
  set.add(rule.moq);

  for (const slab of rule.slabs) {
    if (slab.minQty >= rule.moq) {
      set.add(slab.minQty);
    }
  }
  set.add(rule.maxQty);

  if (includeEnterpriseTier) {
    if (ruleKey === 'visiting-card-300gsm') {
      set.add(500);
      set.add(1000);
      set.add(2000);
    } else if (rule.maxQty >= 100) {
      set.add(250);
      set.add(500);
    } else if (rule.maxQty >= 20) {
      set.add(25);
      set.add(50);
    } else {
      set.add(15);
      set.add(25);
    }
  }

  return Array.from(set)
    .filter((q) => q >= rule.moq)
    .sort((a, b) => a - b)
    .slice(0, 7);
}

/**
 * Balanced 5-chip corporate quantity shortcuts covering MOQ, mid-slab, max online slab, and enterprise bulk volume.
 */
export function getCorporateBulkPresets(
  productIdOrSlug: string,
  variantSize?: string
): number[] {
  const ruleKey = resolvePricingRuleKey(productIdOrSlug, variantSize);
  const rule = PRODUCT_PRICING_RULES[ruleKey] || PRODUCT_PRICING_RULES['cotton-230-polo'];

  if (ruleKey === 'visiting-card-300gsm') {
    return [100, 500, 1000, 2000, 3000];
  }
  if (rule.maxQty <= 10) {
    return [rule.moq, 3, 6, 10, 20];
  }
  if (rule.maxQty <= 20) {
    return [rule.moq, 3, 6, 11, 25];
  }
  const midSlab = rule.slabs[Math.floor(rule.slabs.length / 2)]?.minQty ?? 25;
  return Array.from(new Set([rule.moq, midSlab, rule.maxQty, 250, 500]))
    .filter((q) => q >= rule.moq)
    .sort((a, b) => a - b)
    .slice(0, 5);
}

/**
 * Returns slider bounds (min, max, step) tailored to each product so Visiting Cards (100–3000)
 * and Canopies/Tables (1–25) both feel natural and never produce invalid MOQ values.
 */
export function getBulkSliderBounds(
  productIdOrSlug: string,
  variantSize?: string
): { min: number; max: number; step: number; defaultQty: number } {
  const ruleKey = resolvePricingRuleKey(productIdOrSlug, variantSize);
  const rule = PRODUCT_PRICING_RULES[ruleKey] || PRODUCT_PRICING_RULES['cotton-230-polo'];

  if (ruleKey === 'visiting-card-300gsm') {
    return { min: 100, max: 3000, step: 100, defaultQty: 500 };
  }
  if (rule.maxQty <= 10) {
    return { min: rule.moq, max: 25, step: 1, defaultQty: Math.max(rule.moq, 3) };
  }
  if (rule.maxQty <= 20) {
    return { min: rule.moq, max: 50, step: 1, defaultQty: Math.max(rule.moq, 5) };
  }
  return { min: rule.moq, max: 500, step: 1, defaultQty: Math.max(rule.moq, 50) };
}

/**
 * Clamps any requested quantity so switching products never leaves an invalid below-MOQ quantity.
 */
export function clampBulkQuantity(
  productIdOrSlug: string,
  requestedQty: number,
  variantSize?: string
): number {
  const bounds = getBulkSliderBounds(productIdOrSlug, variantSize);
  if (!Number.isFinite(requestedQty) || requestedQty < bounds.min) {
    return bounds.defaultQty;
  }
  return Math.round(requestedQty);
}

/**
 * Single-source-of-truth B2B quotation & GST breakdown calculation.
 * Guarantees grossInclusiveTotal === grandTotal === unitPrice * effectiveQty (fixing the Cart subtotal mismatch).
 */
export function computeBulkQuoteEstimate(params: {
  product: Product;
  quantity: number;
  variantSize?: string;
  stateCode?: string;
  includePolybag?: boolean;
  includeCustomNeckLabel?: boolean;
  includeExpressDispatch?: boolean;
}): BulkQuoteEstimate {
  const {
    product,
    quantity,
    variantSize,
    stateCode = SUPPLIER_STATE_CODE,
    includePolybag = false,
    includeCustomNeckLabel = false,
    includeExpressDispatch = false,
  } = params;

  const effectiveVariant =
    variantSize || (product.productType === 'canopy' ? '4 × 4 ft' : undefined);
  const baseCalc = calculateProductPrice(product.id, quantity, effectiveVariant);
  const effectiveQty = baseCalc.quantity;

  // Add-ons only apply to physical merchandise pieces (not paper visiting cards)
  const isCard = product.productType === 'visiting-card' || product.id === 'prod-visiting-card-300gsm';
  let addonPerUnit = 0;
  if (!isCard && includePolybag) addonPerUnit += 8;
  if (includeCustomNeckLabel && product.category === 'apparel') addonPerUnit += 15;
  if (!isCard && includeExpressDispatch) addonPerUnit += 20;

  const unitPrice = Math.round((baseCalc.unitPrice + addonPerUnit) * 100) / 100;
  const grossInclusiveTotal = Math.round(unitPrice * effectiveQty * 100) / 100;

  const isIntrastate = stateCode === SUPPLIER_STATE_CODE;
  const gstRatePercent = getProductGstRate(product.id, product.slug);
  const split = computeInclusiveTaxSplit(grossInclusiveTotal, gstRatePercent, isIntrastate);

  // Compare against first slab (starting MOQ unit price) for true volume savings
  const firstSlabPrice = baseCalc.slabs[0]?.pricePerUnit ?? product.basePrice;
  const savingsPerUnit = Math.max(0, Math.round((firstSlabPrice - baseCalc.unitPrice) * 100) / 100);
  const totalSavings = Math.round(savingsPerUnit * effectiveQty);

  // Next Bulk Slab Nudge
  let nextSlabNudge: BulkNextSlabNudge | null = null;
  const next = baseCalc.nextTierUpsell;
  if (next && next.diff > 0 && next.savingsPerPiece > 0 && next.minQty <= baseCalc.maxQty) {
    const totalSavingsAtTarget = Math.round(next.savingsPerPiece * next.minQty);
    if (totalSavingsAtTarget > 0) {
      const unitLabel = baseCalc.unitLabel || 'pc';
      const deltaUnit =
        next.diff === 1 ? unitLabel : unitLabel === 'unit' ? 'units' : `${unitLabel}s`;
      nextSlabNudge = {
        deltaToAdd: next.diff,
        targetQty: next.minQty,
        newUnitPrice: next.price,
        savingsPerUnit: next.savingsPerPiece,
        totalSavingsAtTarget,
        unitLabel,
        actionLabel: `+${next.diff} ${deltaUnit} → ${formatCurrencyINR(next.price)}/${unitLabel}`,
        savingsBadge: `Save ₹${totalSavingsAtTarget.toLocaleString('en-IN')}`,
      };
    }
  }

  return {
    ruleKey: baseCalc.ruleKey,
    productTitle: getProductH1(product.id, product.name),
    quantity: effectiveQty,
    moq: baseCalc.moq,
    maxOnlineQty: baseCalc.maxQty,
    unitLabel: baseCalc.unitLabel,
    baseUnitPrice: baseCalc.unitPrice,
    addonPerUnit,
    unitPrice,
    grossInclusiveTotal: split.inclusiveTotal,
    taxableSubtotal: split.taxableValue,
    gstRatePercent,
    gstAmount: split.gstAmount,
    cgst: split.cgst,
    sgst: split.sgst,
    igst: split.igst,
    isIntrastate,
    shipping: 0,
    grandTotal: split.inclusiveTotal,
    activeSlabLabel: baseCalc.activeSlab?.label || `${effectiveQty} ${baseCalc.unitLabel}s`,
    isCustomEnterpriseVolume: quantity > baseCalc.maxQty,
    savingsPerUnit,
    totalSavings,
    nextSlabNudge,
  };
}

/**
 * Formats a clean post-submission WhatsApp handoff URL carrying the Quote Reference ID
 * and live INR estimate so B2B leads move immediately into fast deal closure.
 */
export function buildPostSubmitBulkWhatsAppUrl(params: {
  referenceId?: string;
  productTitle: string;
  quantity: number;
  unitLabel?: string;
  unitPrice: number;
  totalPrice: number;
  gstRatePercent: number;
  customerName?: string;
  companyName?: string;
  notes?: string;
}): string {
  const unit = params.unitLabel || 'pc';
  const lines: string[] = [
    'Hi TeqqnoWorld Corporate Desk, I just submitted a bulk quote request on teqqnoworld.com:',
    '',
  ];

  if (params.referenceId) lines.push(`Reference ID: ${params.referenceId}`);
  lines.push(`Product: ${params.productTitle}`);
  lines.push(`Quantity: ${params.quantity.toLocaleString('en-IN')} ${unit}s`);
  lines.push(`Estimated Rate: ${formatCurrencyINR(params.unitPrice)}/${unit}`);
  lines.push(
    `Estimated Total: ${formatCurrencyINR(params.totalPrice)} (Incl. ${params.gstRatePercent}% GST · FREE Pan-India Delivery)`
  );
  if (params.companyName) lines.push(`Company: ${params.companyName}`);
  if (params.customerName) lines.push(`Contact: ${params.customerName}`);
  if (params.notes?.trim()) lines.push(`Notes: ${params.notes.trim()}`);
  lines.push('');
  lines.push('Please share our GST Proforma Invoice & free 1:1 digital proof timeline.');

  return getWhatsAppLink(lines.join('\n'));
}
