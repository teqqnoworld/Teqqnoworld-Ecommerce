import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isStaleBundleOrHookMismatchError,
  shouldAttemptSingleReload,
} from './chunkRecovery';

test('detects React dual-instance hook mismatch and stale Vite chunk errors', () => {
  assert.equal(
    isStaleBundleOrHookMismatchError(
      new TypeError("Cannot read properties of null (reading 'useState')")
    ),
    true
  );
  assert.equal(
    isStaleBundleOrHookMismatchError(new Error('Invalid hook call. Hooks can only be called...')),
    true
  );
  assert.equal(
    isStaleBundleOrHookMismatchError(
      new TypeError('Failed to fetch dynamically imported module: /src/components/ProductCatalogView.tsx')
    ),
    true
  );
  assert.equal(
    isStaleBundleOrHookMismatchError(new Error('Network timeout on API')),
    false
  );
});

test('allows only one recovery reload within cooldown window to prevent loops', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };

  assert.equal(shouldAttemptSingleReload(mockStorage, 100_000), true);
  assert.equal(shouldAttemptSingleReload(mockStorage, 105_000), false);
  assert.equal(shouldAttemptSingleReload(mockStorage, 120_000), true);
  assert.equal(shouldAttemptSingleReload(null, 120_000), false);
});
