import type { Product } from '../types/index.ts';
import { getWhatsAppLink } from '../config/business.ts';
import { getProductH1 } from '../config/seoRoutes.ts';
import { formatCurrencyINR } from '../data/pricingRules.ts';
import { getProductPricingClarity } from './catalogFilterEngine.ts';

const INTERNAL_ERROR_PATTERNS = [
  /supabase/i,
  /\brls\b/i,
  /row-level security/i,
  /pgrst\d*/i,
  /postgres/i,
  /\bsql\b/i,
  /jwt\s*(expired|malformed|invalid)/i,
  /relation\s+"?public\./i,
  /failed to fetch/i,
  /networkerror/i,
  /typeerror:/i,
];

export const FRIENDLY_CHECKOUT_FALLBACK_ERROR =
  "We couldn't complete your order right now due to a temporary connection issue. Please try again in a moment, or tap WhatsApp Help below for immediate assistance from our Hyderabad desk.";

/**
 * Strips internal database / Supabase / RLS / SQL diagnostics before displaying checkout errors to shoppers,
 * while preserving actionable customer validation messages (GSTIN, pincode, payment cancelled).
 */
export function sanitizeCustomerCheckoutError(rawMessage?: string | null): string {
  const clean = (rawMessage || '').trim();
  if (!clean) {
    return FRIENDLY_CHECKOUT_FALLBACK_ERROR;
  }

  for (const pattern of INTERNAL_ERROR_PATTERNS) {
    if (pattern.test(clean)) {
      return FRIENDLY_CHECKOUT_FALLBACK_ERROR;
    }
  }

  return clean;
}

/**
 * Builds a clean WhatsApp shortlist quote URL containing all wishlisted products
 * with honest starting rates, lowest bulk tier rates, MOQ, and GST transparency.
 */
export function buildWishlistWhatsAppUrl(items: Product[]): string {
  if (!items || items.length === 0) {
    return getWhatsAppLink(
      'Hi TeqqnoWorld Hyderabad Desk, I need a custom branding quote from teqqnoworld.com.'
    );
  }

  const lines: string[] = [
    'Hi TeqqnoWorld Corporate Desk, I shortlisted these products on teqqnoworld.com and would like a bulk quote:',
    '',
  ];

  items.forEach((product, idx) => {
    const title = getProductH1(product.id, product.name);
    const pricing = getProductPricingClarity(product);
    const bulkText = pricing.hasBulkDiscount
      ? ` (Bulk ${formatCurrencyINR(pricing.bulkLowestPrice)}/${pricing.unitLabel} · Save ${pricing.maxBulkDiscountPercent}%)`
      : '';
    lines.push(
      `${idx + 1}. ${title} — ${formatCurrencyINR(pricing.startingPrice)}/${pricing.unitLabel}${bulkText} · MOQ ${pricing.moqText} · Incl. ${pricing.gstRate}% GST`
    );
  });

  lines.push('');
  lines.push('Please share bulk pricing slabs, dispatch timeline, and free digital proof details.');

  return getWhatsAppLink(lines.join('\n'));
}

/**
 * Builds a WhatsApp dispatch-desk help URL when a customer needs assistance locating an order or AWB.
 */
export function buildTrackingSupportWhatsAppUrl(orderRef?: string, contact?: string): string {
  const cleanRef = (orderRef || '').trim();
  const cleanContact = (contact || '').trim();
  const lines: string[] = [
    'Hi TeqqnoWorld Dispatch Desk, I need help tracking my order on teqqnoworld.com:',
  ];
  if (cleanRef) lines.push(`Order ID / AWB: ${cleanRef}`);
  if (cleanContact) lines.push(`Registered Contact: ${cleanContact}`);
  if (!cleanRef && !cleanContact) {
    lines.push('Please help me check my production & Delhivery tracking status.');
  }
  return getWhatsAppLink(lines.join('\n'));
}

/**
 * Distinguishes idle state (before user searches) from active search and genuine not-found state
 * so Track Order never greets visitors with a premature "No order found" error.
 */
export function getTrackingEmptyStateMode(params: {
  searchQuery: string;
  trackingNotice: string | null;
  isSearchingLive: boolean;
  hasSubmittedLookup: boolean;
}): 'idle' | 'searching' | 'not_found' {
  if (params.isSearchingLive) return 'searching';
  if (params.hasSubmittedLookup && (params.trackingNotice || params.searchQuery.trim().length > 0)) {
    return 'not_found';
  }
  return 'idle';
}

export const FRIENDLY_GOOGLE_AUTH_UNAVAILABLE =
  'Google Sign-In is temporarily unavailable right now. Please sign in with your Email & Password or OTP below.';

const AUTH_INTERNAL_PATTERNS = [
  /supabase/i,
  /provider is not enabled/i,
  /client id/i,
  /oauth.*secret/i,
  /pgrst\d*/i,
  /\brls\b/i,
  /failed to fetch/i,
  /networkerror/i,
];

/**
 * Strips internal Supabase Dashboard / OAuth provider setup diagnostics before showing login errors to shoppers.
 */
export function sanitizeCustomerAuthError(rawMessage?: string | null): string {
  const clean = (rawMessage || '').trim();
  if (!clean) {
    return FRIENDLY_GOOGLE_AUTH_UNAVAILABLE;
  }
  for (const pattern of AUTH_INTERNAL_PATTERNS) {
    if (pattern.test(clean)) {
      return FRIENDLY_GOOGLE_AUTH_UNAVAILABLE;
    }
  }
  return clean;
}

export interface ProfileReadinessAction {
  id: 'mobile' | 'address' | 'gstin' | 'logo';
  label: string;
  benefit: string;
  targetTab: 'addresses' | 'gst-invoices' | 'brand-assets' | 'account-security';
  subSection?: 'profile' | 'gst';
}

export interface CustomerProfileReadiness {
  percent: number;
  completedCount: number;
  totalCount: number;
  missingActions: ProfileReadinessAction[];
}

/**
 * Computes fast-checkout readiness for a logged-in customer profile so the portal
 * surfaces only genuinely missing high-value setup items (shipping address, GSTIN, brand logo).
 */
export function computeCustomerProfileReadiness(params: {
  mobile?: string;
  addressCount: number;
  gstin?: string;
  brandAssetCount: number;
}): CustomerProfileReadiness {
  const checks: { ok: boolean; action: ProfileReadinessAction }[] = [
    {
      ok: Boolean((params.mobile || '').replace(/\D/g, '').length >= 10),
      action: {
        id: 'mobile',
        label: 'Add Mobile Number',
        benefit: 'WhatsApp proofs & Delhivery alerts',
        targetTab: 'account-security',
        subSection: 'profile',
      },
    },
    {
      ok: params.addressCount > 0,
      action: {
        id: 'address',
        label: 'Save Delivery Address',
        benefit: '1-tap checkout autofill',
        targetTab: 'addresses',
      },
    },
    {
      ok: Boolean((params.gstin || '').trim().length === 15),
      action: {
        id: 'gstin',
        label: 'Add Optional GSTIN',
        benefit: 'Claim 5%/18% business ITC',
        targetTab: 'gst-invoices',
      },
    },
    {
      ok: params.brandAssetCount > 0,
      action: {
        id: 'logo',
        label: 'Upload Brand Logo',
        benefit: 'Reuse across all products',
        targetTab: 'brand-assets',
      },
    },
  ];

  const completedCount = checks.filter((c) => c.ok).length;
  const totalCount = checks.length;
  const percent = Math.round((completedCount / totalCount) * 100);
  const missingActions = checks.filter((c) => !c.ok).map((c) => c.action);

  return { percent, completedCount, totalCount, missingActions };
}

