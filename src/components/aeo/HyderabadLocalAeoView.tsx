import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Clock,
  ExternalLink,
  MapPin,
  Phone,
  Truck,
} from 'lucide-react';
import { BUSINESS_CONFIG, getWhatsAppLink } from '../../config/business';
import {
  AEO_CATALOG_COMPARISON_ROWS,
  AEO_DIRECT_ANSWERS,
  HYDERABAD_SERVICE_AREAS,
  SEO_HYDERABAD_AEO_FAQS,
  SEO_HYDERABAD_AEO_META,
} from '../../config/aeoContent';

interface HyderabadLocalAeoViewProps {
  onNavigate: (tabOrRoute: string) => void;
  onSelectCategory: (categoryId: string) => void;
}

export const HyderabadLocalAeoView: React.FC<HyderabadLocalAeoViewProps> = ({
  onNavigate,
  onSelectCategory,
}) => {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    action: () => void
  ) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      action();
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9FD] text-slate-900">
      {/* Local Hyderabad AEO Hero */}
      <section className="bg-[#071B35] text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-6">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, () => onNavigate('home'))}
              className="hover:text-[#FF7A00] transition-colors"
            >
              Home
            </a>
            <span aria-hidden="true">/</span>
            <span className="text-slate-100 font-medium">Custom Printing in Hyderabad</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-medium text-orange-300 tracking-wide">
                Bachupally, Hyderabad 500090 · In-House Printing &amp; Corporate Branding
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.15] text-balance">
                {SEO_HYDERABAD_AEO_META.h1}
              </h1>
              {/* Answer-First Opening (48 words) */}
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
                TeqqnoWorld provides custom and digital printing from our Bachupally, Hyderabad
                studio for visiting cards, 220–230 GSM corporate polo T-shirts, 325 ml ceramic mugs,
                cotton caps, 3×6 ft rollup standees, promo tables, umbrellas, and canopy kiosks.
                Orders start from 1 unit with GST-inclusive pricing, digital proofing, and free
                delivery.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="/catalog"
                  onClick={(e) => handleLinkClick(e, () => onNavigate('catalog'))}
                  className="inline-flex items-center gap-2 bg-[#FF7A00] hover:bg-[#e06c00] text-white font-display font-semibold text-sm px-5 py-3 rounded-xl transition-colors whitespace-nowrap"
                >
                  <span>Browse Printing Catalog</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="/quote-calculator"
                  onClick={(e) => handleLinkClick(e, () => onNavigate('quote-calculator'))}
                  className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/15 border border-white/15 text-white font-display font-semibold text-sm px-5 py-3 rounded-xl transition-colors whitespace-nowrap"
                >
                  <span>Calculate Instant Quote</span>
                </a>
              </div>
            </div>

            {/* Verified Local NAP & Directions Panel */}
            <aside className="lg:col-span-5 rounded-2xl bg-white/5 border border-white/10 p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-white">
                {BUSINESS_CONFIG.name} — Bachupally, Hyderabad
              </h2>

              <div className="space-y-3.5 text-xs sm:text-sm text-slate-200">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#FF7A00] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="leading-relaxed">{BUSINESS_CONFIG.address.full}</p>
                    <a
                      href={BUSINESS_CONFIG.maps.directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF7A00] hover:text-orange-300"
                    >
                      <span>Open Google Maps Directions</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-3 border-t border-white/10">
                  <Phone className="w-4 h-4 text-[#FF7A00] shrink-0 mt-0.5" />
                  <div className="tabular-nums">
                    {BUSINESS_CONFIG.contact.phones.map((phone, idx) => (
                      <React.Fragment key={phone.raw}>
                        <a href={phone.telLink} className="hover:text-[#FF7A00] font-medium">
                          {phone.display}
                        </a>
                        {idx < BUSINESS_CONFIG.contact.phones.length - 1 && (
                          <span className="text-slate-500 mx-2">/</span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-3 border-t border-white/10">
                  <Clock className="w-4 h-4 text-[#FF7A00] shrink-0 mt-0.5" />
                  <span>{BUSINESS_CONFIG.contact.hours}</span>
                </div>

                <div className="flex items-start gap-3 pt-3 border-t border-white/10">
                  <Truck className="w-4 h-4 text-[#FF7A00] shrink-0 mt-0.5" />
                  <span>24–48 hr dispatch after proof approval · Free delivery across Hyderabad &amp; India</span>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
        {/* Transparent Hyderabad Price & MOQ Comparison Table */}
        <section aria-labelledby="hyderabad-rates-heading" className="space-y-5">
          <div className="max-w-3xl space-y-2">
            <h2
              id="hyderabad-rates-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-[#071B35] tracking-tight"
            >
              Custom Printing Rates, MOQ &amp; Turnaround in Hyderabad
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
              Every rate below includes product-wise GST (5% or 18%) and free delivery—no hidden
              setup charges or surprise courier bills.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4">Service / Product</th>
                  <th className="py-3.5 px-4">Specifications</th>
                  <th className="py-3.5 px-4">Minimum Order</th>
                  <th className="py-3.5 px-4">Starting Price</th>
                  <th className="py-3.5 px-4">GST Included</th>
                  <th className="py-3.5 px-4">Dispatch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {AEO_CATALOG_COMPARISON_ROWS.map((row) => (
                  <tr key={row.category} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-[#071B35]">
                      <a
                        href={row.href}
                        onClick={(e) =>
                          handleLinkClick(e, () =>
                            onSelectCategory(row.href.replace('/category/', ''))
                          )
                        }
                        className="hover:text-[#FF7A00] transition-colors underline decoration-slate-300 underline-offset-4"
                      >
                        {row.category}
                      </a>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{row.materialSpec}</td>
                    <td className="py-3.5 px-4 font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {row.moq}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#071B35] tabular-nums whitespace-nowrap">
                      {row.startingPrice}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                      {row.gstRate}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                      {row.turnaround}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Conversational Answer-First Guide Blocks */}
        <section aria-labelledby="hyderabad-answers-heading" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <h2
              id="hyderabad-answers-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-[#071B35] tracking-tight"
            >
              Direct Answers to Common Custom Printing Questions
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
              Clear, factual answers for Hyderabad founders, HR managers, and procurement teams
              comparing print quality, minimums, and turnaround times.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {AEO_DIRECT_ANSWERS.map((item) => (
              <article
                key={item.id}
                className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <h3 className="font-display text-base sm:text-lg font-bold text-[#071B35] leading-snug">
                    {item.question}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.directAnswer}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">{item.keyFact}</span>
                  <a
                    href={item.targetPath}
                    onClick={(e) =>
                      handleLinkClick(e, () => {
                        if (item.targetPath.startsWith('/category/')) {
                          onSelectCategory(item.targetPath.replace('/category/', ''));
                        } else {
                          onNavigate(item.targetPath);
                        }
                      })
                    }
                    className="inline-flex items-center gap-1 font-semibold text-[#B85000] hover:text-[#FF7A00] transition-colors whitespace-nowrap"
                  >
                    <span>{item.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Hyderabad Local Coverage Areas */}
        <section
          aria-labelledby="hyderabad-areas-heading"
          className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5"
        >
          <div className="space-y-2 max-w-3xl">
            <h2
              id="hyderabad-areas-heading"
              className="font-display text-xl sm:text-2xl font-bold text-[#071B35]"
            >
              Hyderabad Localities &amp; Business Corridors We Serve
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Whether you need quick visiting card reprints near Bachupally or corporate event
              branding delivered to HITEX, Gachibowli, or HITEC City, we coordinate local Hyderabad
              orders and Pan-India shipments from one verified studio.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-sm text-slate-700">
            {HYDERABAD_SERVICE_AREAS.map((area) => (
              <div
                key={area}
                className="py-2.5 px-3.5 rounded-lg bg-[#FAF9FD] border border-slate-200/80 font-medium text-xs sm:text-sm text-[#071B35]"
              >
                {area}
              </div>
            ))}
          </div>
        </section>

        {/* Local Hyderabad FAQs (100% parity with FAQPage JSON-LD) */}
        <section aria-labelledby="hyderabad-faq-heading" className="space-y-5">
          <div className="max-w-2xl space-y-2">
            <h2
              id="hyderabad-faq-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-[#071B35] tracking-tight"
            >
              Hyderabad Custom Printing FAQs
            </h2>
            <p className="text-sm text-slate-600">
              Answers to location, studio walk-in, bulk pricing, and trade-show display questions.
            </p>
          </div>

          <div className="space-y-3">
            {SEO_HYDERABAD_AEO_FAQS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={faq.question}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/70 transition-colors"
                  >
                    <h3 className="font-display font-bold text-sm sm:text-base text-[#071B35]">
                      {faq.question}
                    </h3>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#FF7A00]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 text-sm text-slate-600 leading-relaxed border-t border-slate-100">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="rounded-2xl bg-[#071B35] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Ready to Print Your Corporate Merchandise in Hyderabad?
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Start online with our live logo preview studio, explore our Bachupally studio profile,
              or chat directly on WhatsApp for bulk corporate quotations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="/about"
              onClick={(e) => handleLinkClick(e, () => onNavigate('/about'))}
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/15 border border-white/15 text-white font-display font-semibold text-sm px-5 py-3 rounded-xl transition-colors whitespace-nowrap"
            >
              <span>About Our Studio</span>
            </a>
            <a
              href={getWhatsAppLink(
                'Hi TeqqnoWorld, I want a custom printing quote in Hyderabad.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#FF7A00] hover:bg-[#e06c00] text-white font-display font-semibold text-sm px-5 py-3 rounded-xl transition-colors whitespace-nowrap"
            >
              <span>WhatsApp Quote</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </section>
      </div>
    </div>
  );
};
