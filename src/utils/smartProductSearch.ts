import type { Product } from '../types';

export type SearchMatchReason = 'exact' | 'synonym' | 'fuzzy';

export interface SmartSearchHit {
  product: Product;
  score: number;
  matchReason: SearchMatchReason;
  matchedTerm?: string;
}

export interface SmartSearchOutcome {
  hits: SmartSearchHit[];
  didYouMean: string | null;
  usedFallbackMatch: boolean;
}

/**
 * Curated B2B Indian printing & corporate merchandise synonym clusters.
 * Each canonical keyword expands into catalog-relevant terms so queries like
 * "business card", "coffee cup", "topi", "chhata", or "event tent" always land
 * on the right TeqqnoWorld product without false positives on out-of-catalog items.
 */
const SYNONYM_MAP: Record<string, string[]> = {
  // Apparel & Polos
  tshirt: ['polo', 't-shirt', 'apparel'],
  tshirts: ['polo', 't-shirt', 'apparel'],
  tee: ['polo', 't-shirt'],
  tees: ['polo', 't-shirt'],
  shirt: ['polo', 't-shirt'],
  shirts: ['polo', 't-shirt'],
  uniform: ['polo', 't-shirt', 'corporate'],
  uniforms: ['polo', 't-shirt', 'corporate'],
  staff: ['polo', 't-shirt'],
  collar: ['polo', 't-shirt', 'tipping'],
  jersey: ['coolmax', 'polo'],
  sportswear: ['coolmax', 'polo'],
  drifit: ['coolmax', 'polo'],
  dryfit: ['coolmax', 'polo'],
  workwear: ['polo', 't-shirt'],

  // Visiting Cards & Stationery
  business: ['visiting', 'card', 'stationery'],
  vcard: ['visiting', 'card'],
  namecard: ['visiting', 'card'],
  cards: ['visiting', 'card'],
  card: ['visiting', 'card'],
  stationery: ['visiting', 'card'],
  gsm: ['300', '230', '220'],

  // Mugs & Drinkware / Corporate Gifting
  coffee: ['mug', 'ceramic', 'drinkware'],
  tea: ['mug', 'ceramic', 'drinkware'],
  cup: ['mug', 'ceramic', 'drinkware'],
  cups: ['mug', 'ceramic', 'drinkware'],
  mugs: ['mug', 'ceramic', 'drinkware'],
  drinkware: ['mug', 'ceramic'],
  gifting: ['mug', 'ceramic', 'polo', 'cap'],
  gift: ['mug', 'ceramic', 'polo', 'cap'],
  gifts: ['mug', 'ceramic', 'polo', 'cap'],
  diwali: ['mug', 'ceramic', 'polo', 'cap'],
  onboarding: ['mug', 'polo', 'visiting', 'cap'],
  welcome: ['mug', 'polo', 'visiting'],

  // Caps & Headwear
  cap: ['caps', 'baseball', 'flexi'],
  caps: ['cap', 'baseball', 'flexi'],
  hat: ['caps', 'baseball', 'flexi'],
  hats: ['caps', 'baseball', 'flexi'],
  topi: ['caps', 'baseball', 'flexi'],
  headwear: ['caps', 'flexi'],

  // Displays, Standees, Tables, Canopies & Umbrellas
  standee: ['rollup', 'standee', 'display'],
  standees: ['rollup', 'standee', 'display'],
  rollup: ['standee', 'display'],
  rollups: ['standee', 'display'],
  banner: ['standee', 'rollup', 'display'],
  banners: ['standee', 'rollup', 'display'],
  flex: ['standee', 'rollup', 'canopy'],
  expo: ['standee', 'promo', 'table', 'canopy'],
  exhibition: ['standee', 'promo', 'table', 'canopy'],
  stall: ['canopy', 'promo', 'table', 'standee'],
  booth: ['canopy', 'promo', 'table'],
  counter: ['promo', 'table'],
  desk: ['promo', 'table'],
  kiosk: ['canopy', 'promo', 'table'],
  tent: ['canopy', 'kiosk'],
  gazebo: ['canopy', 'kiosk'],
  outdoor: ['canopy', 'umbrella', 'promo'],
  umbrella: ['umbrella', '5 feet'],
  umbrellas: ['umbrella', '5 feet'],
  chhata: ['umbrella', '5 feet'],
  parasol: ['umbrella', '5 feet'],
  garden: ['umbrella', 'canopy'],
  rain: ['umbrella'],
  monsoon: ['umbrella'],
  signage: ['standee', 'canopy', 'promo', 'umbrella'],
};

const STOP_WORDS = new Set([
  'for',
  'with',
  'and',
  'the',
  'in',
  'of',
  'to',
  'on',
  'a',
  'an',
  'by',
  'near',
  'me',
  'hyderabad',
  'india',
  'online',
  'custom',
  'customized',
  'printed',
  'printing',
  'logo',
  'company',
  'bulk',
  'price',
  'rate',
  'cost',
  'best',
  'cheap',
  'buy',
  'order',
]);

export const POPULAR_SEARCH_CHIPS = [
  'Custom Polos',
  'Visiting Cards',
  'Ceramic Mugs',
  'Rollup Standee',
  'Cotton Caps',
  'Canopy Kiosk',
  'Promo Table',
  '5ft Umbrella',
] as const;

export function normalizeSearchText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/t[\s-]+shirts?/g, 'tshirt')
    .replace(/roll[\s-]+ups?/g, 'rollup')
    .replace(/dry[\s-]+fit/g, 'dryfit')
    .replace(/dri[\s-]+fit/g, 'drifit')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeSearchQuery(raw: string): string[] {
  const normalized = normalizeSearchText(raw);
  if (!normalized) return [];
  const rawTokens = normalized.split(' ').filter(Boolean);
  const meaningful = rawTokens.filter((token) => !STOP_WORDS.has(token));
  // If user ONLY typed stop words like "custom printing" or "logo", keep them so we don't return empty prematurely
  return meaningful.length > 0 ? meaningful : rawTokens;
}

/**
 * Computes Levenshtein edit distance with early exit once maxDistance is exceeded.
 */
export function levenshteinDistance(a: string, b: string, maxDistance = 2): number {
  if (a === b) return 0;
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > maxDistance) return maxDistance + 1;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  let prev = new Array<number>(lenB + 1);
  let curr = new Array<number>(lenB + 1);
  for (let j = 0; j <= lenB; j++) prev[j] = j;

  for (let i = 1; i <= lenA; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);

    for (let j = 1; j <= lenB; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }

    if (rowMin > maxDistance) return maxDistance + 1;
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[lenB];
}

function getAllowedEditDistance(token: string): number {
  if (token.length <= 3) return 0; // Prevent 3-letter words like "bag" or "pen" matching "cap"
  if (token.length <= 6) return 1;
  return 2;
}

function stripSimplePlural(word: string): string {
  if (word.length > 4 && word.endsWith('es')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s')) return word.slice(0, -1);
  return word;
}

function buildProductVocabulary(product: Product): {
  titleText: string;
  categoryText: string;
  fullText: string;
  titleTokens: string[];
  allTokens: string[];
} {
  const titleText = normalizeSearchText(product.name);
  const categoryText = normalizeSearchText(product.category);
  const fullParts = [
    product.name,
    product.category,
    product.slug.replace(/-/g, ' '),
    product.description,
    product.shortDesc,
    ...(product.printMethods || []),
    ...(product.features || []),
    ...Object.values(product.specs || {}),
  ];
  const fullText = normalizeSearchText(fullParts.join(' '));
  const titleTokens = Array.from(new Set(titleText.split(' ').filter((t) => t.length >= 2)));
  const allTokens = Array.from(new Set(fullText.split(' ').filter((t) => t.length >= 2)));
  return { titleText, categoryText, fullText, titleTokens, allTokens };
}

function resolveSynonymCorrection(token: string): { canonical: string; expansions: string[]; viaFuzzy: boolean } | null {
  if (SYNONYM_MAP[token]) {
    return { canonical: token, expansions: SYNONYM_MAP[token], viaFuzzy: false };
  }
  const singular = stripSimplePlural(token);
  if (SYNONYM_MAP[singular]) {
    return { canonical: singular, expansions: SYNONYM_MAP[singular], viaFuzzy: false };
  }

  const maxDist = getAllowedEditDistance(token);
  if (maxDist === 0) return null;

  let bestKey: string | null = null;
  let bestDist = maxDist + 1;
  for (const key of Object.keys(SYNONYM_MAP)) {
    if (key.length < 4) continue;
    const dist = levenshteinDistance(token, key, maxDist);
    if (dist < bestDist) {
      bestDist = dist;
      bestKey = key;
    }
  }
  if (bestKey) {
    return { canonical: bestKey, expansions: SYNONYM_MAP[bestKey], viaFuzzy: true };
  }
  return null;
}

/**
 * Typo-tolerant, synonym-aware catalog search with strict zero-result honesty:
 * - Multi-word queries require at least half (and for 1-2 word queries, all meaningful) tokens to match,
 *   preventing out-of-catalog items like "leather laptop bag" or "hoodies" from matching random items.
 */
export function smartSearchProducts(products: Product[], rawQuery: string): SmartSearchOutcome {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return {
      hits: products.slice(0, 6).map((product, index) => ({
        product,
        score: 100 - index,
        matchReason: 'exact',
      })),
      didYouMean: null,
      usedFallbackMatch: false,
    };
  }

  const normalizedQuery = normalizeSearchText(trimmed);
  const tokens = tokenizeSearchQuery(trimmed);
  if (tokens.length === 0) {
    return { hits: [], didYouMean: null, usedFallbackMatch: false };
  }

  const minTokensRequired = tokens.length <= 2 ? tokens.length : Math.ceil(tokens.length * 0.65);

  const hits: SmartSearchHit[] = [];
  let suggestedTerm: string | null = null;

  for (const product of products) {
    const vocab = buildProductVocabulary(product);
    let score = 0;
    let matchedTokenCount = 0;
    let coreMatchCount = 0;
    let bestReason: SearchMatchReason = 'exact';
    let bestCorrectedWord: string | undefined;

    // Exact phrase bonus
    if (vocab.titleText.includes(normalizedQuery)) {
      score += 120;
      coreMatchCount += 1;
    } else if (vocab.fullText.includes(normalizedQuery)) {
      score += 65;
    }

    for (const token of tokens) {
      const singular = stripSimplePlural(token);

      // 1. Direct exact / prefix match in title or category
      if (vocab.titleTokens.some((wt) => wt === token || wt === singular || (token.length >= 3 && wt.startsWith(token)))) {
        score += 55;
        matchedTokenCount += 1;
        coreMatchCount += 1;
        continue;
      }

      if (vocab.categoryText.includes(token) || (singular.length >= 3 && vocab.categoryText.includes(singular))) {
        score += 40;
        matchedTokenCount += 1;
        coreMatchCount += 1;
        continue;
      }

      if (vocab.allTokens.some((wt) => wt === token || wt === singular || (token.length >= 4 && wt.startsWith(token)))) {
        score += 24;
        matchedTokenCount += 1;
        continue;
      }

      // 2. Synonym expansion (exact or fuzzy synonym key)
      const syn = resolveSynonymCorrection(token);
      if (syn) {
        const synHitInTitle = syn.expansions.some((exp) => vocab.titleText.includes(exp));
        const synHitInFull = syn.expansions.some((exp) => vocab.fullText.includes(exp));
        if (synHitInTitle || synHitInFull) {
          score += synHitInTitle ? 38 : 22;
          matchedTokenCount += 1;
          if (synHitInTitle) coreMatchCount += 1;
          if (bestReason === 'exact') {
            bestReason = syn.viaFuzzy ? 'fuzzy' : 'synonym';
          }
          if (syn.viaFuzzy) {
            bestCorrectedWord = syn.canonical;
          }
          continue;
        }
      }

      // 3. Direct fuzzy Levenshtein match strictly against product title tokens (prevents prose/spec false positives)
      const maxDist = getAllowedEditDistance(token);
      if (maxDist > 0) {
        let bestWord: string | null = null;
        let bestDist = maxDist + 1;

        for (const wt of vocab.titleTokens) {
          if (wt.length < 4) continue;
          const dist = levenshteinDistance(token, wt, maxDist);
          if (dist < bestDist) {
            bestDist = dist;
            bestWord = wt;
          }
        }

        if (bestWord) {
          score += 30 - bestDist * 6;
          matchedTokenCount += 1;
          coreMatchCount += 1;
          bestReason = 'fuzzy';
          bestCorrectedWord = bestWord;
        }
      }
    }

    const passesCoreRelevance = tokens.length === 1 || coreMatchCount >= 1;
    if (matchedTokenCount >= minTokensRequired && passesCoreRelevance && score > 0) {
      hits.push({
        product,
        score,
        matchReason: bestReason,
        matchedTerm: bestCorrectedWord,
      });
      if (!suggestedTerm && bestReason === 'fuzzy' && bestCorrectedWord) {
        suggestedTerm = bestCorrectedWord;
      }
    }
  }

  hits.sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name));

  const usedFallbackMatch =
    hits.length > 0 && hits.every((h) => h.matchReason === 'fuzzy' || h.matchReason === 'synonym');

  return {
    hits,
    didYouMean: usedFallbackMatch ? suggestedTerm : null,
    usedFallbackMatch,
  };
}

export function getLowestProductUnitPrice(product: Product): number {
  const tierPrices = (product.tieredPricing || []).map((t) => t.price).filter((n) => n > 0);
  if (tierPrices.length === 0) return product.basePrice;
  return Math.min(product.basePrice, ...tierPrices);
}

export function getProductThumbnailUrl(product: Product): string {
  return (
    product.colors?.[0]?.imageFront ||
    product.colors?.[0]?.imageBack ||
    ''
  );
}
