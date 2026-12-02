import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SEO_BULK_FAQS,
  SEO_BULK_META,
  SEO_CATALOG_FAQS,
  SEO_CATALOG_META,
  SEO_CATEGORIES,
  getProductH1,
} from '../src/config/seoRoutes.ts';
import { buildPageStructuredData } from '../src/config/structuredData.ts';
import {
  CATEGORY_KEYWORD_MAP,
  PRODUCT_KEYWORD_MAP,
} from '../src/data/seoKeywordMap.ts';
import { PRODUCTS } from '../src/data/mockData.ts';
import { BUSINESS_CONFIG } from '../src/config/business.ts';

const ROOT = process.cwd();

function readSource(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('Part 1 (/bulk): BulkEnquirySection supports standalonePage H1 without altering homepage H2', () => {
  const bulkSource = readSource('src/components/BulkEnquirySection.tsx');
  const appSource = readSource('src/App.tsx');

  assert.equal(
    SEO_BULK_META.h1,
    'Bulk Corporate & Digital Printing Services in Hyderabad'
  );
  assert.ok(
    SEO_BULK_META.title.length <= 65,
    `/bulk SEO title too long (${SEO_BULK_META.title.length}): ${SEO_BULK_META.title}`
  );
  assert.ok(
    SEO_BULK_META.description.length >= 130 && SEO_BULK_META.description.length <= 160,
    `/bulk meta description out of 130-160 char range (${SEO_BULK_META.description.length})`
  );

  // Shared component conditionally renders H1 only on standalone /bulk page
  assert.ok(bulkSource.includes('standalonePage?: boolean'));
  assert.ok(bulkSource.includes('standalonePage ? ('));
  assert.ok(bulkSource.includes('{SEO_BULK_META.h1}'));
  assert.ok(
    bulkSource.includes(
      'Equip Your Entire Organization With Cohesive Branded Merchandise'
    )
  );

  // App.tsx passes standalonePage={true} ONLY in /bulk view, not on homepage
  const standaloneMatches = appSource.match(/standalonePage=\{true\}/g) || [];
  assert.equal(
    standaloneMatches.length,
    1,
    'standalonePage={true} must be passed only once (dedicated /bulk route)'
  );
});

test('Part 1 (/bulk): All internal Supabase developer strings and fake 48-page catalog toast are removed', () => {
  const bulkSource = readSource('src/components/BulkEnquirySection.tsx');

  const forbiddenStrings = [
    'Supabase Live',
    'Demo Mode',
    'bucket: brand-logos',
    'Submit Quote to Supabase Backend',
    'Quote Registered in Supabase!',
    'Storage RLS protected',
    'Live Supabase-connected quote request',
    '48 pages',
    'Catalog PDF Sent to Download',
    'Physical Swatch Kits',
    'Multi-Branch Split Shipping',
    '100+ office addresses',
    'Up to 45% lower unit prices',
  ];

  for (const forbidden of forbiddenStrings) {
    assert.ok(
      !bulkSource.includes(forbidden),
      `BulkEnquirySection.tsx still contains forbidden string: "${forbidden}"`
    );
  }

  // Confirmed replacements & genuine product coverage
  assert.ok(
    bulkSource.includes(
      'Tiered INR bulk discounts with custom enterprise pricing for large corporate orders.'
    )
  );
  assert.ok(bulkSource.includes('Pan-India corporate dispatch'));
  assert.ok(bulkSource.includes('Bachupally, Hyderabad'));
  assert.ok(bulkSource.includes('getProductH1(p.id, p.name)'));
  assert.ok(bulkSource.includes('onOpenDownloadCatalog'));
  assert.ok(bulkSource.includes('Request Bulk Quote'));
  assert.ok(bulkSource.includes('Bulk Quote Request Received!'));
});

test('Part 1 (/bulk): Crawlable internal links and visible Bulk FAQs match FAQPage JSON-LD verbatim', () => {
  const bulkSource = readSource('src/components/BulkEnquirySection.tsx');

  assert.equal(SEO_BULK_FAQS.length, 4, '/bulk should define 4 verified FAQs');
  assert.ok(bulkSource.includes('SEO_BULK_FAQS.map'));
  assert.ok(bulkSource.includes('SEO_CATEGORIES.map'));
  assert.ok(bulkSource.includes('href="/catalog"'));
  assert.ok(bulkSource.includes('href="/quote-calculator"'));
  assert.ok(bulkSource.includes('href="/contact-us"'));

  const bulkSchema = buildPageStructuredData({
    kind: 'static',
    path: '/bulk',
    title: SEO_BULK_META.title,
    description: SEO_BULK_META.description,
    h1: SEO_BULK_META.h1,
  });
  assert.ok(bulkSchema, '/bulk must emit JSON-LD');

  const faqEntity = bulkSchema['@graph'].find((n) => n['@type'] === 'FAQPage') as
    | { mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> }
    | undefined;
  assert.ok(faqEntity, '/bulk JSON-LD must include a FAQPage entity');
  assert.equal(faqEntity.mainEntity.length, SEO_BULK_FAQS.length);

  SEO_BULK_FAQS.forEach((faq, idx) => {
    assert.equal(faqEntity.mainEntity[idx].name, faq.question);
    assert.equal(faqEntity.mainEntity[idx].acceptedAnswer.text, faq.answer);
  });
});

test('Part 2 (/catalog): H1, metadata, non-existent product removal, category labels, and FAQPage JSON-LD parity', () => {
  const catalogSource = readSource('src/components/ProductCatalogView.tsx');

  assert.equal(
    SEO_CATALOG_META.h1,
    'Custom & Digital Printing Catalog in Hyderabad'
  );
  assert.ok(
    SEO_CATALOG_META.title.length <= 65,
    `/catalog title too long (${SEO_CATALOG_META.title.length})`
  );
  assert.ok(
    SEO_CATALOG_META.description.length >= 130 &&
      SEO_CATALOG_META.description.length <= 160,
    `/catalog description out of 130-160 range (${SEO_CATALOG_META.description.length})`
  );

  // React H1 reads SEO_CATALOG_META.h1 directly
  assert.ok(catalogSource.includes('activeCategorySeo ? activeCategorySeo.h1 : SEO_CATALOG_META.h1'));

  // Non-existent product references removed from visible labels
  const forbiddenLabels = [
    'bottle, hoodie',
    'Badges, Caps, Accessories',
    'Hoodies, Display Tables',
    "sub: 'Mugs & Kits'",
    "label: 'Printing Items'",
  ];
  for (const label of forbiddenLabels) {
    assert.ok(
      !catalogSource.includes(label),
      `ProductCatalogView.tsx still contains outdated label: "${label}"`
    );
  }

  // Corrected category labels while keeping existing IDs intact
  assert.ok(catalogSource.includes("id: 'printing-items'"));
  assert.ok(catalogSource.includes("label: 'Visiting Cards'"));
  assert.ok(catalogSource.includes("id: 'corporate-gifting'"));
  assert.ok(catalogSource.includes("sub: 'Custom Ceramic Mugs'"));

  // Visible Catalog FAQs + contextual product links
  assert.equal(SEO_CATALOG_FAQS.length, 3, '/catalog should define 3 verified FAQs');
  assert.ok(catalogSource.includes('SEO_CATALOG_FAQS.map'));
  assert.ok(catalogSource.includes('Popular Custom Printed Products in Hyderabad'));

  // Structured data parity for /catalog (CollectionPage.name + FAQPage)
  const catalogSchema = buildPageStructuredData({
    kind: 'catalog',
    products: PRODUCTS,
  });
  assert.ok(catalogSchema, '/catalog must emit JSON-LD');

  const collectionNode = catalogSchema['@graph'].find(
    (n) => n['@type'] === 'CollectionPage'
  ) as { name?: string } | undefined;
  assert.ok(collectionNode);
  assert.equal(collectionNode.name, SEO_CATALOG_META.h1);

  const faqEntity = catalogSchema['@graph'].find((n) => n['@type'] === 'FAQPage') as
    | { mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> }
    | undefined;
  assert.ok(faqEntity, '/catalog JSON-LD must include a FAQPage entity');
  assert.equal(faqEntity.mainEntity.length, SEO_CATALOG_FAQS.length);

  SEO_CATALOG_FAQS.forEach((faq, idx) => {
    assert.equal(faqEntity.mainEntity[idx].name, faq.question);
    assert.equal(faqEntity.mainEntity[idx].acceptedAnswer.text, faq.answer);
  });
});

test('Part 3 (4 Remaining Categories): Hyderabad local SEO, accurate product scope, and 16 unique non-cannibalizing keywords', () => {
  const catalogSource = readSource('src/components/ProductCatalogView.tsx');
  const targetSlugs = [
    'custom-polo-t-shirts',
    'corporate-gifting-drinkware',
    'promotional-displays-signage',
    'custom-caps',
  ];

  for (const slug of targetSlugs) {
    const cat = SEO_CATEGORIES.find((c) => c.slug === slug);
    const kw = CATEGORY_KEYWORD_MAP[slug];
    assert.ok(cat, `Missing category ${slug}`);
    assert.ok(kw, `Missing keyword map entry ${slug}`);

    assert.ok(
      cat.title.length <= 65,
      `${slug} title exceeds 65 chars (${cat.title.length}): ${cat.title}`
    );
    assert.ok(
      cat.description.length >= 130 && cat.description.length <= 160,
      `${slug} description outside 130-160 chars (${cat.description.length})`
    );
    assert.ok(
      cat.intro.includes('Hyderabad') && cat.intro.includes('Pan-India'),
      `${slug} intro must mention Hyderabad and Pan-India delivery`
    );
    assert.ok(
      kw.buyingGuideParagraphs.join(' ').includes('Hyderabad'),
      `${slug} buying guide must include Hyderabad local SEO context`
    );
  }

  // Visiting card category from Priority 2 remains untouched
  const visitingCat = SEO_CATEGORIES.find((c) => c.slug === 'visiting-cards-printing');
  assert.equal(
    visitingCat?.h1,
    'Custom Business & Visiting Card Printing in Hyderabad'
  );

  // Corporate gifting category links to /bulk and /bundle-builder; promotional displays links to all 4 display PDPs
  assert.ok(catalogSource.includes("activeCategorySeo.slug === 'corporate-gifting-drinkware'"));
  assert.ok(catalogSource.includes("activeCategorySeo.slug === 'promotional-displays-signage'"));
  assert.ok(catalogSource.includes('Direct Display Product Links:'));

  // All 16 primary keywords (11 products + 5 categories) remain strictly unique
  const allPrimary = [
    ...Object.values(PRODUCT_KEYWORD_MAP).map((e) => e.primaryKeyword.toLowerCase().trim()),
    ...Object.values(CATEGORY_KEYWORD_MAP).map((e) => e.primaryKeyword.toLowerCase().trim()),
  ];
  assert.equal(allPrimary.length, 16);
  assert.equal(new Set(allPrimary).size, 16, 'All 16 primary keywords must remain unique');
});

test('Protected Constraints: Official business phones, WhatsApp, emails, hours, and all 11 product H1s intact', () => {
  const phones = BUSINESS_CONFIG.contact.phones.map((p) => p.display);
  assert.deepEqual(phones, ['+91 80084 77715', '+91 83093 94934']);
  assert.equal(BUSINESS_CONFIG.contact.whatsappLink, 'https://wa.me/918309394934');
  assert.deepEqual(BUSINESS_CONFIG.contact.emails, [
    'info@teqqnoworld.com',
    'teqqnoworld@gmail.com',
  ]);
  assert.equal(
    BUSINESS_CONFIG.contact.hours,
    'Monday to Saturday: 10:00 AM to 9:00 PM | Sunday: Closed'
  );

  // Verify every product produces a clean H1 without pipe separators for the /bulk dropdown
  assert.equal(PRODUCTS.length, 11);
  for (const prod of PRODUCTS) {
    const label = getProductH1(prod.id, prod.name);
    assert.ok(!label.includes('|'), `Dropdown H1 should not include pipe for ${prod.id}`);
  }
});
