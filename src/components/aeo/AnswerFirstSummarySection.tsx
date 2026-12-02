import React from 'react';
import { ArrowRight } from 'lucide-react';
import {
  AEO_CATALOG_COMPARISON_ROWS,
  AEO_DIRECT_ANSWERS,
} from '../../config/aeoContent';

interface AnswerFirstSummarySectionProps {
  onNavigate: (tabOrRoute: string) => void;
  onSelectCategory: (categoryId: string) => void;
}

export const AnswerFirstSummarySection: React.FC<AnswerFirstSummarySectionProps> = ({
  onNavigate,
  onSelectCategory,
}) => {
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
    <section
      id="quick-printing-answers"
      aria-labelledby="quick-printing-answers-heading"
      className="py-16 sm:py-20 bg-[#FAF9FD] border-b border-[#E5E5EA]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Heading + Quick Links */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-semibold text-[#B85000] tracking-wide">
              Quick Buyer Reference · GST-Inclusive INR Pricing &amp; MOQ
            </p>
            <h2
              id="quick-printing-answers-heading"
              className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#071B35] tracking-tight text-balance"
            >
              Direct Answers on Custom Printing, Pricing &amp; Turnaround
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
              Verified answers for businesses comparing custom polo T-shirt fabrics, 300 GSM
              visiting card rates, single-unit exhibition displays, and GST invoicing from our
              Bachupally, Hyderabad studio.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-semibold">
            <a
              href="/custom-printing-hyderabad"
              onClick={(e) =>
                handleLinkClick(e, () => onNavigate('/custom-printing-hyderabad'))
              }
              className="inline-flex items-center gap-1.5 text-[#071B35] hover:text-[#FF7A00] transition-colors whitespace-nowrap"
            >
              <span>Hyderabad Printing Guide</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <a
              href="/about"
              onClick={(e) => handleLinkClick(e, () => onNavigate('/about'))}
              className="inline-flex items-center gap-1.5 text-[#071B35] hover:text-[#FF7A00] transition-colors whitespace-nowrap"
            >
              <span>About TeqqnoWorld</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>

        {/* 6 Answer-First Direct Q&A Blocks (100% aligned with Homepage FAQPage JSON-LD) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {AEO_DIRECT_ANSWERS.map((item) => (
            <article
              key={item.id}
              className="bg-white rounded-xl border border-slate-200/90 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <h3 className="font-display text-base font-bold text-[#071B35] leading-snug">
                  {item.question}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {item.directAnswer}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                <p className="text-slate-500 leading-snug">{item.keyFact}</p>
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

        {/* Scannable Specification & Starting Rate Comparison Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base sm:text-lg font-bold text-[#071B35]">
              At-a-Glance Custom Printing Specifications &amp; Starting Rates
            </h3>
            <span className="text-xs text-slate-500">
              All rates include GST &amp; FREE Pan-India delivery
            </span>
          </div>
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Product Line</th>
                <th className="py-3 px-4">Material &amp; Print Specifications</th>
                <th className="py-3 px-4">MOQ</th>
                <th className="py-3 px-4">Starting Rate</th>
                <th className="py-3 px-4">GST</th>
                <th className="py-3 px-4">Dispatch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {AEO_CATALOG_COMPARISON_ROWS.map((row) => (
                <tr key={row.category} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 font-semibold text-[#071B35]">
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
                  <td className="py-3 px-4 text-slate-600">{row.materialSpec}</td>
                  <td className="py-3 px-4 font-medium text-slate-900 tabular-nums whitespace-nowrap">
                    {row.moq}
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#071B35] tabular-nums whitespace-nowrap">
                    {row.startingPrice}
                  </td>
                  <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                    {row.gstRate}
                  </td>
                  <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                    {row.turnaround}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
