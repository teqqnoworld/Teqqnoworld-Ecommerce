// ==============================================================================
// TEQQNOWORLD AEO (ANSWER ENGINE OPTIMIZATION) CONTENT & KNOWLEDGE MODULE
// Pure TypeScript module shared by Express SSR (/llms.txt, JSON-LD, /about,
// /custom-printing-hyderabad) and React SPA components.
// ==============================================================================

import { BUSINESS_CONFIG } from './business.ts';
import type { SeoFaqItem, SeoStaticPageDefinition } from './seoRoutes.ts';

export const TEQQNO_EDITORIAL_PROFILE = {
  authorName: 'TeqqnoWorld Editorial & Pre-Press Desk',
  authorRole: 'Custom Printing & Merchandising Production Team',
  location: `${BUSINESS_CONFIG.address.locality}, ${BUSINESS_CONFIG.address.city}, ${BUSINESS_CONFIG.address.state}`,
  credentials:
    'In-house pre-press calibration, digital proofing, garment embroidery & DTF printing, UV display production, and GST-compliant B2B order fulfillment.',
  editorialPolicy:
    'All product specifications, GSM weights, dimensions, MOQs, and INR pricing slabs published on TeqqnoWorld are verified directly against our Bachupally, Hyderabad production catalog before publication.',
  aboutPath: '/about',
  knowsAbout: [
    'Custom Polo T-Shirt Printing and Embroidery',
    '300 GSM Digital Visiting Card Printing',
    'Corporate Gifting and Sublimation Ceramic Mugs',
    'Exhibition Rollup Standees, Promo Tables and Canopy Kiosks',
    'Indian B2B GST-Inclusive Merchandise Procurement',
  ],
} as const;

export const SEO_ABOUT_META: SeoStaticPageDefinition = {
  path: '/about',
  title: 'About TeqqnoWorld | Custom Printing Studio Hyderabad',
  description:
    'About TeqqnoWorld in Bachupally, Hyderabad: in-house custom & digital printing studio, pre-press proofing, GST billing & Pan-India dispatch.',
  h1: 'About TeqqnoWorld — Custom & Digital Printing Studio in Hyderabad',
  sitemapPriority: '0.75',
  sitemapChangefreq: 'monthly',
};

export const SEO_HYDERABAD_AEO_META: SeoStaticPageDefinition = {
  path: '/custom-printing-hyderabad',
  title: 'Custom Printing Services in Hyderabad | TeqqnoWorld',
  description:
    'Custom & digital printing in Bachupally, Hyderabad: 230 GSM polo T-shirts, 300 GSM visiting cards, mugs, caps & event displays. GST-inclusive, FREE delivery.',
  h1: 'Custom & Digital Printing Services in Hyderabad',
  sitemapPriority: '0.85',
  sitemapChangefreq: 'weekly',
};

export interface AeoHowToStep {
  name: string;
  text: string;
  targetPath: string;
}

export const AEO_ORDERING_HOWTO_STEPS: ReadonlyArray<AeoHowToStep> = [
  {
    name: 'Select Product, Fabric & Bulk Quantity Tier',
    text: 'Browse TeqqnoWorld active custom printing lines (220–230 GSM polo T-shirts, 300 GSM visiting cards, 325 ml ceramic mugs, cotton caps, or exhibition displays) and select your color, sizes, and quantity tier with live GST-inclusive INR pricing.',
    targetPath: '/catalog',
  },
  {
    name: 'Upload Your Brand Logo & Preview Live Mockup',
    text: 'Upload your PNG, JPG, SVG, or PDF company logo in the online customization studio to inspect placement, scale, and color contrast in real time before checkout.',
    targetPath: '/catalog',
  },
  {
    name: 'Confirm Order & Approve Free Digital Pre-Press Proof',
    text: 'Complete checkout with optional B2B GSTIN details for input tax credit. Our Bachupally, Hyderabad pre-press team verifies print resolution and shares a digital proof for your sign-off before production.',
    targetPath: '/bulk',
  },
  {
    name: '24–48 Hour Production & Free Pan-India Delivery',
    text: 'Once approved, your order is printed or embroidered in-house, quality-checked, and dispatched within 24–48 hours with ₹0 shipping fees across Hyderabad and 19,000+ Indian PIN codes.',
    targetPath: '/shipping-policy',
  },
];

export interface AeoDirectAnswerItem {
  id: string;
  question: string;
  /** Concise 40-60 word answer-first summary structured for direct extraction */
  directAnswer: string;
  keyFact: string;
  targetPath: string;
  ctaLabel: string;
}

export const AEO_DIRECT_ANSWERS: ReadonlyArray<AeoDirectAnswerItem> = [
  {
    id: 'what-is-teqqnoworld',
    question: 'What printing and corporate merchandise services does TeqqnoWorld provide?',
    directAnswer:
      'TeqqnoWorld is a custom and digital printing studio in Bachupally, Hyderabad serving businesses across India. We print 220–230 GSM custom polo T-shirts, 300 GSM double-sided visiting cards, 325 ml ceramic mugs, cotton flexi caps, 3×6 ft rollup standees, portable promo tables, 5 ft umbrellas, and 4×4 or 8×8 ft canopy kiosks with GST-inclusive pricing and free delivery.',
    keyFact: '11 core product lines · Bachupally, Hyderabad · Pan-India dispatch',
    targetPath: '/catalog',
    ctaLabel: 'Browse full catalog',
  },
  {
    id: 'polo-printing-cost-hyderabad',
    question: 'How much does custom polo T-shirt printing cost in Hyderabad?',
    directAnswer:
      'Custom polo T-shirt printing at TeqqnoWorld starts from ₹350 per piece for 230 GSM fine matty polos on bulk slabs and ₹450 per piece for 230 GSM pure combed cotton plain or tipping polos, with a 2-piece minimum order. Every price includes 5% GST, digital pre-production proof verification, and free delivery across Hyderabad and India.',
    keyFact: 'MOQ 2 pcs · ₹350+ bulk · 5% GST included',
    targetPath: '/category/custom-polo-t-shirts',
    ctaLabel: 'Compare polo fabrics',
  },
  {
    id: 'visiting-card-printing-hyderabad',
    question: 'What are the specifications and rates for visiting card printing in Hyderabad?',
    directAnswer:
      'TeqqnoWorld prints 300 GSM smooth white art paper visiting cards in the standard 92 × 52 mm format with 300 DPI double-sided front and back digital printing. Pricing starts at ₹300 for 100 cards and drops to ₹1 per card on high-volume corporate packs, including 18% GST and free delivery.',
    keyFact: '300 GSM double-sided · From ₹300 / 100 cards · 18% GST included',
    targetPath: '/category/visiting-cards-printing',
    ctaLabel: 'Order visiting cards',
  },
  {
    id: 'exhibition-display-moq',
    question: 'Can I order a single rollup standee, promo table, or canopy kiosk?',
    directAnswer:
      'Yes. All exhibition displays and outdoor branding items at TeqqnoWorld have a minimum order quantity of 1 unit, including 3×6 ft retractable rollup standees, 63.2-inch portable promo tables, 5 ft branding umbrellas, and 4×4 ft or 8×8 ft collapsible canopy kiosks. Multi-unit bulk slabs reduce per-unit cost automatically.',
    keyFact: 'MOQ 1 unit · Portable carry bag included · Pan-India shipping',
    targetPath: '/category/promotional-displays-signage',
    ctaLabel: 'Explore event displays',
  },
  {
    id: 'gst-and-delivery-policy',
    question: 'Are GST invoices and free delivery included on corporate print orders?',
    directAnswer:
      'Yes. Every product price displayed on TeqqnoWorld already includes applicable GST (5% on polos, caps, and umbrellas; 18% on ceramic mugs, visiting cards, and exhibition displays) with ₹0 delivery fees across 19,000+ Indian PIN codes. Business buyers receive itemized GST tax invoices with their company GSTIN for input tax credit.',
    keyFact: '5% / 18% GST included · ₹0 delivery fee · B2B GSTIN invoice',
    targetPath: '/pricing-and-taxes',
    ctaLabel: 'View pricing & GST details',
  },
  {
    id: 'turnaround-and-proofing',
    question: 'How long does custom printing and delivery take from Bachupally, Hyderabad?',
    directAnswer:
      'After you place an order or upload your logo in the online Design Studio, our Bachupally pre-press desk verifies alignment and shares a digital proof before printing. Standard orders dispatch within 24–48 hours of proof approval, delivering across Hyderabad and major Indian cities in 2–5 business days.',
    keyFact: '24–48h dispatch post-proof · 2–5 day Pan-India transit',
    targetPath: '/shipping-policy',
    ctaLabel: 'Check shipping timelines',
  },
];

export interface AeoCatalogSpecRow {
  category: string;
  materialSpec: string;
  moq: string;
  startingPrice: string;
  gstRate: string;
  turnaround: string;
  href: string;
}

export const AEO_CATALOG_COMPARISON_ROWS: ReadonlyArray<AeoCatalogSpecRow> = [
  {
    category: 'Custom Polo T-Shirts',
    materialSpec: '230 GSM Pure Cotton, Tipping, 220 GSM COOLMAX, Fine Matty',
    moq: '2 pcs',
    startingPrice: '₹350 / pc (bulk)',
    gstRate: '5% incl.',
    turnaround: '24–48 hrs dispatch',
    href: '/category/custom-polo-t-shirts',
  },
  {
    category: '300 GSM Visiting Cards',
    materialSpec: '300 GSM Smooth White Art Paper · 92×52 mm · Double-Sided',
    moq: '100 cards',
    startingPrice: '₹300 / 100 pcs',
    gstRate: '18% incl.',
    turnaround: '24–48 hrs dispatch',
    href: '/category/visiting-cards-printing',
  },
  {
    category: '325 ml Ceramic Mugs',
    materialSpec: '11 oz Glossy White Ceramic · 8.5"×3" Wrap Sublimation Print',
    moq: '5 pcs',
    startingPrice: '₹149 / pc (bulk)',
    gstRate: '18% incl.',
    turnaround: '24–48 hrs dispatch',
    href: '/category/corporate-gifting-drinkware',
  },
  {
    category: 'Cotton Flexi Caps',
    materialSpec: '100% Breathable Cotton Twill · 6 Colours · Embroidery / DTF',
    moq: '1 pc',
    startingPrice: '₹135 / pc (bulk)',
    gstRate: '5% incl.',
    turnaround: '24–48 hrs dispatch',
    href: '/category/custom-caps',
  },
  {
    category: 'Rollup Standees & Promo Tables',
    materialSpec: '3×6 ft Retractable Standee · 63.2" Portable Promo Table',
    moq: '1 unit',
    startingPrice: '₹1,199+ / unit',
    gstRate: '18% incl.',
    turnaround: '24–48 hrs dispatch',
    href: '/category/promotional-displays-signage',
  },
  {
    category: 'Umbrellas & Canopy Kiosks',
    materialSpec: '5×7 ft UV Umbrella · 4×4 ft & 8×8 ft Collapsible Canopy Tent',
    moq: '1 unit',
    startingPrice: '₹1,800+ / unit',
    gstRate: '5% / 18% incl.',
    turnaround: '24–48 hrs dispatch',
    href: '/category/promotional-displays-signage',
  },
];

export const SEO_ABOUT_FAQS: ReadonlyArray<SeoFaqItem> = [
  {
    question: 'Where is TeqqnoWorld located in Hyderabad?',
    answer:
      'TeqqnoWorld operates from Shop No. 504, 5th Floor, Plot No. 100 & 101, Mallampet Road, Above Vijetha Super Market, Bachupally, Hyderabad, Telangana - 500090, India. Operating hours are Monday to Saturday, 10:00 AM to 9:00 PM (Sunday closed).',
  },
  {
    question: 'Does TeqqnoWorld check artwork before mass printing?',
    answer:
      'Yes. Every custom order undergoes manual pre-press inspection for resolution, alignment, color calibration, and bleed safety. Production starts only after digital proof verification so corporate teams receive accurate brand colors and sharp logos.',
  },
  {
    question: 'Who can order from TeqqnoWorld — individuals or only bulk corporate buyers?',
    answer:
      'Both individuals and B2B procurement teams can order directly online. Single-unit orders are available on caps, rollup standees, promo tables, umbrellas, and canopy kiosks, while polo T-shirts start at 2 pieces, ceramic mugs at 5 pieces, and visiting cards at 100 cards.',
  },
  {
    question: 'How do I verify TeqqnoWorld pricing, GST, and replacement terms?',
    answer:
      'All product pages show exact GST-inclusive INR pricing slabs with FREE Pan-India delivery. Business customers receive GST tax invoices (GSTIN: 36EJNPK6376P1Z4), and verified transit damage or print defects reported within 24 hours with unboxing video proof qualify for replacement.',
  },
];

export const SEO_HYDERABAD_AEO_FAQS: ReadonlyArray<SeoFaqItem> = [
  {
    question: 'Which areas of Hyderabad does TeqqnoWorld serve for custom printing?',
    answer:
      'From our Bachupally (500090) studio, we serve businesses across Bachupally, Miyapur, Kukatpally, KPHB, Nizampet, Pragathi Nagar, HITEC City, Madhapur, Kondapur, Gachibowli, Banjara Hills, Jubilee Hills, Ameerpet, and Secunderabad, plus Pan-India courier delivery across 19,000+ PIN codes.',
  },
  {
    question: 'Can I visit the Bachupally, Hyderabad studio or order completely online?',
    answer:
      'You can do either. Visit our Bachupally office on Mallampet Road (Monday to Saturday, 10:00 AM to 9:00 PM) or upload your logo directly in our online Design Studio, preview the live mockup, approve the digital proof, and get free doorstep delivery.',
  },
  {
    question: 'What is the cheapest bulk rate for custom polo T-shirts and visiting cards in Hyderabad?',
    answer:
      'Bulk rates start from ₹350 per piece for 230 GSM fine matty corporate polos (5% GST included) and scale down to ₹1 per card on high-volume 300 GSM double-sided visiting card packs (18% GST included), with zero delivery fees.',
  },
  {
    question: 'Do you print exhibition standees, promo tables, and canopy tents for Hyderabad trade shows?',
    answer:
      'Yes. We print 3×6 ft rollup standees, portable promo table display counters, 5 ft promotional umbrellas, and 4×4 ft or 8×8 ft canopy tent kiosks starting from 1 unit, ideal for HITEX Exhibition Centre, mall activations, real estate sites, and campus roadshows.',
  },
  {
    question: 'How can Hyderabad startups and HR teams get a combined corporate welcome kit quote?',
    answer:
      'Use our online Corporate Gift Bundle Builder or B2B Quote Calculator to combine custom polo T-shirts, 325 ml ceramic mugs, cotton caps, and 300 GSM visiting cards into a single GST-invoiced order, or request an instant quotation on WhatsApp at +91 83093 94934.',
  },
];

export const HYDERABAD_SERVICE_AREAS: ReadonlyArray<string> = [
  'Bachupally (500090)',
  'Miyapur',
  'Kukatpally & KPHB',
  'Nizampet & Pragathi Nagar',
  'HITEC City',
  'Madhapur',
  'Gachibowli & Financial District',
  'Kondapur',
  'Banjara Hills & Jubilee Hills',
  'Ameerpet & Begumpet',
  'Secunderabad',
  'Pan-India (19,000+ PIN Codes)',
];

// ==============================================================================
// PHASE 9: AEO AI VISIBILITY TRACKER TYPES, DEFAULTS & PURE KPI ENGINE
// ==============================================================================

export type AeoPlatformKey = 'googleAi' | 'chatgpt' | 'gemini' | 'perplexity' | 'bing';

export type AeoPlatformStatus = 'unchecked' | 'not_found' | 'mentioned' | 'cited';

export interface AeoTrackedQuery {
  id: string;
  query: string;
  intent: 'local' | 'commercial' | 'comparison' | 'informational';
  targetPage: string;
  platforms: Record<AeoPlatformKey, AeoPlatformStatus>;
  citedUrl: string;
  competitorsNoted: string;
  lastCheckedAt: string | null;
}

export const AEO_PLATFORMS: ReadonlyArray<{ key: AeoPlatformKey; label: string; shortLabel: string }> = [
  { key: 'googleAi', label: 'Google AI Overview', shortLabel: 'Google AI' },
  { key: 'chatgpt', label: 'ChatGPT Search', shortLabel: 'ChatGPT' },
  { key: 'gemini', label: 'Google Gemini', shortLabel: 'Gemini' },
  { key: 'perplexity', label: 'Perplexity AI', shortLabel: 'Perplexity' },
  { key: 'bing', label: 'Bing / Copilot', shortLabel: 'Bing' },
];

function emptyPlatforms(): Record<AeoPlatformKey, AeoPlatformStatus> {
  return {
    googleAi: 'unchecked',
    chatgpt: 'unchecked',
    gemini: 'unchecked',
    perplexity: 'unchecked',
    bing: 'unchecked',
  };
}

export const DEFAULT_AEO_QUERIES: ReadonlyArray<AeoTrackedQuery> = [
  {
    id: 'aeo-q-1',
    query: 'Best custom printing shop in Bachupally Hyderabad',
    intent: 'local',
    targetPage: '/custom-printing-hyderabad',
    platforms: emptyPlatforms(),
    citedUrl: '',
    competitorsNoted: '',
    lastCheckedAt: null,
  },
  {
    id: 'aeo-q-2',
    query: 'Custom polo T-shirt printing in Hyderabad with company logo',
    intent: 'local',
    targetPage: '/category/custom-polo-t-shirts',
    platforms: emptyPlatforms(),
    citedUrl: '',
    competitorsNoted: '',
    lastCheckedAt: null,
  },
  {
    id: 'aeo-q-3',
    query: 'How much does 230 GSM custom polo T-shirt printing cost in India?',
    intent: 'commercial',
    targetPage: '/category/custom-polo-t-shirts',
    platforms: emptyPlatforms(),
    citedUrl: '',
    competitorsNoted: '',
    lastCheckedAt: null,
  },
  {
    id: 'aeo-q-4',
    query: '300 GSM visiting card printing price in Hyderabad',
    intent: 'local',
    targetPage: '/category/visiting-cards-printing',
    platforms: emptyPlatforms(),
    citedUrl: '',
    competitorsNoted: '',
    lastCheckedAt: null,
  },
  {
    id: 'aeo-q-5',
    query: 'Where to buy portable promo table display counter with custom print in India?',
    intent: 'commercial',
    targetPage: '/product/promo-table',
    platforms: emptyPlatforms(),
    citedUrl: '',
    competitorsNoted: '',
    lastCheckedAt: null,
  },
  {
    id: 'aeo-q-6',
    query: '3x6 ft rollup standee printing price with carry bag in Hyderabad',
    intent: 'local',
    targetPage: '/product/rollup-standee',
    platforms: emptyPlatforms(),
    citedUrl: '',
    competitorsNoted: '',
    lastCheckedAt: null,
  },
  {
    id: 'aeo-q-7',
    query: 'Custom printed promotional canopy tent 4x4 and 8x8 ft India',
    intent: 'commercial',
    targetPage: '/product/promotional-canopy-kiosk',
    platforms: emptyPlatforms(),
    citedUrl: '',
    competitorsNoted: '',
    lastCheckedAt: null,
  },
  {
    id: 'aeo-q-8',
    query: '5 feet promotional branding umbrella with logo print India',
    intent: 'commercial',
    targetPage: '/product/custom-printed-branding-umbrella',
    platforms: emptyPlatforms(),
    citedUrl: '',
    competitorsNoted: '',
    lastCheckedAt: null,
  },
  {
    id: 'aeo-q-9',
    query: 'Custom ceramic coffee mug printing low MOQ India with GST bill',
    intent: 'commercial',
    targetPage: '/product/promotional-ceramic-mug',
    platforms: emptyPlatforms(),
    citedUrl: '',
    competitorsNoted: '',
    lastCheckedAt: null,
  },
  {
    id: 'aeo-q-10',
    query: 'Custom embroidered cotton caps MOQ 1 India',
    intent: 'commercial',
    targetPage: '/product/cotton-flexi-caps',
    platforms: emptyPlatforms(),
    citedUrl: '',
    competitorsNoted: '',
    lastCheckedAt: null,
  },
  {
    id: 'aeo-q-11',
    query: 'Cotton vs COOLMAX vs Matty polo T-shirt for corporate uniforms India',
    intent: 'comparison',
    targetPage: '/category/custom-polo-t-shirts',
    platforms: emptyPlatforms(),
    citedUrl: '',
    competitorsNoted: '',
    lastCheckedAt: null,
  },
  {
    id: 'aeo-q-12',
    query: 'Best corporate gift welcome kit supplier in Hyderabad',
    intent: 'local',
    targetPage: '/bundle-builder',
    platforms: emptyPlatforms(),
    citedUrl: '',
    competitorsNoted: '',
    lastCheckedAt: null,
  },
];

export interface AeoKpiSummary {
  totalQueries: number;
  totalPlatformSlots: number;
  checkedSlots: number;
  mentionedOrCitedSlots: number;
  citedSlots: number;
  aiVisibilityPercent: number;
  citationRatePercent: number;
  coveredQueriesCount: number;
}

export function computeAeoKpis(queries: ReadonlyArray<AeoTrackedQuery>): AeoKpiSummary {
  const platformKeys: AeoPlatformKey[] = ['googleAi', 'chatgpt', 'gemini', 'perplexity', 'bing'];
  let checkedSlots = 0;
  let mentionedOrCitedSlots = 0;
  let citedSlots = 0;
  let coveredQueriesCount = 0;

  for (const q of queries) {
    let queryHasHit = false;
    for (const key of platformKeys) {
      const status = q.platforms[key];
      if (status !== 'unchecked') {
        checkedSlots += 1;
      }
      if (status === 'mentioned' || status === 'cited') {
        mentionedOrCitedSlots += 1;
        queryHasHit = true;
      }
      if (status === 'cited') {
        citedSlots += 1;
      }
    }
    if (queryHasHit) {
      coveredQueriesCount += 1;
    }
  }

  const totalQueries = queries.length;
  const totalPlatformSlots = totalQueries * platformKeys.length;
  const aiVisibilityPercent =
    checkedSlots > 0 ? Math.round((mentionedOrCitedSlots / checkedSlots) * 100) : 0;
  const citationRatePercent =
    checkedSlots > 0 ? Math.round((citedSlots / checkedSlots) * 100) : 0;

  return {
    totalQueries,
    totalPlatformSlots,
    checkedSlots,
    mentionedOrCitedSlots,
    citedSlots,
    aiVisibilityPercent,
    citationRatePercent,
    coveredQueriesCount,
  };
}
