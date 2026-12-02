import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BEST_SELLERS, PRODUCTS } from '../src/data/mockData';
import { PRODUCT_H1_MAP, PRODUCT_SEO_TITLE_MAP } from '../src/config/seoRoutes';

const EXPECTED_HOMEPAGE_CARD_TITLES: Record<string, string> = {
  'bs-ceramic-mug': 'Custom Printed Ceramic Coffee Mug (325 ml)',
  'bs-promo-table': 'Custom Printed Portable Promo Table Display Counter',
  'bs-branding-umbrella': '5 Feet Custom Printed Promotional Branding Umbrella',
  'bs-canopy-kiosk': 'Promotional Canopy Tent Kiosk (4×4 ft & 8×8 ft)',
  'bs-rollup-standee': 'Custom Printed 3×6 ft Rollup Standee with Carry Bag',
  'bs-visiting-card-300gsm': 'Premium 300 GSM Double-Sided Visiting Card Printing',
  'bs-plain-polo': '230 GSM Pure Cotton Plain Polo T-Shirt with Logo',
  'bs-polo': '230 GSM Cotton Tipping Polo T-Shirt with Logo',
  'bs-joab-polo': 'Mars COOLMAX 220 GSM Moisture-Wicking Polo T-Shirt',
  'bs-matty-polo': '230 GSM Fine Matty Corporate Polo T-Shirt with Logo',
  'bs-cotton-flexi-caps': 'Custom Printed & Embroidered Cotton Flexi Baseball Caps',
};

const EXPECTED_ORIGINAL_BEST_SELLER_NAMES: Record<string, string> = {
  'bs-ceramic-mug': 'Promotional Ceramic Mug',
  'bs-promo-table': 'Promo Table',
  'bs-branding-umbrella': '5 Feet Promotional Umbrella',
  'bs-canopy-kiosk': 'Promotional Canopy Kiosk',
  'bs-rollup-standee': 'Rollup Standee',
  'bs-visiting-card-300gsm': 'Premium 300 GSM Visiting Card',
  'bs-plain-polo': 'Cotton 230 GSM Plain Polo T-Shirt',
  'bs-polo': 'Premium Tipping Polo T-Shirt',
  'bs-joab-polo': 'Mars COOLMAX Polo T-Shirt',
  'bs-matty-polo': 'Matty Polo T-Shirt',
  'bs-cotton-flexi-caps': 'Cotton Flexi Caps',
};

const EXPECTED_PRODUCT_SEO_TITLES: Record<string, string> = {
  'prod-ceramic-mug': 'Custom Printed Ceramic Coffee Mug with Logo (325ml) | TeqqnoWorld',
  'prod-canopy-kiosk': 'Promotional Canopy Tent Kiosk Custom Printing | TeqqnoWorld',
  'prod-rollup-standee': '3x6 Rollup Standee Printing India with Carry Bag | TeqqnoWorld',
  'prod-visiting-card-300gsm': '300 GSM Visiting Card Printing in Hyderabad | TeqqnoWorld',
  'prod-promo-table': 'Portable Promo Table Display Counter Printing India | TeqqnoWorld',
  'prod-branding-umbrella': '5 Feet Promotional Branding Umbrella Custom Print | TeqqnoWorld',
  'prod-plain-polo': '230 GSM Plain Cotton Polo T-Shirt with Logo India | TeqqnoWorld',
  'prod-polo-01': 'Cotton Tipping Polo T-Shirt Custom Logo Printing | TeqqnoWorld',
  'prod-joab-coolmax': 'Moisture-Wicking COOLMAX Polo T-Shirt Custom Logo | TeqqnoWorld',
  'prod-matty-polo': '230 GSM Matty Polo T-Shirt Custom Printing India | TeqqnoWorld',
  'prod-cotton-flexi-caps': 'Custom Embroidered Cotton Baseball Caps India | TeqqnoWorld',
};

const EXPECTED_PRODUCT_H1S: Record<string, string> = {
  'prod-ceramic-mug': 'Custom Printed Ceramic Coffee Mug with Logo (325 ml)',
  'prod-canopy-kiosk': 'Promotional Canopy Tent Kiosk (4×4 ft & 8×8 ft)',
  'prod-rollup-standee': 'Custom Printed 3×6 ft Rollup Standee with Carry Bag',
  'prod-visiting-card-300gsm': 'Premium 300 GSM Double-Sided Visiting Card Printing in Hyderabad',
  'prod-promo-table': 'Portable Promo Table Display Counter with Custom Print',
  'prod-branding-umbrella': '5 Feet Custom Printed Promotional Branding Umbrella',
  'prod-plain-polo': '230 GSM Pure Cotton Plain Polo T-Shirt with Custom Logo',
  'prod-polo-01': '230 GSM 100% Cotton Tipping Polo T-Shirt with Logo',
  'prod-joab-coolmax': 'JOAB Mars COOLMAX 220 GSM Moisture-Wicking Polo T-Shirt',
  'prod-matty-polo': '230 GSM Fine Matty Corporate Polo T-Shirt with Logo',
  'prod-cotton-flexi-caps': 'Custom Printed & Embroidered Cotton Flexi Baseball Caps',
};

test('all 11 BEST_SELLERS entries define exact approved homepageCardTitle values', () => {
  assert.equal(BEST_SELLERS.length, 11);
  for (const item of BEST_SELLERS) {
    assert.ok(item.id in EXPECTED_HOMEPAGE_CARD_TITLES, `Unexpected BEST_SELLERS id: ${item.id}`);
    assert.equal(item.homepageCardTitle, EXPECTED_HOMEPAGE_CARD_TITLES[item.id]);
  }
});

test('all 11 original BEST_SELLERS[].name values remain unchanged', () => {
  for (const item of BEST_SELLERS) {
    assert.equal(item.name, EXPECTED_ORIGINAL_BEST_SELLER_NAMES[item.id]);
  }
});

test('PRODUCTS[].name values remain unchanged and independent of homepageCardTitle', () => {
  const byId = new Map(PRODUCTS.map((p) => [p.id, p]));
  assert.equal(byId.get('prod-ceramic-mug')?.name, 'Promotional Ceramic Mug');
  assert.equal(byId.get('prod-promo-table')?.name, 'Promo Table');
  assert.equal(byId.get('prod-branding-umbrella')?.name, '5 Feet Promotional Umbrella');
  assert.equal(byId.get('prod-canopy-kiosk')?.name, 'Promotional Canopy Kiosk');
  assert.equal(byId.get('prod-rollup-standee')?.name, 'Rollup Standee');
  assert.equal(byId.get('prod-visiting-card-300gsm')?.name, 'Premium 300 GSM Visiting Card');
  assert.equal(
    byId.get('prod-plain-polo')?.name,
    'Cotton 230 GSM Plain Polo T-Shirt With Your Company Logo | Solid Color Corporate Polo | TeqqnoWorld'
  );
  assert.equal(
    byId.get('prod-polo-01')?.name,
    'Customized 100% Pure Cotton Polo T-Shirt With Your Company Logo | Order Logo Printed Tees | TeqqnoWorld'
  );
  assert.equal(
    byId.get('prod-joab-coolmax')?.name,
    'Mars COOLMAX Polo T-Shirt – 220 GSM MARS Fabric | Custom Logo Printing | TeqqnoWorld'
  );
  assert.equal(
    byId.get('prod-matty-polo')?.name,
    'Matty Polo T-Shirt – 230 GSM Fine Matty Fabric | Custom Logo Printing | TeqqnoWorld'
  );
  assert.equal(
    byId.get('prod-cotton-flexi-caps')?.name,
    'Cotton Flexi Caps – Plain Cotton Baseball Caps | Custom Logo Printing / Embroidery | TeqqnoWorld'
  );
});

test('all 11 PDP SEO titles and H1 headings in seoRoutes.ts remain unchanged', () => {
  assert.deepEqual(PRODUCT_SEO_TITLE_MAP, EXPECTED_PRODUCT_SEO_TITLES);
  assert.deepEqual(PRODUCT_H1_MAP, EXPECTED_PRODUCT_H1S);
});

test('FeaturedProducts.tsx resolves homepageCardTitle safely without altering image alt logic', () => {
  const src = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/FeaturedProducts.tsx'),
    'utf8'
  );
  assert.ok(src.includes('const cardTitle = p.homepageCardTitle || p.name;'));
  assert.ok(src.includes('aria-label={`View ${cardTitle}`}'));
  assert.ok(
    src.includes(
      'aria-label={isWishlisted ? `Remove ${cardTitle} from wishlist` : `Save ${cardTitle} to wishlist`}'
    )
  );
  assert.ok(src.includes('{cardTitle}'));
  assert.ok(src.includes('alt={getProductCardImageAlt(fullProd.id, p.name)}'));
});
