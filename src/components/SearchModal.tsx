import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  Sparkles,
  Clock,
  ArrowRight,
  MessageCircle,
  FileSpreadsheet,
  TrendingUp,
} from 'lucide-react';
import { PRODUCTS } from '../data/mockData';
import { Product } from '../types';
import { trackSearch } from '../utils/analyticsTracker';
import { getWhatsAppLink } from '../config/business';
import {
  POPULAR_SEARCH_CHIPS,
  getLowestProductUnitPrice,
  getProductThumbnailUrl,
  smartSearchProducts,
} from '../utils/smartProductSearch';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onCustomizeProduct: (productId: string) => void;
  onRequestBulkRfq?: (searchTerm?: string) => void;
  onBrowseCatalog?: () => void;
}

const RECENT_SEARCHES_KEY = 'teqqno_recent_searches_v1';
const MAX_RECENT_SEARCHES = 5;

function loadRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((s): s is string => typeof s === 'string' && s.trim().length >= 2).slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function saveRecentSearch(term: string): string[] {
  const clean = term.trim();
  if (clean.length < 2) return loadRecentSearches();
  const existing = loadRecentSearches().filter((item) => item.toLowerCase() !== clean.toLowerCase());
  const next = [clean, ...existing].slice(0, MAX_RECENT_SEARCHES);
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  onSelectProduct,
  onCustomizeProduct,
  onRequestBulkRfq,
  onBrowseCatalog,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());
  const inputRef = useRef<HTMLInputElement | null>(null);

  const searchOutcome = useMemo(
    () => smartSearchProducts(PRODUCTS, query),
    [query]
  );

  const hits = searchOutcome.hits;
  const trimmedQuery = query.trim();
  const isZeroResult = trimmedQuery.length > 0 && hits.length === 0;
  const fallbackBestsellers = useMemo(() => PRODUCTS.slice(0, 3), []);

  // Reset keyboard highlight whenever query changes
  useEffect(() => {
    setActiveIndex(-1);
  }, [trimmedQuery]);

  // Refocus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setRecentSearches(loadRecentSearches());
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  // Debounced analytics tracking
  useEffect(() => {
    if (!isOpen) return;
    if (trimmedQuery.length < 2) return;
    const timer = window.setTimeout(() => {
      trackSearch({
        searchTerm: trimmedQuery,
        resultCount: hits.length,
        placement: 'global_search_modal',
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [isOpen, trimmedQuery, hits.length]);

  const handleOpenProduct = (product: Product) => {
    if (trimmedQuery.length >= 2) {
      setRecentSearches(saveRecentSearch(trimmedQuery));
    }
    onSelectProduct(product);
    onClose();
  };

  const handleCustomize = (productId: string) => {
    if (trimmedQuery.length >= 2) {
      setRecentSearches(saveRecentSearch(trimmedQuery));
    }
    onCustomizeProduct(productId);
    onClose();
  };

  const handleClearRecent = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {}
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (hits.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % hits.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? hits.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && hits[activeIndex]) {
      e.preventDefault();
      handleOpenProduct(hits[activeIndex].product);
    }
  };

  if (!isOpen) return null;

  const whatsappSourcingUrl = getWhatsAppLink(
    `Hi TeqqnoWorld, I searched for "${trimmedQuery}" on teqqnoworld.com. Can your Hyderabad team custom print or source this for our order?`
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-5 sm:pt-16 px-3 sm:px-4 bg-[#071B35]/75"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search TeqqnoWorld Custom Printing Catalog"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-[0_28px_70px_-15px_rgba(7,27,53,0.42)] max-w-2xl w-full overflow-hidden animate-admin-scale-in"
      >
        {/* Search Input Bar */}
        <div className="p-3.5 sm:p-4 bg-gradient-to-r from-[#071B35] to-[#0B2347] border-b border-white/10 flex items-center gap-2.5 sm:gap-3 group">
          <div className="w-9 h-9 rounded-xl bg-[#FF7900]/15 border border-[#FF7900]/40 flex items-center justify-center shrink-0">
            <Search className="w-4 h-4 text-[#FF7900] group-focus-within:scale-110 transition-transform duration-200" />
          </div>
          <input
            ref={inputRef}
            type="text"
            autoFocus
            placeholder="Search polos, visiting cards, ceramic mugs, standees, caps..."
            aria-label="Search custom printing products"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className="flex-1 text-sm bg-transparent outline-none text-white placeholder-slate-400 min-w-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer transition-colors shrink-0"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white group/close cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4 group-hover/close:rotate-90 transition-transform duration-200" />
          </button>
        </div>

        {/* Popular & Recent Quick Chips when input is empty */}
        {!trimmedQuery && (
          <div className="px-4 sm:px-5 pt-3.5 pb-2.5 bg-white border-b border-slate-100 space-y-2.5">
            {recentSearches.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-slate-400 mr-1">
                  <Clock className="w-3 h-3" />
                  Recent
                </span>
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="text-xs text-slate-700 bg-slate-100 hover:bg-orange-50 hover:text-[#FF7900] px-2.5 py-1 rounded-lg border border-slate-200/70 transition-colors cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleClearRecent}
                  className="text-[11px] text-slate-400 hover:text-slate-600 ml-auto cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-slate-400 mr-1">
                <TrendingUp className="w-3 h-3 text-[#FF7900]" />
                Popular
              </span>
              {POPULAR_SEARCH_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setQuery(chip)}
                  className="text-xs font-medium text-[#071B35] bg-slate-50 hover:bg-[#FF7900]/10 hover:text-[#FF7900] hover:border-[#FF7900]/40 px-2.5 py-1 rounded-lg border border-slate-200/80 transition-colors cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Results / Zero-Result Bulk RFQ Recovery Body */}
        <div className="p-3.5 sm:p-5 max-h-[calc(100dvh-12rem)] sm:max-h-[28rem] overflow-y-auto space-y-2.5 bg-[#F8FAFC]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 uppercase tracking-wider px-1">
            <span>
              {trimmedQuery
                ? `Search Results (${hits.length})`
                : 'Ready-to-Print Bestsellers'}
            </span>
            <span className="text-[10px] text-slate-400">
              GST-Inclusive · Free Pan-India Delivery
            </span>
          </div>

          {/* Typo-Correction / Smart Synonym Match Banner */}
          {trimmedQuery && searchOutcome.usedFallbackMatch && hits.length > 0 && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-orange-50/90 border border-[#FF7900]/25 text-xs text-[#071B35]">
              <span>
                Showing closest catalog matches for{' '}
                <strong className="font-semibold">"{trimmedQuery}"</strong>
                {searchOutcome.didYouMean ? (
                  <>
                    {' '}
                    (matched <strong className="text-[#FF7900]">{searchOutcome.didYouMean}</strong>)
                  </>
                ) : null}
              </span>
            </div>
          )}

          {isZeroResult ? (
            <div className="space-y-4">
              {/* Zero-Result Custom Sourcing & Bulk RFQ Recovery Card */}
              <div className="bg-white rounded-2xl border border-[#FF7900]/30 p-5 text-left shadow-xs space-y-4">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#FF7900]">
                    Custom Sourcing &amp; Bulk Print Desk
                  </div>
                  <h3 className="font-display font-bold text-base sm:text-lg text-[#071B35]">
                    Didn&apos;t find &ldquo;{trimmedQuery}&rdquo; in our online catalog?
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Our Hyderabad print facility also custom-sources and logo-prints corporate merchandise on request (diaries, hoodies, lanyards, bottles, gift combos &amp; more for 25+ pcs). Get a factory quote within 1 hour.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRecentSearches(saveRecentSearch(trimmedQuery));
                      if (onRequestBulkRfq) {
                        onRequestBulkRfq(trimmedQuery);
                      } else {
                        onClose();
                      }
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 bg-[#071B35] hover:bg-[#FF7900] text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors cursor-pointer min-h-[42px]"
                  >
                    <FileSpreadsheet className="w-4 h-4 shrink-0" />
                    <span>Request Custom Bulk Quote (RFQ)</span>
                  </button>

                  <a
                    href={whatsappSourcingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      setRecentSearches(saveRecentSearch(trimmedQuery));
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors min-h-[42px]"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Ask Sourcing Team on WhatsApp</span>
                  </a>
                </div>
              </div>

              {/* Ready-to-Print Fallback Bestsellers so buyers never hit a dead end */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                    Or explore ready-to-print bestsellers
                  </span>
                  {onBrowseCatalog && (
                    <button
                      type="button"
                      onClick={() => {
                        onBrowseCatalog();
                        onClose();
                      }}
                      className="text-xs font-semibold text-[#FF7900] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>View all products</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {fallbackBestsellers.map((p) => {
                  const thumb = getProductThumbnailUrl(p);
                  const lowestPrice = getLowestProductUnitPrice(p);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white hover:bg-orange-50/40 transition-all border border-slate-200/80 hover:border-[#FF7900]/50 group"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenProduct(p)}
                        className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                      >
                        {thumb && (
                          <img
                            src={thumb}
                            alt={p.name}
                            loading="lazy"
                            className="w-12 h-12 rounded-xl object-contain bg-slate-50 border border-slate-100 p-1 shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-mono text-slate-400 uppercase flex items-center gap-1.5">
                            <span className="text-[#FF7900] font-semibold">{p.category}</span>
                            <span>·</span>
                            <span>MOQ: {p.moq} pcs</span>
                          </div>
                          <h4 className="font-display font-bold text-xs sm:text-sm text-[#071B35] group-hover:text-[#FF7900] transition-colors truncate mt-0.5">
                            {p.name}
                          </h4>
                          <div className="text-xs font-mono font-bold text-slate-700 mt-0.5 tabular-nums">
                            From ₹{lowestPrice.toLocaleString('en-IN')} / pc
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCustomize(p.id)}
                        className="bg-[#071B35] hover:bg-[#FF7900] text-white text-xs font-semibold px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 shrink-0 cursor-pointer min-h-[36px]"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#FF7900] group-hover:text-white" />
                        <span>Customize</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            hits.map((hit, idx) => {
              const p = hit.product;
              const thumb = getProductThumbnailUrl(p);
              const lowestPrice = getLowestProductUnitPrice(p);
              const isHighlighted = idx === activeIndex;

              return (
                <div
                  key={p.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`flex items-center justify-between gap-3 p-3 rounded-2xl transition-all border group ${
                    isHighlighted
                      ? 'bg-orange-50/70 border-[#FF7900]/60 shadow-sm'
                      : 'bg-white hover:bg-orange-50/40 border-slate-200/80 hover:border-[#FF7900]/50 hover:shadow-sm'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenProduct(p)}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                  >
                    {thumb && (
                      <img
                        src={thumb}
                        alt={p.name}
                        loading="lazy"
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-contain bg-slate-50 border border-slate-100 p-1 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-mono text-slate-400 uppercase flex items-center gap-1.5 flex-wrap">
                        <span className="text-[#FF7900] font-semibold">{p.category}</span>
                        <span>·</span>
                        <span>MOQ: {p.moq} pcs</span>
                      </div>
                      <h4 className="font-display font-bold text-xs sm:text-sm text-[#071B35] group-hover:text-[#FF7900] transition-colors truncate mt-0.5">
                        {p.name}
                      </h4>
                      <div className="text-xs font-mono font-bold text-slate-700 mt-0.5 tabular-nums flex items-center gap-1.5">
                        <span>From ₹{lowestPrice.toLocaleString('en-IN')} / pc</span>
                        <span className="text-[10px] font-sans font-normal text-emerald-700">
                          Incl. GST
                        </span>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCustomize(p.id)}
                    className="bg-[#071B35] hover:bg-[#FF7900] text-white text-xs font-semibold px-3 sm:px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 shrink-0 group/btn cursor-pointer shadow-xs min-h-[36px]"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#FF7900] group-hover/btn:text-white group-hover/btn:rotate-45 transition-all duration-200" />
                    <span>Customize</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Keyboard Shortcut Footer Hint (Desktop) */}
        <div className="hidden sm:flex items-center justify-between px-5 py-2.5 bg-white border-t border-slate-100 text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] text-slate-600">↑↓</kbd> Navigate
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] text-slate-600">Enter</kbd> View Product
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] text-slate-600">Esc</kbd> Close
            </span>
          </div>
          {onBrowseCatalog && (
            <button
              type="button"
              onClick={() => {
                onBrowseCatalog();
                onClose();
              }}
              className="text-[#071B35] hover:text-[#FF7900] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Browse Full Catalog</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
