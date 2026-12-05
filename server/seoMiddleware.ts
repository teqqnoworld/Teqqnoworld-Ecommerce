import type { Express, NextFunction, Request, Response } from 'express';
import {
  buildDynamicProductFeed,
  type ProductFeedItem,
  type ProductFeedOptions,
} from './productFeed.ts';
import {
  CANONICAL_ORIGIN,
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_OG_IMAGE_URL,
  PRIVATE_NOINDEX_PATHS,
  PRODUCT_ID_TO_CANONICAL_SLUG,
  SEO_AFFILIATE_PROGRAM_META,
  SEO_BLOGS_META,
  SEO_BULK_META,
  SEO_BUNDLE_BUILDER_META,
  SEO_CATALOG_META,
  SEO_CATEGORIES,
  SEO_GUIDES_META,
  SEO_HOME_META,
  SEO_LEGAL_PAGES,
  SEO_QUOTE_CALCULATOR_META,
  SEO_RESOURCES_META,
  buildCanonicalUrl,
  buildProductSeoDescription,
  buildProductSeoTitle,
  findCategoryBySlugOrAlias,
  getProductH1,
  getProductSocialImageUrl,
  resolveAbsoluteSocialImageUrl,
} from '../src/config/seoRoutes.ts';
import {
  JSONLD_SCRIPT_ID,
  buildPageStructuredData,
  serializeJsonLd,
  type JsonLdDocument,
  type StructuredDataProductInput,
} from '../src/config/structuredData.ts';
import { getPublishedReviewAggregateForSeo } from './reviewsRoutes.ts';
import {
  getCategoryKeywordEntry,
  getProductKeywordEntry,
  type CategoryKeywordEntry,
  type ProductKeywordEntry,
} from '../src/data/seoKeywordMap.ts';
import { BUSINESS_CONFIG } from '../src/config/business.ts';
import {
  AEO_CATALOG_COMPARISON_ROWS,
  AEO_DIRECT_ANSWERS,
  AEO_ORDERING_HOWTO_STEPS,
  HYDERABAD_SERVICE_AREAS,
  SEO_ABOUT_FAQS,
  SEO_ABOUT_META,
  SEO_HYDERABAD_AEO_FAQS,
  SEO_HYDERABAD_AEO_META,
} from '../src/config/aeoContent.ts';
import {
  PRODUCT_PRICING_RULES,
  resolvePricingRuleKey,
} from '../src/data/pricingRules.ts';
import { getProductTaxConfig } from '../src/data/taxConfig.ts';
import type { BlogStore } from './blogEngine.ts';
import { getIndexNowKey, getIndexNowKeyPath } from './indexNow.ts';

export interface SeoMiddlewareOptions extends ProductFeedOptions {
  blogStore?: BlogStore;
}

// ==============================================================================
// TEQQNOWORLD PHASE 1 SERVER-SIDE SEO ENGINE
// - Dynamic /robots.txt & /sitemap.xml (always canonical https://teqqnoworld.com)
// - Server-side 301 redirects for legacy product IDs, category aliases & slashes
// - Per-route HTML <head> meta/canonical/OG/Twitter/noindex injection
// - Real HTTP 404 Not Found responses for nonexistent routes
// ==============================================================================

const STATIC_ASSET_EXT_REGEX =
  /\.(js|mjs|cjs|ts|tsx|jsx|css|map|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|eot|otf|pdf|mp4|webm|mp3|wav|json|jsonl|csv|xml|txt)$/i;

const INDEX_ROBOTS =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
const NOINDEX_ROBOTS = 'noindex, nofollow';

export interface ResolvedSeoPage {
  statusCode: 200 | 404;
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogType: 'website' | 'product' | 'article';
  imageUrl: string;
  imageAlt: string;
  isPrivateNoindex: boolean;
  noscriptHtml: string;
  structuredData: JsonLdDocument | null;
}

function escapeHtmlAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function parsePriceAmount(priceStr: string): number {
  const match = String(priceStr || '').match(/([\d.]+)/);
  const val = match ? Number(match[1]) : 0;
  return Number.isFinite(val) ? val : 0;
}

function extractProductSlug(productUrl: string): string {
  try {
    const parsed = new URL(productUrl);
    const match = parsed.pathname.match(/^\/product\/([^/]+)$/);
    return match ? decodeURIComponent(match[1]) : '';
  } catch {
    return '';
  }
}

function mapFeedAvailabilityToSchema(
  availability?: ProductFeedItem['availability']
): StructuredDataProductInput['verifiedAvailability'] {
  if (availability === 'out_of_stock') return 'OutOfStock';
  if (availability === 'pre_order') return 'PreOrder';
  if (availability === 'backorder') return 'BackOrder';
  return 'InStock';
}

function feedItemToStructuredProduct(item: ProductFeedItem): StructuredDataProductInput {
  const verifiedReviewAggregate = getPublishedReviewAggregateForSeo(item.item_id);
  return {
    id: item.item_id,
    slug: extractProductSlug(item.url),
    name: item.title,
    description: item.description,
    category: item.product_category,
    basePrice: parsePriceAmount(item.price),
    imageUrl: item.image_url,
    verifiedAvailability: mapFeedAvailabilityToSchema(item.availability),
    ...(verifiedReviewAggregate ? { verifiedReviewAggregate } : {}),
  };
}

const SSR_FEED_CACHE_TTL_MS = 30_000;
let cachedSsrFeed: {
  key: string;
  expiresAt: number;
  items: ProductFeedItem[];
} | null = null;

async function getCachedActiveProducts(options: SeoMiddlewareOptions): Promise<ProductFeedItem[]> {
  const supabaseCfg = options.getSupabaseConfig();
  const cacheKey = `${options.rootDir}:${supabaseCfg.url}:${Boolean(supabaseCfg.apiKey)}`;
  const now = Date.now();
  if (cachedSsrFeed && cachedSsrFeed.key === cacheKey && cachedSsrFeed.expiresAt > now) {
    return cachedSsrFeed.items;
  }
  const items = await buildDynamicProductFeed(options);
  cachedSsrFeed = {
    key: cacheKey,
    expiresAt: now + SSR_FEED_CACHE_TTL_MS,
    items,
  };
  return items;
}

export function isNonHtmlRoutePath(pathname: string): boolean {
  if (
    pathname.startsWith('/api/') ||
    pathname === '/api' ||
    pathname.startsWith('/feeds/') ||
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/@') ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/node_modules/') ||
    pathname === '/health' ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml' ||
    pathname === '/llms.txt' ||
    pathname === '/llms-full.txt' ||
    pathname === getIndexNowKeyPath()
  ) {
    return true;
  }
  return STATIC_ASSET_EXT_REGEX.test(pathname);
}

function buildPrimaryNavHtml(): string {
  const categoryLinks = SEO_CATEGORIES.map(
    (c) => `<li><a href="/category/${escapeHtmlAttr(c.slug)}">${escapeHtmlAttr(c.name)}</a></li>`
  ).join('');
  const legalLinks = SEO_LEGAL_PAGES.map(
    (l) => `<li><a href="${escapeHtmlAttr(l.path)}">${escapeHtmlAttr(l.h1)}</a></li>`
  ).join('');
  return `<nav aria-label="Primary"><p><a href="/">TeqqnoWorld Home</a> | <a href="/catalog">All Custom Products</a> | <a href="/custom-printing-hyderabad">Custom Printing Hyderabad</a> | <a href="/about">About TeqqnoWorld</a> | <a href="/blogs">Buying Guides</a> | <a href="/bulk">Bulk Corporate RFQ</a> | <a href="/quote-calculator">Quote Calculator</a> | <a href="/bundle-builder">Gift Bundle Builder</a> | <a href="/contact-us">Contact Us</a></p><ul>${categoryLinks}</ul><ul>${legalLinks}</ul></nav>`;
}

function buildFaqSectionHtml(
  faqs?: ReadonlyArray<{ question: string; answer: string }>,
  heading = 'Frequently Asked Questions'
): string {
  if (!faqs || faqs.length === 0) return '';
  const items = faqs
    .map(
      (f) =>
        `<div><h3>${escapeHtmlAttr(f.question)}</h3><p>${escapeHtmlAttr(f.answer)}</p></div>`
    )
    .join('');
  return `<section><h2>${escapeHtmlAttr(heading)}</h2>${items}</section>`;
}

function buildVerifiedBusinessFooterHtml(): string {
  return `<section><h2>Verified Business Information</h2><p><strong>${escapeHtmlAttr(BUSINESS_CONFIG.name)}</strong> — ${escapeHtmlAttr(BUSINESS_CONFIG.address.full)}</p><p><strong>Phone:</strong> ${escapeHtmlAttr(BUSINESS_CONFIG.contact.phonesDisplay)} | <strong>WhatsApp:</strong> ${escapeHtmlAttr(BUSINESS_CONFIG.contact.whatsapp)} | <strong>Email:</strong> ${escapeHtmlAttr(BUSINESS_CONFIG.contact.email)} / ${escapeHtmlAttr(BUSINESS_CONFIG.contact.secondaryEmail)}</p><p><strong>Hours:</strong> ${escapeHtmlAttr(BUSINESS_CONFIG.contact.hours)} | <strong>GSTIN:</strong> ${escapeHtmlAttr(BUSINESS_CONFIG.gstSupplier.gstin)} | <strong>Shipping:</strong> FREE Pan-India delivery across 19,000+ PIN codes with GST-inclusive pricing.</p></section>`;
}

function buildCrawlableNoscript(params: {
  h1: string;
  summary: string;
  products?: ProductFeedItem[];
  extraSectionsHtml?: string;
}): string {
  const productLinks = (params.products || [])
    .slice(0, 15)
    .map((p) => {
      const slug = extractProductSlug(p.url);
      if (!slug) return '';
      return `<li><a href="/product/${escapeHtmlAttr(slug)}">${escapeHtmlAttr(getProductH1(p.item_id, p.title))} (${escapeHtmlAttr(p.price)})</a></li>`;
    })
    .filter(Boolean)
    .join('');

  return `<noscript><main style="max-width:960px;margin:24px auto;padding:16px;font-family:sans-serif;line-height:1.6"><h1>${escapeHtmlAttr(params.h1)}</h1><p>${escapeHtmlAttr(params.summary)}</p>${params.extraSectionsHtml || ''}${productLinks ? `<section><h2>Active Custom Printed Products</h2><ul>${productLinks}</ul></section>` : ''}${buildVerifiedBusinessFooterHtml()}${buildPrimaryNavHtml()}</main></noscript>`;
}

/**
 * Builds rich, factual non-JS crawlable HTML for Homepage & Catalog routes,
 * mirroring the visible Answer-First summary table and FAQs for AI retrieval bots.
 */
export function buildHomepageCrawlableNoscript(params: {
  h1: string;
  summary: string;
  products: ProductFeedItem[];
}): string {
  const comparisonRowsHtml = AEO_CATALOG_COMPARISON_ROWS.map(
    (r) =>
      `<tr><td><a href="${escapeHtmlAttr(r.href)}">${escapeHtmlAttr(r.category)}</a></td><td>${escapeHtmlAttr(r.materialSpec)}</td><td>${escapeHtmlAttr(r.moq)}</td><td>${escapeHtmlAttr(r.startingPrice)}</td><td>${escapeHtmlAttr(r.gstRate)}</td><td>${escapeHtmlAttr(r.turnaround)}</td></tr>`
  ).join('');

  const comparisonTableHtml = `<section><h2>Custom Printing Specifications, MOQ &amp; Pricing Comparison</h2><table><thead><tr><th>Category</th><th>Verified Material &amp; Specs</th><th>MOQ</th><th>Starting Price</th><th>GST</th><th>Turnaround</th></tr></thead><tbody>${comparisonRowsHtml}</tbody></table></section>`;

  const directAnswersHtml = buildFaqSectionHtml(
    AEO_DIRECT_ANSWERS.map((a) => ({ question: a.question, answer: a.directAnswer })),
    'Direct Answers — Custom Printing & Corporate Merchandise India'
  );

  return buildCrawlableNoscript({
    h1: params.h1,
    summary: params.summary,
    products: params.products,
    extraSectionsHtml: `${comparisonTableHtml}${directAnswersHtml}`,
  });
}

/**
 * Builds rich, factual non-JS crawlable HTML for Category pages, including a
 * side-by-side product comparison table, buying guide, use cases, and FAQs.
 */
export function buildCategoryCrawlableNoscript(params: {
  h1: string;
  intro: string;
  categoryName: string;
  products: ProductFeedItem[];
  catSeo?: CategoryKeywordEntry;
}): string {
  const guideHtml =
    params.catSeo?.buyingGuideParagraphs && params.catSeo.buyingGuideParagraphs.length > 0
      ? `<section><h2>${escapeHtmlAttr(params.categoryName)} Buying Guide</h2>${params.catSeo.buyingGuideParagraphs
          .map((p) => `<p>${escapeHtmlAttr(p)}</p>`)
          .join('')}</section>`
      : '';

  const tableRowsHtml = params.products
    .map((p) => {
      const slug = extractProductSlug(p.url);
      const productSeo = getProductKeywordEntry(p.item_id);
      const cleanName = getProductH1(p.item_id, p.title);
      const moqSpec = productSeo?.specs.find((s) => /moq|minimum/i.test(s.label))?.value || 'See product page';
      const materialVal = productSeo?.materialLabel || p.material || 'Verified commercial grade';
      const sizeVal = p.size || productSeo?.specs.find((s) => /size|dimension|capacity/i.test(s.label))?.value || 'Standard';
      return `<tr><td><a href="/product/${escapeHtmlAttr(slug)}">${escapeHtmlAttr(cleanName)}</a></td><td>${escapeHtmlAttr(p.price)}</td><td>${escapeHtmlAttr(materialVal)}</td><td>${escapeHtmlAttr(sizeVal)}</td><td>${escapeHtmlAttr(moqSpec)}</td></tr>`;
    })
    .join('');

  const compareTableHtml =
    tableRowsHtml
      ? `<section><h2>Compare ${escapeHtmlAttr(params.categoryName)} Options</h2><table><thead><tr><th>Product</th><th>Base Price (GST Incl.)</th><th>Material / Fabric</th><th>Sizes / Dimensions</th><th>MOQ</th></tr></thead><tbody>${tableRowsHtml}</tbody></table></section>`
      : '';

  const useCasesHtml =
    params.catSeo?.useCases && params.catSeo.useCases.length > 0
      ? `<section><h2>Suitable Business Use Cases</h2><ul>${params.catSeo.useCases
          .map((u) => `<li>${escapeHtmlAttr(u)}</li>`)
          .join('')}</ul></section>`
      : '';

  const faqHtml = buildFaqSectionHtml(params.catSeo?.faqs, `${params.categoryName} FAQs`);

  return buildCrawlableNoscript({
    h1: params.h1,
    summary: params.intro,
    products: params.products,
    extraSectionsHtml: `${compareTableHtml}${guideHtml}${useCasesHtml}${faqHtml}`,
  });
}

/**
 * Builds rich, factual non-JS crawlable HTML for Product Detail Pages, exposing
 * full verified specifications, customization details, bulk GST terms, use cases,
 * and FAQs to non-JS AI retrieval engines (zero cloaking — strictly mirrors UI data).
 */
export function buildProductCrawlableNoscript(params: {
  h1: string;
  product: ProductFeedItem;
  productSeo?: ProductKeywordEntry;
  relatedProducts: ProductFeedItem[];
}): string {
  const { product, productSeo } = params;

  const keyFactsHtml = `<section><h2>Key Commercial Facts</h2><ul><li><strong>Brand:</strong> ${escapeHtmlAttr(product.brand)}</li><li><strong>Starting Price:</strong> ${escapeHtmlAttr(product.price)} (GST-inclusive)</li><li><strong>Shipping:</strong> FREE Pan-India delivery (${escapeHtmlAttr(product.shipping)})</li><li><strong>Availability:</strong> ${escapeHtmlAttr(product.availability)}</li><li><strong>MPN:</strong> ${escapeHtmlAttr(product.mpn)}</li>${product.material ? `<li><strong>Material:</strong> ${escapeHtmlAttr(product.material)}</li>` : ''}${product.size ? `<li><strong>Available Sizes:</strong> ${escapeHtmlAttr(product.size)}</li>` : ''}${product.color ? `<li><strong>Colours:</strong> ${escapeHtmlAttr(product.color)}</li>` : ''}${productSeo ? `<li><strong>Category:</strong> <a href="/category/${escapeHtmlAttr(productSeo.categorySlug)}">${escapeHtmlAttr(productSeo.categoryName)}</a></li>` : ''}</ul></section>`;

  const specsTableHtml =
    productSeo?.specs && productSeo.specs.length > 0
      ? `<section><h2>Product Specifications</h2><table><thead><tr><th>Specification</th><th>Verified Value</th></tr></thead><tbody>${productSeo.specs
          .map((row) => `<tr><th>${escapeHtmlAttr(row.label)}</th><td>${escapeHtmlAttr(row.value)}</td></tr>`)
          .join('')}</tbody></table></section>`
      : '';

  const narrativeSectionsHtml = productSeo
    ? `<section><h2>Product Details &amp; Customization</h2><h3>Material &amp; Quality</h3><p>${escapeHtmlAttr(productSeo.materialAndQuality)}</p><h3>Customization &amp; Logo Printing</h3><p>${escapeHtmlAttr(productSeo.customizationAndLogoPrinting)}</p><h3>Available Sizes &amp; Colours</h3><p>${escapeHtmlAttr(productSeo.sizesAndColours)}</p><h3>Bulk Ordering &amp; GST Billing</h3><p>${escapeHtmlAttr(productSeo.bulkOrdering)}</p></section>`
    : '';

  const usesHtml =
    productSeo?.businessUses && productSeo.businessUses.length > 0
      ? `<section><h2>Suitable Business Uses</h2><ul>${productSeo.businessUses
          .map((u) => `<li>${escapeHtmlAttr(u)}</li>`)
          .join('')}</ul></section>`
      : '';

  const faqHtml = buildFaqSectionHtml(productSeo?.faqs, `${params.h1} — Frequently Asked Questions`);

  return buildCrawlableNoscript({
    h1: params.h1,
    summary: productSeo?.overview || product.description,
    products: params.relatedProducts,
    extraSectionsHtml: `${keyFactsHtml}${specsTableHtml}${narrativeSectionsHtml}${usesHtml}${faqHtml}`,
  });
}

/**
 * Resolves exact HTTP status code, SEO <head> metadata, canonical URL, and
 * crawlable <noscript> content for any incoming HTML route.
 */
export async function resolveSeoPageContext(
  rawPathname: string,
  options: SeoMiddlewareOptions
): Promise<ResolvedSeoPage> {
  const normalizedPath =
    rawPathname === '/' ? '/' : rawPathname.replace(/\/+$/, '') || '/';

  // 1. Private / Transactional routes (200 OK, strictly noindex, nofollow)
  if (
    PRIVATE_NOINDEX_PATHS.includes(normalizedPath) ||
    normalizedPath.startsWith('/admin/') ||
    normalizedPath.startsWith('/dashboard/') ||
    normalizedPath.startsWith('/affiliate-dashboard/')
  ) {
    const labelMap: Record<string, string> = {
      '/admin': 'Admin Portal | TeqqnoWorld',
      '/dashboard': 'Customer Dashboard | TeqqnoWorld',
      '/affiliate-dashboard': 'Affiliate Partner Dashboard | TeqqnoWorld',
      '/checkout': 'Checkout | TeqqnoWorld',
      '/orders': 'Orders & Tracking | TeqqnoWorld',
      '/order-action': 'Order Confirmation | TeqqnoWorld',
    };
    return {
      statusCode: 200,
      title: labelMap[normalizedPath] || 'Account | TeqqnoWorld',
      description: 'TeqqnoWorld account, partner, and order management portal.',
      canonicalUrl: buildCanonicalUrl(normalizedPath),
      robots: NOINDEX_ROBOTS,
      ogType: 'website',
      imageUrl: DEFAULT_OG_IMAGE_URL,
      imageAlt: 'TeqqnoWorld',
      isPrivateNoindex: true,
      noscriptHtml: '',
      structuredData: buildPageStructuredData({ kind: 'private-or-error' }),
    };
  }

  // 1B. Public Affiliate Credential Verification Page (/affiliate/verify/:code)
  if (normalizedPath.startsWith('/affiliate/verify/')) {
    return {
      statusCode: 200,
      title: 'Affiliate Partner Credential Verification | TeqqnoWorld',
      description: 'Verify an official TeqqnoWorld Affiliate Partner Certificate or Digital ID Card.',
      canonicalUrl: buildCanonicalUrl(normalizedPath),
      robots: NOINDEX_ROBOTS,
      ogType: 'website',
      imageUrl: DEFAULT_OG_IMAGE_URL,
      imageAlt: 'TeqqnoWorld Affiliate Verification',
      isPrivateNoindex: true,
      noscriptHtml: '',
      structuredData: buildPageStructuredData({ kind: 'private-or-error' }),
    };
  }

  // Load live active products (short-TTL cached for fast SSR TTFB)
  const activeProducts = await getCachedActiveProducts(options);
  const structuredProducts = activeProducts
    .map(feedItemToStructuredProduct)
    .filter((p) => Boolean(p.slug));

  // 2. Homepage
  if (normalizedPath === '/') {
    return {
      statusCode: 200,
      title: SEO_HOME_META.title,
      description: SEO_HOME_META.description,
      canonicalUrl: buildCanonicalUrl('/'),
      robots: INDEX_ROBOTS,
      ogType: 'website',
      imageUrl: DEFAULT_OG_IMAGE_URL,
      imageAlt: DEFAULT_OG_IMAGE_ALT,
      isPrivateNoindex: false,
      noscriptHtml: buildHomepageCrawlableNoscript({
        h1: SEO_HOME_META.h1,
        summary: SEO_HOME_META.description,
        products: activeProducts,
      }),
      structuredData: buildPageStructuredData({ kind: 'home' }),
    };
  }

  // 3. All Products Catalog
  if (normalizedPath === '/catalog') {
    return {
      statusCode: 200,
      title: SEO_CATALOG_META.title,
      description: SEO_CATALOG_META.description,
      canonicalUrl: buildCanonicalUrl('/catalog'),
      robots: INDEX_ROBOTS,
      ogType: 'website',
      imageUrl: DEFAULT_OG_IMAGE_URL,
      imageAlt: SEO_CATALOG_META.h1,
      isPrivateNoindex: false,
      noscriptHtml: buildHomepageCrawlableNoscript({
        h1: SEO_CATALOG_META.h1,
        summary: SEO_CATALOG_META.description,
        products: activeProducts,
      }),
      structuredData: buildPageStructuredData({
        kind: 'catalog',
        products: structuredProducts,
      }),
    };
  }

  // 4. Bulk / Tools routes
  if (normalizedPath === '/bulk') {
    return {
      statusCode: 200,
      title: SEO_BULK_META.title,
      description: SEO_BULK_META.description,
      canonicalUrl: buildCanonicalUrl('/bulk'),
      robots: INDEX_ROBOTS,
      ogType: 'website',
      imageUrl: DEFAULT_OG_IMAGE_URL,
      imageAlt: SEO_BULK_META.h1,
      isPrivateNoindex: false,
      noscriptHtml: buildCrawlableNoscript({
        h1: SEO_BULK_META.h1,
        summary: SEO_BULK_META.description,
      }),
      structuredData: buildPageStructuredData({
        kind: 'static',
        path: '/bulk',
        title: SEO_BULK_META.title,
        description: SEO_BULK_META.description,
        h1: SEO_BULK_META.h1,
      }),
    };
  }

  if (normalizedPath === '/quote-calculator') {
    return {
      statusCode: 200,
      title: SEO_QUOTE_CALCULATOR_META.title,
      description: SEO_QUOTE_CALCULATOR_META.description,
      canonicalUrl: buildCanonicalUrl('/quote-calculator'),
      robots: INDEX_ROBOTS,
      ogType: 'website',
      imageUrl: DEFAULT_OG_IMAGE_URL,
      imageAlt: SEO_QUOTE_CALCULATOR_META.h1,
      isPrivateNoindex: false,
      noscriptHtml: buildCrawlableNoscript({
        h1: SEO_QUOTE_CALCULATOR_META.h1,
        summary: SEO_QUOTE_CALCULATOR_META.description,
      }),
      structuredData: buildPageStructuredData({
        kind: 'static',
        path: '/quote-calculator',
        title: SEO_QUOTE_CALCULATOR_META.title,
        description: SEO_QUOTE_CALCULATOR_META.description,
        h1: SEO_QUOTE_CALCULATOR_META.h1,
      }),
    };
  }

  if (normalizedPath === '/bundle-builder') {
    return {
      statusCode: 200,
      title: SEO_BUNDLE_BUILDER_META.title,
      description: SEO_BUNDLE_BUILDER_META.description,
      canonicalUrl: buildCanonicalUrl('/bundle-builder'),
      robots: INDEX_ROBOTS,
      ogType: 'website',
      imageUrl: DEFAULT_OG_IMAGE_URL,
      imageAlt: SEO_BUNDLE_BUILDER_META.h1,
      isPrivateNoindex: false,
      noscriptHtml: buildCrawlableNoscript({
        h1: SEO_BUNDLE_BUILDER_META.h1,
        summary: SEO_BUNDLE_BUILDER_META.description,
      }),
      structuredData: buildPageStructuredData({
        kind: 'static',
        path: '/bundle-builder',
        title: SEO_BUNDLE_BUILDER_META.title,
        description: SEO_BUNDLE_BUILDER_META.description,
        h1: SEO_BUNDLE_BUILDER_META.h1,
      }),
    };
  }

  if (normalizedPath === '/affiliate-program') {
    return {
      statusCode: 200,
      title: SEO_AFFILIATE_PROGRAM_META.title,
      description: SEO_AFFILIATE_PROGRAM_META.description,
      canonicalUrl: buildCanonicalUrl('/affiliate-program'),
      robots: INDEX_ROBOTS,
      ogType: 'website',
      imageUrl: DEFAULT_OG_IMAGE_URL,
      imageAlt: SEO_AFFILIATE_PROGRAM_META.h1,
      isPrivateNoindex: false,
      noscriptHtml: buildCrawlableNoscript({
        h1: SEO_AFFILIATE_PROGRAM_META.h1,
        summary: SEO_AFFILIATE_PROGRAM_META.description,
      }),
      structuredData: buildPageStructuredData({
        kind: 'static',
        path: '/affiliate-program',
        title: SEO_AFFILIATE_PROGRAM_META.title,
        description: SEO_AFFILIATE_PROGRAM_META.description,
        h1: SEO_AFFILIATE_PROGRAM_META.h1,
      }),
    };
  }

  // 4B. Dedicated AEO Entity Page (/about)
  if (normalizedPath === SEO_ABOUT_META.path) {
    const aboutFaqHtml = SEO_ABOUT_FAQS.map(
      (f) => `<h3>${escapeHtmlAttr(f.question)}</h3><p>${escapeHtmlAttr(f.answer)}</p>`
    ).join('');
    return {
      statusCode: 200,
      title: SEO_ABOUT_META.title,
      description: SEO_ABOUT_META.description,
      canonicalUrl: buildCanonicalUrl(SEO_ABOUT_META.path),
      robots: INDEX_ROBOTS,
      ogType: 'website',
      imageUrl: DEFAULT_OG_IMAGE_URL,
      imageAlt: SEO_ABOUT_META.h1,
      isPrivateNoindex: false,
      noscriptHtml: `<noscript><main style="max-width:960px;margin:24px auto;padding:16px;font-family:sans-serif;line-height:1.6"><h1>${escapeHtmlAttr(SEO_ABOUT_META.h1)}</h1><p>${escapeHtmlAttr(SEO_ABOUT_META.description)}</p><p><strong>Official Studio Address:</strong> ${escapeHtmlAttr(BUSINESS_CONFIG.address.full)}</p><p><strong>Phone:</strong> ${escapeHtmlAttr(BUSINESS_CONFIG.contact.phonesDisplay)} | <strong>Hours:</strong> ${escapeHtmlAttr(BUSINESS_CONFIG.contact.hours)}</p>${aboutFaqHtml}<p><a href="/catalog">Browse Catalog</a> | <a href="/custom-printing-hyderabad">Hyderabad Local Printing</a> | <a href="/contact-us">Contact Us</a></p></main></noscript>`,
      structuredData: buildPageStructuredData({ kind: 'about' }),
    };
  }

  // 4C. Local AEO Service Landing Page (/custom-printing-hyderabad)
  if (normalizedPath === SEO_HYDERABAD_AEO_META.path) {
    const localFaqHtml = SEO_HYDERABAD_AEO_FAQS.map(
      (f) => `<h3>${escapeHtmlAttr(f.question)}</h3><p>${escapeHtmlAttr(f.answer)}</p>`
    ).join('');
    const areasList = HYDERABAD_SERVICE_AREAS.join(', ');
    return {
      statusCode: 200,
      title: SEO_HYDERABAD_AEO_META.title,
      description: SEO_HYDERABAD_AEO_META.description,
      canonicalUrl: buildCanonicalUrl(SEO_HYDERABAD_AEO_META.path),
      robots: INDEX_ROBOTS,
      ogType: 'website',
      imageUrl: DEFAULT_OG_IMAGE_URL,
      imageAlt: SEO_HYDERABAD_AEO_META.h1,
      isPrivateNoindex: false,
      noscriptHtml: `<noscript><main style="max-width:960px;margin:24px auto;padding:16px;font-family:sans-serif;line-height:1.6"><h1>${escapeHtmlAttr(SEO_HYDERABAD_AEO_META.h1)}</h1><p>${escapeHtmlAttr(SEO_HYDERABAD_AEO_META.description)}</p><p><strong>Bachupally Studio:</strong> ${escapeHtmlAttr(BUSINESS_CONFIG.address.full)} | <strong>Service Areas:</strong> ${escapeHtmlAttr(areasList)}</p>${localFaqHtml}<p><a href="/catalog">Explore All Products</a> | <a href="/about">About TeqqnoWorld</a> | <a href="/bulk">Bulk Corporate Quote</a></p></main></noscript>`,
      structuredData: buildPageStructuredData({ kind: 'local-hyderabad' }),
    };
  }

  // 5. Category Landing Pages (/category/<slug>)
  if (normalizedPath.startsWith('/category/')) {
    const slug = decodeURIComponent(normalizedPath.slice('/category/'.length));
    const category = SEO_CATEGORIES.find((c) => c.slug === slug);
    if (category) {
      const catSeo = getCategoryKeywordEntry(category.slug);
      const categoryActiveProducts = catSeo
        ? activeProducts.filter((p) => catSeo.activeProductIds.includes(p.item_id))
        : activeProducts;

      return {
        statusCode: 200,
        title: category.title,
        description: category.description,
        canonicalUrl: buildCanonicalUrl(`/category/${category.slug}`),
        robots: INDEX_ROBOTS,
        ogType: 'website',
        imageUrl: `${CANONICAL_ORIGIN}${category.image}`,
        imageAlt: category.h1,
        isPrivateNoindex: false,
        noscriptHtml: buildCategoryCrawlableNoscript({
          h1: category.h1,
          intro: category.intro,
          categoryName: category.name,
          products: categoryActiveProducts.length > 0 ? categoryActiveProducts : activeProducts,
          catSeo,
        }),
        structuredData: buildPageStructuredData({
          kind: 'category',
          category,
          products: structuredProducts,
        }),
      };
    }
  }

  // 6. Product Detail Pages (/product/<slug>)
  if (normalizedPath.startsWith('/product/')) {
    const rawSlug = normalizedPath.slice('/product/'.length);
    let slug = rawSlug;
    try {
      slug = decodeURIComponent(rawSlug);
    } catch {
      // invalid encoding falls through to 404
    }

    const matchedProduct = activeProducts.find((item) => {
      const itemSlug = extractProductSlug(item.url);
      return itemSlug.toLowerCase() === slug.toLowerCase();
    });

    if (matchedProduct) {
      const canonicalSlug = extractProductSlug(matchedProduct.url);
      const priceNum = parsePriceAmount(matchedProduct.price);
      const cleanProductH1 = getProductH1(matchedProduct.item_id, matchedProduct.title);
      const productSeo = getProductKeywordEntry(matchedProduct.item_id);
      const title = buildProductSeoTitle(matchedProduct.item_id, matchedProduct.title);
      const description = buildProductSeoDescription({
        productId: matchedProduct.item_id,
        name: matchedProduct.title,
        description: matchedProduct.description,
        priceInr: priceNum,
      });

      const curatedRelated = productSeo
        ? productSeo.recommendedRelatedIds
            .map((id) => activeProducts.find((p) => p.item_id === id))
            .filter((p): p is ProductFeedItem => Boolean(p))
        : [];
      const relatedProductsForNoscript =
        curatedRelated.length > 0
          ? curatedRelated
          : activeProducts.filter((p) => p.item_id !== matchedProduct.item_id).slice(0, 6);

      return {
        statusCode: 200,
        title,
        description,
        canonicalUrl: buildCanonicalUrl(`/product/${canonicalSlug}`),
        robots: INDEX_ROBOTS,
        ogType: 'product',
        imageUrl: getProductSocialImageUrl(matchedProduct.item_id, matchedProduct.image_url),
        imageAlt: productSeo?.cardImageAlt || cleanProductH1,
        isPrivateNoindex: false,
        noscriptHtml: buildProductCrawlableNoscript({
          h1: cleanProductH1,
          product: matchedProduct,
          productSeo,
          relatedProducts: relatedProductsForNoscript,
        }),
        structuredData: buildPageStructuredData({
          kind: 'product',
          product: feedItemToStructuredProduct(matchedProduct),
          title,
          metaDescription: description,
        }),
      };
    }
  }

  // 6B. Public Blog / Guides / Resources Center (/blogs, /guides, /resources)
  if (
    normalizedPath === '/blogs' ||
    normalizedPath === '/guides' ||
    normalizedPath === '/resources'
  ) {
    const meta =
      normalizedPath === '/guides'
        ? SEO_GUIDES_META
        : normalizedPath === '/resources'
          ? SEO_RESOURCES_META
          : SEO_BLOGS_META;
    const contentKind =
      normalizedPath === '/guides'
        ? 'guide'
        : normalizedPath === '/resources'
          ? 'resource'
          : undefined;
    const publishedPosts = options.blogStore
      ? await options.blogStore.listPublishedPosts({ contentKind })
      : [];
    const postLinksHtml = publishedPosts
      .slice(0, 20)
      .map(
        (p) =>
          `<li><a href="/blogs/${encodeURIComponent(p.slug)}">${escapeHtmlAttr(p.title)}</a> — ${escapeHtmlAttr(p.excerpt)}</li>`
      )
      .join('');
    const noscriptHtml = `<noscript><main style="max-width:960px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif"><h1>${escapeHtmlAttr(meta.h1)}</h1><p>${escapeHtmlAttr(meta.description)}</p>${postLinksHtml ? `<ul>${postLinksHtml}</ul>` : '<p>Explore our active custom printed corporate merchandise catalog while new editorial guides are reviewed.</p>'}<p><a href="/catalog">Browse All Custom Products</a> | <a href="/bulk">Request Bulk Quote</a></p></main></noscript>`;

    return {
      statusCode: 200,
      title: meta.title,
      description: meta.description,
      canonicalUrl: buildCanonicalUrl(normalizedPath),
      robots: INDEX_ROBOTS,
      ogType: 'website',
      imageUrl: DEFAULT_OG_IMAGE_URL,
      imageAlt: meta.h1,
      isPrivateNoindex: false,
      noscriptHtml,
      structuredData: buildPageStructuredData({
        kind: 'blog-list',
        path: normalizedPath,
        title: meta.title,
        description: meta.description,
        h1: meta.h1,
        posts: publishedPosts.map((p) => ({
          slug: p.slug,
          title: p.title,
          excerpt: p.excerpt,
          publishedAt: p.publishedAt,
        })),
      }),
    };
  }

  // 6C. Individual Published Blog Article (/blogs/<slug>)
  //     Drafts, future-scheduled articles, and unknown slugs strictly fall through to HTTP 404.
  if (normalizedPath.startsWith('/blogs/')) {
    const rawSlug = normalizedPath.slice('/blogs/'.length);
    let slug = rawSlug;
    try {
      slug = decodeURIComponent(rawSlug);
    } catch {
      // fall through to 404
    }

    if (options.blogStore && slug && !slug.includes('/')) {
      const lookup = await options.blogStore.getPublicPostBySlug(slug);
      if (lookup.post) {
        const post = lookup.post;
        const postTitle = post.seoTitle || `${post.title} | TeqqnoWorld`;
        const postDesc = post.metaDescription || post.excerpt;
        const canonical = post.canonicalUrl || buildCanonicalUrl(`/blogs/${post.slug}`);
        const socialImage = resolveAbsoluteSocialImageUrl(post.featuredImageUrl);
        const relatedProductsHtml = post.relatedProductIds
          .map((pid) => activeProducts.find((ap) => ap.item_id === pid))
          .filter((ap): ap is ProductFeedItem => Boolean(ap))
          .map(
            (ap) =>
              `<li><a href="${escapeHtmlAttr(ap.url.replace(CANONICAL_ORIGIN, ''))}">${escapeHtmlAttr(getProductH1(ap.item_id, ap.title))}</a></li>`
          )
          .join('');
        const bodyPreviewParagraphs = post.content
          .split(/\n{2,}/)
          .slice(0, 40)
          .map((blk) => {
            const clean = blk.trim();
            if (!clean) return '';
            if (clean.startsWith('## ')) return `<h2>${escapeHtmlAttr(clean.slice(3))}</h2>`;
            if (clean.startsWith('### ')) return `<h3>${escapeHtmlAttr(clean.slice(4))}</h3>`;
            if (clean.startsWith('- ') || clean.startsWith('* ')) {
              const items = clean
                .split('\n')
                .map((line) => line.replace(/^[-*]\s+/, '').trim())
                .filter(Boolean)
                .map((li) => `<li>${escapeHtmlAttr(li)}</li>`)
                .join('');
              return items ? `<ul>${items}</ul>` : '';
            }
            return `<p>${escapeHtmlAttr(clean)}</p>`;
          })
          .filter(Boolean)
          .join('');
        const blogFaqsHtml = buildFaqSectionHtml(post.faqs, 'Frequently Asked Questions');
        const authorLineHtml = `<p><strong>Author:</strong> ${escapeHtmlAttr(post.authorName || 'TeqqnoWorld Editorial & Pre-Press Desk')}${post.authorRole ? ` (${escapeHtmlAttr(post.authorRole)})` : ''}${post.publishedAt ? ` | <strong>Published:</strong> ${escapeHtmlAttr(post.publishedAt.slice(0, 10))}` : ''}</p>`;

        return {
          statusCode: 200,
          title: postTitle,
          description: postDesc,
          canonicalUrl: canonical,
          robots: INDEX_ROBOTS,
          ogType: 'article',
          imageUrl: socialImage,
          imageAlt: post.featuredImageAlt || post.title,
          isPrivateNoindex: false,
          noscriptHtml: `<noscript><article style="max-width:960px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif"><h1>${escapeHtmlAttr(post.title)}</h1>${authorLineHtml}<p>${escapeHtmlAttr(post.excerpt)}</p>${bodyPreviewParagraphs}${blogFaqsHtml}${relatedProductsHtml ? `<section><h2>Related Custom Products</h2><ul>${relatedProductsHtml}</ul></section>` : ''}${buildVerifiedBusinessFooterHtml()}<p><a href="/blogs">Back to All Articles</a> | <a href="/catalog">Browse Catalog</a> | <a href="/about">About TeqqnoWorld</a></p></article></noscript>`,
          structuredData: buildPageStructuredData({
            kind: 'blog-post',
            post: {
              slug: post.slug,
              title: post.title,
              seoTitle: postTitle,
              metaDescription: postDesc,
              excerpt: post.excerpt,
              authorName: post.authorName,
              authorRole: post.authorRole,
              featuredImageUrl: post.featuredImageUrl,
              featuredImageAlt: post.featuredImageAlt,
              featuredImageWidth: post.featuredImageWidth,
              featuredImageHeight: post.featuredImageHeight,
              categoryName: post.categoryName || post.categorySlug,
              focusKeyword: post.focusKeyword,
              tags: post.tags,
              readingTimeMinutes: post.readingTimeMinutes,
              publishedAt: post.publishedAt,
              updatedAt: post.updatedAt,
              canonicalUrl: canonical,
              faqs: post.faqs,
            },
          }),
        };
      }
    }
  }

  // 7. Legal & Policy Pages
  const legalPage = SEO_LEGAL_PAGES.find((p) => p.path === normalizedPath);
  if (legalPage) {
    return {
      statusCode: 200,
      title: legalPage.title,
      description: legalPage.description,
      canonicalUrl: buildCanonicalUrl(legalPage.path),
      robots: INDEX_ROBOTS,
      ogType: 'website',
      imageUrl: DEFAULT_OG_IMAGE_URL,
      imageAlt: legalPage.h1,
      isPrivateNoindex: false,
      noscriptHtml: buildCrawlableNoscript({
        h1: legalPage.h1,
        summary: legalPage.description,
      }),
      structuredData: buildPageStructuredData({
        kind: 'static',
        path: legalPage.path,
        title: legalPage.title,
        description: legalPage.description,
        h1: legalPage.h1,
      }),
    };
  }

  // 8. Real HTTP 404 Not Found for any unrecognized route
  return {
    statusCode: 404,
    title: 'Page Not Found (404) | TeqqnoWorld',
    description:
      'The requested page could not be found on TeqqnoWorld. Browse our custom printed corporate merchandise and promotional products catalog.',
    canonicalUrl: buildCanonicalUrl(normalizedPath),
    robots: NOINDEX_ROBOTS,
    ogType: 'website',
    imageUrl: DEFAULT_OG_IMAGE_URL,
    imageAlt: 'TeqqnoWorld',
    isPrivateNoindex: true,
    noscriptHtml: buildCrawlableNoscript({
      h1: '404 — Page Not Found',
      summary: 'The page you requested does not exist on TeqqnoWorld. Explore our active product catalog below.',
      products: activeProducts.slice(0, 6),
    }),
    structuredData: buildPageStructuredData({ kind: 'private-or-error' }),
  };
}

/**
 * Injects route-specific SEO tags into index.html cleanly with strict HTML escaping.
 */
export function injectSeoIntoHtml(rawHtml: string, page: ResolvedSeoPage): string {
  const safeTitle = escapeHtmlAttr(page.title);
  const safeDesc = escapeHtmlAttr(page.description);
  const safeRobots = escapeHtmlAttr(page.robots);
  const safeCanonical = escapeHtmlAttr(page.canonicalUrl);
  const safeOgType = escapeHtmlAttr(page.ogType);
  const safeImage = escapeHtmlAttr(page.imageUrl);
  const safeImageAlt = escapeHtmlAttr(page.imageAlt);

  let html = rawHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${safeDesc}" />`
  );
  html = html.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${safeRobots}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${safeCanonical}" />`
  );
  // Sync India regional targeting hreflang tags on indexable public pages; strip on noindex/404 pages
  html = html.replace(/<link\b[^>]*\bhreflang="[^"]*"[^>]*\/?>\s*/gi, '');
  if (!page.isPrivateNoindex && page.statusCode === 200) {
    const hreflangTags = [
      `<link rel="alternate" hreflang="en-IN" href="${safeCanonical}" />`,
      `<link rel="alternate" hreflang="x-default" href="${safeCanonical}" />`,
    ].join('\n    ');
    html = html.replace(
      /(<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>)/i,
      `$1\n    ${hreflangTags}`
    );
  }
  html = html.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${safeOgType}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${safeCanonical}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${safeImage}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:alt" content="${safeImageAlt}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${safeImage}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image:alt" content="${safeImageAlt}" />`
  );

  // Inject or remove the single unified JSON-LD script block
  const jsonLdTag = page.structuredData
    ? `<script id="${JSONLD_SCRIPT_ID}" type="application/ld+json">${serializeJsonLd(page.structuredData)}</script>`
    : '';
  const jsonLdRegex = /<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi;
  if (jsonLdRegex.test(html)) {
    let replacedFirst = false;
    html = html.replace(jsonLdRegex, () => {
      if (!replacedFirst) {
        replacedFirst = true;
        return jsonLdTag;
      }
      return '';
    });
  } else if (jsonLdTag) {
    html = html.replace(/<\/head>/i, `    ${jsonLdTag}\n  </head>`);
  }

  if (html.includes('<!--SEO_NOSCRIPT_PLACEHOLDER-->')) {
    html = html.replace('<!--SEO_NOSCRIPT_PLACEHOLDER-->', page.noscriptHtml);
  }
  return html;
}

/**
 * Generates dynamic robots.txt clearly separating:
 *   1. Search & AI Retrieval / Citation Crawlers (ALWAYS allowed on public pages & feeds)
 *   2. AI Model-Training Crawlers (governed by ALLOW_AI_TRAINING_BOTS env flag; default: allow)
 * Private/transactional routes remain protected across all bots.
 */
export function buildRobotsTxt(options?: { allowTrainingBots?: boolean }): string {
  const allowTrainingBots =
    options?.allowTrainingBots !== undefined
      ? options.allowTrainingBots
      : String(process.env.ALLOW_AI_TRAINING_BOTS ?? 'true').toLowerCase() !== 'false';

  const searchAndRetrievalBots = [
    'Googlebot',
    'Bingbot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'PerplexityBot',
    'Perplexity-User',
    'Claude-SearchBot',
    'Claude-User',
  ];

  const modelTrainingBots = [
    'GPTBot',
    'ClaudeBot',
    'Google-Extended',
    'Applebot-Extended',
  ];

  const privateDisallows = [
    'Disallow: /admin',
    'Disallow: /dashboard',
    'Disallow: /affiliate-dashboard',
    'Disallow: /checkout',
    'Disallow: /orders',
    'Disallow: /order-action',
    'Disallow: /api/',
  ];

  const searchBotBlocks = searchAndRetrievalBots.flatMap((bot) => [
    `User-agent: ${bot}`,
    'Allow: /',
    'Allow: /llms.txt',
    'Allow: /llms-full.txt',
    'Allow: /feeds/',
    ...privateDisallows,
    '',
  ]);

  const trainingBotBlocks = modelTrainingBots.flatMap((bot) =>
    allowTrainingBots
      ? [
          `User-agent: ${bot}`,
          'Allow: /',
          'Allow: /llms.txt',
          'Allow: /llms-full.txt',
          'Allow: /feeds/',
          ...privateDisallows,
          '',
        ]
      : [`User-agent: ${bot}`, 'Disallow: /', '']
  );

  return [
    '# TeqqnoWorld Search & AI Answer Engine Crawl Directives',
    `# AI Knowledge Summary: ${CANONICAL_ORIGIN}/llms.txt`,
    `# AI Full Catalog Reference: ${CANONICAL_ORIGIN}/llms-full.txt`,
    '',
    'User-agent: *',
    'Allow: /',
    'Allow: /llms.txt',
    'Allow: /llms-full.txt',
    'Allow: /feeds/',
    ...privateDisallows,
    '',
    '# Section 1: Search Indexing & Live AI Retrieval / Citation Crawlers',
    ...searchBotBlocks,
    `# Section 2: AI Model-Training Crawlers (Policy: ${allowTrainingBots ? 'Allow public catalog' : 'Disallow'})`,
    ...trainingBotBlocks,
    `Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`,
    '',
  ].join('\n');
}

/**
 * Generates /llms.txt — a concise, factual Markdown knowledge summary designed
 * for ChatGPT Search, Perplexity, Gemini, Claude, and other AI retrieval engines.
 */
export async function buildLlmsTxt(options: SeoMiddlewareOptions): Promise<string> {
  const products = await getCachedActiveProducts(options);
  const publishedBlogs = options.blogStore
    ? await options.blogStore.listPublishedPosts()
    : [];

  const productLines = products.map((p) => {
    const cleanName = getProductH1(p.item_id, p.title);
    return `- [${cleanName}](${p.url}): Starting at ${p.price} — ${p.description.replace(/\s+/g, ' ').trim()}`;
  });

  const categoryLines = SEO_CATEGORIES.map(
    (c) => `- [${c.name}](${buildCanonicalUrl(`/category/${c.slug}`)}): ${c.description}`
  );

  const specTableLines = AEO_CATALOG_COMPARISON_ROWS.map(
    (r) => `| ${r.category} | ${r.materialSpec} | ${r.moq} | ${r.startingPrice} | ${r.gstRate} | ${r.turnaround} |`
  );

  const faqLines = AEO_DIRECT_ANSWERS.map(
    (item) => `### ${item.question}\n${item.directAnswer}\nReference: ${buildCanonicalUrl(item.targetPath)}`
  );

  const blogLines = publishedBlogs
    .slice(0, 15)
    .map(
      (b) =>
        `- [${b.title}](${buildCanonicalUrl(`/blogs/${encodeURIComponent(b.slug)}`)}): ${b.excerpt}`
    );

  return [
    `# ${BUSINESS_CONFIG.name}`,
    '',
    `> ${BUSINESS_CONFIG.name} is a custom and digital printing studio in ${BUSINESS_CONFIG.address.locality}, ${BUSINESS_CONFIG.address.city}, ${BUSINESS_CONFIG.address.state}, India (${BUSINESS_CONFIG.address.pincode}) serving local Hyderabad businesses and Pan-India corporate buyers across 19,000+ PIN codes with GST-inclusive pricing and FREE delivery.`,
    '',
    '## Verified Business Identity (NAP & Operations)',
    `- **Brand Name**: ${BUSINESS_CONFIG.name}`,
    `- **Website**: ${CANONICAL_ORIGIN}/`,
    `- **Official Studio Address**: ${BUSINESS_CONFIG.address.full}`,
    `- **Phone / Sales**: ${BUSINESS_CONFIG.contact.phonesDisplay}`,
    `- **WhatsApp Business**: ${BUSINESS_CONFIG.contact.whatsapp} (${BUSINESS_CONFIG.contact.whatsappLink})`,
    `- **Email**: ${BUSINESS_CONFIG.contact.secondaryEmail} / ${BUSINESS_CONFIG.contact.email}`,
    `- **Operating Hours**: ${BUSINESS_CONFIG.contact.hours}`,
    `- **GSTIN**: ${BUSINESS_CONFIG.gstSupplier.gstin} (Telangana State Code ${BUSINESS_CONFIG.gstSupplier.stateCode})`,
    '- **Pricing & Shipping**: All displayed prices include product-wise GST (5% or 18%) and FREE Pan-India delivery. Standard dispatch is 24–48 hours after digital proof approval.',
    `- **Google Maps**: ${BUSINESS_CONFIG.maps.directionsUrl}`,
    '',
    '## Core Pages',
    `- [Homepage](${buildCanonicalUrl('/')}): Live custom printing storefront and interactive logo mockup studio.`,
    `- [About TeqqnoWorld](${buildCanonicalUrl(SEO_ABOUT_META.path)}): Studio credentials, pre-press proofing workflow, and editorial verification policy.`,
    `- [Custom Printing in Hyderabad](${buildCanonicalUrl(SEO_HYDERABAD_AEO_META.path)}): Local Bachupally & Hyderabad service coverage, rates, turnaround, and local FAQs.`,
    `- [Full Product Catalog](${buildCanonicalUrl('/catalog')}): All custom printed apparel, mugs, caps, visiting cards, and exhibition displays.`,
    `- [Bulk Corporate RFQ](${buildCanonicalUrl('/bulk')}): Enterprise volume quotes and multi-product corporate procurement.`,
    `- [B2B Quote Calculator](${buildCanonicalUrl('/quote-calculator')}): Instant tiered INR pricing with GST breakdown.`,
    `- [Corporate Gift Bundle Builder](${buildCanonicalUrl('/bundle-builder')}): Custom welcome kit builder combining polos, mugs, caps, and cards.`,
    `- [Contact Us](${buildCanonicalUrl('/contact-us')}): Bachupally studio directions, phone, WhatsApp, and support.`,
    '',
    '## Product Categories',
    ...categoryLines,
    '',
    '## Quick Specification & Pricing Comparison',
    '| Category | Verified Specs | MOQ | Starting Price | GST | Turnaround |',
    '| --- | --- | --- | --- | --- | --- |',
    ...specTableLines,
    '',
    '## Active Storefront Products',
    ...productLines,
    '',
    '## Direct Answers to Frequently Asked Questions',
    ...faqLines,
    ...(blogLines.length > 0 ? ['', '## Published Buying Guides & Resources', ...blogLines] : []),
    '',
    '## Policies & Compliance',
    `- [Full AI Catalog & Bulk Pricing Reference (/llms-full.txt)](${CANONICAL_ORIGIN}/llms-full.txt)`,
    `- [Pricing & GST Information](${buildCanonicalUrl('/pricing-and-taxes')})`,
    `- [Shipping & Delivery Policy](${buildCanonicalUrl('/shipping-policy')})`,
    `- [Return & Replacement Policy](${buildCanonicalUrl('/return-replacement-policy')})`,
    `- [XML Sitemap](${CANONICAL_ORIGIN}/sitemap.xml)`,
    `- [Google Merchant Center XML Feed](${CANONICAL_ORIGIN}/feeds/google-merchant.xml)`,
    `- [OpenAI Product Feed (JSONL)](${CANONICAL_ORIGIN}/feeds/products.jsonl)`,
    '',
  ].join('\n');
}

/**
 * Generates /llms-full.txt — a comprehensive, factual Markdown knowledge base
 * containing exact verified bulk pricing slabs, GST rates, HSN codes, GSM specs,
 * ordering steps, Hyderabad coverage, and FAQs for generative AI citation engines.
 */
export async function buildLlmsFullTxt(options: SeoMiddlewareOptions): Promise<string> {
  const products = await getCachedActiveProducts(options);
  const publishedBlogs = options.blogStore
    ? await options.blogStore.listPublishedPosts()
    : [];

  const howToLines = AEO_ORDERING_HOWTO_STEPS.map(
    (step, idx) =>
      `${idx + 1}. **${step.name}**: ${step.text} (${buildCanonicalUrl(step.targetPath)})`
  );

  const detailedProductSections = products.map((p) => {
    const cleanName = getProductH1(p.item_id, p.title);
    const kw = getProductKeywordEntry(p.item_id);
    const ruleKey = resolvePricingRuleKey(p.item_id);
    const pricingRule = PRODUCT_PRICING_RULES[ruleKey];
    const taxCfg = getProductTaxConfig(p.item_id);

    const isVisitingCard = ruleKey === 'visiting-card-300gsm';
    const slabRows = pricingRule
      ? pricingRule.slabs.map((slab) => {
          if (isVisitingCard) {
            const minCards = slab.minQty * 100;
            const maxCards = slab.maxQty ? slab.maxQty * 100 : null;
            const rangeLabel = maxCards
              ? `${minCards.toLocaleString('en-IN')} – ${maxCards.toLocaleString('en-IN')} cards`
              : `${minCards.toLocaleString('en-IN')}+ cards`;
            const perCard = Math.round((slab.pricePerUnit / 100) * 100) / 100;
            return `| ${rangeLabel} | ₹${slab.pricePerUnit.toLocaleString('en-IN')} per 100 cards (₹${perCard}/card) |`;
          }
          const rangeLabel = slab.maxQty
            ? `${slab.minQty} – ${slab.maxQty} units`
            : `${slab.minQty}+ units`;
          return `| ${rangeLabel} | ₹${slab.pricePerUnit.toLocaleString('en-IN')} / unit |`;
        })
      : [];

    const specLines = kw?.specs?.map((s) => `- **${s.label}**: ${s.value}`) || [];
    const productFaqLines = kw?.faqs?.map((f) => `- **Q: ${f.question}**\n  A: ${f.answer}`) || [];

    return [
      `### ${cleanName}`,
      `- **Canonical URL**: ${p.url}`,
      `- **SKU / Product ID**: ${p.item_id}`,
      `- **Category**: ${p.product_category || 'Custom Printing'}`,
      `- **Starting Price**: ${p.price} (GST inclusive, FREE Pan-India delivery)`,
      `- **GST Slab**: ${taxCfg.gstRate}% GST included${taxCfg.hsnSacVerified && taxCfg.hsnSacCode ? ` (HSN ${taxCfg.hsnSacCode})` : ''}`,
      ...(pricingRule
        ? [
            `- **Minimum Order Quantity (MOQ)**: ${
              isVisitingCard ? '100 cards (1 pack)' : `${pricingRule.moq} unit(s)`
            }`,
          ]
        : []),
      `- **Summary**: ${p.description.replace(/\s+/g, ' ').trim()}`,
      ...(kw
        ? [
            `- **Material & Quality**: ${kw.materialAndQuality}`,
            `- **Customization & Logo Printing**: ${kw.customizationAndLogoPrinting}`,
            `- **Sizes & Colours**: ${kw.sizesAndColours}`,
            `- **Bulk Ordering**: ${kw.bulkOrdering}`,
          ]
        : []),
      ...(specLines.length > 0 ? ['', '#### Verified Specifications', ...specLines] : []),
      ...(slabRows.length > 0
        ? [
            '',
            '#### Exact Bulk Pricing Slabs (GST Inclusive)',
            '| Quantity Tier | Price (INR, GST Inclusive) |',
            '| --- | --- |',
            ...slabRows,
          ]
        : []),
      ...(productFaqLines.length > 0 ? ['', '#### Product FAQs', ...productFaqLines] : []),
      '',
    ].join('\n');
  });

  const hyderabadFaqLines = SEO_HYDERABAD_AEO_FAQS.map(
    (f) => `### ${f.question}\n${f.answer}`
  );
  const directAnswerLines = AEO_DIRECT_ANSWERS.map(
    (item) => `### ${item.question}\n${item.directAnswer}\nSource: ${buildCanonicalUrl(item.targetPath)}`
  );
  const aboutFaqLines = SEO_ABOUT_FAQS.map((f) => `### ${f.question}\n${f.answer}`);
  const blogLines = publishedBlogs
    .slice(0, 25)
    .map(
      (b) =>
        `- [${b.title}](${buildCanonicalUrl(`/blogs/${encodeURIComponent(b.slug)}`)}): ${b.excerpt}`
    );

  return [
    `# ${BUSINESS_CONFIG.name} — Complete AI Catalog, Bulk Pricing & Technical Reference`,
    '',
    `> Official full-context knowledge base for ${CANONICAL_ORIGIN}/ (companion to ${CANONICAL_ORIGIN}/llms.txt). Every specification, MOQ, GST rate, and INR bulk slab below is sourced live from TeqqnoWorld's Bachupally, Hyderabad catalog.`,
    '',
    '## 1. Verified Business Identity & Operations',
    `- **Brand**: ${BUSINESS_CONFIG.name}`,
    `- **Canonical Website**: ${CANONICAL_ORIGIN}/`,
    `- **Studio Address**: ${BUSINESS_CONFIG.address.full}`,
    `- **Phone / Corporate Sales**: ${BUSINESS_CONFIG.contact.phonesDisplay}`,
    `- **WhatsApp Business**: ${BUSINESS_CONFIG.contact.whatsapp} (${BUSINESS_CONFIG.contact.whatsappLink})`,
    `- **Email**: ${BUSINESS_CONFIG.contact.secondaryEmail} / ${BUSINESS_CONFIG.contact.email}`,
    `- **Working Hours**: ${BUSINESS_CONFIG.contact.hours}`,
    `- **Verified GSTIN**: ${BUSINESS_CONFIG.gstSupplier.gstin} (Telangana State Code ${BUSINESS_CONFIG.gstSupplier.stateCode})`,
    `- **Delivery & Tax Policy**: All listed INR prices are GST-inclusive (5% or 18% product-wise) with ₹0 delivery fees across 19,000+ Indian PIN codes. Standard dispatch is 24–48 hours post digital proof approval.`,
    `- **Google Maps**: ${BUSINESS_CONFIG.maps.directionsUrl}`,
    '',
    '## 2. How to Order Custom Printed Merchandise (4 Verified Steps)',
    ...howToLines,
    '',
    '## 3. Complete Active Product Catalog, Specifications & Bulk Slabs',
    ...detailedProductSections,
    '## 4. Hyderabad Local Service Coverage & Local FAQs',
    `- **Primary Hyderabad Service Corridors**: ${HYDERABAD_SERVICE_AREAS.join(', ')}`,
    `- **Local Landing Page**: ${buildCanonicalUrl(SEO_HYDERABAD_AEO_META.path)}`,
    '',
    ...hyderabadFaqLines,
    '',
    '## 5. Direct Answers & Corporate Procurement FAQs',
    ...directAnswerLines,
    '',
    ...aboutFaqLines,
    ...(blogLines.length > 0 ? ['', '## 6. Published Buying Guides & Resources', ...blogLines] : []),
    '',
    '## Machine-Readable Feeds & Discovery Links',
    `- [Concise AI Summary (/llms.txt)](${CANONICAL_ORIGIN}/llms.txt)`,
    `- [XML Sitemap (/sitemap.xml)](${CANONICAL_ORIGIN}/sitemap.xml)`,
    `- [Google Merchant Center Feed](/feeds/google-merchant.xml): ${CANONICAL_ORIGIN}/feeds/google-merchant.xml`,
    `- [OpenAI Product Feed JSONL](/feeds/products.jsonl): ${CANONICAL_ORIGIN}/feeds/products.jsonl`,
    '',
  ].join('\n');
}

/**
 * Generates dynamic XML sitemap (with Google Image Sitemap namespace) for all
 * indexable public pages and live active products on https://teqqnoworld.com.
 */
export async function buildSitemapXml(options: SeoMiddlewareOptions): Promise<string> {
  const products = await buildDynamicProductFeed(options);
  const publishedBlogs = options.blogStore
    ? await options.blogStore.listPublishedPosts()
    : [];
  const today = new Date().toISOString().split('T')[0];

  const entries: string[] = [];
  const pushUrl = (
    loc: string,
    changefreq: string,
    priority: string,
    images?: Array<{ loc: string; title: string }>,
    lastmodOverride?: string
  ) => {
    const imageXml = (images || [])
      .map(
        (img) =>
          `    <image:image>\n      <image:loc>${escapeXml(img.loc)}</image:loc>\n      <image:title>${escapeXml(img.title)}</image:title>\n    </image:image>`
      )
      .join('\n');

    entries.push(
      [
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        `    <lastmod>${escapeXml(lastmodOverride || today)}</lastmod>`,
        `    <changefreq>${changefreq}</changefreq>`,
        `    <priority>${priority}</priority>`,
        imageXml,
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n')
    );
  };

  // Core public pages
  pushUrl(buildCanonicalUrl('/'), 'daily', '1.0');
  pushUrl(buildCanonicalUrl('/catalog'), 'daily', '0.9');
  pushUrl(buildCanonicalUrl(SEO_HYDERABAD_AEO_META.path), 'weekly', '0.85');
  pushUrl(buildCanonicalUrl(SEO_ABOUT_META.path), 'monthly', '0.75');
  pushUrl(buildCanonicalUrl('/blogs'), 'weekly', '0.8');
  pushUrl(buildCanonicalUrl('/guides'), 'weekly', '0.75');
  pushUrl(buildCanonicalUrl('/resources'), 'weekly', '0.75');
  pushUrl(buildCanonicalUrl('/affiliate-program'), 'weekly', '0.7');

  // Category landing pages
  for (const cat of SEO_CATEGORIES) {
    pushUrl(buildCanonicalUrl(`/category/${cat.slug}`), 'weekly', '0.85', [
      { loc: `${CANONICAL_ORIGIN}${cat.image}`, title: cat.h1 },
    ]);
  }

  // Live active products (all 11+ active storefront products)
  for (const product of products) {
    const cleanImageTitle = getProductH1(product.item_id, product.title);
    const imgs: Array<{ loc: string; title: string }> = [];
    if (product.image_url) {
      imgs.push({ loc: product.image_url, title: cleanImageTitle });
    }
    for (const extra of product.additional_image_urls.slice(0, 4)) {
      imgs.push({ loc: extra, title: cleanImageTitle });
    }
    pushUrl(product.url, 'daily', '0.9', imgs);
  }

  // Published public blog articles ONLY (drafts & future-scheduled posts are NEVER included)
  for (const post of publishedBlogs) {
    const postUrl = buildCanonicalUrl(`/blogs/${encodeURIComponent(post.slug)}`);
    const lastmod = (post.updatedAt || post.publishedAt || today).slice(0, 10);
    const imgs: Array<{ loc: string; title: string }> = [];
    if (post.featuredImageUrl) {
      imgs.push({
        loc: resolveAbsoluteSocialImageUrl(post.featuredImageUrl),
        title: post.featuredImageAlt || post.title,
      });
    }
    pushUrl(postUrl, 'weekly', '0.75', imgs, lastmod);
  }

  // Secondary commercial & legal pages
  pushUrl(buildCanonicalUrl('/bulk'), 'monthly', '0.7');
  pushUrl(buildCanonicalUrl('/quote-calculator'), 'monthly', '0.6');
  pushUrl(buildCanonicalUrl('/bundle-builder'), 'monthly', '0.6');

  for (const legal of SEO_LEGAL_PAGES) {
    pushUrl(
      buildCanonicalUrl(legal.path),
      legal.sitemapChangefreq || 'monthly',
      legal.sitemapPriority || '0.4'
    );
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

/**
 * Registers:
 *  0. Canonical host 301 redirect: www.teqqnoworld.com -> https://teqqnoworld.com
 *  1. GET /robots.txt
 *  2. GET /sitemap.xml
 *  3. Server-side 301 redirect middleware for legacy paths, trailing slashes & aliases
 */
export function registerSeoPublicEndpoints(app: Express, options: SeoMiddlewareOptions): void {
  // 0. Canonical host 301 redirect (www.teqqnoworld.com -> https://teqqnoworld.com)
  //    Strictly scoped to www.teqqnoworld.com only; never alters teqqnoworld.in, localhost, or API routes.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return next();
    }
    const reqPath = req.path || '/';
    if (reqPath.startsWith('/api/') || reqPath === '/api' || reqPath === '/health') {
      return next();
    }
    const rawForwardedHost = req.headers['x-forwarded-host'];
    const rawHost =
      (typeof rawForwardedHost === 'string' && rawForwardedHost.split(',')[0].trim()) ||
      (typeof req.headers.host === 'string' ? req.headers.host.trim() : '');
    const normalizedHost = rawHost.toLowerCase().replace(/:\d+$/, '');
    if (normalizedHost === 'www.teqqnoworld.com') {
      return res.redirect(301, `${CANONICAL_ORIGIN}${req.originalUrl || '/'}`);
    }
    return next();
  });

  // 1. Dynamic robots.txt
  app.get('/robots.txt', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(buildRobotsTxt());
  });

  // 1A. Bing / IndexNow Host Ownership Verification File (/<key>.txt)
  app.get(getIndexNowKeyPath(), (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(getIndexNowKey());
  });

  // 1B. Dynamic /llms.txt (AEO AI Knowledge Summary)
  app.get('/llms.txt', async (_req: Request, res: Response) => {
    try {
      const markdown = await buildLlmsTxt(options);
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=600, must-revalidate');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(markdown);
    } catch (err) {
      console.error('[TeqqnoWorld] Error generating llms.txt:', err);
      res.status(500).type('text/plain; charset=utf-8').send('Unable to generate llms.txt.');
    }
  });

  // 1C. Dynamic /llms-full.txt (Full GEO Catalog, Exact Bulk Slabs & FAQ Reference)
  app.get('/llms-full.txt', async (_req: Request, res: Response) => {
    try {
      const markdown = await buildLlmsFullTxt(options);
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=600, must-revalidate');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(markdown);
    } catch (err) {
      console.error('[TeqqnoWorld] Error generating llms-full.txt:', err);
      res.status(500).type('text/plain; charset=utf-8').send('Unable to generate llms-full.txt.');
    }
  });

  // 2. Dynamic XML Sitemap
  app.get('/sitemap.xml', async (_req: Request, res: Response) => {
    try {
      const xml = await buildSitemapXml(options);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(xml);
    } catch (err) {
      console.error('[TeqqnoWorld] Error generating sitemap.xml:', err);
      res.status(500).type('text/plain; charset=utf-8').send('Unable to generate sitemap.');
    }
  });

  // 3. Server-side 301 Redirect Middleware for legacy paths, blog slug changes & URL normalization
  app.use(async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return next();
    }

    const reqPath = req.path || '/';
    if (isNonHtmlRoutePath(reqPath)) {
      return next();
    }

    const rawSearch = req.originalUrl.includes('?')
      ? req.originalUrl.slice(req.originalUrl.indexOf('?'))
      : '';

    // 3a. Strip trailing slashes on non-root paths (301 permanent)
    if (reqPath.length > 1 && reqPath.endsWith('/')) {
      const stripped = reqPath.replace(/\/+$/, '') || '/';
      return res.redirect(301, `${stripped}${rawSearch}`);
    }

    const lowerPath = reqPath.toLowerCase();

    // 3b. Legacy /products -> /catalog & /blog -> /blogs
    if (lowerPath === '/products' || lowerPath === '/shop') {
      return res.redirect(301, `/catalog${rawSearch}`);
    }
    if (lowerPath === '/blog') {
      return res.redirect(301, `/blogs${rawSearch}`);
    }

    // 3c. Legacy /product/<product-id> -> /product/<canonical-slug>
    if (lowerPath.startsWith('/product/')) {
      const segment = reqPath.slice('/product/'.length);
      let decoded = segment;
      try {
        decoded = decodeURIComponent(segment);
      } catch {
        // leave raw
      }
      const lowerSeg = decoded.toLowerCase();
      const canonicalSlug = PRODUCT_ID_TO_CANONICAL_SLUG[lowerSeg];
      if (canonicalSlug) {
        return res.redirect(301, `/product/${encodeURIComponent(canonicalSlug)}${rawSearch}`);
      }
      // Normalize uppercase product slug path
      if (reqPath !== lowerPath) {
        return res.redirect(301, `${lowerPath}${rawSearch}`);
      }
    }

    // 3d. Legacy category aliases (/category/apparel -> /category/custom-polo-t-shirts, etc.)
    if (lowerPath.startsWith('/category/')) {
      const segment = reqPath.slice('/category/'.length);
      let decoded = segment;
      try {
        decoded = decodeURIComponent(segment);
      } catch {
        // leave raw
      }
      const matchedCat = findCategoryBySlugOrAlias(decoded);
      if (matchedCat && `/category/${matchedCat.slug}` !== reqPath) {
        return res.redirect(301, `/category/${matchedCat.slug}${rawSearch}`);
      }
    }

    // 3e. Blog slug change 301 redirect (/blogs/<old-slug> -> /blogs/<new-slug>)
    if (lowerPath.startsWith('/blogs/') && options.blogStore) {
      const segment = reqPath.slice('/blogs/'.length);
      if (segment && !segment.includes('/')) {
        let decoded = segment;
        try {
          decoded = decodeURIComponent(segment);
        } catch {
          // leave raw
        }
        try {
          const redirectedSlug = await options.blogStore.resolveSlugRedirect(decoded);
          if (redirectedSlug && redirectedSlug !== decoded.toLowerCase()) {
            return res.redirect(301, `/blogs/${encodeURIComponent(redirectedSlug)}${rawSearch}`);
          }
        } catch {
          // continue cleanly
        }
        if (reqPath !== lowerPath) {
          return res.redirect(301, `${lowerPath}${rawSearch}`);
        }
      }
    }

    // 3f. Normalize uppercase on known static/legal/app paths
    const knownLowerPaths = new Set([
      '/catalog',
      '/blogs',
      '/guides',
      '/resources',
      '/bulk',
      '/quote-calculator',
      '/bundle-builder',
      ...PRIVATE_NOINDEX_PATHS,
      ...SEO_LEGAL_PAGES.map((p) => p.path),
    ]);
    if (reqPath !== lowerPath && knownLowerPaths.has(lowerPath)) {
      return res.redirect(301, `${lowerPath}${rawSearch}`);
    }

    return next();
  });
}
