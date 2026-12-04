import type { Product, ProductCategory, PrintMethod } from '../types/index.ts';
import { getProductGstRate } from '../data/taxConfig.ts';
import { smartSearchProducts } from './smartProductSearch.ts';

export type CatalogQuickPreset =
  | 'all'
  | 'sample-friendly'
  | 'under-500-bulk'
  | 'high-savings'
  | 'event-display';

export type CatalogSortOption =
  | 'featured'
  | 'price-low'
  | 'price-high'
  | 'bulk-savings'
  | 'rating'
  | 'moq';

export type CatalogPriceRange = 'all' | 'under-200' | '200-500' | '500-1000' | '1000-plus';
export type CatalogMoqRange = 'all' | '1-2' | '3-10' | '11-50' | '50-plus';
export type CatalogDispatchFilter = 'all' | 'fast-24' | 'standard';

export interface ProductPricingClarity {
  startingPrice: number;
  bulkLowestPrice: number;
  bulkMinQty: number;
  maxBulkDiscountPercent: number;
  hasBulkDiscount: boolean;
  unitLabel: 'card' | 'unit' | 'pc';
  pluralUnitLabel: 'cards' | 'units' | 'pcs';
  moqText: string;
  gstRate: 5 | 18;
}

export interface CatalogFilterCriteria {
  selectedCategory: ProductCategory;
  quickPreset: CatalogQuickPreset;
  selectedPrintMethod: string;
  selectedPriceRange: CatalogPriceRange;
  selectedMoqRange: CatalogMoqRange;
  selectedDispatch: CatalogDispatchFilter;
  onlyWishlisted: boolean;
  wishlistIds: string[];
  searchTerm: string;
  sortBy: CatalogSortOption;
}

export interface QuickPresetCounts {
  all: number;
  'sample-friendly': number;
  'under-500-bulk': number;
  'high-savings': number;
  'event-display': number;
}

export function getProductUnitLabels(product: Product): {
  unitLabel: 'card' | 'unit' | 'pc';
  pluralUnitLabel: 'cards' | 'units' | 'pcs';
} {
  if (product.id === 'prod-visiting-card-300gsm' || product.productType === 'visiting-card') {
    return { unitLabel: 'card', pluralUnitLabel: 'cards' };
  }
  if (
    product.productType === 'canopy' ||
    product.productType === 'standee' ||
    product.productType === 'display' ||
    product.productType === 'umbrella'
  ) {
    return { unitLabel: 'unit', pluralUnitLabel: 'units' };
  }
  return { unitLabel: 'pc', pluralUnitLabel: 'pcs' };
}

/**
 * Computes transparent B2B dual-clarity pricing (MOQ starting price + lowest bulk tier + GST rate)
 * so catalog cards match Product Detail Pages without price-shock.
 */
export function getProductPricingClarity(product: Product): ProductPricingClarity {
  const { unitLabel, pluralUnitLabel } = getProductUnitLabels(product);
  const tiers = Array.isArray(product.tieredPricing) ? product.tieredPricing : [];
  const startingPrice =
    tiers.length > 0 && Number.isFinite(tiers[0].price) && tiers[0].price > 0
      ? tiers[0].price
      : product.basePrice;

  const lowestTier = tiers.length > 0 ? tiers[tiers.length - 1] : null;
  const bulkLowestPrice =
    lowestTier && Number.isFinite(lowestTier.price) && lowestTier.price > 0
      ? lowestTier.price
      : startingPrice;
  const bulkMinQty = lowestTier ? lowestTier.minQty : product.moq;

  const computedDiscount =
    startingPrice > 0 && bulkLowestPrice < startingPrice
      ? Math.round(((startingPrice - bulkLowestPrice) / startingPrice) * 100)
      : 0;
  const maxBulkDiscountPercent =
    lowestTier && typeof lowestTier.savingsPercent === 'number' && lowestTier.savingsPercent > 0
      ? lowestTier.savingsPercent
      : computedDiscount;

  const moqCount = Math.max(1, product.moq || 1);
  const moqText = `${moqCount} ${moqCount === 1 ? unitLabel : pluralUnitLabel}`;

  return {
    startingPrice,
    bulkLowestPrice,
    bulkMinQty,
    maxBulkDiscountPercent,
    hasBulkDiscount: bulkLowestPrice < startingPrice && maxBulkDiscountPercent > 0,
    unitLabel,
    pluralUnitLabel,
    moqText,
    gstRate: getProductGstRate(product.id, product.slug),
  };
}

export function matchesCatalogCategory(product: Product, selectedCategory: ProductCategory): boolean {
  if (selectedCategory === 'all') return true;
  if (selectedCategory === 'caps' || selectedCategory === 'custom-caps') {
    return product.productType === 'cap' || product.name.toLowerCase().includes('cap');
  }
  if (selectedCategory === 'apparel' || selectedCategory === 'custom-tshirt-printing') {
    if (product.category !== 'apparel') return false;
    if (selectedCategory === 'custom-tshirt-printing' && product.productType === 'cap') return false;
    return true;
  }
  if (
    selectedCategory === 'corporate-gifting' ||
    selectedCategory === 'kits' ||
    selectedCategory === 'drinkware'
  ) {
    return product.category === 'kits' || product.category === 'drinkware';
  }
  if (selectedCategory === 'signage' || selectedCategory === 'promotional-items') {
    return product.category === 'signage';
  }
  if (selectedCategory === 'stationery' || selectedCategory === 'printing-items') {
    return product.category === 'stationery';
  }
  return product.category === selectedCategory;
}

export function matchesQuickPreset(product: Product, preset: CatalogQuickPreset): boolean {
  if (preset === 'all') return true;
  const pricing = getProductPricingClarity(product);
  if (preset === 'sample-friendly') {
    return product.moq <= 2;
  }
  if (preset === 'under-500-bulk') {
    return pricing.bulkLowestPrice <= 500;
  }
  if (preset === 'high-savings') {
    return pricing.maxBulkDiscountPercent >= 30;
  }
  if (preset === 'event-display') {
    return product.category === 'signage';
  }
  return true;
}

export function getQuickPresetCounts(
  products: Product[],
  selectedCategory: ProductCategory
): QuickPresetCounts {
  const scoped = products.filter((p) => matchesCatalogCategory(p, selectedCategory));
  return {
    all: scoped.length,
    'sample-friendly': scoped.filter((p) => matchesQuickPreset(p, 'sample-friendly')).length,
    'under-500-bulk': scoped.filter((p) => matchesQuickPreset(p, 'under-500-bulk')).length,
    'high-savings': scoped.filter((p) => matchesQuickPreset(p, 'high-savings')).length,
    'event-display': scoped.filter((p) => matchesQuickPreset(p, 'event-display')).length,
  };
}

export function resolveCatalogSearchSuggestion(
  products: Product[],
  searchTerm: string
): string | null {
  const trimmed = searchTerm.trim();
  if (!trimmed) return null;
  const outcome = smartSearchProducts(products, trimmed);
  return outcome.usedFallbackMatch ? outcome.didYouMean : null;
}

export function filterAndSortCatalogProducts(
  products: Product[],
  criteria: CatalogFilterCriteria,
  getRatingMeta?: (productId: string) => { rating: number; reviewCount: number }
): Product[] {
  const trimmedQuery = criteria.searchTerm.trim();

  // When a search term is present, use our typo-tolerant + Indian B2B synonym search engine first
  let workingList: Product[] = products;
  if (trimmedQuery.length > 0) {
    workingList = smartSearchProducts(products, trimmedQuery).hits.map((hit) => hit.product);
  }

  const filtered = workingList.filter((p) => {
    if (!matchesCatalogCategory(p, criteria.selectedCategory)) return false;
    if (!matchesQuickPreset(p, criteria.quickPreset)) return false;

    if (
      criteria.selectedPrintMethod !== 'all' &&
      !p.printMethods.includes(criteria.selectedPrintMethod as PrintMethod)
    ) {
      return false;
    }

    if (criteria.selectedPriceRange === 'under-200' && p.basePrice >= 200) return false;
    if (
      criteria.selectedPriceRange === '200-500' &&
      (p.basePrice < 200 || p.basePrice > 500)
    ) {
      return false;
    }
    if (
      criteria.selectedPriceRange === '500-1000' &&
      (p.basePrice < 500 || p.basePrice > 1000)
    ) {
      return false;
    }
    if (criteria.selectedPriceRange === '1000-plus' && p.basePrice <= 1000) return false;

    if (criteria.selectedMoqRange === '1-2' && p.moq > 2) return false;
    if (criteria.selectedMoqRange === '3-10' && (p.moq < 3 || p.moq > 10)) return false;
    if (criteria.selectedMoqRange === '11-50' && (p.moq < 11 || p.moq > 50)) return false;
    if (criteria.selectedMoqRange === '50-plus' && p.moq < 50) return false;

    if (criteria.selectedDispatch === 'fast-24' && !p.dispatchTime.includes('24')) return false;
    if (criteria.selectedDispatch === 'standard' && p.dispatchTime.includes('24')) return false;

    if (criteria.onlyWishlisted && !criteria.wishlistIds.includes(p.id)) return false;

    return true;
  });

  if (criteria.sortBy === 'featured') {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    if (criteria.sortBy === 'price-low') {
      return getProductPricingClarity(a).startingPrice - getProductPricingClarity(b).startingPrice;
    }
    if (criteria.sortBy === 'price-high') {
      return getProductPricingClarity(b).startingPrice - getProductPricingClarity(a).startingPrice;
    }
    if (criteria.sortBy === 'bulk-savings') {
      const sa = getProductPricingClarity(a).maxBulkDiscountPercent;
      const sb = getProductPricingClarity(b).maxBulkDiscountPercent;
      if (sb !== sa) return sb - sa;
      return a.basePrice - b.basePrice;
    }
    if (criteria.sortBy === 'rating' && getRatingMeta) {
      const ra = getRatingMeta(a.id);
      const rb = getRatingMeta(b.id);
      if (rb.rating !== ra.rating) return rb.rating - ra.rating;
      return rb.reviewCount - ra.reviewCount;
    }
    if (criteria.sortBy === 'moq') {
      if (a.moq !== b.moq) return a.moq - b.moq;
      return a.basePrice - b.basePrice;
    }
    return 0;
  });
}
