import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { buildLlmsFullTxt, buildRobotsTxt, resolveSeoPageContext } from './seoMiddleware.ts';

const TEST_OPTIONS = {
  rootDir: path.resolve(process.cwd()),
  getSupabaseConfig: () => ({ url: '', apiKey: '' }),
  getVerifiedReviewAggregate: () => undefined,
};

test('Homepage crawlable HTML exposes comparison table, direct answers, and verified NAP', async () => {
  const page = await resolveSeoPageContext('/', TEST_OPTIONS);

  assert.equal(page.statusCode, 200);
  assert.ok(page.noscriptHtml.includes('<table>'));
  assert.ok(page.noscriptHtml.includes('Custom Printing Specifications, MOQ &amp; Pricing Comparison'));
  assert.ok(page.noscriptHtml.includes('Direct Answers — Custom Printing &amp; Corporate Merchandise India'));
  assert.ok(page.noscriptHtml.includes('Bachupally'));
  assert.ok(page.noscriptHtml.includes('36EJNPK6376P1Z4'));
  assert.ok(page.noscriptHtml.includes('/product/promo-table'));
});

test('Category crawlable HTML exposes sibling product comparison table, buying guide, and FAQs', async () => {
  const page = await resolveSeoPageContext('/category/custom-polo-t-shirts', TEST_OPTIONS);

  assert.equal(page.statusCode, 200);
  assert.ok(page.noscriptHtml.includes('<table>'));
  assert.ok(page.noscriptHtml.includes('Compare Custom Polo T-Shirts Options'));
  assert.ok(page.noscriptHtml.includes('Buying Guide'));
  assert.ok(page.noscriptHtml.includes('Suitable Business Use Cases'));
  assert.ok(page.noscriptHtml.includes('FAQs'));
  assert.ok(page.noscriptHtml.includes('/product/customized-plain-polo-t-shirt'));
  assert.ok(page.noscriptHtml.includes('/product/matty-polo-t-shirt'));
});

test('Product crawlable HTML exposes verified specifications table, customization details, free shipping, and FAQs', async () => {
  const page = await resolveSeoPageContext('/product/promo-table', TEST_OPTIONS);

  assert.equal(page.statusCode, 200);
  assert.ok(page.noscriptHtml.includes('Key Commercial Facts'));
  assert.ok(page.noscriptHtml.includes('TW-PROMO-TABLE'));
  assert.ok(page.noscriptHtml.includes('IN:::0.00 INR'));
  assert.ok(page.noscriptHtml.includes('Product Specifications'));
  assert.ok(page.noscriptHtml.includes('<table>'));
  assert.ok(page.noscriptHtml.includes('Material &amp; Quality'));
  assert.ok(page.noscriptHtml.includes('Customization &amp; Logo Printing'));
  assert.ok(page.noscriptHtml.includes('Bulk Ordering &amp; GST Billing'));
  assert.ok(page.noscriptHtml.includes('Suitable Business Uses'));
  assert.ok(page.noscriptHtml.includes('Frequently Asked Questions'));
  // Ensure no apparel sizes leak into Promo Table crawlable HTML
  assert.equal(page.noscriptHtml.includes('Available Sizes:'), false);
});

test('buildRobotsTxt cleanly separates Search/Retrieval crawlers from Model-Training crawlers', () => {
  const defaultRobots = buildRobotsTxt();
  for (const bot of [
    'Googlebot',
    'Bingbot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'PerplexityBot',
    'Perplexity-User',
    'Claude-SearchBot',
    'Claude-User',
    'GPTBot',
    'ClaudeBot',
    'Google-Extended',
    'Applebot-Extended',
  ]) {
    assert.ok(defaultRobots.includes(`User-agent: ${bot}`), `Missing ${bot}`);
  }
  assert.ok(defaultRobots.includes('Allow: /llms-full.txt'));
  assert.ok(defaultRobots.includes('Section 1: Search Indexing'));
  assert.ok(defaultRobots.includes('Section 2: AI Model-Training Crawlers'));

  const noTrainingRobots = buildRobotsTxt({ allowTrainingBots: false });
  assert.ok(noTrainingRobots.includes('User-agent: OAI-SearchBot\nAllow: /'));
  assert.ok(noTrainingRobots.includes('User-agent: Claude-User\nAllow: /'));
  assert.ok(noTrainingRobots.includes('User-agent: GPTBot\nDisallow: /'));
  assert.ok(noTrainingRobots.includes('User-agent: ClaudeBot\nDisallow: /'));
  assert.ok(noTrainingRobots.includes('User-agent: Google-Extended\nDisallow: /'));
});

test('buildLlmsFullTxt exposes complete active product catalog, exact bulk slabs, GST rates, and zero domain/address conflicts', async () => {
  const fullMd = await buildLlmsFullTxt(TEST_OPTIONS);

  assert.ok(fullMd.includes('Complete AI Catalog, Bulk Pricing & Technical Reference'));
  assert.ok(fullMd.includes('36EJNPK6376P1Z4'));
  assert.ok(fullMd.includes('500090'));
  assert.equal(fullMd.includes('502032'), false, 'Must not include old 502032 address');
  assert.equal(fullMd.includes('teqqnoworld.in'), false, 'Must strictly reference teqqnoworld.com only');
  assert.ok(fullMd.includes('Exact Bulk Pricing Slabs (GST Inclusive)'));
  assert.ok(fullMd.includes('5% GST included'));
  assert.ok(fullMd.includes('18% GST included'));
  assert.ok(fullMd.includes('How to Order Custom Printed Merchandise (4 Verified Steps)'));
  assert.ok(fullMd.includes('https://teqqnoworld.com/product/premium-300-gsm-visiting-card'));
  assert.ok(fullMd.includes('per 100 cards'));
});
