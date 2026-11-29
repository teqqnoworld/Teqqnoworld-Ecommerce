import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BUSINESS_CONFIG, getWhatsAppLink } from '../src/config/business.ts';
import { BUSINESS_DETAILS } from '../src/data/legalData.ts';
import { formatWhatsAppQuoteUrl, formatWhatsAppProofUrl } from '../src/utils/whatsapp.ts';
import { SEO_HOME_META } from '../src/config/seoRoutes.ts';
import { buildPageStructuredData, SCHEMA_IDS } from '../src/config/structuredData.ts';
import { resolveSeoPageContext, injectSeoIntoHtml } from '../server/seoMiddleware.ts';

const ROOT = process.cwd();
const INDEX_HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const HERO_TSX = fs.readFileSync(path.join(ROOT, 'src/components/Hero.tsx'), 'utf8');
const HYDERABAD_SECTION_TSX = fs.readFileSync(
  path.join(ROOT, 'src/components/HyderabadPrintingSection.tsx'),
  'utf8'
);
const FOOTER_TSX = fs.readFileSync(path.join(ROOT, 'src/components/Footer.tsx'), 'utf8');

const FEED_OPTIONS = {
  rootDir: ROOT,
  getSupabaseConfig: () => ({ url: '', apiKey: '' }),
};

test('Homepage SEO title, meta description, and H1 match Phase 8 Priority 1 spec without duplicates', () => {
  assert.equal(SEO_HOME_META.title, 'Custom Printing Shop in Hyderabad | TeqqnoWorld');
  assert.equal(SEO_HOME_META.h1, 'Custom & Digital Printing in Hyderabad');
  assert.ok(
    SEO_HOME_META.description.length >= 130 && SEO_HOME_META.description.length <= 160,
    `Homepage description length should be 130–160 chars, got ${SEO_HOME_META.description.length}`
  );
  assert.match(SEO_HOME_META.description, /custom & digital printing/i);
  assert.match(SEO_HOME_META.description, /Bachupally, Hyderabad/i);
  assert.match(SEO_HOME_META.description, /visiting cards/i);
  assert.match(SEO_HOME_META.description, /corporate gifts/i);
  assert.match(SEO_HOME_META.description, /Pan-India delivery/i);

  const titleMatches = INDEX_HTML.match(/<title>[^<]*<\/title>/g) || [];
  assert.equal(titleMatches.length, 1, 'index.html must contain exactly one <title>');
  assert.equal(titleMatches[0], `<title>${SEO_HOME_META.title}</title>`);

  const descMatches = INDEX_HTML.match(/<meta\s+name="description"[^>]*>/g) || [];
  assert.equal(descMatches.length, 1, 'index.html must contain exactly one meta description');
  const escapedDesc = SEO_HOME_META.description.replace(/&/g, '&amp;');
  assert.ok(
    descMatches[0].includes(`content="${escapedDesc}"`),
    'index.html meta description must match SEO_HOME_META.description'
  );
  assert.ok(INDEX_HTML.includes(`<meta property="og:title" content="${SEO_HOME_META.title}" />`));
  assert.ok(INDEX_HTML.includes(`<meta property="og:description" content="${escapedDesc}" />`));
  assert.ok(INDEX_HTML.includes(`<meta name="twitter:title" content="${SEO_HOME_META.title}" />`));
  assert.ok(INDEX_HTML.includes(`<meta name="twitter:description" content="${escapedDesc}" />`));
});

test('SSR homepage HTML matches index.html metadata, H1, and unified LocalBusiness JSON-LD', async () => {
  const ctx = await resolveSeoPageContext('/', FEED_OPTIONS);
  assert.equal(ctx.statusCode, 200);
  assert.equal(ctx.title, SEO_HOME_META.title);
  assert.equal(ctx.description, SEO_HOME_META.description);
  assert.ok(
    ctx.noscriptHtml.includes('<h1>Custom &amp; Digital Printing in Hyderabad</h1>'),
    'SSR noscript must render matching H1'
  );

  const html = injectSeoIntoHtml(INDEX_HTML, ctx);
  assert.equal((html.match(/<title>[^<]*<\/title>/g) || []).length, 1);
  assert.equal((html.match(/<meta\s+name="description"[^>]*>/g) || []).length, 1);
  assert.equal((html.match(/type="application\/ld\+json"/g) || []).length, 1);
  assert.ok(html.includes(`<title>${SEO_HOME_META.title}</title>`));
});

test('LocalBusiness JSON-LD is enriched cleanly with verified hours, hasMap, areaServed, knowsAbout, hasOfferCatalog and no invented geo', () => {
  const doc = buildPageStructuredData({ kind: 'home' });
  assert.ok(doc);

  const graph = doc['@graph'] as Array<Record<string, unknown>>;
  assert.equal(graph.filter((n) => n['@type'] === 'Organization').length, 1);
  assert.equal(graph.filter((n) => n['@type'] === 'WebSite').length, 1);
  assert.equal(graph.filter((n) => n['@type'] === 'BreadcrumbList').length, 1);

  const localBusinesses = graph.filter((n) => n['@type'] === 'LocalBusiness');
  assert.equal(localBusinesses.length, 2, 'Must keep exactly 2 LocalBusiness entities (no duplicates)');

  const bachupally = localBusinesses.find((n) => n['@id'] === SCHEMA_IDS.bachupallyLocation);
  const gstLoc = localBusinesses.find((n) => n['@id'] === SCHEMA_IDS.gstPrincipalLocation);
  assert.ok(bachupally, 'Missing Bachupally LocalBusiness node');
  assert.ok(gstLoc, 'Missing GST Principal LocalBusiness node');

  assert.equal(bachupally.hasMap, BUSINESS_CONFIG.maps.directionsUrl);
  assert.equal(bachupally.geo, undefined, 'Must not invent geo latitude/longitude');
  assert.equal(gstLoc.geo, undefined, 'Must not invent geo latitude/longitude');

  assert.equal(
    BUSINESS_CONFIG.contact.hours,
    'Monday to Saturday: 10:00 AM to 9:00 PM | Sunday: Closed'
  );
  const hours = bachupally.openingHoursSpecification as Array<Record<string, unknown>>;
  assert.ok(Array.isArray(hours) && hours.length === 1);
  assert.equal(hours[0].opens, '10:00');
  assert.equal(hours[0].closes, '21:00');
  const days = hours[0].dayOfWeek as string[];
  assert.equal(days.length, 6);
  assert.ok(!days.includes('https://schema.org/Sunday'), 'Sunday must remain closed');

  const areaServed = bachupally.areaServed as Array<Record<string, unknown>>;
  assert.ok(areaServed.some((a) => a['@type'] === 'City' && a.name === 'Hyderabad'));
  assert.ok(areaServed.some((a) => a['@type'] === 'State' && a.name === 'Telangana'));

  const knowsAbout = bachupally.knowsAbout as string[];
  assert.ok(knowsAbout.includes('Digital Printing'));
  assert.ok(knowsAbout.includes('Visiting Card Printing'));

  const catalog = bachupally.hasOfferCatalog as Record<string, unknown>;
  assert.equal(catalog['@type'], 'OfferCatalog');
  const catalogItems = catalog.itemListElement as Array<Record<string, unknown>>;
  assert.ok(
    catalogItems.some(
      (i) =>
        (i.itemOffered as Record<string, unknown>)?.url ===
        'https://teqqnoworld.com/category/visiting-cards-printing'
    )
  );

  // Verify index.html static JSON-LD stays deeply synchronized with structuredData.ts
  const match = INDEX_HTML.match(
    /<script id="teqqnoworld-jsonld" type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/
  );
  assert.ok(match, 'index.html missing #teqqnoworld-jsonld script');
  const staticJson = JSON.parse(match[1]);
  assert.deepEqual(staticJson, doc, 'index.html static JSON-LD must match buildPageStructuredData({ kind: "home" })');
});

test('Hero, HyderabadPrintingSection, and Footer enforce single H1, visiting-card anchor link, and verified business info', () => {
  const heroH1Count = (HERO_TSX.match(/<h1\b/g) || []).length;
  assert.equal(heroH1Count, 1, 'Hero.tsx must contain exactly one <h1>');
  assert.ok(HERO_TSX.includes('Custom &amp; Digital Printing in'));
  assert.ok(HERO_TSX.includes('Hyderabad'));
  assert.ok(HERO_TSX.includes('Your Logo. Your Products.'));
  assert.ok(HERO_TSX.includes('href="/category/visiting-cards-printing"'));
  assert.ok(HERO_TSX.includes('Explore Visiting Card Printing'));

  assert.equal((HYDERABAD_SECTION_TSX.match(/<h1\b/g) || []).length, 0, 'HyderabadPrintingSection must not add a second <h1>');
  assert.ok(HYDERABAD_SECTION_TSX.includes('href="/category/visiting-cards-printing"'));
  assert.ok(HYDERABAD_SECTION_TSX.includes('Explore Visiting Card Printing'));
  assert.ok(HYDERABAD_SECTION_TSX.includes('BUSINESS_CONFIG.maps.directionsUrl'));
  assert.ok(HYDERABAD_SECTION_TSX.includes('BUSINESS_CONFIG.contact.hours'));

  assert.ok(FOOTER_TSX.includes('BUSINESS_DETAILS.facilityAddress'));
  assert.ok(FOOTER_TSX.includes('BUSINESS_CONFIG.maps.directionsUrl'));
  assert.ok(FOOTER_TSX.includes('BUSINESS_DETAILS.supportHours'));
});

test('Official business contact numbers (+91 80084 77715 and +91 83093 94934) are consistent across config, JSON-LD, index.html, and customer-facing UI', () => {
  assert.equal(BUSINESS_CONFIG.contact.phone, '+91 80084 77715');
  assert.equal(BUSINESS_CONFIG.contact.phoneRaw, '+918008477715');
  assert.equal(BUSINESS_CONFIG.contact.telLink, 'tel:+918008477715');
  assert.equal(BUSINESS_CONFIG.contact.secondaryPhone, '+91 83093 94934');
  assert.equal(BUSINESS_CONFIG.contact.secondaryPhoneRaw, '+918309394934');
  assert.equal(BUSINESS_CONFIG.contact.secondaryTelLink, 'tel:+918309394934');
  assert.equal(BUSINESS_CONFIG.contact.phones.length, 2);
  assert.equal(BUSINESS_CONFIG.contact.phonesDisplay, '+91 80084 77715 / +91 83093 94934');

  // Confirmed official WhatsApp destination (+91 83093 94934)
  assert.equal(BUSINESS_CONFIG.contact.whatsapp, '+91 83093 94934');
  assert.equal(BUSINESS_CONFIG.contact.whatsappDigits, '918309394934');
  assert.equal(BUSINESS_CONFIG.contact.whatsappLink, 'https://wa.me/918309394934');
  assert.equal(BUSINESS_DETAILS.whatsappHelp, '+91 83093 94934');
  assert.equal(getWhatsAppLink(), 'https://wa.me/918309394934');
  assert.equal(getWhatsAppLink('Hello'), 'https://wa.me/918309394934?text=Hello');
  assert.ok(
    formatWhatsAppQuoteUrl({
      productName: 'Visiting Cards',
      quantity: 500,
      unitPrice: 2,
      totalPrice: 1000,
    }).startsWith('https://wa.me/918309394934?text=')
  );
  assert.ok(
    formatWhatsAppProofUrl('TQ-1001', 'Approved').startsWith('https://wa.me/918309394934?text=')
  );

  // JSON-LD must include both official numbers and zero old +919124560673
  const doc = buildPageStructuredData({ kind: 'home' });
  const serialized = JSON.stringify(doc);
  assert.ok(serialized.includes('+918008477715'), 'JSON-LD must include primary phone +918008477715');
  assert.ok(serialized.includes('+918309394934'), 'JSON-LD must include secondary phone +918309394934');
  assert.ok(!serialized.includes('9124560673'), 'JSON-LD must not contain old phone 9124560673');
  assert.ok(!INDEX_HTML.includes('9124560673'), 'index.html must not contain old phone 9124560673');
  assert.ok(INDEX_HTML.includes('+918008477715') && INDEX_HTML.includes('+918309394934'));

  // Central config and customer-facing components must contain zero references to old number 91245 60673
  const uiFiles = [
    'src/config/business.ts',
    'src/data/legalData.ts',
    'src/utils/whatsapp.ts',
    'src/components/Navbar.tsx',
    'src/components/Footer.tsx',
    'src/components/HyderabadPrintingSection.tsx',
    'src/components/CtaBanner.tsx',
    'src/components/BulkEnquirySection.tsx',
    'src/components/legal/ContactUsView.tsx',
    'src/components/legal/LegalLayout.tsx',
    'src/components/legal/ReturnReplacementPolicyView.tsx',
    'src/components/legal/PrivacyPolicyView.tsx',
    'src/components/legal/PaymentPolicyView.tsx',
    'src/components/legal/CancellationRefundPolicyView.tsx',
    'src/components/customer/CustomerSections.tsx',
    'src/components/OrderConfirmationView.tsx',
    'src/components/BulkQuotationCalculator.tsx',
    'src/components/AppointmentBookingModal.tsx',
    'src/App.tsx',
    'src/utils/pdfGenerator.ts',
  ];

  for (const rel of uiFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(!src.includes('91245'), `${rel} must not contain old number 91245`);
    assert.ok(!src.includes('60673'), `${rel} must not contain old number 60673`);
  }
});

