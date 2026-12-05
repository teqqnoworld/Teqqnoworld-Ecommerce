import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS } from '../data/mockData.ts';
import {
  FRIENDLY_CHECKOUT_FALLBACK_ERROR,
  FRIENDLY_GOOGLE_AUTH_UNAVAILABLE,
  buildTrackingSupportWhatsAppUrl,
  buildWishlistWhatsAppUrl,
  computeCustomerProfileReadiness,
  getTrackingEmptyStateMode,
  sanitizeCustomerAuthError,
  sanitizeCustomerCheckoutError,
} from './customerJourneyHelpers.ts';

test('sanitizeCustomerCheckoutError scrubs Supabase, RLS, SQL, and network internals while keeping user validation errors', () => {
  assert.equal(
    sanitizeCustomerCheckoutError('Failed to place order in Supabase. Please verify your connection or RLS policy.'),
    FRIENDLY_CHECKOUT_FALLBACK_ERROR
  );
  assert.equal(
    sanitizeCustomerCheckoutError('new row violates row-level security policy for table "orders"'),
    FRIENDLY_CHECKOUT_FALLBACK_ERROR
  );
  assert.equal(
    sanitizeCustomerCheckoutError('PGRST301 JWT expired'),
    FRIENDLY_CHECKOUT_FALLBACK_ERROR
  );
  assert.equal(
    sanitizeCustomerCheckoutError(''),
    FRIENDLY_CHECKOUT_FALLBACK_ERROR
  );

  // Actionable buyer validation messages pass through intact
  const gstMsg = 'Please enter a valid 15-character GSTIN in Step 1, or uncheck GST Tax Invoice to proceed as an individual buyer.';
  assert.equal(sanitizeCustomerCheckoutError(gstMsg), gstMsg);
});

test('buildWishlistWhatsAppUrl formats shortlisted items with honest starting & bulk rates, MOQ, and GST', () => {
  const sampleItems = PRODUCTS.filter((p) =>
    ['prod-ceramic-mug', 'prod-plain-polo'].includes(p.id)
  );
  const url = buildWishlistWhatsAppUrl(sampleItems);
  const decoded = decodeURIComponent(url);
  assert.ok(decoded.includes('teqqnoworld.com'));
  assert.ok(decoded.includes('1.'));
  assert.ok(decoded.includes('2.'));
  assert.ok(/Incl\. (5|18)% GST/.test(decoded));
  assert.ok(/Save \d+%/.test(decoded));
});

test('getTrackingEmptyStateMode shows idle prompt before search and not_found only after lookup fails', () => {
  assert.equal(
    getTrackingEmptyStateMode({
      searchQuery: '',
      trackingNotice: null,
      isSearchingLive: false,
      hasSubmittedLookup: false,
    }),
    'idle'
  );
  assert.equal(
    getTrackingEmptyStateMode({
      searchQuery: 'TQ-12345',
      trackingNotice: null,
      isSearchingLive: true,
      hasSubmittedLookup: true,
    }),
    'searching'
  );
  assert.equal(
    getTrackingEmptyStateMode({
      searchQuery: 'TQ-99999',
      trackingNotice: 'No matching order was found.',
      isSearchingLive: false,
      hasSubmittedLookup: true,
    }),
    'not_found'
  );
});

test('buildTrackingSupportWhatsAppUrl encodes Order ID and registered contact cleanly', () => {
  const url = buildTrackingSupportWhatsAppUrl('TQ-89201', '9876543210');
  const decoded = decodeURIComponent(url);
  assert.ok(decoded.includes('TQ-89201'));
  assert.ok(decoded.includes('9876543210'));
  assert.ok(decoded.includes('teqqnoworld.com'));
});

test('sanitizeCustomerAuthError scrubs Supabase provider & OAuth setup instructions while preserving normal errors', () => {
  assert.equal(
    sanitizeCustomerAuthError('Unsupported provider: provider is not enabled'),
    FRIENDLY_GOOGLE_AUTH_UNAVAILABLE
  );
  assert.equal(
    sanitizeCustomerAuthError('Google login is not enabled yet in Supabase.'),
    FRIENDLY_GOOGLE_AUTH_UNAVAILABLE
  );
  assert.equal(
    sanitizeCustomerAuthError('Invalid email or password'),
    'Invalid email or password'
  );
});

test('computeCustomerProfileReadiness surfaces only missing high-value setup actions', () => {
  const fresh = computeCustomerProfileReadiness({
    mobile: '9876543210',
    addressCount: 0,
    gstin: '',
    brandAssetCount: 0,
  });
  assert.equal(fresh.percent, 25);
  assert.deepEqual(
    fresh.missingActions.map((a) => a.id),
    ['address', 'gstin', 'logo']
  );

  const complete = computeCustomerProfileReadiness({
    mobile: '9876543210',
    addressCount: 1,
    gstin: '36AABCT1234F1Z5',
    brandAssetCount: 2,
  });
  assert.equal(complete.percent, 100);
  assert.equal(complete.missingActions.length, 0);
});
