import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyTrafficChannel } from './analyticsTracker.ts';
import { channelDisplayLabel, normalizeChannelName } from '../../server/seoAnalyticsEngine.ts';

test('classifyTrafficChannel routes AI search and assistant referrals into ai_search', () => {
  const aiCases = [
    { referrer: 'https://chatgpt.com/', search: '', expectedHost: 'chatgpt.com' },
    { referrer: 'https://chat.openai.com/', search: '', expectedHost: 'chat.openai.com' },
    { referrer: 'https://www.perplexity.ai/search/test', search: '', expectedHost: 'www.perplexity.ai' },
    { referrer: 'https://claude.ai/', search: '', expectedHost: 'claude.ai' },
    { referrer: 'https://gemini.google.com/app', search: '', expectedHost: 'gemini.google.com' },
    { referrer: 'https://copilot.microsoft.com/', search: '', expectedHost: 'copilot.microsoft.com' },
    { referrer: 'https://www.bing.com/chat', search: '', expectedHost: 'bing.com/chat' },
    { referrer: '', search: '?utm_source=chatgpt.com', expectedHost: 'chatgpt.com' },
    { referrer: '', search: '?utm_source=perplexity&utm_medium=ai_search', expectedHost: 'perplexity' },
  ];

  for (const tc of aiCases) {
    const res = classifyTrafficChannel({
      search: tc.search,
      referrer: tc.referrer,
      currentHost: 'teqqnoworld.com',
    });
    assert.equal(res.channel, 'ai_search', `Expected ai_search for ${tc.referrer || tc.search}`);
    assert.equal(res.sourceHost, tc.expectedHost);
  }
});

test('classifyTrafficChannel preserves organic search, paid search, social, referral, and direct', () => {
  assert.equal(
    classifyTrafficChannel({
      search: '',
      referrer: 'https://www.google.co.in/',
      currentHost: 'teqqnoworld.com',
    }).channel,
    'organic_search'
  );
  assert.equal(
    classifyTrafficChannel({
      search: '',
      referrer: 'https://www.bing.com/search?q=custom+polo',
      currentHost: 'teqqnoworld.com',
    }).channel,
    'organic_search'
  );
  assert.equal(
    classifyTrafficChannel({
      search: '?gclid=abc123',
      referrer: 'https://gemini.google.com/',
      currentHost: 'teqqnoworld.com',
    }).channel,
    'paid_search'
  );
  assert.equal(
    classifyTrafficChannel({
      search: '',
      referrer: 'https://www.instagram.com/',
      currentHost: 'teqqnoworld.com',
    }).channel,
    'social'
  );
  assert.equal(
    classifyTrafficChannel({
      search: '',
      referrer: 'https://teqqnoworld.com/catalog',
      currentHost: 'teqqnoworld.com',
    }).channel,
    'direct'
  );
});

test('seoAnalyticsEngine normalizes and labels ai_search channel consistently', () => {
  assert.equal(normalizeChannelName('ai_search'), 'ai_search');
  assert.equal(normalizeChannelName('AI Search & Assistants'), 'ai_search');
  assert.equal(normalizeChannelName('chatgpt.com'), 'ai_search');
  assert.equal(normalizeChannelName('perplexity'), 'ai_search');
  assert.equal(channelDisplayLabel('ai_search'), 'AI Search & Assistants');
});
