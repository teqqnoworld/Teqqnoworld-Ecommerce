import type { Product, ProductColor } from '../types/index.ts';
import { calculateProductPrice, formatCurrencyINR } from '../data/pricingRules.ts';
import {
  calculateInclusiveCartTaxBreakdown,
  getProductGstRate,
  type InclusiveCartTaxSummary,
} from '../data/taxConfig.ts';
import { getBulkProductThumbnail, getShortBulkProductLabel } from './bulkQuoteHelpers.ts';
import { getWhatsAppLink } from '../config/business.ts';

export interface GiftBoxOption {
  id: string;
  name: string;
  price: number;
  description: string;
  badge: string;
  color: string;
}

export interface BundleItemSelection {
  product: Product;
  color: ProductColor;
  size?: string;
}

export interface BundleLineBreakdown {
  productId: string;
  shortLabel: string;
  packLabel: string;
  unitRatePerKit: number;
  gstRatePercent: number;
  thumbnailSrc: string;
}

export interface BundleNextTierNudge {
  deltaKits: number;
  targetKits: number;
  newKitPrice: number;
  savingsPerKit: number;
  totalExtraSavings: number;
}

export interface CorporateBundleQuote {
  items: BundleLineBreakdown[];
  boxPrice: number;
  individualItemsTotal: number;
  bundleDiscountPercent: number;
  discountedKitPrice: number;
  savingsPerKit: number;
  totalBundleSavings: number;
  taxableSubtotal: number;
  gstAmount: number;
  slabSummary: InclusiveCartTaxSummary['slabSummary'];
  shipping: number;
  /** Always equals discountedKitPrice * kitQuantity (GST-inclusive), matching CartItem.totalPrice */
  grandTotal: number;
  nextTierNudge: BundleNextTierNudge | null;
}

export const CORPORATE_KIT_MIN_QTY = 25;
export const CORPORATE_KIT_PRESETS = [25, 50, 100, 250, 500] as const;

/**
 * Stable product IDs eligible to fit inside a corporate rigid gift box.
 * Never index into PRODUCTS by array position — keeps 5ft umbrellas, 6ft standees,
 * canopies, and exhibition promo tables out of executive gift hampers.
 */
export const BUNDLE_ELIGIBLE_PRODUCT_IDS = [
  'prod-plain-polo',
  'prod-polo-01',
  'prod-joab-coolmax',
  'prod-ceramic-mug',
  'prod-cotton-flexi-caps',
  'prod-visiting-card-300gsm',
] as const;

export const GIFT_BOX_OPTIONS: GiftBoxOption[] = [
  {
    id: 'box-matte-black',
    name: 'Executive Matte Black Rigid Box',
    price: 180,
    description:
      '1200 GSM hardboard with soft-touch matte lamination, magnetic flip lid, and custom die-cut EVA foam inlay.',
    badge: 'Most Popular',
    color: '#1A1A1E',
  },
  {
    id: 'box-eco-kraft',
    name: 'Eco-Friendly Kraft Natural Box',
    price: 120,
    description:
      '100% recycled biodegradable kraft board with full-color printed brand belly band and partition insert.',
    badge: 'Eco Choice',
    color: '#A98761',
  },
  {
    id: 'box-luxury-gold',
    name: 'Luxury Velvet Rigid Box with Gold Foil',
    price: 250,
    description:
      'Textured book-style rigid box with gold foil company logo stamping and satin ribbon pull tab.',
    badge: 'VIP Suite',
    color: '#2A1B3D',
  },
];

const VISITING_CARDS_PER_KIT = 100;

/**
 * Resolves only gift-box-compatible catalog products in deterministic display order.
 */
export function getBundleEligibleProducts(allProducts: Product[]): Product[] {
  const byId = new Map(allProducts.map((p) => [p.id, p]));
  return BUNDLE_ELIGIBLE_PRODUCT_IDS.map((id) => byId.get(id)).filter(
    (p): p is Product => Boolean(p)
  );
}

/**
 * Default executive onboarding hamper: Plain 230 GSM Polo + Ceramic Mug + Cotton Flexi Cap.
 */
export function getDefaultBundleSelections(eligibleProducts: Product[]): BundleItemSelection[] {
  const defaultIds = ['prod-plain-polo', 'prod-ceramic-mug', 'prod-cotton-flexi-caps'];
  const byId = new Map(eligibleProducts.map((p) => [p.id, p]));
  const picked = defaultIds
    .map((id) => byId.get(id))
    .filter((p): p is Product => Boolean(p));

  const fallback = picked.length >= 2 ? picked : eligibleProducts.slice(0, 3);
  return fallback.map((product) => ({
    product,
    color: product.colors[0],
    size: product.sizes
      ? product.sizes.find((s) => s === 'L' || s.startsWith('L ')) || product.sizes[0]
      : undefined,
  }));
}

/**
 * Clamps corporate kit quantity to valid MOQ (>= 25 kits).
 */
export function clampBundleKitQuantity(requestedQty: number): number {
  if (!Number.isFinite(requestedQty) || requestedQty < CORPORATE_KIT_MIN_QTY) {
    return CORPORATE_KIT_MIN_QTY;
  }
  return Math.min(5000, Math.round(requestedQty));
}

/**
 * Calculates canonical per-kit unit rate using pricingRules.ts.
 * For 300 GSM Visiting Cards, each kit includes 1 Pack of 100 Cards (priced at total cards = kitQty × 100).
 */
export function calculateBundleItemUnitRate(
  product: Product,
  kitQuantity: number
): { unitRatePerKit: number; packLabel: string } {
  const safeKits = clampBundleKitQuantity(kitQuantity);
  const isVisitingCard =
    product.id === 'prod-visiting-card-300gsm' || product.productType === 'visiting-card';

  if (isVisitingCard) {
    const totalCards = safeKits * VISITING_CARDS_PER_KIT;
    const calc = calculateProductPrice(product.id, totalCards);
    const packRate = Math.round(calc.unitPrice * VISITING_CARDS_PER_KIT);
    return {
      unitRatePerKit: packRate,
      packLabel: `${VISITING_CARDS_PER_KIT}-card pack`,
    };
  }

  const calc = calculateProductPrice(product.id, safeKits);
  return {
    unitRatePerKit: Math.round(calc.unitPrice),
    packLabel: '1 pc',
  };
}

function computeKitUnitTotalAtQty(
  selectedItems: BundleItemSelection[],
  boxPrice: number,
  kitQuantity: number,
  bundleDiscountPercent: number
): { individualItemsTotal: number; discountedKitPrice: number } {
  const itemsSum = selectedItems.reduce(
    (sum, item) => sum + calculateBundleItemUnitRate(item.product, kitQuantity).unitRatePerKit,
    0
  );
  const individualItemsTotal = itemsSum + boxPrice;
  const discountedKitPrice = Math.round(
    individualItemsTotal * (1 - bundleDiscountPercent / 100)
  );
  return { individualItemsTotal, discountedKitPrice };
}

/**
 * Single-source-of-truth financial calculation for Corporate Gift Bundles.
 * Guarantees grandTotal === discountedKitPrice * kitQuantity (GST-inclusive),
 * fixing the Cart subtotal mismatch.
 */
export function computeCorporateBundleQuote(params: {
  selectedItems: BundleItemSelection[];
  selectedBox: GiftBoxOption;
  kitQuantity: number;
  bundleDiscountPercent?: number;
}): CorporateBundleQuote {
  const {
    selectedItems,
    selectedBox,
    bundleDiscountPercent = 10,
  } = params;
  const safeKits = clampBundleKitQuantity(params.kitQuantity);

  const items: BundleLineBreakdown[] = selectedItems.map((item) => {
    const { unitRatePerKit, packLabel } = calculateBundleItemUnitRate(item.product, safeKits);
    return {
      productId: item.product.id,
      shortLabel: getShortBulkProductLabel(item.product),
      packLabel,
      unitRatePerKit,
      gstRatePercent: getProductGstRate(item.product.id, item.product.slug),
      thumbnailSrc: getBulkProductThumbnail(item.product),
    };
  });

  const lineInputs = items.map((line, idx) => ({
    productId: line.productId,
    productSlug: selectedItems[idx].product.slug,
    productName: line.shortLabel,
    quantity: safeKits,
    unitPrice: line.unitRatePerKit,
  }));

  if (selectedBox.price > 0) {
    lineInputs.push({
      productId: 'bundle-packaging-box',
      productSlug: 'bundle-packaging-box',
      productName: selectedBox.name,
      quantity: safeKits,
      unitPrice: selectedBox.price,
    });
  }

  const { individualItemsTotal, discountedKitPrice } = computeKitUnitTotalAtQty(
    selectedItems,
    selectedBox.price,
    safeKits,
    bundleDiscountPercent
  );

  const grossBeforeBundleDiscount = individualItemsTotal * safeKits;
  const targetInclusiveGrandTotal = discountedKitPrice * safeKits;
  const totalBundleSavings = Math.max(0, grossBeforeBundleDiscount - targetInclusiveGrandTotal);

  const taxSummary = calculateInclusiveCartTaxBreakdown(lineInputs, {
    discountAmount: totalBundleSavings,
    isIntrastate: false,
  });

  // Check if moving to the next higher preset kit quantity drops per-kit pricing
  let nextTierNudge: BundleNextTierNudge | null = null;
  for (const presetQty of CORPORATE_KIT_PRESETS) {
    if (presetQty <= safeKits) continue;
    const nextEval = computeKitUnitTotalAtQty(
      selectedItems,
      selectedBox.price,
      presetQty,
      bundleDiscountPercent
    );
    const diffPerKit = discountedKitPrice - nextEval.discountedKitPrice;
    if (diffPerKit > 0) {
      nextTierNudge = {
        deltaKits: presetQty - safeKits,
        targetKits: presetQty,
        newKitPrice: nextEval.discountedKitPrice,
        savingsPerKit: diffPerKit,
        totalExtraSavings: diffPerKit * presetQty,
      };
      break;
    }
  }

  return {
    items,
    boxPrice: selectedBox.price,
    individualItemsTotal,
    bundleDiscountPercent,
    discountedKitPrice,
    savingsPerKit: Math.max(0, individualItemsTotal - discountedKitPrice),
    totalBundleSavings,
    taxableSubtotal: taxSummary.taxableSubtotal,
    gstAmount: taxSummary.gstAmount,
    slabSummary: taxSummary.slabSummary,
    shipping: 0,
    grandTotal: taxSummary.finalTotal,
    nextTierNudge,
  };
}

/**
 * Formats a clean, authentic WhatsApp hamper quote URL without fake default company placeholders.
 */
export function buildBundleWhatsAppUrl(params: {
  selectedItems: BundleItemSelection[];
  selectedBox: GiftBoxOption;
  kitQuantity: number;
  quote: CorporateBundleQuote;
  companyName?: string;
  notes?: string;
}): string {
  const safeKits = clampBundleKitQuantity(params.kitQuantity);
  const cleanCompany = (params.companyName || '').trim();
  const cleanNotes = (params.notes || '').trim();

  const itemLines = params.selectedItems.map((item, idx) => {
    const breakdown = params.quote.items[idx];
    const label = breakdown?.shortLabel || getShortBulkProductLabel(item.product);
    const packSuffix =
      breakdown && breakdown.packLabel !== '1 pc' ? ` (${breakdown.packLabel})` : '';
    const variantSuffix = item.size
      ? ` — ${item.color.name}, Size ${item.size}`
      : ` — ${item.color.name}`;
    return `• ${label}${packSuffix}${variantSuffix}`;
  });

  const slabText = params.quote.slabSummary.map((s) => `${s.gstRate}%`).join(' / ') || '5% / 18%';
  const lines: string[] = [
    'Hi TeqqnoWorld Corporate Desk, I configured a Custom Corporate Gift Bundle on teqqnoworld.com:',
    '',
    `Gift Box: ${params.selectedBox.name}`,
    `Kit Quantity: ${safeKits} Kits`,
    'Items Inside Each Kit:',
    ...itemLines,
    '',
    `Bundle Rate: ${formatCurrencyINR(params.quote.discountedKitPrice)} / kit (${params.quote.bundleDiscountPercent}% Bundle Discount applied)`,
    `Grand Total: ${formatCurrencyINR(params.quote.grandTotal)} (Incl. ${slabText} GST · FREE Pan-India Delivery)`,
  ];

  if (cleanCompany) lines.push(`Company: ${cleanCompany}`);
  if (cleanNotes) lines.push(`Notes: ${cleanNotes}`);
  lines.push('');
  lines.push('Please share our GST Proforma Invoice, physical swatch options, and digital proof.');

  return getWhatsAppLink(lines.join('\n'));
}
