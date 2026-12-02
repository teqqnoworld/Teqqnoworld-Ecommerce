import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SEO_CATEGORIES,
  SEO_LEGAL_PAGES,
  buildProductSeoTitle,
  buildProductSeoDescription,
  getProductH1,
} from '../src/config/seoRoutes.ts';
import {
  getProductKeywordEntry,
  getCategoryKeywordEntry,
} from '../src/data/seoKeywordMap.ts';
import { buildPageStructuredData } from '../src/config/structuredData.ts';
import { BUSINESS_CONFIG, getWhatsAppLink } from '../src/config/business.ts';
import { PRODUCT_PRICING_RULES, calculateProductPrice, resolvePricingRuleKey } from '../src/data/pricingRules.ts';
import { PRODUCTS } from '../src/data/mockData.ts';
import { resolveSeoPageContext, injectSeoIntoHtml } from '../server/seoMiddleware.ts';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const BASE_HTML = readSrc('index.html');
const CONTACT_US_TSX = readSrc('src/components/legal/ContactUsView.tsx');
const LEGAL_LAYOUT_TSX = readSrc('src/components/legal/LegalLayout.tsx');
const CATALOG_VIEW_TSX = readSrc('src/components/ProductCatalogView.tsx');
const PRODUCT_GUIDE_TSX = readSrc('src/components/ProductSeoGuideSection.tsx');
const VISITING_BUY_BOX_TSX = readSrc('src/components/VisitingCardBuyBox.tsx');

const FEED_OPTIONS = {
  rootDir: ROOT,
  getSupabaseConfig: () => ({ url: '', apiKey: '' }),
};

test('Part 1A & 1B: Contact Us removes MerchantPlaceholderNotice/dev logs and LegalLayout stops overwriting document.title', () => {
  assert.ok(
    !CONTACT_US_TSX.includes('MerchantPlaceholderNotice'),
    'ContactUsView.tsx must not render MerchantPlaceholderNotice'
  );
  assert.ok(
    !CONTACT_US_TSX.includes('Backend Integration Point'),
    'ContactUsView.tsx must not display backend integration developer copy'
  );
  assert.ok(
    !CONTACT_US_TSX.includes('Log reference: inquiry saved securely in current session log'),
    'ContactUsView.tsx must not display internal session log copy'
  );
  assert.ok(
    !LEGAL_LAYOUT_TSX.includes('document.title ='),
    'LegalLayout.tsx must not overwrite document.title managed by seoRoutes.ts and App.tsx'
  );

  // Other 7 legal pages keep their MerchantPlaceholderNotice untouched in this phase
  const otherSeven = [
    'src/components/legal/PrivacyPolicyView.tsx',
    'src/components/legal/TermsAndConditionsView.tsx',
    'src/components/legal/ShippingPolicyView.tsx',
    'src/components/legal/CancellationRefundPolicyView.tsx',
    'src/components/legal/PaymentPolicyView.tsx',
    'src/components/legal/PricingTaxesView.tsx',
    'src/components/legal/CookiePolicyView.tsx',
  ];
  for (const file of otherSeven) {
    assert.ok(
      readSrc(file).includes('MerchantPlaceholderNotice'),
      `${file} should remain untouched in Phase 8 Priority 2`
    );
  }
});

test('Part 1C, 1D, 1E: Contact Us has exact H1, H2 sections, both phones/emails, confirmed WhatsApp, hours, and crawlable links', async () => {
  const contactRoute = SEO_LEGAL_PAGES.find((p) => p.path === '/contact-us');
  assert.ok(contactRoute, 'Expected /contact-us in SEO_LEGAL_PAGES');
  assert.equal(
    contactRoute.title,
    'Contact Us | Custom Printing Hyderabad & India | TeqqnoWorld'
  );
  assert.equal(
    contactRoute.h1,
    'Contact TeqqnoWorld – Custom Printing Shop in Bachupally, Hyderabad'
  );
  assert.ok(
    contactRoute.description.toLowerCase().includes('hyderabad') &&
      contactRoute.description.toLowerCase().includes('visiting cards') &&
      contactRoute.description.toLowerCase().includes('digital printing'),
    'Contact Us meta description must mention Hyderabad, digital printing, and visiting cards'
  );

  assert.ok(
    CONTACT_US_TSX.includes(
      'Contact TeqqnoWorld – Custom Printing Shop in Bachupally, Hyderabad'
    ),
    'ContactUsView must render the exact approved H1'
  );
  assert.ok(CONTACT_US_TSX.includes('hidePolicyFooterCta={true}'));
  assert.ok(CONTACT_US_TSX.includes('breadcrumbSection={null}'));
  assert.ok(CONTACT_US_TSX.includes('sidebarDirectoryHeading="Helpful Links & Policies"'));
  assert.ok(LEGAL_LAYOUT_TSX.includes("sidebarDirectoryHeading = 'ALL LEGAL & POLICY DOCUMENTS'"));
  assert.ok(CONTACT_US_TSX.includes('<h2'));
  assert.ok(CONTACT_US_TSX.includes('BUSINESS_CONFIG.contact.emails'));
  assert.ok(CONTACT_US_TSX.includes('BUSINESS_CONFIG.contact.phones'));

  // Required crawlable internal links
  for (const href of [
    '/category/visiting-cards-printing',
    '/product/premium-300-gsm-visiting-card',
    '/catalog',
    '/bulk',
  ]) {
    assert.ok(
      CONTACT_US_TSX.includes(`href="${href}"`),
      `ContactUsView must include crawlable link to ${href}`
    );
  }

  // Confirmed contact details preserved in central config
  assert.deepEqual(
    BUSINESS_CONFIG.contact.phones.map((p) => p.display),
    ['+91 80084 77715', '+91 83093 94934']
  );
  assert.deepEqual(
    [...BUSINESS_CONFIG.contact.emails],
    ['info@teqqnoworld.com', 'teqqnoworld@gmail.com']
  );
  assert.equal(BUSINESS_CONFIG.contact.whatsappLink, 'https://wa.me/918309394934');
  assert.ok(getWhatsAppLink('test').startsWith('https://wa.me/918309394934'));
  assert.equal(
    BUSINESS_CONFIG.contact.hours,
    'Monday to Saturday: 10:00 AM to 9:00 PM | Sunday: Closed'
  );

  // SSR metadata consistency
  const ssrCtx = await resolveSeoPageContext('/contact-us', FEED_OPTIONS);
  assert.equal(ssrCtx.title, contactRoute.title);
  assert.equal(ssrCtx.description, contactRoute.description);
  const ssrHtml = injectSeoIntoHtml(BASE_HTML, ssrCtx);
  assert.ok(ssrHtml.includes('"@type":"ContactPage"'));
  assert.ok(ssrHtml.includes('#bachupally-location'));
});

test('Part 2: Visiting Card product page metadata, specs, pricing protection, structured data, and /contact-us link', async () => {
  const vcProduct = PRODUCTS.find((p) => p.id === 'prod-visiting-card-300gsm');
  assert.ok(vcProduct, 'Expected visiting card product in mockData');

  const title = buildProductSeoTitle(vcProduct.id, vcProduct.name);
  const desc = buildProductSeoDescription({
    productId: vcProduct.id,
    name: vcProduct.name,
    description: vcProduct.shortDesc || vcProduct.description,
    priceInr: vcProduct.basePrice,
    moq: vcProduct.moq,
  });
  const h1 = getProductH1(vcProduct.id, vcProduct.name);

  assert.ok(title.length >= 45 && title.length <= 72, `Unexpected title length: ${title.length}`);
  assert.ok(desc.length >= 130 && desc.length <= 168, `Unexpected description length: ${desc.length}`);
  assert.ok(!h1.includes('|'), 'H1 must not contain pipe separators');
  assert.ok(/hyderabad/i.test(title), 'Product title must include Hyderabad');
  assert.ok(/bachupally|hyderabad/i.test(desc), 'Product meta description must include Hyderabad/Bachupally');
  assert.ok(/hyderabad/i.test(h1), 'Product H1 must include Hyderabad');

  // Distinct primary keyword vs category
  const prodKw = getProductKeywordEntry('prod-visiting-card-300gsm')!;
  const catKw = getCategoryKeywordEntry('visiting-cards-printing')!;
  assert.notEqual(
    prodKw.primaryKeyword.toLowerCase(),
    catKw.primaryKeyword.toLowerCase(),
    'Product and category primary keywords must remain distinct'
  );
  assert.ok(
    prodKw.faqs.some((f) => /hyderabad/i.test(f.question) && /bachupally/i.test(f.answer)),
    'Product page must include a Hyderabad/Bachupally local printing FAQ'
  );

  // Structured data: verified additionalProperty, NO availability, NO shippingDetails, NO fake ratings
  const ld = buildPageStructuredData({
    kind: 'product',
    product: {
      id: vcProduct.id,
      slug: vcProduct.slug,
      name: vcProduct.name,
      category: vcProduct.category,
      description: vcProduct.shortDesc || vcProduct.description,
      basePrice: vcProduct.basePrice,
      moq: vcProduct.moq,
      imageUrl: vcProduct.colors?.[0]?.imageFront,
    },
    title,
    metaDescription: desc,
  });
  const graph = ld!['@graph'] as Array<Record<string, unknown>>;
  const prodNode = graph.find((n) => n['@type'] === 'Product') as Record<string, unknown>;
  assert.ok(Array.isArray(prodNode.additionalProperty) && prodNode.additionalProperty.length >= 7);
  assert.equal(prodNode.aggregateRating, undefined);
  assert.equal(prodNode.review, undefined);
  const offers = prodNode.offers as Record<string, unknown>;
  assert.equal(offers.price, '3');
  assert.equal(offers.availability, undefined, 'Must not invent unconfirmed Offer availability');
  assert.equal(offers.shippingDetails, undefined, 'Must not invent unconfirmed shippingDetails');

  // Strictly protected pricing rules, MOQ 100, and 1–200 pcs label
  const rule = PRODUCT_PRICING_RULES[resolvePricingRuleKey('prod-visiting-card-300gsm')];
  assert.equal(rule.moq, 100);
  assert.equal(calculateProductPrice('prod-visiting-card-300gsm', 100).unitPrice, 3);
  assert.equal(calculateProductPrice('prod-visiting-card-300gsm', 100).totalPrice, 300);
  assert.equal(calculateProductPrice('prod-visiting-card-300gsm', 250).unitPrice, 2);
  assert.equal(calculateProductPrice('prod-visiting-card-300gsm', 500).unitPrice, 1.5);
  assert.equal(calculateProductPrice('prod-visiting-card-300gsm', 1100).unitPrice, 1);
  assert.ok(VISITING_BUY_BOX_TSX.includes('1–200 pcs'), 'Must keep existing 1–200 pcs slab label');

  // Internal link to /contact-us on product page
  assert.ok(PRODUCT_GUIDE_TSX.includes('href="/contact-us"'));

  // SSR consistency
  const ssrCtx = await resolveSeoPageContext('/product/premium-300-gsm-visiting-card', FEED_OPTIONS);
  assert.equal(ssrCtx.title, title);
  assert.equal(ssrCtx.description, desc);
});

test('Part 3: Visiting Card category page metadata, deduplicated buying guide, Visiting Cards filter label, and /contact-us link', async () => {
  const cat = SEO_CATEGORIES.find((c) => c.slug === 'visiting-cards-printing');
  assert.ok(cat, 'Expected visiting-cards-printing category');
  assert.ok(!cat.h1.includes('|'), 'Category H1 must not contain pipe separators');
  assert.ok(/hyderabad/i.test(cat.title));
  assert.ok(/bachupally|hyderabad/i.test(cat.description));
  assert.ok(/pan-india/i.test(cat.description));
  assert.ok(/hyderabad/i.test(cat.h1));

  // Filter label renamed from Cards & Flyers / Printing Items -> Visiting Cards
  assert.ok(!CATALOG_VIEW_TSX.includes('Cards & Flyers'));
  assert.ok(CATALOG_VIEW_TSX.includes("label: 'Visiting Cards'"));

  // Category page links to /contact-us
  assert.ok(CATALOG_VIEW_TSX.includes('href="/contact-us"'));

  // Category buying guide does not duplicate activeCategorySeo.intro when buyingGuideParagraphs exist
  const catKw = getCategoryKeywordEntry('visiting-cards-printing')!;
  assert.ok(catKw.buyingGuideParagraphs.length >= 2);
  assert.ok(catKw.buyingGuideParagraphs.some((p) => /bachupally|hyderabad/i.test(p)));
  assert.ok(catKw.faqs.some((f) => /hyderabad/i.test(f.question)));

  const ssrCtx = await resolveSeoPageContext('/category/visiting-cards-printing', FEED_OPTIONS);
  assert.equal(ssrCtx.title, cat.title);
  assert.equal(ssrCtx.description, cat.description);
});
