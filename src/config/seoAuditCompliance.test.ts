import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  PRODUCT_SEO_DESCRIPTION_MAP,
  PRODUCT_SEO_TITLE_MAP,
  SEO_AFFILIATE_PROGRAM_META,
  SEO_BLOGS_META,
  SEO_BULK_FAQS,
  SEO_BULK_META,
  SEO_BUNDLE_BUILDER_META,
  SEO_CATALOG_FAQS,
  SEO_CATALOG_META,
  SEO_CATEGORIES,
  SEO_GUIDES_META,
  SEO_HOME_META,
  SEO_LEGAL_PAGES,
  SEO_QUOTE_CALCULATOR_META,
  SEO_RESOURCES_META,
} from './seoRoutes';
import { SEO_ABOUT_META, SEO_HYDERABAD_AEO_META } from './aeoContent';
import { buildPageStructuredData } from './structuredData';
import { PRODUCTS } from '../data/mockData';

test('JSON-LD emits a single canonical Bachupally (500090) LocalBusiness with zero 502032 conflict', () => {
  const doc = buildPageStructuredData({ kind: 'home' });
  assert.ok(doc);
  const serialized = JSON.stringify(doc);
  assert.equal(serialized.includes('502032'), false, 'JSON-LD must not reference old 502032 address');
  assert.equal(serialized.includes('500090'), true, 'JSON-LD must include official 500090 address');

  const localBusinesses = doc['@graph'].filter((n) => n['@type'] === 'LocalBusiness');
  assert.equal(localBusinesses.length, 1, 'Expected exactly one canonical LocalBusiness entity');
  assert.equal((localBusinesses[0].address as Record<string, string>).postalCode, '500090');
  assert.equal(localBusinesses[0].priceRange, '₹₹');
  assert.equal(localBusinesses[0].currenciesAccepted, 'INR');
  assert.ok(String(localBusinesses[0].paymentAccepted || '').includes('UPI'));

  const org = doc['@graph'].find((n) => n['@type'] === 'Organization');
  assert.ok(org);
  assert.equal(org.taxID, '36EJNPK6376P1Z4');
  assert.deepEqual(org.subOrganization, [{ '@id': 'https://teqqnoworld.com/#bachupally-location' }]);
});

test('Static index.html JSON-LD fallback has zero 502032 LocalBusiness conflict', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const match = html.match(/<script id="teqqnoworld-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  assert.ok(match, 'index.html must contain teqqnoworld-jsonld script');
  assert.equal(match[1].includes('502032'), false);
  assert.equal(match[1].includes('500090'), true);
});

test('Product JSON-LD emits availability, Free India OfferShippingDetails, and priceValidUntil', () => {
  const plainPolo = PRODUCTS.find((p) => p.id === 'prod-plain-polo');
  assert.ok(plainPolo);
  const doc = buildPageStructuredData({
    kind: 'product',
    product: {
      id: plainPolo.id,
      slug: plainPolo.slug,
      name: plainPolo.name,
      description: plainPolo.description,
      category: plainPolo.category,
      basePrice: plainPolo.basePrice,
      moq: plainPolo.moq,
      verifiedAvailability: 'InStock',
    },
    title: PRODUCT_SEO_TITLE_MAP['prod-plain-polo'],
    metaDescription: PRODUCT_SEO_DESCRIPTION_MAP['prod-plain-polo'],
  });
  assert.ok(doc);
  const productNode = doc['@graph'].find((n) => n['@type'] === 'Product') as Record<string, any>;
  assert.ok(productNode);
  assert.equal(productNode.offers.availability, 'https://schema.org/InStock');
  assert.equal(productNode.offers.priceCurrency, 'INR');
  assert.ok(productNode.offers.priceValidUntil);
  assert.equal(productNode.offers.shippingDetails['@type'], 'OfferShippingDetails');
  assert.equal(productNode.offers.shippingDetails.shippingRate.value, '0');
  assert.equal(productNode.offers.shippingDetails.shippingRate.currency, 'INR');
  assert.equal(productNode.offers.shippingDetails.shippingDestination.addressCountry, 'IN');
});

test('All page titles are unique and 30–60 characters; all meta descriptions are unique and 120–160 characters', () => {
  const staticPages = [
    SEO_HOME_META,
    SEO_CATALOG_META,
    SEO_ABOUT_META,
    SEO_HYDERABAD_AEO_META,
    SEO_BULK_META,
    SEO_QUOTE_CALCULATOR_META,
    SEO_BUNDLE_BUILDER_META,
    SEO_AFFILIATE_PROGRAM_META,
    SEO_BLOGS_META,
    SEO_GUIDES_META,
    SEO_RESOURCES_META,
    ...SEO_LEGAL_PAGES,
  ];

  const allTitles = [
    ...staticPages.map((p) => p.title),
    ...SEO_CATEGORIES.map((c) => c.title),
    ...Object.values(PRODUCT_SEO_TITLE_MAP),
  ];
  const allDescs = [
    ...staticPages.map((p) => p.description),
    ...SEO_CATEGORIES.map((c) => c.description),
    ...Object.values(PRODUCT_SEO_DESCRIPTION_MAP),
  ];

  assert.equal(new Set(allTitles).size, allTitles.length, 'Titles must be unique');
  for (const t of allTitles) {
    assert.ok(t.length >= 30 && t.length <= 60, `Title out of 30–60 range (${t.length}): ${t}`);
  }

  assert.equal(new Set(allDescs).size, allDescs.length, 'Descriptions must be unique');
  for (const d of allDescs) {
    assert.ok(d.length >= 120 && d.length <= 160, `Description out of 120–160 range (${d.length}): ${d}`);
  }
});

test('All 9 core target keywords are covered across SEO route definitions and FAQs', () => {
  const corpus = JSON.stringify({
    SEO_HOME_META,
    SEO_CATALOG_META,
    SEO_BULK_META,
    SEO_BUNDLE_BUILDER_META,
    SEO_BLOGS_META,
    SEO_CATEGORIES,
    SEO_CATALOG_FAQS,
    SEO_BULK_FAQS,
    PRODUCT_SEO_TITLE_MAP,
    PRODUCT_SEO_DESCRIPTION_MAP,
  }).toLowerCase();

  const requiredKeywords = [
    'corporate gifting',
    'promotional products',
    'custom promotional merchandise',
    'branded merchandise',
    'customized gifts',
    'visiting cards',
    'promotional t-shirts',
    'corporate promotional items',
    'bulk promotional products',
  ];

  for (const kw of requiredKeywords) {
    assert.ok(corpus.includes(kw), `Missing target keyword in SEO metadata/copy: ${kw}`);
  }
});

test('Homepage and Local Hyderabad JSON-LD include 4-step HowTo and SpeakableSpecification for AEO/Voice Search', () => {
  for (const kind of ['home', 'local-hyderabad'] as const) {
    const doc = buildPageStructuredData({ kind });
    assert.ok(doc);
    const webPage = doc['@graph'].find((n) => n['@type'] === 'WebPage') as Record<string, any>;
    assert.ok(webPage?.speakable);
    assert.equal(webPage.speakable['@type'], 'SpeakableSpecification');
    assert.ok(Array.isArray(webPage.speakable.cssSelector) && webPage.speakable.cssSelector.length >= 2);

    const howTo = doc['@graph'].find((n) => n['@type'] === 'HowTo') as Record<string, any>;
    assert.ok(howTo, `Expected HowTo schema on ${kind}`);
    assert.equal(howTo.step.length, 4);
    assert.equal(howTo.step[0]['@type'], 'HowToStep');
    assert.equal(howTo.step[0].position, 1);
  }
});
