import type { Product } from '../types/index.ts';
import type { ProductRow } from '../lib/supabase.ts';
import type { AdminSection } from '../components/admin/adminUtils.ts';
import { getBulkProductThumbnail } from './bulkQuoteHelpers.ts';
import { getProductPricingClarity } from './catalogFilterEngine.ts';
import { getProductH1 } from '../config/seoRoutes.ts';
import { formatCurrencyINR } from '../data/pricingRules.ts';

export interface AdminCatalogCardData {
  id: string;
  name: string;
  category: string;
  startingPrice: number;
  unitLabel: string;
  bulkLowestPrice: number;
  hasBulkDiscount: boolean;
  maxBulkDiscountPercent: number;
  moqText: string;
  gstRate: number;
  image: string;
  colorsCount: number;
  printMethods: string[];
  description: string;
}

/**
 * Formats badge counters cleanly for mobile & desktop admin tabs/bells (caps at 99+).
 */
export function formatAdminBadgeCount(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '0';
  return count > 99 ? '99+' : String(Math.floor(count));
}

/**
 * Resolves a catalog product + optional DB override into accurate Admin Products & Pricing card metadata:
 * real WebP thumbnail, honest unit label (pc/unit/100 cards), bulk floor savings %, and GST slab.
 */
export function resolveAdminCatalogProductRow(
  product: Product,
  dbMatch?: ProductRow
): AdminCatalogCardData {
  const pricing = getProductPricingClarity(product);
  const resolvedThumb =
    getBulkProductThumbnail(product) ||
    product.colors[0]?.imageFront ||
    dbMatch?.image_url ||
    '';

  return {
    id: product.id,
    name: dbMatch?.name || getProductH1(product.id, product.name),
    category: product.category,
    startingPrice:
      typeof dbMatch?.base_price === 'number' && dbMatch.base_price > 0
        ? dbMatch.base_price
        : pricing.startingPrice,
    unitLabel: pricing.unitLabel,
    bulkLowestPrice: pricing.bulkLowestPrice,
    hasBulkDiscount: pricing.hasBulkDiscount,
    maxBulkDiscountPercent: pricing.maxBulkDiscountPercent,
    moqText: pricing.moqText,
    gstRate: pricing.gstRate,
    image: resolvedThumb,
    colorsCount: product.colors.length,
    printMethods: product.printMethods,
    description: product.description,
  };
}

/**
 * Formats product options inside Admin's Create Custom Order modal with accurate units & GST rate.
 */
export function formatAdminOrderProductOptionLabel(product: Product): string {
  const pricing = getProductPricingClarity(product);
  return `${product.name} (${formatCurrencyINR(pricing.startingPrice)}/${pricing.unitLabel} · ${pricing.gstRate}% GST)`;
}

/**
 * Returns the complete Mobile Quick Section Strip tabs (including Coupons, which was previously missing on <lg).
 */
export function buildAdminMobileSectionTabs(counts: {
  ordersCount: number;
  readyToShipCount: number;
}): Array<{ id: AdminSection; label: string }> {
  return [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'orders', label: `Orders (${formatAdminBadgeCount(counts.ordersCount)})` },
    { id: 'dispatch', label: `Dispatch (${formatAdminBadgeCount(counts.readyToShipCount)})` },
    { id: 'products', label: 'Products' },
    { id: 'coupons', label: 'Coupons' },
    { id: 'reviews', label: 'Reviews' },
    { id: 'affiliates', label: 'Affiliates' },
    { id: 'customers', label: 'Customers' },
    { id: 'marketing', label: 'Marketing' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'seo-analytics', label: 'SEO Analytics' },
    { id: 'blogs', label: 'Blogs' },
    { id: 'integrations', label: 'Setup' },
    { id: 'security', label: 'Security & 2FA' },
  ];
}
