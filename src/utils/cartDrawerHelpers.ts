import type { CartItem, Product } from '../types/index.ts';
import { calculateProductPrice } from '../data/pricingRules.ts';
import { getProductH1 } from '../config/seoRoutes.ts';
import { getProductPricingClarity } from './catalogFilterEngine.ts';
import { getCapImages } from '../data/capImages.ts';

export interface CartItemBulkNudge {
  deltaToAdd: number;
  targetQty: number;
  newUnitPrice: number;
  savingsPerUnit: number;
  totalSavingsAtTarget: number;
  unitLabel: string;
  actionLabel: string;
  savingsBadge: string;
}

export interface EmptyCartBestsellerCard {
  product: Product;
  displayTitle: string;
  thumbnailSrc: string;
  startingPrice: number;
  unitLabel: string;
  moqText: string;
  maxBulkDiscountPercent: number;
}

const FALLBACK_THUMBNAIL_BY_PRODUCT_ID: Record<string, string> = {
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

const EMPTY_CART_FEATURED_IDS = [
  'prod-polo-01',
  'prod-ceramic-mug',
  'prod-visiting-card-300gsm',
  'prod-rollup-standee',
];

/**
 * Resolves a guaranteed real product thumbnail for any CartItem (including Polos, Caps,
 * Canopies, Standees, Mugs, Umbrellas, Promo Tables, and custom Visiting Cards).
 */
export function getCartItemThumbnail(item: CartItem): string {
  const { product, color, size, visitingCardDesign } = item;

  if (product.productType === 'visiting-card' || product.id === 'prod-visiting-card-300gsm') {
    return visitingCardDesign?.frontDataUrl || FALLBACK_THUMBNAIL_BY_PRODUCT_ID['prod-visiting-card-300gsm'];
  }

  if (product.productType === 'canopy' || product.id === 'prod-canopy-kiosk') {
    return size === '8 × 8 ft'
      ? '/assets/aistudio/7_7_ft_Blue_Canopy_Booth_Infographic_3ac991cf.webp'
      : FALLBACK_THUMBNAIL_BY_PRODUCT_ID['prod-canopy-kiosk'];
  }

  if (product.productType === 'cap' || product.id === 'prod-cotton-flexi-caps') {
    if (color?.imageFront) return color.imageFront;
    if (color?.name) {
      const capImgs = getCapImages(color.name, color.hex || color.garmentHex);
      if (capImgs?.front) return capImgs.front;
    }
    return FALLBACK_THUMBNAIL_BY_PRODUCT_ID['prod-cotton-flexi-caps'];
  }

  if (color?.imageFront) {
    return color.imageFront;
  }

  const matchedColor = product.colors?.find(
    (c) => c.name.toLowerCase() === (color?.name || '').toLowerCase() && c.imageFront
  );
  if (matchedColor?.imageFront) {
    return matchedColor.imageFront;
  }

  if (product.colors?.[0]?.imageFront) {
    return product.colors[0].imageFront;
  }

  return FALLBACK_THUMBNAIL_BY_PRODUCT_ID[product.id] || '/assets/products/prod_tipping_polo.webp';
}

/**
 * Computes a 1-click next bulk slab upgrade nudge for an item inside the Cart Drawer.
 * Returns null if already on the highest online slab or if no lower unit price exists.
 */
export function getCartItemNextTierNudge(item: CartItem): CartItemBulkNudge | null {
  if (
    !item?.product?.id ||
    !Number.isFinite(item.quantity) ||
    item.quantity <= 0 ||
    item.product.productType === 'kit' ||
    item.product.id.startsWith('bundle-kit-')
  ) {
    return null;
  }

  const pricing = calculateProductPrice(item.product.id, item.quantity, item.size);
  const next = pricing.nextTierUpsell;
  if (!next || next.diff <= 0 || next.minQty > pricing.maxQty) {
    return null;
  }

  const currentUnit = pricing.unitPrice;
  const savingsPerUnit = Math.round((currentUnit - next.price) * 100) / 100;
  if (savingsPerUnit <= 0) {
    return null;
  }

  const totalSavingsAtTarget = Math.round(savingsPerUnit * next.minQty);
  if (totalSavingsAtTarget <= 0) {
    return null;
  }

  const unitLabel = pricing.unitLabel || 'pc';
  const deltaUnit = next.diff === 1 ? unitLabel : unitLabel === 'unit' ? 'units' : `${unitLabel}s`;
  const priceStr = `₹${next.price.toLocaleString('en-IN')}`;

  return {
    deltaToAdd: next.diff,
    targetQty: next.minQty,
    newUnitPrice: next.price,
    savingsPerUnit,
    totalSavingsAtTarget,
    unitLabel,
    actionLabel: `+${next.diff} ${deltaUnit} → ${priceStr}/${unitLabel}`,
    savingsBadge: `Save ₹${totalSavingsAtTarget.toLocaleString('en-IN')}`,
  };
}

/**
 * Builds a structured B2B WhatsApp Proforma / PO Quote message directly from the live Cart Drawer.
 */
export function buildCartWhatsAppQuoteMessage(params: {
  items: CartItem[];
  totalPayable: number;
  couponCode?: string | null;
  couponDiscount?: number;
  deliveryPincode?: string | null;
  deliveryCity?: string | null;
}): string {
  const { items, totalPayable, couponCode, couponDiscount = 0, deliveryPincode, deliveryCity } = params;
  if (!items || items.length === 0) {
    return 'Hi TeqqnoWorld, I want a bulk corporate quote for custom printed merchandise.';
  }

  const lines = items.map((item, idx) => {
    const cleanTitle = getProductH1(item.product.id, item.product.name);
    const lineTotal =
      item.totalPrice !== undefined ? item.totalPrice : item.unitPrice * item.quantity;
    const variantParts: string[] = [];
    if (item.color?.name) variantParts.push(item.color.name);
    if (item.size) variantParts.push(item.size);
    const variantText = variantParts.length > 0 ? ` (${variantParts.join(', ')})` : '';
    const unitLabel =
      item.product.productType === 'visiting-card' || item.product.id === 'prod-visiting-card-300gsm'
        ? 'card'
        : 'pc';
    return `${idx + 1}. ${cleanTitle}${variantText} — Qty: ${item.quantity} × ₹${item.unitPrice.toLocaleString('en-IN')}/${unitLabel} = ₹${lineTotal.toLocaleString('en-IN')}`;
  });

  const parts: string[] = [
    'Hi TeqqnoWorld, please share a GST Proforma Invoice / PO Quote for my cart:',
    '',
    ...lines,
    '',
  ];

  if (couponCode && couponDiscount > 0) {
    parts.push(`Coupon Applied: ${couponCode} (-₹${couponDiscount.toLocaleString('en-IN')})`);
  }

  parts.push(`Total Payable (Incl. GST & FREE Delivery): ₹${totalPayable.toLocaleString('en-IN')}`);

  if (deliveryPincode) {
    const loc = deliveryCity ? `${deliveryCity} (${deliveryPincode})` : deliveryPincode;
    parts.push(`Delivery Location: ${loc}`);
  }

  parts.push('Please share digital proof timeline & bulk confirmation details.');
  return parts.join('\n');
}

/**
 * Returns the top 4 ready-to-print bestsellers for empty Cart Drawer quick discovery.
 */
export function getEmptyCartBestsellers(products: Product[]): EmptyCartBestsellerCard[] {
  const results: EmptyCartBestsellerCard[] = [];
  for (const id of EMPTY_CART_FEATURED_IDS) {
    const product = products.find((p) => p.id === id);
    if (!product) continue;
    const pricing = getProductPricingClarity(product);
    results.push({
      product,
      displayTitle: getProductH1(product.id, product.name),
      thumbnailSrc:
        FALLBACK_THUMBNAIL_BY_PRODUCT_ID[product.id] ||
        product.colors?.[0]?.imageFront ||
        '/assets/products/prod_tipping_polo.webp',
      startingPrice: pricing.startingPrice,
      unitLabel: pricing.unitLabel,
      moqText: pricing.moqText,
      maxBulkDiscountPercent: pricing.maxBulkDiscountPercent,
    });
  }
  return results;
}
