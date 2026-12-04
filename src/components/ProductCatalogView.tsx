import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Filter,
  Sparkles,
  ArrowRight,
  Star,
  SlidersHorizontal,
  Heart,
  ShieldCheck,
  Clock,
  FileText,
  Calculator,
  Layers,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { PRODUCTS } from '../data/mockData';
import { Product, ProductCategory, PrintMethod } from '../types';
import { ProductMockupCanvas } from './ProductMockupCanvas';
import {
  SEO_CATALOG_FAQS,
  SEO_CATALOG_META,
  SEO_CATEGORIES,
  findCategoryBySlugOrAlias,
  getCategoryForProduct,
  getCategoryPath,
  getProductH1,
  getProductPath,
} from '../config/seoRoutes';
import { useReviewSummaries } from '../context/ReviewSummaryContext';
import { ProductRatingBadge } from './reviews/ProductRatingBadge';
import {
  getCategoryBadgeImageAlt,
  getCategoryKeywordEntry,
  getProductCardImageAlt,
  getProductKeywordEntry,
} from '../data/seoKeywordMap';
import { getWhatsAppLink } from '../config/business';
import { WhatsAppIcon } from './WhatsAppIcon';
import {
  filterAndSortCatalogProducts,
  getProductPricingClarity,
  getQuickPresetCounts,
  resolveCatalogSearchSuggestion,
  type CatalogQuickPreset,
  type CatalogSortOption,
} from '../utils/catalogFilterEngine';

const SHOWCASE_BANNER_BY_PRODUCT_ID: Record<string, { src: string; fit: 'cover' | 'contain' }> = {
  'prod-ceramic-mug': {
    src: '/assets/aistudio/ceramic_mug_banner_1672x941_dc952a76.webp',
    fit: 'contain',
  },
  'prod-promo-table': {
    src: '/assets/promo-table/promo-table-banner.webp',
    fit: 'contain',
  },
  'prod-branding-umbrella': {
    src: '/assets/aistudio/Custom_Printed_Branding_Umbrella_Banner_ddb8aff0.webp',
    fit: 'contain',
  },
  'prod-canopy-kiosk': {
    src: '/assets/aistudio/Promotional_Canopy_Kiosk_Feature_Graphic_58ea1c0d.webp',
    fit: 'contain',
  },
  'prod-rollup-standee': {
    src: '/assets/aistudio/Premium_Rollup_Standee_Infographic_4941e995.webp',
    fit: 'contain',
  },
  'prod-visiting-card-300gsm': {
    src: '/assets/aistudio/Premium_300_GSM_Business_Cards__1__cc07b248.webp',
    fit: 'contain',
  },
  'prod-plain-polo': {
    src: '/assets/aistudio/Classic_Plain_Polo_Color_Collection_17e25f68.webp',
    fit: 'cover',
  },
  'prod-polo-01': {
    src: '/assets/products/prod_tipping_polo.webp',
    fit: 'cover',
  },
  'prod-joab-coolmax': {
    src: '/assets/aistudio/JOAB_Coolmax_Polo_Shirt_Showcase_0673e0a4.webp',
    fit: 'cover',
  },
  'prod-matty-polo': {
    src: '/assets/aistudio/Premium_Matty_Polo_T-Shirt_Banner_45dae9b5.webp',
    fit: 'cover',
  },
  'prod-cotton-flexi-caps': {
    src: '/assets/aistudio/Cotton_Flexi_Caps_Product_Banner_7057e0bd.webp',
    fit: 'cover',
  },
};

interface ProductCatalogViewProps {
  initialCategory?: ProductCategory;
  searchQuery?: string;
  onCategoryChange?: (category: ProductCategory) => void;
  onNavigateHome?: () => void;
  onNavigateRoute?: (route: string) => void;
  onSelectProduct: (product: Product) => void;
  onCustomizeProduct: (productId: string) => void;
  onOpenQuoteCalculator?: () => void;
  onOpenDownloadCatalog?: () => void;
  wishlistIds?: string[];
  onToggleWishlist?: (productId: string) => void;
}

export const ProductCatalogView: React.FC<ProductCatalogViewProps> = ({
  initialCategory = 'all',
  searchQuery = '',
  onCategoryChange,
  onNavigateHome,
  onNavigateRoute,
  onSelectProduct,
  onCustomizeProduct,
  onOpenQuoteCalculator,
  onOpenDownloadCatalog,
  wishlistIds = [],
  onToggleWishlist,
}) => {
  const { getProductRatingMeta } = useReviewSummaries();
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>(initialCategory);
  const activeCategorySeo =
    selectedCategory !== 'all' ? findCategoryBySlugOrAlias(selectedCategory) : undefined;
  const activeCategoryKeywordSeo = activeCategorySeo
    ? getCategoryKeywordEntry(activeCategorySeo.slug)
    : undefined;

  const handleCategorySelect = (cat: ProductCategory) => {
    setSelectedCategory(cat);
    onCategoryChange?.(cat);
  };
  const [searchTerm, setSearchTerm] = useState(searchQuery);
  const [quickPreset, setQuickPreset] = useState<CatalogQuickPreset>('all');
  const [selectedPrintMethod, setSelectedPrintMethod] = useState<string>('all');
  const [selectedPriceRange, setSelectedPriceRange] = useState<'all' | 'under-200' | '200-500' | '500-1000' | '1000-plus'>('all');
  const [selectedMoqRange, setSelectedMoqRange] = useState<'all' | '1-2' | '3-10' | '11-50' | '50-plus'>('all');
  const [selectedDispatch, setSelectedDispatch] = useState<'all' | 'fast-24' | 'standard'>('all');
  const [onlyWishlisted, setOnlyWishlisted] = useState(false);
  const [sortBy, setSortBy] = useState<CatalogSortOption>('featured');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [cardViews, setCardViews] = useState<Record<string, 'studio' | 'front' | 'back'>>({});

  // Sync state if category or search query props change dynamically
  useEffect(() => {
    setSelectedCategory(initialCategory);
    setQuickPreset('all');
  }, [initialCategory]);

  useEffect(() => {
    setSearchTerm(searchQuery);
  }, [searchQuery]);

  const presetCounts = useMemo(
    () => getQuickPresetCounts(PRODUCTS, selectedCategory),
    [selectedCategory]
  );

  const searchDidYouMean = useMemo(
    () => resolveCatalogSearchSuggestion(PRODUCTS, searchTerm),
    [searchTerm]
  );

  // Filter & sort products using typo-tolerant + Indian B2B synonym engine
  const filteredProducts = useMemo(() => {
    return filterAndSortCatalogProducts(
      PRODUCTS,
      {
        selectedCategory,
        quickPreset,
        selectedPrintMethod,
        selectedPriceRange,
        selectedMoqRange,
        selectedDispatch,
        onlyWishlisted,
        wishlistIds,
        searchTerm,
        sortBy,
      },
      getProductRatingMeta
    );
  }, [
    selectedCategory,
    quickPreset,
    selectedPrintMethod,
    selectedPriceRange,
    selectedMoqRange,
    selectedDispatch,
    onlyWishlisted,
    wishlistIds,
    searchTerm,
    sortBy,
    getProductRatingMeta,
  ]);

  const savedCatalogCount = PRODUCTS.filter(p => wishlistIds.includes(p.id)).length;

  const activeFiltersCount = (selectedCategory !== 'all' ? 1 : 0) +
    (quickPreset !== 'all' ? 1 : 0) +
    (selectedPrintMethod !== 'all' ? 1 : 0) +
    (selectedPriceRange !== 'all' ? 1 : 0) +
    (selectedMoqRange !== 'all' ? 1 : 0) +
    (selectedDispatch !== 'all' ? 1 : 0) +
    (onlyWishlisted ? 1 : 0) +
    (searchTerm.trim() !== '' ? 1 : 0);

  const resetAllFilters = () => {
    handleCategorySelect('all');
    setQuickPreset('all');
    setSelectedPrintMethod('all');
    setSelectedPriceRange('all');
    setSelectedMoqRange('all');
    setSelectedDispatch('all');
    setOnlyWishlisted(false);
    setSearchTerm('');
  };

  const categories = [
    {
      id: 'all',
      label: 'All Catalog',
      sub: 'Full Collection',
      image: '/assets/categories/cat_joining_kits.webp',
    },
    {
      id: 'corporate-gifting',
      label: 'Corporate Gifting',
      sub: 'Custom Ceramic Mugs',
      image: '/assets/aistudio/Corporate_Gifting_Badge_with_Branded_Essentials_11cc4d80.webp',
    },
    {
      id: 'promotional-items',
      label: 'Promotional Items',
      sub: 'Canopies & Events',
      image: '/assets/aistudio/Promotional_Products_Showcase_Badge_12258b82.webp',
    },
    {
      id: 'custom-tshirt-printing',
      label: 'Custom T-Shirts',
      sub: 'Polos & Apparel',
      image: '/assets/aistudio/Tipping_and_Classic_Polo_Shirt_Showcase_e4ad53f7.webp',
    },
    {
      id: 'printing-items',
      label: 'Visiting Cards',
      sub: '300 GSM Art Paper',
      image: '/assets/aistudio/Professional_Printing_Items_Badge_03c76e87.webp',
    },
    {
      id: 'caps',
      label: 'Custom Caps',
      sub: 'Cotton Caps',
      image: '/assets/aistudio/Custom_Caps_Promotional_Badge_4c597194.webp',
    },
  ];

  const heroShowcaseTiles = [
    {
      productId: 'prod-plain-polo',
      title: '230 GSM Plain Polos',
      tag: '16 Colours',
      price: 'From ₹450',
      image: '/assets/aistudio/Classic_Plain_Polo_Color_Collection_17e25f68.webp',
    },
    {
      productId: 'prod-ceramic-mug',
      title: 'Ceramic Brand Mugs',
      tag: 'Min 5 pcs',
      price: 'From ₹149',
      image: '/assets/aistudio/ceramic_mug_banner_1672x941_dc952a76.webp',
    },
    {
      productId: 'prod-cotton-flexi-caps',
      title: 'Cotton Flexi Caps',
      tag: '6 Colours',
      price: 'From ₹135',
      image: '/assets/aistudio/Cotton_Flexi_Caps_Product_Banner_7057e0bd.webp',
    },
    {
      productId: 'prod-canopy-kiosk',
      title: 'Canopy & Display Gear',
      tag: '24–48h Ready',
      price: 'Exhibition',
      image: '/assets/aistudio/Promotional_Canopy_Kiosk_Feature_Graphic_58ea1c0d.webp',
    },
  ];

  const printMethodsList = [
    'all',
    'Precision Embroidery',
    'DTF Printing',
    'Laser Engraving',
    'High-Precision UV',
    'Screen Printing'
  ];

  return (
    <div className="bg-[#F4F2FA] min-h-screen py-6 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        {/* Semantic Crawlable Breadcrumb Bar (Home > Category or Home > Catalog) */}
        <nav aria-label="Breadcrumb" className="flex items-center justify-between gap-3 text-xs text-zinc-500">
          <ol className="flex items-center gap-2 overflow-x-auto whitespace-nowrap">
            <li>
              <a
                href="/"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                    e.preventDefault();
                    onNavigateHome?.();
                  }
                }}
                className="hover:text-[#FF7900] transition-colors font-medium"
              >
                Home
              </a>
            </li>
            <li aria-hidden="true" className="text-zinc-300">/</li>
            {activeCategorySeo ? (
              <li aria-current="page" className="text-[#0B1530] font-semibold truncate">
                {activeCategorySeo.name}
              </li>
            ) : (
              <li aria-current="page" className="text-[#0B1530] font-semibold">
                All Custom Products
              </li>
            )}
          </ol>

          {activeCategorySeo && (
            <a
              href="/catalog"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  handleCategorySelect('all');
                }
              }}
              className="text-[11px] font-semibold text-[#FF7900] hover:underline shrink-0"
            >
              View Full Catalog →
            </a>
          )}
        </nav>

        {/* Premium Dark Navy Master Catalog / Category Hero Banner */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#0B1530] via-[#071B35] to-[#0E274E] text-white p-5 sm:p-8 lg:p-10 shadow-[0_24px_60px_-18px_rgba(7,27,53,0.45)] border border-white/10"
        >
          {/* Ambient Animated Orange & Navy Lighting */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-16 w-80 h-80 rounded-full bg-[#FF7900]/22 blur-[110px] animate-faq-float"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-sky-400/12 blur-[100px] animate-faq-float-reverse"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Left Copy & Quick Actions (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-xs text-[11px] font-mono uppercase tracking-wider text-orange-200">
                <span className="w-2 h-2 rounded-full bg-[#FF7900] animate-pulse" />
                <span>
                  {activeCategorySeo
                    ? `TeqqnoWorld / ${activeCategorySeo.name}`
                    : 'TeqqnoWorld / Master Catalog'}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-tight leading-[1.12] text-white">
                {activeCategorySeo ? activeCategorySeo.h1 : SEO_CATALOG_META.h1}
              </h1>

              <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
                {activeCategorySeo
                  ? activeCategorySeo.intro
                  : 'Order custom promotional merchandise, bulk promotional products, and corporate promotional items from our Bachupally, Hyderabad studio—300 GSM visiting cards, promotional t-shirts, 325 ml customized gifts & mugs, cotton caps, and event displays with GST-inclusive pricing and FREE Pan-India delivery.'}
              </p>

              {/* Micro Reassurance Pills */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-200 bg-white/8 border border-white/12 px-3 py-1.5 rounded-xl">
                  <Clock className="w-3.5 h-3.5 text-[#FF7900]" />
                  24–48h Fast Dispatch
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-200 bg-white/8 border border-white/12 px-3 py-1.5 rounded-xl">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF7900]" />
                  Free 3D Proof in 1 Hour
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-200 bg-white/8 border border-white/12 px-3 py-1.5 rounded-xl">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  GST-Inclusive &amp; FREE Delivery
                </span>
              </div>

              {/* Action Buttons (Mobile + Desktop Accessible) */}
              {(onOpenQuoteCalculator || onOpenDownloadCatalog) && (
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {onOpenQuoteCalculator && (
                    <a
                      href="/quote-calculator"
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                          e.preventDefault();
                          onOpenQuoteCalculator();
                        }
                      }}
                      className="bg-[#FF7900] hover:bg-[#e56d00] active:scale-[0.98] text-white text-xs font-display font-semibold px-4 py-2.5 rounded-xl shadow-lg shadow-[#FF7900]/25 transition-all inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>B2B Quote Calculator</span>
                    </a>
                  )}
                  {onOpenDownloadCatalog && (
                    <button
                      type="button"
                      onClick={onOpenDownloadCatalog}
                      className="bg-white/10 hover:bg-white/18 text-white border border-white/20 text-xs font-display font-semibold px-4 py-2.5 rounded-xl transition-all inline-flex items-center gap-2 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-orange-300" />
                      <span>Download Catalogues PDF</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right Visual Showcase Collage (5 cols) */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-3">
              {heroShowcaseTiles.map((tile, idx) => {
                const matchedProduct = PRODUCTS.find((p) => p.id === tile.productId);
                const tileHref = matchedProduct ? getProductPath(matchedProduct.slug) : '/catalog';
                return (
                  <motion.a
                    key={tile.productId}
                    href={tileHref}
                    initial={{ opacity: 0, y: 14, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.4, delay: 0.08 + idx * 0.07 }}
                    whileHover={{ y: -4, scale: 1.03 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                        e.preventDefault();
                        if (matchedProduct) onSelectProduct(matchedProduct);
                      }
                    }}
                    className="group relative bg-white/95 hover:bg-white rounded-2xl p-2 text-left shadow-xl border border-white/20 overflow-hidden cursor-pointer transition-shadow hover:shadow-2xl block"
                  >
                    <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-100">
                      <img
                        src={tile.image}
                        alt={getProductCardImageAlt(tile.productId, tile.title)}
                        width={240}
                        height={150}
                        loading={idx < 2 ? 'eager' : 'lazy'}
                        decoding="async"
                        className="w-full h-full object-cover object-center group-hover:scale-108 transition-transform duration-500"
                      />
                      <span className="absolute top-1.5 right-1.5 bg-[#0B1530]/85 backdrop-blur-xs text-white text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md">
                        {tile.price}
                      </span>
                    </div>
                    <div className="px-1 pt-2 pb-0.5 flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-[#0B1530] truncate group-hover:text-[#FF7900] transition-colors">
                        {tile.title}
                      </span>
                      <span className="text-[9px] font-mono text-zinc-500 shrink-0">{tile.tag}</span>
                    </div>
                  </motion.a>
                );
              })}
            </div>
          </div>
        </motion.div>

        {/* Visual Category Showcase Strip (Matching Homepage CategoriesSection Images) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#FF7900]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#0B1530]">
                Browse by Merchandise Category
              </h2>
            </div>
            <span className="text-[11px] text-zinc-500 font-mono hidden sm:inline">
              Tap a category to filter catalog
            </span>
          </div>

          <div className="flex lg:grid lg:grid-cols-6 gap-3 overflow-x-auto no-scrollbar touch-pan-x pb-1 pt-1">
            {categories.map((c, idx) => {
              const isActive = selectedCategory === c.id;
              return (
                <motion.a
                  key={c.id}
                  href={getCategoryPath(c.id)}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: idx * 0.04 }}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                      e.preventDefault();
                      handleCategorySelect(c.id as ProductCategory);
                    }
                  }}
                  className={`group shrink-0 w-[132px] sm:w-[152px] lg:w-auto rounded-2xl p-3 border transition-all duration-200 flex flex-col items-center text-center cursor-pointer ${
                    isActive
                      ? 'bg-[#0B1530] text-white border-[#FF7900] shadow-lg shadow-[#0B1530]/18 ring-2 ring-[#FF7900]/25'
                      : 'bg-white text-[#0B1530] border-slate-200/90 hover:border-[#FF7900]/50 hover:shadow-md'
                  }`}
                >
                  <div
                    className={`w-16 h-16 sm:w-18 sm:h-18 rounded-full overflow-hidden mb-2.5 p-0.5 transition-all duration-300 group-hover:scale-108 ${
                      isActive
                        ? 'ring-2 ring-[#FF7900] bg-white/10 shadow-md'
                        : 'ring-1 ring-slate-200 bg-slate-50 shadow-xs'
                    }`}
                  >
                    <img
                      src={c.image}
                      alt={getCategoryBadgeImageAlt(c.id, c.label)}
                      width={72}
                      height={72}
                      loading="eager"
                      decoding="async"
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                  <div className="text-xs font-display font-bold leading-tight line-clamp-1">
                    {c.label}
                  </div>
                  <div
                    className={`text-[10px] mt-0.5 line-clamp-1 ${
                      isActive ? 'text-orange-300 font-medium' : 'text-zinc-500'
                    }`}
                  >
                    {c.sub}
                  </div>
                </motion.a>
              );
            })}
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-[0_10px_30px_-14px_rgba(11,21,48,0.1)] space-y-4">
          
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
            {/* Search Input */}
            <div className="relative flex-1">
              <label htmlFor="catalog-search-input" className="sr-only">
                Search custom printed products
              </label>
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="catalog-search-input"
                type="text"
                aria-label="Search custom printed products"
                placeholder="Search products (e.g. polo T-shirts, ceramic mugs, visiting cards, standees, caps)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-14 py-2.5 text-sm sm:text-sm border border-zinc-200 rounded-xl focus:border-[#FF7A00] focus:ring-1 focus:ring-[#FF7A00] outline-none min-h-[44px]"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-600 hover:text-zinc-900 px-2 py-1 min-h-[36px] flex items-center"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Print Technique Filter, Saved Toggle & Sort dropdowns */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyWishlisted(!onlyWishlisted)}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs rounded-xl border transition-colors cursor-pointer min-h-[44px] whitespace-nowrap ${
                  onlyWishlisted
                    ? 'border-rose-300 bg-rose-50 text-rose-600 font-semibold'
                    : 'border-zinc-200 text-zinc-700 bg-white hover:bg-zinc-50'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${onlyWishlisted || savedCatalogCount > 0 ? 'fill-rose-500 text-rose-500' : ''}`} />
                <span className="tabular-nums">Saved ({savedCatalogCount})</span>
              </button>

              <button
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs rounded-xl border transition-colors cursor-pointer min-h-[44px] ${
                  showAdvancedFilters || activeFiltersCount > 0
                    ? 'border-[#FF7A00] bg-orange-50/50 text-[#B85000] font-semibold'
                    : 'border-zinc-200 text-zinc-700 bg-white hover:bg-zinc-50'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filters {activeFiltersCount > 0 ? `(${activeFiltersCount})` : ''}</span>
              </button>

              <div className="flex items-center gap-1.5 text-xs text-zinc-600 w-full sm:w-auto">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF7A00] shrink-0 hidden sm:inline" aria-hidden="true" />
                <select
                  aria-label="Sort products"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as CatalogSortOption)}
                  className="w-full sm:w-auto border border-zinc-200 rounded-xl px-2.5 py-2 text-xs text-zinc-800 bg-white focus:border-[#FF7A00] outline-none min-h-[44px]"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="bulk-savings">Highest Bulk Savings</option>
                  <option value="moq">Lowest MOQ</option>
                  <option value="rating">Top Rated</option>
                </select>
              </div>

              <select
                aria-label="Filter by print method"
                value={selectedPrintMethod}
                onChange={(e) => setSelectedPrintMethod(e.target.value)}
                className="w-full sm:w-auto border border-zinc-200 rounded-xl px-2.5 py-2 text-xs text-zinc-800 bg-white focus:border-[#FF7A00] outline-none min-h-[44px]"
              >
                <option value="all">All Print Methods</option>
                <option value="Precision Embroidery">Embroidery</option>
                <option value="DTF Printing">DTF Printing</option>
                <option value="Laser Engraving">Laser Engraving</option>
                <option value="High-Precision UV">UV Print</option>
                <option value="Screen Printing">Screen Printing</option>
              </select>
            </div>
          </div>

          {/* 1-Tap B2B Quick-Intent Filter Presets (Above the Fold, Zero Extra Clicks) */}
          <div
            role="group"
            aria-label="Quick buyer filters"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1"
          >
            {(
              [
                { id: 'all', label: 'All Ready-to-Print', count: presetCounts.all },
                {
                  id: 'sample-friendly',
                  label: 'Sample Friendly (MOQ 1–2)',
                  count: presetCounts['sample-friendly'],
                },
                {
                  id: 'under-500-bulk',
                  label: 'Bulk Under ₹500',
                  count: presetCounts['under-500-bulk'],
                },
                {
                  id: 'high-savings',
                  label: '30%+ Bulk Savings',
                  count: presetCounts['high-savings'],
                },
                {
                  id: 'event-display',
                  label: 'Event & Exhibition',
                  count: presetCounts['event-display'],
                },
              ] as Array<{ id: CatalogQuickPreset; label: string; count: number }>
            )
              .filter((preset) => preset.id === 'all' || preset.count > 0)
              .map((preset) => {
                const isActive = quickPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setQuickPreset(isActive && preset.id !== 'all' ? 'all' : preset.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer border ${
                      isActive
                        ? 'bg-[#0B1530] text-white border-[#0B1530] shadow-xs'
                        : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-200/90'
                    }`}
                  >
                    <span>{preset.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isActive ? 'text-orange-300' : 'text-zinc-500'
                      }`}
                    >
                      ({preset.count})
                    </span>
                  </button>
                );
              })}
          </div>

          {searchDidYouMean && filteredProducts.length > 0 && (
            <div className="text-xs text-zinc-600 flex items-center gap-1.5">
              <span>Showing closest catalog matches for</span>
              <span className="font-semibold text-[#0B1530]">"{searchDidYouMean}"</span>
            </div>
          )}

          {/* Expanded Multi-Facet Filter Drawers */}
          <AnimatePresence initial={false}>
          {showAdvancedFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
            <div className="pt-3 border-t border-zinc-100 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-zinc-50/80 p-3.5 rounded-xl text-xs">
              
              {/* Filter 1: Price Range */}
              <div>
                <label htmlFor="catalog-filter-price" className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
                  Price Per Unit
                </label>
                <select
                  id="catalog-filter-price"
                  aria-label="Filter by price per unit"
                  value={selectedPriceRange}
                  onChange={(e) => setSelectedPriceRange(e.target.value as any)}
                  className="w-full border border-zinc-300 rounded-lg p-2 text-xs bg-white outline-none focus:border-[#FF7A00]"
                >
                  <option value="all">Any Price</option>
                  <option value="under-200">Under ₹200 (Visiting Cards, Caps &amp; Bulk Mugs)</option>
                  <option value="200-500">₹200 – ₹500 (Ceramic Mugs, Cotton Caps, Bulk Polos)</option>
                  <option value="500-1000">₹500 – ₹1,000 (Polo T-Shirts)</option>
                  <option value="1000-plus">₹1,000+ (Standees, Umbrellas, Promo Tables, Canopies)</option>
                </select>
              </div>

              {/* Filter 2: MOQ Bracket */}
              <div>
                <label htmlFor="catalog-filter-moq" className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
                  Minimum Order Qty (MOQ)
                </label>
                <select
                  id="catalog-filter-moq"
                  aria-label="Filter by minimum order quantity"
                  value={selectedMoqRange}
                  onChange={(e) => setSelectedMoqRange(e.target.value as any)}
                  className="w-full border border-zinc-300 rounded-lg p-2 text-xs bg-white outline-none focus:border-[#FF7A00]"
                >
                  <option value="all">All MOQs</option>
                  <option value="1-2">Ultra-Low MOQ (1–2 pcs)</option>
                  <option value="3-10">Small Team Batches (3–10 pcs)</option>
                  <option value="11-50">Department Orders (11–50 pcs)</option>
                  <option value="50-plus">Corporate Bulk (50+ pcs)</option>
                </select>
              </div>

              {/* Filter 3: Dispatch SLA */}
              <div>
                <label htmlFor="catalog-filter-sla" className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
                  Production SLA Turnaround
                </label>
                <select
                  id="catalog-filter-sla"
                  aria-label="Filter by production SLA turnaround"
                  value={selectedDispatch}
                  onChange={(e) => setSelectedDispatch(e.target.value as any)}
                  className="w-full border border-zinc-300 rounded-lg p-2 text-xs bg-white outline-none focus:border-[#FF7A00]"
                >
                  <option value="all">All Dispatch Speeds</option>
                  <option value="fast-24">Express 24–48h Dispatch</option>
                  <option value="standard">Standard 3–5 Days</option>
                </select>
              </div>

            </div>
            </motion.div>
          )}
          </AnimatePresence>

          {/* Active Filter Pills Bar */}
          {activeFiltersCount > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 text-xs border-t border-zinc-100">
              <span className="text-[11px] text-zinc-500 font-semibold">Active:</span>
              {selectedCategory !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-100 text-[#FF7A00] font-semibold text-[11px]">
                  Category: {categories.find(c => c.id === selectedCategory)?.label}
                  <button onClick={() => handleCategorySelect('all')} className="hover:text-black cursor-pointer">×</button>
                </span>
              )}
              {selectedPrintMethod !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-200 text-zinc-800 font-medium text-[11px]">
                  Print: {selectedPrintMethod}
                  <button onClick={() => setSelectedPrintMethod('all')} className="hover:text-black cursor-pointer">×</button>
                </span>
              )}
              {selectedPriceRange !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-200 text-zinc-800 font-medium text-[11px]">
                  Price: {selectedPriceRange}
                  <button onClick={() => setSelectedPriceRange('all')} className="hover:text-black cursor-pointer">×</button>
                </span>
              )}
              {selectedMoqRange !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-200 text-zinc-800 font-medium text-[11px]">
                  MOQ: {selectedMoqRange}
                  <button onClick={() => setSelectedMoqRange('all')} className="hover:text-black cursor-pointer">×</button>
                </span>
              )}
              {quickPreset !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-900 text-white font-medium text-[11px]">
                  Preset: {quickPreset.replace(/-/g, ' ')}
                  <button
                    type="button"
                    aria-label="Remove quick preset filter"
                    onClick={() => setQuickPreset('all')}
                    className="hover:text-orange-300 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              {selectedDispatch !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-zinc-200 text-zinc-800 font-medium text-[11px]">
                  Dispatch: {selectedDispatch === 'fast-24' ? '24–48h Express' : 'Standard'}
                  <button
                    type="button"
                    aria-label="Remove dispatch filter"
                    onClick={() => setSelectedDispatch('all')}
                    className="hover:text-black cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              {onlyWishlisted && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-rose-100 text-rose-700 font-semibold text-[11px]">
                  Wishlist Only
                  <button
                    type="button"
                    aria-label="Remove wishlist filter"
                    onClick={() => setOnlyWishlisted(false)}
                    className="hover:text-black cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              {searchTerm && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-zinc-200 text-zinc-800 font-medium text-[11px]">
                  Query: "{searchTerm}"
                  <button
                    type="button"
                    aria-label="Clear search query"
                    onClick={() => setSearchTerm('')}
                    className="hover:text-black cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-[11px] text-[#B85000] hover:text-[#FF7A00] hover:underline font-semibold ml-2 cursor-pointer"
              >
                Clear all filters
              </button>
            </div>
          )}

        </div>

        {/* Section Heading & Results Counter */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B1530] tracking-tight">
              {activeCategorySeo ? activeCategorySeo.gridHeading : 'All Custom Printed Products'}
            </h2>
            <p className="text-xs text-zinc-500 font-mono mt-0.5">
              Displaying {filteredProducts.length} verified {filteredProducts.length === 1 ? 'product' : 'products'} {activeFiltersCount > 0 ? '(Filtered)' : ''}
            </p>
          </div>
          <span className="text-xs text-zinc-500 font-mono">Pan-India 24–48h Dispatch Eligible</span>
        </div>

        {/* Product Cards Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-10 text-center space-y-4 shadow-xs">
            <div className="space-y-1.5 max-w-xl mx-auto">
              <h3 className="text-[#0B1530] font-display text-lg sm:text-xl font-bold">
                {searchTerm.trim()
                  ? `No ready catalog match for "${searchTerm.trim()}"`
                  : 'No products matched the selected filter combination'}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                Need custom corporate merchandise, special fabric GSM, or bulk quantities not listed here? Our Bachupally, Hyderabad studio handles custom B2B sourcing and printing with GST invoicing across India.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <a
                href="/bulk"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                    e.preventDefault();
                    onNavigateRoute?.('bulk');
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 bg-[#FF7A00] hover:bg-[#e06c00] text-white text-xs sm:text-sm font-display font-semibold px-4 py-2.5 rounded-xl min-h-[44px] shadow-xs transition-colors"
              >
                <span>Request Custom Bulk Quote</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
              <a
                href={getWhatsAppLink(
                  searchTerm.trim()
                    ? `Hi TeqqnoWorld, I am looking to source custom "${searchTerm.trim()}" for corporate branding. Please share options, MOQ, and bulk rates.`
                    : `Hi TeqqnoWorld, I need help finding the right custom printed corporate merchandise. Please share options and bulk pricing.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl min-h-[44px] transition-colors"
              >
                <WhatsAppIcon variant="badge" className="w-4 h-4" />
                <span>WhatsApp Sourcing Desk</span>
              </a>
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center justify-center bg-[#0B1530] hover:bg-[#172852] text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl min-h-[44px] cursor-pointer transition-colors"
              >
                Reset All Filters
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {filteredProducts.map((product, idx) => {
              const pricing = getProductPricingClarity(product);
              const isWishlisted = wishlistIds.includes(product.id);
              const showcaseConfig = SHOWCASE_BANNER_BY_PRODUCT_ID[product.id];
              const activeCardView = cardViews[product.id] || 'studio';
              const supportsGarmentToggle =
                product.productType === 'polo' ||
                product.productType === 'tshirt' ||
                product.productType === 'hoodie' ||
                product.productType === 'cap';
              const sampleLogoArtwork = {
                type: 'preset' as const,
                presetId: 'your-logo',
                text: 'YOUR LOGO HERE',
                x: 0,
                y: 0,
                scale: 0.9,
                rotation: 0,
              };

              const productHref = getProductPath(product.slug || product.id);
              const productDisplayTitle = getProductH1(product.id, product.name);
              const productCategorySeo = getCategoryForProduct(product);
              const productCategoryHref = productCategorySeo ? `/category/${productCategorySeo.slug}` : '/catalog';

              return (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: Math.min(idx * 0.045, 0.25) }}
                  className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden hover:border-[#FF7900]/60 shadow-xs hover:shadow-[0_22px_45px_-16px_rgba(11,21,48,0.18)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
                >
                  {/* Image / Studio Showcase Container (16:9 Matching Home Page Featured Products) */}
                  <div className="relative aspect-[16/10] bg-zinc-50 overflow-hidden flex items-center justify-center border-b border-slate-200/80">
                    {/* Single Quiet Editorial Tag on Photo (No Badge Sandwich) */}
                    <div className="absolute top-3 left-3 z-10 pointer-events-none">
                      <span className="bg-[#0B1530]/90 text-white text-[10px] font-mono font-semibold px-2.5 py-1 rounded-md tracking-wide">
                        MOQ {pricing.moqText}
                      </span>
                    </div>

                    {onToggleWishlist && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWishlist(product.id);
                        }}
                        aria-label={isWishlisted ? `Remove ${productDisplayTitle} from wishlist` : `Save ${productDisplayTitle} to wishlist`}
                        title={isWishlisted ? 'Saved in Wishlist' : 'Save to Wishlist'}
                        className={`absolute top-3 right-3 z-20 w-8 h-8 rounded-full flex items-center justify-center border shadow-xs transition-all duration-200 cursor-pointer hover:scale-110 active:scale-95 ${
                          isWishlisted
                            ? 'bg-rose-50 border-rose-200 text-rose-500'
                            : 'bg-white/95 border-zinc-200/90 text-zinc-600 hover:text-rose-500 hover:border-rose-200'
                        }`}
                      >
                        <Heart className={`w-4 h-4 transition-transform ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
                      </button>
                    )}

                    <a
                      href={productHref}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                          e.preventDefault();
                          onSelectProduct(product);
                        }
                      }}
                      aria-label={`View ${productDisplayTitle}`}
                      className="w-full h-full group-hover:scale-105 transition-transform duration-500 flex items-center justify-center cursor-pointer"
                    >
                      {showcaseConfig && activeCardView === 'studio' ? (
                        <img
                          src={showcaseConfig.src}
                          alt={getProductCardImageAlt(product.id, productDisplayTitle)}
                          width={480}
                          height={300}
                          loading={idx < 3 ? 'eager' : 'lazy'}
                          decoding="async"
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                          className={`w-full h-full ${
                            showcaseConfig.fit === 'cover' ? 'object-cover object-center' : 'object-contain bg-white p-1'
                          }`}
                        />
                      ) : (
                        <ProductMockupCanvas
                          productType={product.productType}
                          color={product.colors[0]}
                          artwork={sampleLogoArtwork}
                          printMethod={product.printMethods[0]}
                          printPlacement={
                            activeCardView === 'back'
                              ? 'Upper Back Center'
                              : product.productType === 'polo'
                              ? 'Left Chest'
                              : 'Center Chest'
                          }
                          view={activeCardView === 'back' ? 'back' : 'front'}
                          className="w-full h-full p-3"
                        />
                      )}
                    </a>

                    {supportsGarmentToggle && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute bottom-2.5 right-2.5 z-20 inline-flex items-center bg-white/95 backdrop-blur-xs border border-zinc-200 rounded-lg p-0.5 shadow-sm"
                      >
                        <button
                          type="button"
                          onClick={() => setCardViews((prev) => ({ ...prev, [product.id]: 'studio' }))}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                            activeCardView === 'studio'
                              ? 'bg-[#0B1530] text-white'
                              : 'text-zinc-600 hover:text-zinc-900'
                          }`}
                        >
                          Photo
                        </button>
                        <button
                          type="button"
                          onClick={() => setCardViews((prev) => ({ ...prev, [product.id]: 'front' }))}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                            activeCardView === 'front'
                              ? 'bg-[#0B1530] text-white'
                              : 'text-zinc-600 hover:text-zinc-900'
                          }`}
                        >
                          Front
                        </button>
                        <button
                          type="button"
                          onClick={() => setCardViews((prev) => ({ ...prev, [product.id]: 'back' }))}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                            activeCardView === 'back'
                              ? 'bg-[#FF7900] text-white'
                              : 'text-zinc-600 hover:text-zinc-900'
                          }`}
                        >
                          Back
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Card Content */}
                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between text-xs text-zinc-500 mb-1">
                        <a
                          href={productCategoryHref}
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                              e.preventDefault();
                              if (productCategorySeo) {
                                handleCategorySelect(productCategorySeo.catalogCategory as ProductCategory);
                              }
                            }
                          }}
                          className="uppercase font-mono text-[10px] tracking-wide text-[#FF7900] hover:underline font-semibold"
                        >
                          {productCategorySeo ? productCategorySeo.name : product.category}
                        </a>
                        <ProductRatingBadge productId={product.id} variant="card" />
                      </div>

                      <h3 className="font-display font-bold text-sm sm:text-base text-[#0B1530] group-hover:text-[#FF7900] transition-colors line-clamp-1">
                        <a
                          href={productHref}
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                              e.preventDefault();
                              onSelectProduct(product);
                            }
                          }}
                          className="hover:text-[#FF7900] transition-colors"
                        >
                          {productDisplayTitle}
                        </a>
                      </h3>

                      <p className="text-[11px] text-zinc-500 line-clamp-2 mt-1 leading-relaxed">
                        {product.shortDesc}
                      </p>

                      {/* Color Swatch Dots */}
                      {product.colors.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-2.5">
                          {product.colors.slice(0, 6).map((c) => (
                            <span
                              key={c.name}
                              title={c.name}
                              className="w-3.5 h-3.5 rounded-full border border-zinc-300 shadow-2xs shrink-0"
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                          {product.colors.length > 6 && (
                            <span className="text-[10px] font-mono text-zinc-500 font-semibold pl-0.5">
                              +{product.colors.length - 6}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Dual-Clarity B2B Pricing Matrix (Honest Starting MOQ Price + Bulk Rate + GST) */}
                    <div className="pt-2.5 border-t border-[#F0EFF5] space-y-1.5">
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <div className="text-[10px] text-zinc-500 font-medium">
                            Starts · MOQ {pricing.moqText}
                          </div>
                          <div className="flex items-baseline gap-1">
                            <span className="font-display font-bold text-lg text-[#0B1530] tabular-nums">
                              ₹{pricing.startingPrice.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[11px] text-zinc-500 font-mono">
                              /{pricing.unitLabel}
                            </span>
                          </div>
                        </div>
                        {pricing.hasBulkDiscount ? (
                          <div className="text-right">
                            <div className="text-xs font-mono font-bold text-emerald-700 tabular-nums">
                              Bulk ₹{pricing.bulkLowestPrice.toLocaleString('en-IN')}/{pricing.unitLabel}
                            </div>
                            <div className="text-[10px] text-zinc-500 font-mono tabular-nums">
                              {pricing.bulkMinQty}+ {pricing.pluralUnitLabel} · Save {pricing.maxBulkDiscountPercent}%
                            </div>
                          </div>
                        ) : (
                          <div className="text-right text-[11px] text-zinc-500 font-medium">
                            Direct Studio Rate
                          </div>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-500 flex items-center gap-1.5 truncate">
                        <span className="text-emerald-700 font-medium">Incl. {pricing.gstRate}% GST</span>
                        <span aria-hidden="true">·</span>
                        <span>Free Delivery</span>
                        <span aria-hidden="true">·</span>
                        <span>{product.dispatchTime}</span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    {product.id === 'prod-rollup-standee' ? (
                      <div className="pt-1">
                        <a
                          href={getProductPath(product.slug || product.id)}
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                              e.preventDefault();
                              onSelectProduct(product);
                            }
                          }}
                          className="w-full bg-[#FF7A00] hover:bg-[#e06c00] active:scale-98 text-white text-xs font-display font-semibold py-2.5 rounded-lg transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          <span>View Details</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <a
                          href={getProductPath(product.slug || product.id)}
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                              e.preventDefault();
                              onCustomizeProduct(product.id);
                            }
                          }}
                          className="w-full bg-[#FF7A00] hover:bg-[#e06c00] text-white text-xs font-display font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-1 shadow-xs cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Customize</span>
                        </a>

                        <a
                          href={getProductPath(product.slug || product.id)}
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                              e.preventDefault();
                              onSelectProduct(product);
                            }
                          }}
                          className="w-full bg-[#0B0B0D] hover:bg-[#1f2026] text-white text-xs font-display font-medium py-2.5 rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <span>Details</span>
                          <ArrowRight className="w-3 h-3" />
                        </a>
                      </div>
                    )}

                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Verified Category Specifications Guide & Internal Cross-Links */}
        <section
          aria-label={activeCategorySeo ? `${activeCategorySeo.name} Buying Guide` : 'Custom Printing Categories and Bulk Ordering'}
          className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-7 shadow-xs space-y-5"
        >
          <div className="space-y-1.5">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B1530] tracking-tight">
              {activeCategorySeo
                ? activeCategorySeo.guideHeading
                : 'Custom & Digital Printing in Bachupally, Hyderabad & Pan-India'}
            </h2>
            {activeCategorySeo && activeCategoryKeywordSeo && activeCategoryKeywordSeo.buyingGuideParagraphs.length > 0 ? (
              <div className="space-y-2.5 pt-1 max-w-4xl">
                {activeCategoryKeywordSeo.buyingGuideParagraphs.map((paragraph, idx) => (
                  <p key={idx} className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                    {paragraph}
                  </p>
                ))}
                {activeCategorySeo.slug === 'corporate-gifting-drinkware' && (
                  <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed pt-1">
                    Planning multi-product corporate welcome gifts combining ceramic mugs with polo T-shirts, cotton caps, or visiting cards?{' '}
                    <a
                      href="/bulk"
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                          e.preventDefault();
                          onNavigateRoute?.('bulk');
                        }
                      }}
                      className="font-semibold text-[#B85000] hover:text-[#FF7900] underline"
                    >
                      Request a Bulk Corporate Quote
                    </a>{' '}
                    or customize a combo using our{' '}
                    <a
                      href="/bundle-builder"
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                          e.preventDefault();
                          onNavigateRoute?.('bundle-builder');
                        }
                      }}
                      className="font-semibold text-[#B85000] hover:text-[#FF7900] underline"
                    >
                      Corporate Gift Bundle Builder
                    </a>
                    .
                  </p>
                )}
                {activeCategorySeo.slug === 'promotional-displays-signage' && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 text-xs">
                    <span className="font-semibold text-zinc-600">Direct Display Product Links:</span>
                    {['prod-rollup-standee', 'prod-canopy-kiosk', 'prod-branding-umbrella', 'prod-promo-table'].map((pid) => {
                      const prod = PRODUCTS.find((p) => p.id === pid);
                      if (!prod) return null;
                      return (
                        <a
                          key={prod.id}
                          href={getProductPath(prod.slug || prod.id)}
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                              e.preventDefault();
                              onSelectProduct(prod);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-orange-50/70 hover:bg-[#FF7900] text-[#0B1530] hover:text-white border border-orange-200/80 transition-colors font-medium"
                        >
                          {getProductH1(prod.id, prod.name)}
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed max-w-4xl">
                {activeCategorySeo
                  ? activeCategorySeo.intro
                  : 'TeqqnoWorld operates from Bachupally, Hyderabad with FREE Pan-India delivery for custom promotional merchandise, bulk promotional products, and digital printing: 300 GSM visiting cards, promotional t-shirts, cotton flexi caps, customized gifts like 325 ml ceramic coffee mugs, 3×6 ft rollup standees, portable promo tables, 5 ft promotional umbrellas, and 4×4 ft or 8×8 ft canopy kiosks—all backed by transparent GST-inclusive INR slab pricing and itemized GST tax invoices.'}
              </p>
            )}
          </div>

          {/* GEO Category Comparison Table (Side-by-side SKU comparison or Volume Slab Table) */}
          {activeCategorySeo && activeCategoryKeywordSeo && (() => {
            const categoryProducts = activeCategoryKeywordSeo.activeProductIds
              .map((pid) => PRODUCTS.find((p) => p.id === pid))
              .filter((p): p is Product => Boolean(p));

            if (categoryProducts.length === 0) return null;

            const isMultiProduct = categoryProducts.length > 1;
            const singleProduct = categoryProducts[0];
            const singleSeo = getProductKeywordEntry(singleProduct.id);

            return (
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-sm sm:text-base font-bold text-[#0B1530]">
                    {isMultiProduct
                      ? `Compare ${activeCategorySeo.name} Options (GST-Inclusive INR)`
                      : `${getProductH1(singleProduct.id, singleProduct.name)} — Bulk Slab Pricing & Specifications`}
                  </h3>
                  <span className="text-[11px] font-medium text-zinc-500">
                    All prices include GST &amp; FREE Pan-India delivery
                  </span>
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-200/90">
                  {isMultiProduct ? (
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-[#0B1530] text-white">
                        <tr>
                          <th className="px-3.5 py-2.5 font-semibold">Product</th>
                          <th className="px-3.5 py-2.5 font-semibold">Material / Spec</th>
                          <th className="px-3.5 py-2.5 font-semibold">Price Range (GST Incl.)</th>
                          <th className="px-3.5 py-2.5 font-semibold">MOQ &amp; Dispatch</th>
                          <th className="px-3.5 py-2.5 font-semibold">Branding Options</th>
                          <th className="px-3.5 py-2.5 font-semibold text-right">Customize</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {categoryProducts.map((prod) => {
                          const pSeo = getProductKeywordEntry(prod.id);
                          const tiers = prod.tieredPricing || [];
                          const lowestTier = tiers.length > 0 ? tiers[tiers.length - 1] : null;
                          const priceSummary =
                            lowestTier && lowestTier.price < prod.basePrice
                              ? `₹${lowestTier.price} – ₹${prod.basePrice} / unit`
                              : `₹${prod.basePrice} / unit`;
                          return (
                            <tr key={prod.id} className="hover:bg-orange-50/30 transition-colors">
                              <td className="px-3.5 py-2.5 font-semibold text-[#0B1530]">
                                <a
                                  href={getProductPath(prod.slug || prod.id)}
                                  onClick={(e) => {
                                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                                      e.preventDefault();
                                      onSelectProduct(prod);
                                    }
                                  }}
                                  className="hover:text-[#FF7900] underline decoration-slate-300 underline-offset-2"
                                >
                                  {getProductH1(prod.id, prod.name)}
                                </a>
                              </td>
                              <td className="px-3.5 py-2.5 text-zinc-700">
                                {pSeo?.materialLabel || prod.specs?.Material || prod.specs?.Fabric || 'Commercial Grade'}
                              </td>
                              <td className="px-3.5 py-2.5 font-semibold text-[#0B1530] whitespace-nowrap">
                                {priceSummary}
                              </td>
                              <td className="px-3.5 py-2.5 text-zinc-700 whitespace-nowrap">
                                {prod.moq} {prod.moq === 1 ? 'unit' : 'pcs'} · {prod.dispatchTime || '24–48 hrs'}
                              </td>
                              <td className="px-3.5 py-2.5 text-zinc-600">
                                {(prod.printMethods || []).slice(0, 3).join(', ') || 'Custom Logo Print'}
                              </td>
                              <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                <a
                                  href={getProductPath(prod.slug || prod.id)}
                                  onClick={(e) => {
                                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                                      e.preventDefault();
                                      onSelectProduct(prod);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 font-semibold text-[#B85000] hover:text-[#FF7900]"
                                >
                                  <span>Select</span>
                                  <ArrowRight className="w-3 h-3" />
                                </a>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-[#0B1530] text-white">
                        <tr>
                          <th className="px-3.5 py-2.5 font-semibold">Order Quantity Slab</th>
                          <th className="px-3.5 py-2.5 font-semibold">Unit Rate (GST Incl.)</th>
                          <th className="px-3.5 py-2.5 font-semibold">Bulk Savings</th>
                          <th className="px-3.5 py-2.5 font-semibold">Verified Material</th>
                          <th className="px-3.5 py-2.5 font-semibold">Dispatch &amp; Delivery</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {(singleProduct.tieredPricing && singleProduct.tieredPricing.length > 0
                          ? singleProduct.tieredPricing
                          : [{ minQty: singleProduct.moq, price: singleProduct.basePrice, savingsPercent: 0 }]
                        ).map((tier) => (
                          <tr key={tier.minQty} className="hover:bg-orange-50/30 transition-colors">
                            <td className="px-3.5 py-2.5 font-semibold text-[#0B1530] whitespace-nowrap">
                              {tier.minQty}+ {tier.minQty === 1 ? 'unit' : 'pcs'}
                            </td>
                            <td className="px-3.5 py-2.5 font-bold text-[#0B1530] whitespace-nowrap">
                              ₹{tier.price} / pc
                            </td>
                            <td className="px-3.5 py-2.5 text-emerald-700 font-semibold whitespace-nowrap">
                              {(tier.savingsPercent ?? 0) > 0 ? `Save ${tier.savingsPercent}%` : 'Base MOQ Rate'}
                            </td>
                            <td className="px-3.5 py-2.5 text-zinc-700">
                              {singleSeo?.materialLabel || 'Verified Studio Spec'}
                            </td>
                            <td className="px-3.5 py-2.5 text-zinc-600 whitespace-nowrap">
                              {singleProduct.dispatchTime || '24–48 hrs'} · FREE Pan-India
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(activeCategorySeo
              ? activeCategorySeo.highlights
              : [
                  {
                    title: 'Custom Polo T-Shirts & Cotton Caps',
                    detail: '230 GSM pure cotton plain & tipping polos, 220 GSM Mars COOLMAX, 230 GSM Fine Matty polos, and 6-colour cotton flexi caps.',
                  },
                  {
                    title: 'Ceramic Mugs & 300 GSM Visiting Cards',
                    detail: '325 ml glossy white promotional mugs (MOQ 5) and double-sided 92 × 52 mm smooth art paper visiting cards from 100 pcs.',
                  },
                  {
                    title: 'Event Displays & Outdoor Signage',
                    detail: '3×6 ft rollup standees, portable promo tables, 5×7 ft promotional umbrellas, and 4×4 ft or 8×8 ft canopy kiosks from 1 unit.',
                  },
                ]
            ).map((item) => (
              <div
                key={item.title}
                className="rounded-xl bg-[#FAF9FD] border border-slate-200/80 p-4 space-y-1"
              >
                <h3 className="font-display font-bold text-sm text-[#0B1530]">
                  {item.title}
                </h3>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>

          {!activeCategorySeo && (
            <div className="space-y-5 pt-2">
              <div className="space-y-2.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-[#0B1530]">
                  Popular Custom Printed Products in Hyderabad
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {[
                    'prod-visiting-card-300gsm',
                    'prod-plain-polo',
                    'prod-ceramic-mug',
                    'prod-rollup-standee',
                    'prod-canopy-kiosk',
                    'prod-cotton-flexi-caps',
                  ].map((pid) => {
                    const prod = PRODUCTS.find((p) => p.id === pid);
                    if (!prod) return null;
                    return (
                      <a
                        key={prod.id}
                        href={getProductPath(prod.slug || prod.id)}
                        onClick={(e) => {
                          if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                            e.preventDefault();
                            onSelectProduct(prod);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#FAF9FD] hover:bg-orange-50 text-[#0B1530] hover:text-[#FF7900] border border-slate-200/90 hover:border-[#FF7900]/40 transition-colors font-medium"
                      >
                        {getProductH1(prod.id, prod.name)}
                      </a>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-display text-base font-bold text-[#0B1530]">
                  Frequently Asked Questions — TeqqnoWorld Printing Catalog
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {SEO_CATALOG_FAQS.map((faq) => (
                    <div
                      key={faq.question}
                      className="rounded-xl bg-[#FAF9FD] border border-slate-200/90 p-4 space-y-1.5"
                    >
                      <h4 className="font-display text-xs sm:text-sm font-bold text-[#0B1530] leading-snug">
                        {faq.question}
                      </h4>
                      <p className="text-xs text-zinc-600 leading-relaxed">
                        {faq.answer}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeCategoryKeywordSeo && (
            <div className="space-y-5 pt-2">
              <div className="rounded-xl bg-[#0B1530] text-white p-4 sm:p-5 space-y-3">
                <h3 className="font-display text-sm sm:text-base font-bold text-white">
                  Popular Indian Business &amp; Event Use Cases for {activeCategorySeo?.name}
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {activeCategoryKeywordSeo.useCases.map((useCase) => (
                    <li
                      key={useCase}
                      className="flex items-start gap-2 text-xs text-slate-200 bg-white/5 border border-white/10 rounded-lg px-3 py-2"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF7900] mt-1.5 shrink-0" />
                      <span>{useCase}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {activeCategoryKeywordSeo.faqs.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-display text-base font-bold text-[#0B1530]">
                    Frequently Asked Questions — {activeCategorySeo?.name}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    {activeCategoryKeywordSeo.faqs.map((faq) => (
                      <div
                        key={faq.question}
                        className="rounded-xl bg-[#FAF9FD] border border-slate-200/90 p-4 space-y-1.5"
                      >
                        <h4 className="font-display text-xs sm:text-sm font-bold text-[#0B1530] leading-snug">
                          {faq.question}
                        </h4>
                        <p className="text-xs text-zinc-600 leading-relaxed">
                          {faq.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-zinc-500 mr-1">
              {activeCategorySeo ? 'Explore Other Categories:' : 'Quick Category Links:'}
            </span>
            {SEO_CATEGORIES.filter((c) => c.slug !== activeCategorySeo?.slug).map((cat) => (
              <a
                key={cat.slug}
                href={`/category/${cat.slug}`}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                    e.preventDefault();
                    handleCategorySelect(cat.catalogCategory as ProductCategory);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-orange-50 text-zinc-700 hover:text-[#FF7900] border border-slate-200/90 hover:border-[#FF7900]/40 transition-colors font-medium"
              >
                {cat.name}
              </a>
            ))}
            <a
              href="/bulk"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  onNavigateRoute?.('bulk');
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0B1530] hover:bg-[#14234a] text-white transition-colors font-medium"
            >
              Bulk Corporate Quote
            </a>
            <a
              href="/quote-calculator"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  if (onOpenQuoteCalculator) {
                    onOpenQuoteCalculator();
                  } else {
                    onNavigateRoute?.('quote-calculator');
                  }
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-orange-50 hover:bg-[#FF7900] text-[#FF7900] hover:text-white border border-orange-200 transition-colors font-medium"
            >
              Bulk Quote Calculator
            </a>
            <a
              href="/bundle-builder"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  onNavigateRoute?.('bundle-builder');
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-[#0B1530] text-[#0B1530] hover:text-white border border-slate-200 transition-colors font-medium"
            >
              Corporate Bundle Builder
            </a>
            <a
              href="/contact-us"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  onNavigateRoute?.('/contact-us');
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-orange-50 text-[#0B1530] hover:text-[#FF7900] border border-slate-200/90 hover:border-[#FF7900]/40 transition-colors font-medium"
            >
              Contact Hyderabad Printing Shop
            </a>
          </div>
        </section>

      </div>
    </div>
  );
};
