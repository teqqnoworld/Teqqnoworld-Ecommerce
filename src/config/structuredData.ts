// ==============================================================================
// TEQQNOWORLD UNIFIED JSON-LD STRUCTURED DATA ENGINE (PHASE 2 — STEP 4)
// Pure TypeScript module shared by Express SSR (server/seoMiddleware.ts) and
// React SPA (src/App.tsx + src/utils/seoManager.ts).
//
// Strictly sourced from verified project configuration:
//   - BUSINESS_CONFIG (src/config/business.ts)
//   - SEO_CATEGORIES & route definitions (src/config/seoRoutes.ts)
//   - PRODUCT_PRICING_RULES (src/data/pricingRules.ts)
//
// Rules enforced:
//   - Exactly one consistent Organization entity (@id: .../#organization)
//   - One canonical LocalBusiness entity matching the official Bachupally (500090) GBP address
//   - One consistent WebSite entity (@id: .../#website)
//   - Route-matched BreadcrumbList, CollectionPage + ItemList, and Product + Offer (with Free Delivery & availability)
//   - Zero fabricated AggregateRating, Review, GTIN/MPN, or coordinates
// ==============================================================================

import { BUSINESS_CONFIG } from './business.ts';
import {
  CANONICAL_ORIGIN,
  DEFAULT_OG_IMAGE_URL,
  SEO_BULK_FAQS,
  SEO_CATALOG_FAQS,
  SEO_CATALOG_META,
  SEO_CATEGORIES,
  SEO_HOME_META,
  buildCanonicalUrl,
  findCategoryBySlugOrAlias,
  getCategoryForProduct,
  getProductH1,
  getProductPath,
  getProductSocialImageUrl,
  type SeoCategoryDefinition,
} from './seoRoutes.ts';
import {
  PRODUCT_PRICING_RULES,
  resolvePricingRuleKey,
  type ProductPricingRule,
} from '../data/pricingRules.ts';
import {
  getCategoryKeywordEntry,
  getProductKeywordEntry,
  type ProductSeoFaqItem,
} from '../data/seoKeywordMap.ts';
import {
  AEO_DIRECT_ANSWERS,
  AEO_ORDERING_HOWTO_STEPS,
  SEO_ABOUT_FAQS,
  SEO_ABOUT_META,
  SEO_HYDERABAD_AEO_FAQS,
  SEO_HYDERABAD_AEO_META,
  TEQQNO_EDITORIAL_PROFILE,
} from './aeoContent.ts';

export const JSONLD_SCRIPT_ID = 'teqqnoworld-jsonld';

export const SCHEMA_IDS = {
  organization: `${CANONICAL_ORIGIN}/#organization`,
  logo: `${CANONICAL_ORIGIN}/#logo`,
  bachupallyLocation: `${CANONICAL_ORIGIN}/#bachupally-location`,
  gstPrincipalLocation: `${CANONICAL_ORIGIN}/#gst-principal-location`,
  website: `${CANONICAL_ORIGIN}/#website`,
  returnPolicy: `${CANONICAL_ORIGIN}/#return-policy`,
  editorialPerson: `${CANONICAL_ORIGIN}/#editorial-desk`,
} as const;

export const RETURN_POLICY_URL = buildCanonicalUrl('/return-replacement-policy');

export const OFFICIAL_LOGO_URL = `${CANONICAL_ORIGIN}/assets/aistudio/Glossy_TeqqnoWorld_Branding_Badge-photoaidcom-cropped_1055f8dc.png`;

export interface JsonLdDocument {
  '@context': 'https://schema.org';
  '@graph': Record<string, unknown>[];
}

export interface StructuredDataProductInput {
  id: string;
  slug: string;
  name: string;
  description: string;
  category?: string;
  productType?: string;
  basePrice?: number;
  moq?: number;
  imageUrl?: string;
  /**
   * Optional explicit stock availability ONLY when backed by real inventory data.
   * Omitted when not verified (never defaulted or invented).
   */
  verifiedAvailability?: 'InStock' | 'OutOfStock' | 'PreOrder' | 'BackOrder';
  /**
   * Genuine published review aggregate from the live review database.
   * Omitted whenever reviewCount === 0 (never fabricated).
   */
  verifiedReviewAggregate?: {
    ratingValue: number;
    reviewCount: number;
    reviews?: Array<{
      authorName: string;
      ratingValue: number;
      headline?: string;
      reviewBody: string;
      datePublished: string;
    }>;
  };
}

export type StructuredDataPageInput =
  | {
      kind: 'home';
    }
  | {
      kind: 'catalog';
      products: ReadonlyArray<StructuredDataProductInput>;
    }
  | {
      kind: 'category';
      category: SeoCategoryDefinition;
      products: ReadonlyArray<StructuredDataProductInput>;
    }
  | {
      kind: 'product';
      product: StructuredDataProductInput;
      title: string;
      metaDescription: string;
    }
  | {
      kind: 'blog-list';
      path: '/blogs' | '/guides' | '/resources';
      title: string;
      description: string;
      h1: string;
      posts: ReadonlyArray<{
        slug: string;
        title: string;
        excerpt: string;
        publishedAt?: string | null;
      }>;
    }
  | {
      kind: 'blog-post';
      post: {
        slug: string;
        title: string;
        seoTitle?: string;
        metaDescription?: string;
        excerpt: string;
        authorName: string;
        authorRole?: string;
        featuredImageUrl?: string;
        featuredImageAlt?: string;
        featuredImageWidth?: number;
        featuredImageHeight?: number;
        categoryName?: string;
        focusKeyword?: string;
        tags?: ReadonlyArray<string>;
        readingTimeMinutes?: number;
        publishedAt?: string | null;
        updatedAt?: string;
        canonicalUrl?: string;
        faqs?: ReadonlyArray<{ question: string; answer: string }>;
      };
    }
  | {
      kind: 'about';
    }
  | {
      kind: 'local-hyderabad';
    }
  | {
      kind: 'static';
      path: string;
      title: string;
      description: string;
      h1: string;
      pageType?: 'WebPage' | 'ContactPage' | 'AboutPage';
    }
  | {
      kind: 'private-or-error';
    };

// Deterministic mapping of the 11 verified active storefront product IDs to their
// canonical category slug (ensures 100% SSR == SPA parity even when feed items carry
// Google taxonomy strings instead of internal category keys).
const PRODUCT_ID_TO_CATEGORY_SLUG: Readonly<Record<string, string>> = {
  'prod-ceramic-mug': 'corporate-gifting-drinkware',
  'prod-canopy-kiosk': 'promotional-displays-signage',
  'prod-rollup-standee': 'promotional-displays-signage',
  'prod-visiting-card-300gsm': 'visiting-cards-printing',
  'prod-promo-table': 'promotional-displays-signage',
  'prod-branding-umbrella': 'promotional-displays-signage',
  'prod-plain-polo': 'custom-polo-t-shirts',
  'prod-polo-01': 'custom-polo-t-shirts',
  'prod-joab-coolmax': 'custom-polo-t-shirts',
  'prod-matty-polo': 'custom-polo-t-shirts',
  'prod-cotton-flexi-caps': 'custom-caps',
};

/**
 * Resolves the canonical SeoCategoryDefinition for any product (supports both
 * mockData Product objects and server ProductFeedItem snapshots).
 */
export function resolveSeoCategoryForProduct(
  product: Pick<StructuredDataProductInput, 'id' | 'category' | 'productType' | 'name'>
): SeoCategoryDefinition | undefined {
  const mappedSlug = PRODUCT_ID_TO_CATEGORY_SLUG[product.id];
  if (mappedSlug) {
    return SEO_CATEGORIES.find((c) => c.slug === mappedSlug);
  }

  if (product.category) {
    const direct = getCategoryForProduct({
      id: product.id,
      category: product.category,
      productType: product.productType,
      name: product.name,
    });
    if (direct) return direct;

    // Fallback for Google Product Taxonomy strings from dynamic feed rows
    const lowerTax = product.category.toLowerCase();
    if (lowerTax.includes('hat') || lowerTax.includes('cap')) {
      return findCategoryBySlugOrAlias('custom-caps');
    }
    if (lowerTax.includes('shirt') || lowerTax.includes('polo') || lowerTax.includes('apparel')) {
      return findCategoryBySlugOrAlias('custom-polo-t-shirts');
    }
    if (lowerTax.includes('mug') || lowerTax.includes('drinkware') || lowerTax.includes('gift')) {
      return findCategoryBySlugOrAlias('corporate-gifting-drinkware');
    }
    if (lowerTax.includes('business card') || lowerTax.includes('visiting')) {
      return findCategoryBySlugOrAlias('visiting-cards-printing');
    }
    if (
      lowerTax.includes('display') ||
      lowerTax.includes('signage') ||
      lowerTax.includes('umbrella') ||
      lowerTax.includes('canopy') ||
      lowerTax.includes('standee')
    ) {
      return findCategoryBySlugOrAlias('promotional-displays-signage');
    }
  }

  return undefined;
}

/**
 * Filters a product list strictly to products belonging to the given category slug.
 */
export function filterProductsForCategory<
  T extends Pick<StructuredDataProductInput, 'id' | 'category' | 'productType' | 'name'>,
>(products: ReadonlyArray<T>, categorySlug: string): T[] {
  return products.filter((p) => resolveSeoCategoryForProduct(p)?.slug === categorySlug);
}

function cleanText(input: string): string {
  return String(input || '').replace(/\s+/g, ' ').trim();
}

function formatSchemaPrice(amount: number): string {
  if (!Number.isFinite(amount)) return '0';
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

// ==============================================================================
// CORE BRAND ENTITIES (Organization + 2 Separate LocalBusiness + WebSite)
// ==============================================================================

export function buildOrganizationEntity(): Record<string, unknown> {
  return {
    '@type': 'Organization',
    '@id': SCHEMA_IDS.organization,
    name: BUSINESS_CONFIG.name,
    legalName: BUSINESS_CONFIG.legalName,
    url: `${CANONICAL_ORIGIN}/`,
    logo: {
      '@type': 'ImageObject',
      '@id': SCHEMA_IDS.logo,
      url: OFFICIAL_LOGO_URL,
      contentUrl: OFFICIAL_LOGO_URL,
      caption: BUSINESS_CONFIG.name,
    },
    image: { '@id': SCHEMA_IDS.logo },
    description: BUSINESS_CONFIG.tagline,
    taxID: BUSINESS_CONFIG.gstSupplier.gstin,
    telephone: BUSINESS_CONFIG.contact.phoneRaw,
    email: BUSINESS_CONFIG.contact.secondaryEmail,
    contactPoint: [
      {
        '@type': 'ContactPoint',
        telephone: BUSINESS_CONFIG.contact.phoneRaw,
        email: BUSINESS_CONFIG.contact.secondaryEmail,
        contactType: 'customer service',
        areaServed: BUSINESS_CONFIG.address.countryCode,
      },
      {
        '@type': 'ContactPoint',
        telephone: BUSINESS_CONFIG.contact.secondaryPhoneRaw,
        email: BUSINESS_CONFIG.contact.email,
        contactType: 'customer support',
        areaServed: BUSINESS_CONFIG.address.countryCode,
      },
    ],
    areaServed: {
      '@type': 'Country',
      name: BUSINESS_CONFIG.address.country,
    },
    subOrganization: [
      { '@id': SCHEMA_IDS.bachupallyLocation },
    ],
    hasMerchantReturnPolicy: { '@id': SCHEMA_IDS.returnPolicy },
    knowsAbout: [...TEQQNO_EDITORIAL_PROFILE.knowsAbout],
    sameAs: [
      BUSINESS_CONFIG.social.facebook,
      BUSINESS_CONFIG.social.instagram,
      BUSINESS_CONFIG.social.linkedin,
      BUSINESS_CONFIG.social.youtube,
      BUSINESS_CONFIG.social.pinterest,
    ],
  };
}

/**
 * Location A — Existing Bachupally Shop / Office (from BUSINESS_CONFIG.address)
 */
export function buildBachupallyLocationEntity(): Record<string, unknown> {
  return {
    '@type': 'LocalBusiness',
    '@id': SCHEMA_IDS.bachupallyLocation,
    name: `${BUSINESS_CONFIG.name} — Bachupally Office`,
    description: `${BUSINESS_CONFIG.name} custom and digital printing shop and office in ${BUSINESS_CONFIG.address.locality}, ${BUSINESS_CONFIG.address.city}, ${BUSINESS_CONFIG.address.state}.`,
    url: `${CANONICAL_ORIGIN}/`,
    logo: { '@id': SCHEMA_IDS.logo },
    image: DEFAULT_OG_IMAGE_URL,
    priceRange: '₹₹',
    currenciesAccepted: 'INR',
    paymentAccepted: 'UPI, Credit Card, Debit Card, Net Banking, Razorpay, Bank Transfer',
    telephone: BUSINESS_CONFIG.contact.phoneRaw,
    email: BUSINESS_CONFIG.contact.secondaryEmail,
    contactPoint: [
      {
        '@type': 'ContactPoint',
        telephone: BUSINESS_CONFIG.contact.phoneRaw,
        contactType: 'customer service',
        areaServed: BUSINESS_CONFIG.address.countryCode,
      },
      {
        '@type': 'ContactPoint',
        telephone: BUSINESS_CONFIG.contact.secondaryPhoneRaw,
        contactType: 'sales',
        areaServed: BUSINESS_CONFIG.address.countryCode,
      },
    ],
    hasMap: BUSINESS_CONFIG.maps.directionsUrl,
    parentOrganization: { '@id': SCHEMA_IDS.organization },
    address: {
      '@type': 'PostalAddress',
      streetAddress: `${BUSINESS_CONFIG.address.line1}, ${BUSINESS_CONFIG.address.locality}`,
      addressLocality: BUSINESS_CONFIG.address.city,
      addressRegion: BUSINESS_CONFIG.address.state,
      postalCode: BUSINESS_CONFIG.address.pincode,
      addressCountry: BUSINESS_CONFIG.address.countryCode,
    },
    areaServed: [
      {
        '@type': 'City',
        name: BUSINESS_CONFIG.address.city,
      },
      {
        '@type': 'State',
        name: BUSINESS_CONFIG.address.state,
      },
      {
        '@type': 'Country',
        name: BUSINESS_CONFIG.address.country,
      },
    ],
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: BUSINESS_CONFIG.contact.openingHours.daysOfWeek.map(
          (day) => `https://schema.org/${day}`
        ),
        opens: BUSINESS_CONFIG.contact.openingHours.opens,
        closes: BUSINESS_CONFIG.contact.openingHours.closes,
      },
    ],
    knowsAbout: [
      'Custom Printing',
      'Digital Printing',
      'Visiting Card Printing',
      'Custom Polo T-Shirt Printing',
      'Ceramic Mug Printing',
      'Corporate Gifts',
      'Promotional Displays and Signage',
    ],
    sameAs: [
      BUSINESS_CONFIG.social.facebook,
      BUSINESS_CONFIG.social.instagram,
      BUSINESS_CONFIG.social.linkedin,
      BUSINESS_CONFIG.social.youtube,
      BUSINESS_CONFIG.social.pinterest,
    ],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'TeqqnoWorld Custom & Digital Printing Services',
      itemListElement: [
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: 'Visiting Card Printing',
            url: buildCanonicalUrl('/category/visiting-cards-printing'),
          },
        },
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: 'Custom Polo T-Shirt Printing',
            url: buildCanonicalUrl('/category/custom-polo-t-shirts'),
          },
        },
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: 'Ceramic Mug & Corporate Gift Printing',
            url: buildCanonicalUrl('/category/corporate-gifting-drinkware'),
          },
        },
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: 'Promotional Displays & Signage Printing',
            url: buildCanonicalUrl('/category/promotional-displays-signage'),
          },
        },
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: 'Custom Cotton Cap Printing',
            url: buildCanonicalUrl('/category/custom-caps'),
          },
        },
      ],
    },
  };
}

/**
 * Location B — GST Principal Place of Business (Telangana, GST State Code: 36)
 */
export function buildGstPrincipalLocationEntity(): Record<string, unknown> {
  const gstAddress = BUSINESS_CONFIG.gstSupplier.gstAddressAmendmentVerified
    ? BUSINESS_CONFIG.gstSupplier.targetRegisteredAddressStructured
    : BUSINESS_CONFIG.gstSupplier.currentRegisteredAddressStructured;

  return {
    '@type': 'LocalBusiness',
    '@id': SCHEMA_IDS.gstPrincipalLocation,
    name: `${BUSINESS_CONFIG.name} — GST Principal Place of Business`,
    description: `GST Principal Place of Business for ${BUSINESS_CONFIG.name} in ${BUSINESS_CONFIG.legal.gstState} (GST State Code: ${BUSINESS_CONFIG.legal.gstStateCode}).`,
    url: `${CANONICAL_ORIGIN}/`,
    image: DEFAULT_OG_IMAGE_URL,
    telephone: BUSINESS_CONFIG.contact.phoneRaw,
    email: BUSINESS_CONFIG.contact.secondaryEmail,
    contactPoint: [
      {
        '@type': 'ContactPoint',
        telephone: BUSINESS_CONFIG.contact.phoneRaw,
        contactType: 'customer service',
        areaServed: BUSINESS_CONFIG.address.countryCode,
      },
      {
        '@type': 'ContactPoint',
        telephone: BUSINESS_CONFIG.contact.secondaryPhoneRaw,
        contactType: 'sales',
        areaServed: BUSINESS_CONFIG.address.countryCode,
      },
    ],
    parentOrganization: { '@id': SCHEMA_IDS.organization },
    address: {
      '@type': 'PostalAddress',
      streetAddress: gstAddress.streetAddress,
      addressLocality: gstAddress.addressLocality,
      addressRegion: gstAddress.addressRegion,
      postalCode: gstAddress.postalCode,
      addressCountry: gstAddress.addressCountry,
    },
    areaServed: [
      {
        '@type': 'City',
        name: BUSINESS_CONFIG.address.city,
      },
      {
        '@type': 'State',
        name: BUSINESS_CONFIG.legal.gstState,
      },
    ],
  };
}

export function buildWebSiteEntity(): Record<string, unknown> {
  return {
    '@type': 'WebSite',
    '@id': SCHEMA_IDS.website,
    name: BUSINESS_CONFIG.name,
    url: `${CANONICAL_ORIGIN}/`,
    inLanguage: 'en-IN',
    publisher: { '@id': SCHEMA_IDS.organization },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${CANONICAL_ORIGIN}/catalog?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

/**
 * Single canonical MerchantReturnPolicy entity linked via @id from Organization and Product Offers.
 * Truthfully declares MerchantReturnNotPermitted (No Return / Replacement Only for verified
 * damaged, cracked, defective, or incorrect items reported within 24 hours with unboxing video proof).
 * Omits unsupported or misleading fields (no merchantReturnDays, no refundType, no returnFees).
 */
export function buildMerchantReturnPolicyEntity(): Record<string, unknown> {
  return {
    '@type': 'MerchantReturnPolicy',
    '@id': SCHEMA_IDS.returnPolicy,
    name: 'TeqqnoWorld Return and Replacement Policy (No Return / Replacement Only)',
    description:
      'TeqqnoWorld follows a No Return / Replacement Only policy. Returns or refunds for change-of-mind reasons are not permitted. Replacement may be considered for damaged, cracked, broken, defective, or incorrect products reported within 24 hours of receiving the parcel with clear continuous unboxing video proof, subject to verification and applicable consumer protection laws.',
    applicableCountry: BUSINESS_CONFIG.address.countryCode,
    returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
    merchantReturnLink: RETURN_POLICY_URL,
    url: RETURN_POLICY_URL,
  };
}

function buildCoreEntities(): Record<string, unknown>[] {
  return [
    buildOrganizationEntity(),
    buildMerchantReturnPolicyEntity(),
    buildBachupallyLocationEntity(),
    buildWebSiteEntity(),
  ];
}

// ==============================================================================
// BREADCRUMB, COLLECTION, ITEMLIST & PRODUCT BUILDERS
// ==============================================================================

function buildBreadcrumbListEntity(
  breadcrumbId: string,
  items: ReadonlyArray<{ name: string; url: string }>
): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    '@id': breadcrumbId,
    itemListElement: items.map((entry, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: entry.name,
      item: entry.url,
    })),
  };
}

function buildItemListEntity(
  itemListId: string,
  listName: string,
  products: ReadonlyArray<StructuredDataProductInput>
): Record<string, unknown> {
  return {
    '@type': 'ItemList',
    '@id': itemListId,
    name: listName,
    numberOfItems: products.length,
    itemListElement: products.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: buildCanonicalUrl(getProductPath(product.slug)),
      name: getProductH1(product.id, product.name),
    })),
  };
}

function buildUnitPriceSpecifications(rule: ProductPricingRule): Record<string, unknown>[] {
  return rule.slabs.map((slab) => {
    const minVal = Math.max(rule.moq, slab.minQty);
    return {
      '@type': 'UnitPriceSpecification',
      price: formatSchemaPrice(slab.pricePerUnit),
      priceCurrency: 'INR',
      eligibleQuantity: {
        '@type': 'QuantitativeValue',
        minValue: minVal,
        maxValue: slab.maxQty,
        unitText: rule.unitLabel,
      },
    };
  });
}

const SCHEMA_PRICE_VALID_UNTIL = '2027-12-31';

function buildFreeIndiaShippingDetails(): Record<string, unknown> {
  return {
    '@type': 'OfferShippingDetails',
    shippingRate: {
      '@type': 'MonetaryAmount',
      value: '0',
      currency: 'INR',
    },
    shippingDestination: {
      '@type': 'DefinedRegion',
      addressCountry: BUSINESS_CONFIG.address.countryCode,
    },
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: {
        '@type': 'QuantitativeValue',
        minValue: 1,
        maxValue: 2,
        unitCode: 'DAY',
      },
      transitTime: {
        '@type': 'QuantitativeValue',
        minValue: 2,
        maxValue: 5,
        unitCode: 'DAY',
      },
    },
  };
}

function buildSingleRuleOffer(
  rule: ProductPricingRule,
  canonicalUrl: string,
  options?: {
    offerName?: string;
    verifiedAvailability?: StructuredDataProductInput['verifiedAvailability'];
  }
): Record<string, unknown> {
  const baseSlab = rule.slabs[0];
  const offer: Record<string, unknown> = {
    '@type': 'Offer',
    url: canonicalUrl,
    priceCurrency: 'INR',
    price: formatSchemaPrice(baseSlab.pricePerUnit),
    priceValidUntil: SCHEMA_PRICE_VALID_UNTIL,
    itemCondition: 'https://schema.org/NewCondition',
    seller: { '@id': SCHEMA_IDS.organization },
    hasMerchantReturnPolicy: { '@id': SCHEMA_IDS.returnPolicy },
    shippingDetails: buildFreeIndiaShippingDetails(),
    eligibleQuantity: {
      '@type': 'QuantitativeValue',
      minValue: rule.moq,
      maxValue: rule.maxQty,
      unitText: rule.unitLabel,
    },
  };

  if (options?.offerName) {
    offer.name = options.offerName;
  }

  if (options?.verifiedAvailability) {
    offer.availability = `https://schema.org/${options.verifiedAvailability}`;
  }

  if (rule.slabs.length > 1) {
    offer.priceSpecification = buildUnitPriceSpecifications(rule);
  }

  return offer;
}

function buildProductOffers(
  product: StructuredDataProductInput,
  canonicalUrl: string
): Record<string, unknown> | undefined {
  // Special case: Canopy Kiosk has two verified size variants (4×4 ft & 8×8 ft)
  if (product.id === 'prod-canopy-kiosk' || product.slug === 'promotional-canopy-kiosk') {
    const rule4x4 = PRODUCT_PRICING_RULES['canopy-4x4'];
    const rule8x8 = PRODUCT_PRICING_RULES['canopy-8x8'];
    const allPrices = [
      ...rule4x4.slabs.map((s) => s.pricePerUnit),
      ...rule8x8.slabs.map((s) => s.pricePerUnit),
    ];
    const lowPrice = Math.min(...allPrices);
    const highPrice = Math.max(...allPrices);

    return {
      '@type': 'AggregateOffer',
      url: canonicalUrl,
      priceCurrency: 'INR',
      lowPrice: formatSchemaPrice(lowPrice),
      highPrice: formatSchemaPrice(highPrice),
      offerCount: 2,
      offers: [
        buildSingleRuleOffer(rule4x4, canonicalUrl, {
          offerName: '4 × 4 ft Promotional Canopy Kiosk',
          verifiedAvailability: product.verifiedAvailability,
        }),
        buildSingleRuleOffer(rule8x8, canonicalUrl, {
          offerName: '8 × 8 ft Promotional Canopy Kiosk',
          verifiedAvailability: product.verifiedAvailability,
        }),
      ],
    };
  }

  // Known storefront products with verified pricingRules.ts entries
  const isKnownStorefrontProduct = Boolean(PRODUCT_ID_TO_CATEGORY_SLUG[product.id]);
  if (isKnownStorefrontProduct) {
    const ruleKey = resolvePricingRuleKey(product.id || product.slug);
    const rule = PRODUCT_PRICING_RULES[ruleKey];
    if (rule && rule.slabs.length > 0) {
      return buildSingleRuleOffer(rule, canonicalUrl, {
        verifiedAvailability: product.verifiedAvailability,
      });
    }
  }

  // Fallback for any future database-added product with a verified positive basePrice
  if (typeof product.basePrice === 'number' && Number.isFinite(product.basePrice) && product.basePrice > 0) {
    const fallbackOffer: Record<string, unknown> = {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: 'INR',
      price: formatSchemaPrice(product.basePrice),
      priceValidUntil: SCHEMA_PRICE_VALID_UNTIL,
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': SCHEMA_IDS.organization },
      hasMerchantReturnPolicy: { '@id': SCHEMA_IDS.returnPolicy },
      shippingDetails: buildFreeIndiaShippingDetails(),
    };
    if (product.moq && product.moq > 1) {
      fallbackOffer.eligibleQuantity = {
        '@type': 'QuantitativeValue',
        minValue: product.moq,
      };
    }
    if (product.verifiedAvailability) {
      fallbackOffer.availability = `https://schema.org/${product.verifiedAvailability}`;
    }
    return fallbackOffer;
  }

  return undefined;
}

function buildProductEntity(
  product: StructuredDataProductInput,
  canonicalUrl: string,
  category?: SeoCategoryDefinition
): Record<string, unknown> {
  const displayName = getProductH1(product.id, product.name);
  const imageUrl = getProductSocialImageUrl(product.id, product.imageUrl);
  const seoEntry = getProductKeywordEntry(product.id);
  const entity: Record<string, unknown> = {
    '@type': 'Product',
    '@id': `${canonicalUrl}#product`,
    name: displayName,
    description: cleanText(seoEntry?.overview || product.description),
    image: [imageUrl],
    url: canonicalUrl,
    sku: product.id.toUpperCase(),
    brand: {
      '@type': 'Brand',
      name: BUSINESS_CONFIG.brandName,
    },
  };

  if (category) {
    entity.category = category.name;
  }

  if (seoEntry?.materialLabel) {
    entity.material = seoEntry.materialLabel;
  }

  if (seoEntry?.colorSummary) {
    entity.color = seoEntry.colorSummary;
  }

  if (Array.isArray(seoEntry?.specs) && seoEntry.specs.length > 0) {
    entity.additionalProperty = seoEntry.specs.map((spec) => ({
      '@type': 'PropertyValue',
      name: spec.label,
      value: spec.value,
    }));
  }

  const offers = buildProductOffers(product, canonicalUrl);
  if (offers) {
    entity.offers = offers;
  }

  // Emit AggregateRating and Review nodes ONLY when genuine published reviews exist
  const revAgg = product.verifiedReviewAggregate;
  if (
    revAgg &&
    typeof revAgg.reviewCount === 'number' &&
    revAgg.reviewCount > 0 &&
    typeof revAgg.ratingValue === 'number' &&
    revAgg.ratingValue >= 1 &&
    revAgg.ratingValue <= 5
  ) {
    entity.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(revAgg.ratingValue.toFixed(1)),
      reviewCount: Math.round(revAgg.reviewCount),
      bestRating: 5,
      worstRating: 1,
    };

    if (Array.isArray(revAgg.reviews) && revAgg.reviews.length > 0) {
      entity.review = revAgg.reviews.slice(0, 5).map((r) => ({
        '@type': 'Review',
        author: {
          '@type': 'Person',
          name: cleanText(r.authorName),
        },
        datePublished: r.datePublished.slice(0, 10),
        ...(r.headline ? { name: cleanText(r.headline) } : {}),
        reviewBody: cleanText(r.reviewBody),
        reviewRating: {
          '@type': 'Rating',
          ratingValue: Math.max(1, Math.min(5, Math.round(r.ratingValue))),
          bestRating: 5,
          worstRating: 1,
        },
      }));
    }
  }

  return entity;
}

function buildFaqPageEntity(
  faqId: string,
  pageUrl: string,
  faqs: ReadonlyArray<ProductSeoFaqItem>
): Record<string, unknown> {
  return {
    '@type': 'FAQPage',
    '@id': faqId,
    url: pageUrl,
    inLanguage: 'en-IN',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: cleanText(faq.question),
      acceptedAnswer: {
        '@type': 'Answer',
        text: cleanText(faq.answer),
      },
    })),
  };
}

function buildSpeakableSpecification(
  cssSelector: string[] = ['h1', 'main p']
): Record<string, unknown> {
  return {
    '@type': 'SpeakableSpecification',
    cssSelector,
  };
}

function buildOrderingHowToEntity(id: string, pageUrl: string): Record<string, unknown> {
  return {
    '@type': 'HowTo',
    '@id': id,
    name: 'How to Order Custom Logo Printed Merchandise from TeqqnoWorld',
    description:
      'Step-by-step guide to ordering custom polo T-shirts, 300 GSM visiting cards, ceramic mugs, cotton caps, and exhibition displays online with GST-inclusive pricing and free Pan-India delivery.',
    inLanguage: 'en-IN',
    totalTime: 'PT10M',
    url: pageUrl,
    step: AEO_ORDERING_HOWTO_STEPS.map((item, idx) => ({
      '@type': 'HowToStep',
      position: idx + 1,
      name: item.name,
      text: item.text,
      url: buildCanonicalUrl(item.targetPath),
    })),
  };
}

// ==============================================================================
// MAIN PAGE GRAPH BUILDER
// ==============================================================================

/**
 * Generates the single unified JSON-LD `@graph` document for any route.
 * Returns `null` for private (`noindex`) and 404 routes so no commerce schema
 * is emitted on non-indexable pages.
 */
export function buildPageStructuredData(input: StructuredDataPageInput): JsonLdDocument | null {
  if (input.kind === 'private-or-error') {
    return null;
  }

  const graph: Record<string, unknown>[] = [...buildCoreEntities()];

  if (input.kind === 'home') {
    const homeUrl = buildCanonicalUrl('/');
    const breadcrumbId = `${CANONICAL_ORIGIN}/#breadcrumb`;
    graph.push(
      {
        '@type': 'WebPage',
        '@id': `${CANONICAL_ORIGIN}/#webpage`,
        url: homeUrl,
        name: SEO_HOME_META.title,
        description: SEO_HOME_META.description,
        inLanguage: 'en-IN',
        isPartOf: { '@id': SCHEMA_IDS.website },
        about: { '@id': SCHEMA_IDS.organization },
        breadcrumb: { '@id': breadcrumbId },
        speakable: buildSpeakableSpecification(),
      },
      buildBreadcrumbListEntity(breadcrumbId, [{ name: 'Home', url: homeUrl }]),
      buildOrderingHowToEntity(`${CANONICAL_ORIGIN}/#howto-order`, homeUrl),
      buildFaqPageEntity(
        `${CANONICAL_ORIGIN}/#faq`,
        homeUrl,
        AEO_DIRECT_ANSWERS.map((item) => ({
          question: item.question,
          answer: item.directAnswer,
        }))
      )
    );
    return { '@context': 'https://schema.org', '@graph': graph };
  }

  if (input.kind === 'about') {
    const aboutUrl = buildCanonicalUrl(SEO_ABOUT_META.path);
    const breadcrumbId = `${aboutUrl}#breadcrumb`;
    graph.push(
      {
        '@type': 'AboutPage',
        '@id': `${aboutUrl}#webpage`,
        url: aboutUrl,
        name: SEO_ABOUT_META.title,
        description: SEO_ABOUT_META.description,
        inLanguage: 'en-IN',
        isPartOf: { '@id': SCHEMA_IDS.website },
        about: { '@id': SCHEMA_IDS.organization },
        mainEntity: { '@id': SCHEMA_IDS.organization },
        breadcrumb: { '@id': breadcrumbId },
        speakable: buildSpeakableSpecification(),
      },
      {
        '@type': 'Person',
        '@id': SCHEMA_IDS.editorialPerson,
        name: TEQQNO_EDITORIAL_PROFILE.authorName,
        jobTitle: TEQQNO_EDITORIAL_PROFILE.authorRole,
        description: TEQQNO_EDITORIAL_PROFILE.credentials,
        url: aboutUrl,
        worksFor: { '@id': SCHEMA_IDS.organization },
        knowsAbout: [...TEQQNO_EDITORIAL_PROFILE.knowsAbout],
      },
      buildBreadcrumbListEntity(breadcrumbId, [
        { name: 'Home', url: buildCanonicalUrl('/') },
        { name: 'About Us', url: aboutUrl },
      ]),
      buildFaqPageEntity(`${aboutUrl}#faq`, aboutUrl, SEO_ABOUT_FAQS)
    );
    return { '@context': 'https://schema.org', '@graph': graph };
  }

  if (input.kind === 'local-hyderabad') {
    const localUrl = buildCanonicalUrl(SEO_HYDERABAD_AEO_META.path);
    const breadcrumbId = `${localUrl}#breadcrumb`;
    const serviceId = `${localUrl}#service`;
    graph.push(
      {
        '@type': 'WebPage',
        '@id': `${localUrl}#webpage`,
        url: localUrl,
        name: SEO_HYDERABAD_AEO_META.title,
        description: SEO_HYDERABAD_AEO_META.description,
        inLanguage: 'en-IN',
        isPartOf: { '@id': SCHEMA_IDS.website },
        about: { '@id': SCHEMA_IDS.bachupallyLocation },
        mainEntity: { '@id': serviceId },
        breadcrumb: { '@id': breadcrumbId },
        speakable: buildSpeakableSpecification(),
      },
      {
        '@type': 'Service',
        '@id': serviceId,
        name: 'Custom & Digital Printing Services in Hyderabad',
        serviceType: 'Custom Printing, Embroidery, Corporate Gifting & Exhibition Signage',
        description: SEO_HYDERABAD_AEO_META.description,
        url: localUrl,
        provider: { '@id': SCHEMA_IDS.bachupallyLocation },
        areaServed: [
          { '@type': 'City', name: 'Hyderabad' },
          { '@type': 'AdministrativeArea', name: 'Bachupally' },
          { '@type': 'State', name: 'Telangana' },
          { '@type': 'Country', name: 'India' },
        ],
        offers: {
          '@type': 'Offer',
          priceCurrency: 'INR',
          availability: 'https://schema.org/InStock',
          seller: { '@id': SCHEMA_IDS.organization },
          shippingDetails: buildFreeIndiaShippingDetails(),
        },
      },
      buildOrderingHowToEntity(`${localUrl}#howto-order`, localUrl),
      buildBreadcrumbListEntity(breadcrumbId, [
        { name: 'Home', url: buildCanonicalUrl('/') },
        { name: 'Custom Printing in Hyderabad', url: localUrl },
      ]),
      buildFaqPageEntity(`${localUrl}#faq`, localUrl, SEO_HYDERABAD_AEO_FAQS)
    );
    return { '@context': 'https://schema.org', '@graph': graph };
  }

  if (input.kind === 'catalog') {
    const catalogUrl = buildCanonicalUrl('/catalog');
    const breadcrumbId = `${catalogUrl}#breadcrumb`;
    const itemListId = `${catalogUrl}#itemlist`;
    graph.push(
      {
        '@type': 'CollectionPage',
        '@id': `${catalogUrl}#collection`,
        url: catalogUrl,
        name: SEO_CATALOG_META.h1,
        description: SEO_CATALOG_META.description,
        inLanguage: 'en-IN',
        isPartOf: { '@id': SCHEMA_IDS.website },
        about: { '@id': SCHEMA_IDS.organization },
        breadcrumb: { '@id': breadcrumbId },
        mainEntity: { '@id': itemListId },
      },
      buildBreadcrumbListEntity(breadcrumbId, [
        { name: 'Home', url: buildCanonicalUrl('/') },
        { name: 'All Custom Products', url: catalogUrl },
      ]),
      buildItemListEntity(itemListId, SEO_CATALOG_META.h1, input.products)
    );
    if (SEO_CATALOG_FAQS.length > 0) {
      graph.push(buildFaqPageEntity(`${catalogUrl}#faq`, catalogUrl, SEO_CATALOG_FAQS));
    }
    return { '@context': 'https://schema.org', '@graph': graph };
  }

  if (input.kind === 'category') {
    const categoryUrl = buildCanonicalUrl(`/category/${input.category.slug}`);
    const breadcrumbId = `${categoryUrl}#breadcrumb`;
    const itemListId = `${categoryUrl}#itemlist`;
    const categoryProducts = filterProductsForCategory(input.products, input.category.slug);
    const categorySeoEntry = getCategoryKeywordEntry(input.category.slug);

    const collectionNode: Record<string, unknown> = {
      '@type': 'CollectionPage',
      '@id': `${categoryUrl}#collection`,
      url: categoryUrl,
      name: input.category.h1,
      description: input.category.description,
      inLanguage: 'en-IN',
      isPartOf: { '@id': SCHEMA_IDS.website },
      about: { '@id': SCHEMA_IDS.organization },
      breadcrumb: { '@id': breadcrumbId },
      mainEntity: { '@id': itemListId },
    };

    if (categorySeoEntry) {
      collectionNode.keywords = [
        categorySeoEntry.primaryKeyword,
        ...categorySeoEntry.secondaryKeywords.slice(0, 4),
      ].join(', ');
    }

    graph.push(
      collectionNode,
      buildBreadcrumbListEntity(breadcrumbId, [
        { name: 'Home', url: buildCanonicalUrl('/') },
        { name: input.category.name, url: categoryUrl },
      ]),
      buildItemListEntity(itemListId, input.category.name, categoryProducts)
    );

    if (categorySeoEntry && categorySeoEntry.faqs.length > 0) {
      graph.push(
        buildFaqPageEntity(`${categoryUrl}#faq`, categoryUrl, categorySeoEntry.faqs)
      );
    }

    return { '@context': 'https://schema.org', '@graph': graph };
  }

  if (input.kind === 'product') {
    const productUrl = buildCanonicalUrl(getProductPath(input.product.slug));
    const breadcrumbId = `${productUrl}#breadcrumb`;
    const productEntityId = `${productUrl}#product`;
    const category = resolveSeoCategoryForProduct(input.product);
    const displayName = getProductH1(input.product.id, input.product.name);
    const productSeoEntry = getProductKeywordEntry(input.product.id);

    const breadcrumbItems: Array<{ name: string; url: string }> = [
      { name: 'Home', url: buildCanonicalUrl('/') },
    ];
    if (category) {
      breadcrumbItems.push({
        name: category.name,
        url: buildCanonicalUrl(`/category/${category.slug}`),
      });
    } else {
      breadcrumbItems.push({
        name: 'Catalog',
        url: buildCanonicalUrl('/catalog'),
      });
    }
    breadcrumbItems.push({
      name: displayName,
      url: productUrl,
    });

    graph.push(
      {
        '@type': 'ItemPage',
        '@id': `${productUrl}#webpage`,
        url: productUrl,
        name: input.title,
        description: input.metaDescription,
        inLanguage: 'en-IN',
        isPartOf: { '@id': SCHEMA_IDS.website },
        breadcrumb: { '@id': breadcrumbId },
        mainEntity: { '@id': productEntityId },
      },
      buildBreadcrumbListEntity(breadcrumbId, breadcrumbItems),
      buildProductEntity(input.product, productUrl, category)
    );

    if (productSeoEntry && productSeoEntry.faqs.length > 0) {
      graph.push(
        buildFaqPageEntity(`${productUrl}#faq`, productUrl, productSeoEntry.faqs)
      );
    }

    return { '@context': 'https://schema.org', '@graph': graph };
  }

  if (input.kind === 'blog-list') {
    const listUrl = buildCanonicalUrl(input.path);
    const breadcrumbId = `${listUrl}#breadcrumb`;
    const blogId = `${listUrl}#blog`;

    graph.push(
      {
        '@type': 'CollectionPage',
        '@id': `${listUrl}#webpage`,
        url: listUrl,
        name: input.title,
        description: input.description,
        inLanguage: 'en-IN',
        isPartOf: { '@id': SCHEMA_IDS.website },
        about: { '@id': SCHEMA_IDS.organization },
        breadcrumb: { '@id': breadcrumbId },
        mainEntity: { '@id': blogId },
      },
      {
        '@type': 'Blog',
        '@id': blogId,
        url: listUrl,
        name: input.h1,
        description: input.description,
        inLanguage: 'en-IN',
        publisher: { '@id': SCHEMA_IDS.organization },
        blogPost: input.posts.slice(0, 20).map((p) => ({
          '@type': 'BlogPosting',
          headline: cleanText(p.title),
          description: cleanText(p.excerpt),
          url: buildCanonicalUrl(`/blogs/${encodeURIComponent(p.slug)}`),
          ...(p.publishedAt ? { datePublished: p.publishedAt } : {}),
        })),
      },
      buildBreadcrumbListEntity(breadcrumbId, [
        { name: 'Home', url: buildCanonicalUrl('/') },
        { name: input.h1, url: listUrl },
      ])
    );
    return { '@context': 'https://schema.org', '@graph': graph };
  }

  if (input.kind === 'blog-post') {
    const post = input.post;
    const postUrl = post.canonicalUrl && post.canonicalUrl.startsWith('https://')
      ? post.canonicalUrl
      : buildCanonicalUrl(`/blogs/${encodeURIComponent(post.slug)}`);
    const breadcrumbId = `${postUrl}#breadcrumb`;
    const articleId = `${postUrl}#article`;
    const resolvedImage = post.featuredImageUrl
      ? post.featuredImageUrl.startsWith('https://')
        ? post.featuredImageUrl
        : post.featuredImageUrl.startsWith('/')
          ? `${CANONICAL_ORIGIN}${post.featuredImageUrl}`
          : DEFAULT_OG_IMAGE_URL
      : DEFAULT_OG_IMAGE_URL;

    const blogPostingNode: Record<string, unknown> = {
      '@type': 'BlogPosting',
      '@id': articleId,
      mainEntityOfPage: { '@id': `${postUrl}#webpage` },
      url: postUrl,
      headline: cleanText(post.title),
      description: cleanText(post.metaDescription || post.excerpt),
      inLanguage: 'en-IN',
      image: {
        '@type': 'ImageObject',
        url: resolvedImage,
        ...(post.featuredImageWidth ? { width: post.featuredImageWidth } : {}),
        ...(post.featuredImageHeight ? { height: post.featuredImageHeight } : {}),
        ...(post.featuredImageAlt ? { caption: cleanText(post.featuredImageAlt) } : {}),
      },
      author: {
        '@type': 'Person',
        '@id': SCHEMA_IDS.editorialPerson,
        name: cleanText(post.authorName || TEQQNO_EDITORIAL_PROFILE.authorName),
        jobTitle: cleanText(post.authorRole || TEQQNO_EDITORIAL_PROFILE.authorRole),
        url: buildCanonicalUrl(TEQQNO_EDITORIAL_PROFILE.aboutPath),
        worksFor: { '@id': SCHEMA_IDS.organization },
        knowsAbout: [...TEQQNO_EDITORIAL_PROFILE.knowsAbout],
      },
      publisher: { '@id': SCHEMA_IDS.organization },
      isPartOf: { '@id': SCHEMA_IDS.website },
      speakable: buildSpeakableSpecification(['h1', 'article p']),
      ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
      ...(post.updatedAt ? { dateModified: post.updatedAt } : {}),
      ...(post.categoryName ? { articleSection: cleanText(post.categoryName) } : {}),
      ...(post.readingTimeMinutes
        ? { timeRequired: `PT${Math.max(1, Math.round(post.readingTimeMinutes))}M` }
        : {}),
    };

    const keywords = [
      ...(post.focusKeyword ? [cleanText(post.focusKeyword)] : []),
      ...(Array.isArray(post.tags) ? post.tags.map(cleanText) : []),
    ].filter(Boolean);
    if (keywords.length > 0) {
      blogPostingNode.keywords = keywords.join(', ');
    }

    graph.push(
      {
        '@type': 'WebPage',
        '@id': `${postUrl}#webpage`,
        url: postUrl,
        name: cleanText(post.seoTitle || post.title),
        description: cleanText(post.metaDescription || post.excerpt),
        inLanguage: 'en-IN',
        isPartOf: { '@id': SCHEMA_IDS.website },
        breadcrumb: { '@id': breadcrumbId },
        mainEntity: { '@id': articleId },
      },
      buildBreadcrumbListEntity(breadcrumbId, [
        { name: 'Home', url: buildCanonicalUrl('/') },
        { name: 'Blogs & Guides', url: buildCanonicalUrl('/blogs') },
        { name: cleanText(post.title), url: postUrl },
      ]),
      blogPostingNode
    );

    if (Array.isArray(post.faqs) && post.faqs.length > 0) {
      graph.push(buildFaqPageEntity(`${postUrl}#faq`, postUrl, post.faqs));
    }

    return { '@context': 'https://schema.org', '@graph': graph };
  }

  // Secondary public static / legal pages
  const pageUrl = buildCanonicalUrl(input.path);
  const breadcrumbId = `${pageUrl}#breadcrumb`;
  const pageType =
    input.pageType || (input.path === '/contact-us' ? 'ContactPage' : 'WebPage');

  const webPageNode: Record<string, unknown> = {
    '@type': pageType,
    '@id': `${pageUrl}#webpage`,
    url: pageUrl,
    name: input.title,
    description: input.description,
    inLanguage: 'en-IN',
    isPartOf: { '@id': SCHEMA_IDS.website },
    about: { '@id': SCHEMA_IDS.organization },
    breadcrumb: { '@id': breadcrumbId },
  };

  if (input.path === '/return-replacement-policy') {
    webPageNode.mainEntity = { '@id': SCHEMA_IDS.returnPolicy };
  }

  if (input.path === '/contact-us') {
    webPageNode.mainEntity = { '@id': SCHEMA_IDS.bachupallyLocation };
  }

  graph.push(
    webPageNode,
    buildBreadcrumbListEntity(breadcrumbId, [
      { name: 'Home', url: buildCanonicalUrl('/') },
      { name: input.h1, url: pageUrl },
    ])
  );

  if (input.path === '/bulk' && SEO_BULK_FAQS.length > 0) {
    graph.push(buildFaqPageEntity(`${pageUrl}#faq`, pageUrl, SEO_BULK_FAQS));
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}

/**
 * Safely serializes JSON-LD for embedding inside a `<script type="application/ld+json">` tag.
 * Escapes `<`, `\u2028`, and `\u2029` so script closing sequences can never break HTML parsing.
 */
export function serializeJsonLd(doc: JsonLdDocument): string {
  return JSON.stringify(doc)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
