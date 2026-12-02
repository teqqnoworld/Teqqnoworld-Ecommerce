import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AEO_DIRECT_ANSWERS,
  DEFAULT_AEO_QUERIES,
  computeAeoKpis,
  type AeoTrackedQuery,
} from './aeoContent.ts';
import { buildPageStructuredData } from './structuredData.ts';
import { buildRobotsTxt } from '../../server/seoMiddleware.ts';

test('AEO direct answers stay concise (answer-first 35-65 words)', () => {
  assert.ok(AEO_DIRECT_ANSWERS.length >= 6);
  for (const item of AEO_DIRECT_ANSWERS) {
    const words = item.directAnswer.trim().split(/\s+/).length;
    assert.ok(
      words >= 35 && words <= 65,
      `Direct answer "${item.id}" has ${words} words (expected 35-65)`
    );
  }
});

test('buildRobotsTxt welcomes AI search crawlers while protecting private routes', () => {
  const robots = buildRobotsTxt();
  for (const bot of ['GPTBot', 'OAI-SearchBot', 'PerplexityBot', 'ClaudeBot', 'Google-Extended', 'Bingbot']) {
    assert.ok(robots.includes(`User-agent: ${bot}`), `Missing crawler block for ${bot}`);
  }
  assert.ok(robots.includes('Allow: /llms.txt'));
  assert.ok(robots.includes('Disallow: /admin'));
  assert.ok(robots.includes('Disallow: /api/'));
  assert.ok(robots.includes('Sitemap: https://teqqnoworld.com/sitemap.xml'));
});

test('buildPageStructuredData emits AboutPage, Person, and FAQPage for /about', () => {
  const doc = buildPageStructuredData({ kind: 'about' });
  assert.ok(doc);
  const types = doc['@graph'].map((n) => n['@type']);
  assert.ok(types.includes('Organization'));
  assert.ok(types.includes('LocalBusiness'));
  assert.ok(types.includes('AboutPage'));
  assert.ok(types.includes('Person'));
  assert.ok(types.includes('FAQPage'));
  assert.ok(types.includes('BreadcrumbList'));
});

test('buildPageStructuredData emits Service, LocalBusiness, and FAQPage for /custom-printing-hyderabad', () => {
  const doc = buildPageStructuredData({ kind: 'local-hyderabad' });
  assert.ok(doc);
  const types = doc['@graph'].map((n) => n['@type']);
  assert.ok(types.includes('Service'));
  assert.ok(types.includes('LocalBusiness'));
  assert.ok(types.includes('FAQPage'));
  assert.ok(types.includes('BreadcrumbList'));
});

test('buildPageStructuredData emits enriched Person author on blog-post and FAQPage on home', () => {
  const homeDoc = buildPageStructuredData({ kind: 'home' });
  assert.ok(homeDoc);
  assert.ok(homeDoc['@graph'].some((n) => n['@type'] === 'FAQPage'));

  const postDoc = buildPageStructuredData({
    kind: 'blog-post',
    post: {
      slug: 'polo-guide',
      title: 'Polo Printing Guide',
      excerpt: 'How to choose corporate polo fabrics in India.',
      authorName: 'TeqqnoWorld Editorial Desk',
      authorRole: 'Pre-Press Team',
    },
  });
  assert.ok(postDoc);
  const article = postDoc['@graph'].find((n) => n['@type'] === 'BlogPosting') as any;
  assert.ok(article);
  assert.equal(article.author['@type'], 'Person');
  assert.equal(article.author.jobTitle, 'Pre-Press Team');
  assert.equal(article.author.url, 'https://teqqnoworld.com/about');
});

test('computeAeoKpis computes honest percentages from recorded checks', () => {
  const baseline = computeAeoKpis(DEFAULT_AEO_QUERIES);
  assert.equal(baseline.checkedSlots, 0);
  assert.equal(baseline.aiVisibilityPercent, 0);
  assert.equal(baseline.citationRatePercent, 0);

  const sample: AeoTrackedQuery[] = [
    {
      ...DEFAULT_AEO_QUERIES[0],
      platforms: {
        googleAi: 'cited',
        chatgpt: 'mentioned',
        gemini: 'not_found',
        perplexity: 'cited',
        bing: 'unchecked',
      },
    },
  ];
  const result = computeAeoKpis(sample);
  assert.equal(result.checkedSlots, 4);
  assert.equal(result.mentionedOrCitedSlots, 3);
  assert.equal(result.citedSlots, 2);
  assert.equal(result.aiVisibilityPercent, 75);
  assert.equal(result.citationRatePercent, 50);
  assert.equal(result.coveredQueriesCount, 1);
});
