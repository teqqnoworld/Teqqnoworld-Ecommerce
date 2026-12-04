import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldShowStickyBuyBar, buildStickySavingsNudge } from './pdpStickySummary';

test('sticky buy bar stays hidden at top of page before scrolling', () => {
  assert.equal(
    shouldShowStickyBuyBar({
      buyButtonTop: 1200,
      buyButtonBottom: 1252,
      viewportHeight: 844,
      scrollY: 0,
    }),
    false
  );
});

test('sticky buy bar hides whenever main buy button is currently visible on screen', () => {
  assert.equal(
    shouldShowStickyBuyBar({
      buyButtonTop: 520,
      buyButtonBottom: 572,
      viewportHeight: 844,
      scrollY: 600,
    }),
    false
  );
});

test('sticky buy bar appears on mobile once scrolled past hero while buy button is still below fold', () => {
  assert.equal(
    shouldShowStickyBuyBar({
      buyButtonTop: 950,
      buyButtonBottom: 1002,
      viewportHeight: 844,
      scrollY: 320,
    }),
    true
  );
});

test('sticky buy bar appears after scrolling past main buy button on desktop or mobile', () => {
  assert.equal(
    shouldShowStickyBuyBar({
      buyButtonTop: -120,
      buyButtonBottom: -68,
      viewportHeight: 800,
      scrollY: 1100,
    }),
    true
  );
});

test('buildStickySavingsNudge computes exact total savings at next bulk tier', () => {
  const nudge = buildStickySavingsNudge({
    nextTierUpsell: { diff: 3, minQty: 5, price: 550, savingsPerPiece: 50 },
    quantity: 2,
    maxQty: 100,
    unitLabel: 'pc',
  });

  assert.ok(nudge);
  assert.equal(nudge.targetQty, 5);
  assert.equal(nudge.addQty, 3);
  assert.equal(nudge.totalSavingsAtTarget, 250);
  assert.equal(nudge.shortLabel, '+3 → ₹550/pc');
});

test('buildStickySavingsNudge returns null when already on best tier or above online maxQty', () => {
  assert.equal(
    buildStickySavingsNudge({ nextTierUpsell: null, quantity: 50, maxQty: 100 }),
    null
  );
  assert.equal(
    buildStickySavingsNudge({
      nextTierUpsell: { diff: 5, minQty: 110, price: 320, savingsPerPiece: 30 },
      quantity: 105,
      maxQty: 100,
    }),
    null
  );
});
