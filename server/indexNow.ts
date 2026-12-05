// ==============================================================================
// TEQQNOWORLD — BING & SEARCH ENGINE INDEXNOW INSTANT INDEXING MODULE
// Strictly scoped to canonical host: https://teqqnoworld.com
// Specification: https://www.indexnow.org/documentation
// ==============================================================================

import { CANONICAL_ORIGIN } from '../src/config/seoRoutes.ts';

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const INDEXNOW_HOST = 'teqqnoworld.com';

// Public host-ownership verification token (intentionally served publicly at /<key>.txt per IndexNow spec).
// Can be overridden anytime via process.env.INDEXNOW_KEY (8-128 hex/alphanumeric/hyphen chars).
const DEFAULT_PUBLIC_INDEXNOW_KEY = 'a7b9c4d2e8f1406a93b5c7d1e2f48090';
const VALID_INDEXNOW_KEY_REGEX = /^[A-Za-z0-9-]{8,128}$/;

const PRIVATE_ROUTE_PREFIXES = [
  '/admin',
  '/dashboard',
  '/affiliate-dashboard',
  '/checkout',
  '/orders',
  '/order-action',
  '/api',
];

export interface IndexNowPayload {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
}

export interface IndexNowSubmissionResult {
  ok: boolean;
  status: number;
  submittedCount: number;
  keyLocation: string;
  endpoint: string;
  submittedAt: string;
  message: string;
  urls: string[];
}

export function getIndexNowKey(envKey = process.env.INDEXNOW_KEY): string {
  const candidate = String(envKey || '').trim();
  if (candidate && VALID_INDEXNOW_KEY_REGEX.test(candidate)) {
    return candidate;
  }
  return DEFAULT_PUBLIC_INDEXNOW_KEY;
}

export function getIndexNowKeyPath(envKey = process.env.INDEXNOW_KEY): string {
  return `/${getIndexNowKey(envKey)}.txt`;
}

export function getIndexNowKeyLocation(envKey = process.env.INDEXNOW_KEY): string {
  return `${CANONICAL_ORIGIN}${getIndexNowKeyPath(envKey)}`;
}

/**
 * Normalizes, deduplicates, and strictly filters URLs to public indexable pages
 * on https://teqqnoworld.com only (never teqqnoworld.in, localhost, or private paths).
 */
export function normalizeIndexNowUrls(rawUrls: ReadonlyArray<string>): string[] {
  const seen = new Set<string>();
  const valid: string[] = [];

  for (const raw of rawUrls) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;

    let candidateUrl: URL;
    try {
      if (trimmed.startsWith('/')) {
        candidateUrl = new URL(trimmed, CANONICAL_ORIGIN);
      } else {
        candidateUrl = new URL(trimmed);
      }
    } catch {
      continue;
    }

    if (candidateUrl.protocol !== 'https:' && candidateUrl.protocol !== 'http:') continue;
    if (candidateUrl.hostname.toLowerCase() !== INDEXNOW_HOST) continue;

    const normalizedPath =
      candidateUrl.pathname.length > 1
        ? candidateUrl.pathname.replace(/\/+$/, '')
        : '/';

    const lowerPath = normalizedPath.toLowerCase();
    const isPrivate = PRIVATE_ROUTE_PREFIXES.some(
      (prefix) => lowerPath === prefix || lowerPath.startsWith(`${prefix}/`)
    );
    if (isPrivate) continue;

    const canonical = `${CANONICAL_ORIGIN}${normalizedPath}`;
    if (!seen.has(canonical)) {
      seen.add(canonical);
      valid.push(canonical);
      if (valid.length >= 10_000) break;
    }
  }

  return valid;
}

export function buildIndexNowPayload(
  rawUrls: ReadonlyArray<string>,
  envKey = process.env.INDEXNOW_KEY
): IndexNowPayload {
  const key = getIndexNowKey(envKey);
  return {
    host: INDEXNOW_HOST,
    key,
    keyLocation: `${CANONICAL_ORIGIN}/${key}.txt`,
    urlList: normalizeIndexNowUrls(rawUrls),
  };
}

export function extractLocUrlsFromSitemapXml(xml: string): string[] {
  const urls: string[] = [];
  const regex = /<loc>([^<]+)<\/loc>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    const loc = match[1]
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .trim();
    if (loc) urls.push(loc);
  }
  return normalizeIndexNowUrls(urls);
}

export async function submitUrlsToIndexNow(
  rawUrls: ReadonlyArray<string>,
  options?: {
    envKey?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  }
): Promise<IndexNowSubmissionResult> {
  const payload = buildIndexNowPayload(rawUrls, options?.envKey);
  const submittedAt = new Date().toISOString();

  if (payload.urlList.length === 0) {
    return {
      ok: false,
      status: 400,
      submittedCount: 0,
      keyLocation: payload.keyLocation,
      endpoint: INDEXNOW_ENDPOINT,
      submittedAt,
      message: 'No valid public https://teqqnoworld.com URLs provided for IndexNow submission.',
      urls: [],
    };
  }

  const fetchFn = options?.fetchImpl || fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options?.timeoutMs ?? 8000);

  try {
    const res = await fetchFn(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const ok = res.status === 200 || res.status === 202;
    const message =
      res.status === 200
        ? `Submitted ${payload.urlList.length} URL(s) to Bing / IndexNow (accepted).`
        : res.status === 202
        ? `Submitted ${payload.urlList.length} URL(s) to Bing / IndexNow (queued for key verification).`
        : `IndexNow responded with HTTP ${res.status}. Verify ${payload.keyLocation} is publicly reachable on https://teqqnoworld.com.`;

    return {
      ok,
      status: res.status,
      submittedCount: payload.urlList.length,
      keyLocation: payload.keyLocation,
      endpoint: INDEXNOW_ENDPOINT,
      submittedAt,
      message,
      urls: payload.urlList,
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      submittedCount: 0,
      keyLocation: payload.keyLocation,
      endpoint: INDEXNOW_ENDPOINT,
      submittedAt,
      message: err?.name === 'AbortError'
        ? 'IndexNow request timed out after 8 seconds.'
        : err?.message || 'Unable to reach IndexNow API.',
      urls: payload.urlList,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fire-and-forget notification when content is published in production.
 * Never pings external Bing servers during local development or automated tests.
 */
export function notifyIndexNowInProduction(pathsOrUrls: ReadonlyArray<string>): void {
  if (process.env.NODE_ENV !== 'production') return;
  void submitUrlsToIndexNow(pathsOrUrls).catch((err) => {
    console.warn('[TeqqnoWorld] Background IndexNow ping failed:', err?.message || err);
  });
}
