import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  FileCheck2,
  MapPin,
  Phone,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { BUSINESS_CONFIG, getWhatsAppLink } from '../../config/business';
import {
  AEO_CATALOG_COMPARISON_ROWS,
  SEO_ABOUT_FAQS,
  SEO_ABOUT_META,
  TEQQNO_EDITORIAL_PROFILE,
} from '../../config/aeoContent';

interface AboutUsViewProps {
  onNavigate: (tabOrRoute: string) => void;
  onSelectCategory: (categoryId: string) => void;
}

const PRODUCTION_STEPS = [
  {
    step: '01',
    title: 'Artwork Intake & Live Studio Placement',
    detail:
      'Upload PNG, SVG, PDF, or JPG artwork directly in our online Design Studio or send it to our Bachupally desk for exact scaling and surface alignment.',
  },
  {
    step: '02',
    title: 'Manual Pre-Press & Color Calibration',
    detail:
      'Every order is reviewed for 300 DPI sharpness, bleed margins (3 mm on visiting cards), embroidery stitch density, and color contrast before printing.',
  },
  {
    step: '03',
    title: 'Digital Proof Approval Before Printing',
    detail:
      'Mass production starts only after digital proof verification so logos, spelling, GSM fabric selection, and print dimensions match your brief.',
  },
  {
    step: '04',
    title: '24–48 Hour Dispatch & Pan-India Tracking',
    detail:
      'Finished orders undergo physical inspection at our Bachupally studio and dispatch free across 19,000+ Indian PIN codes with GST tax invoices.',
  },
] as const;

export const AboutUsView: React.FC<AboutUsViewProps> = ({ onNavigate, onSelectCategory }) => {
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
      {/* Editorial Hero Header */}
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
            <span className="text-slate-100 font-medium">About Us</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-medium text-orange-300 tracking-wide">
                Bachupally, Hyderabad · Verified Custom &amp; Digital Printing Facility
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.15] text-balance">
                {SEO_ABOUT_META.h1}
              </h1>
              {/* Answer-First Direct Summary (40–60 words) */}
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
                TeqqnoWorld is an in-house custom and digital printing studio located in Bachupally,
                Hyderabad serving corporate teams, startups, and event organizers across India. We
                produce 220–230 GSM custom polo T-shirts, 300 GSM visiting cards, 325 ml ceramic
                mugs, cotton caps, and exhibition displays with GST-inclusive pricing, digital
                proofing, and free Pan-India delivery.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="/catalog"
                  onClick={(e) => handleLinkClick(e, () => onNavigate('catalog'))}
                  className="inline-flex items-center gap-2 bg-[#FF7A00] hover:bg-[#e06c00] text-white font-display font-semibold text-sm px-5 py-3 rounded-xl transition-colors whitespace-nowrap"
                >
                  <span>Explore All Products</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="/custom-printing-hyderabad"
                  onClick={(e) =>
                    handleLinkClick(e, () => onNavigate('/custom-printing-hyderabad'))
                  }
                  className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/15 border border-white/15 text-white font-display font-semibold text-sm px-5 py-3 rounded-xl transition-colors whitespace-nowrap"
                >
                  <span>Hyderabad Printing Services</span>
                </a>
              </div>
            </div>

            {/* Verified Business Entity Card */}
            <aside className="lg:col-span-5 rounded-2xl bg-white/5 border border-white/10 p-6 space-y-4">
              <div className="flex items-center gap-2.5 text-sm font-display font-bold text-white">
                <Building2 className="w-4 h-4 text-[#FF7A00] shrink-0" />
                <span>Verified Business Profile</span>
              </div>
              <dl className="space-y-3 text-xs sm:text-sm text-slate-200">
                <div className="pt-2 border-t border-white/10">
                  <dt className="text-slate-400 text-xs">Official Brand &amp; Trade Name</dt>
                  <dd className="font-semibold text-white mt-0.5">
                    {BUSINESS_CONFIG.name} (GSTIN: {BUSINESS_CONFIG.gstSupplier.gstin})
                  </dd>
                </div>
                <div className="pt-2 border-t border-white/10">
                  <dt className="text-slate-400 text-xs">Studio &amp; Dispatch Hub</dt>
                  <dd className="text-slate-200 mt-0.5 leading-relaxed">
                    {BUSINESS_CONFIG.address.full}
                  </dd>
                </div>
                <div className="pt-2 border-t border-white/10">
                  <dt className="text-slate-400 text-xs">Phone &amp; WhatsApp Desk</dt>
                  <dd className="font-medium text-white mt-0.5 tabular-nums">
                    {BUSINESS_CONFIG.contact.phonesDisplay}
                  </dd>
                </div>
                <div className="pt-2 border-t border-white/10">
                  <dt className="text-slate-400 text-xs">Operating Hours</dt>
                  <dd className="text-slate-200 mt-0.5">{BUSINESS_CONFIG.contact.hours}</dd>
                </div>
              </dl>
              <a
                href={BUSINESS_CONFIG.maps.directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF7A00] hover:text-orange-300 transition-colors pt-1"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Verify Location on Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </aside>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
        {/* Key Operational Facts Strip */}
        <section aria-label="Verified Operational Benchmarks" className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1">
            <p className="text-xs text-slate-500">Minimum Order Quantity</p>
            <p className="font-display text-2xl font-bold text-[#071B35] tabular-nums">From 1 unit</p>
            <p className="text-xs text-slate-600">Caps, standees, tables &amp; canopies</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1">
            <p className="text-xs text-slate-500">Dispatch Turnaround</p>
            <p className="font-display text-2xl font-bold text-[#071B35] tabular-nums">24–48 hrs</p>
            <p className="text-xs text-slate-600">Post digital proof verification</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1">
            <p className="text-xs text-slate-500">Pan-India Reach</p>
            <p className="font-display text-2xl font-bold text-[#071B35] tabular-nums">19,000+ PINs</p>
            <p className="text-xs text-slate-600">Free delivery on all orders</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1">
            <p className="text-xs text-slate-500">Transparent Taxation</p>
            <p className="font-display text-2xl font-bold text-[#071B35] tabular-nums">5% / 18% GST</p>
            <p className="text-xs text-slate-600">Included in all listed INR slabs</p>
          </div>
        </section>

        {/* How TeqqnoWorld Production & Quality Assurance Works */}
        <section aria-labelledby="about-workflow-heading" className="space-y-6">
          <div className="max-w-2xl space-y-2">
            <h2
              id="about-workflow-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-[#071B35] tracking-tight"
            >
              How Our Bachupally Pre-Press &amp; Print Workflow Works
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
              Every order—whether a 2-piece startup polo sample or a 1,000-unit corporate event kit—follows
              the same four-stage verification checklist.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PRODUCTION_STEPS.map((item) => (
              <div
                key={item.step}
                className="bg-white rounded-xl border border-slate-200 p-5 space-y-2.5"
              >
                <div className="text-xs font-mono font-bold text-[#B85000] tabular-nums">
                  {item.step}.
                </div>
                <h3 className="font-display text-base font-bold text-[#071B35] leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Transparent Product Specification & Pricing Reference Table */}
        <section aria-labelledby="about-specs-heading" className="space-y-5">
          <div className="max-w-2xl space-y-2">
            <h2
              id="about-specs-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-[#071B35] tracking-tight"
            >
              Verified Product Catalog &amp; MOQ Overview
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
              Compare core materials, minimum order quantities, GST-inclusive starting rates, and
              dispatch times across our active printing lines.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4">Product Category</th>
                  <th className="py-3.5 px-4">Verified Material &amp; Print Spec</th>
                  <th className="py-3.5 px-4">MOQ</th>
                  <th className="py-3.5 px-4">Starting Rate</th>
                  <th className="py-3.5 px-4">GST</th>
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

        {/* Editorial Standards & Author Credentials */}
        <section
          aria-labelledby="editorial-credentials-heading"
          className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#B85000]">
                Editorial &amp; Technical Verification
              </p>
              <h2
                id="editorial-credentials-heading"
                className="font-display text-xl sm:text-2xl font-bold text-[#071B35]"
              >
                {TEQQNO_EDITORIAL_PROFILE.authorName}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                {TEQQNO_EDITORIAL_PROFILE.authorRole} · {TEQQNO_EDITORIAL_PROFILE.location}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <FileCheck2 className="w-4 h-4 text-[#FF7A00] shrink-0" />
              <span>Specs verified against live catalog</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-slate-600 leading-relaxed">
            <div className="space-y-2">
              <h3 className="font-display font-bold text-[#071B35] text-sm">
                Production Expertise
              </h3>
              <p>{TEQQNO_EDITORIAL_PROFILE.credentials}</p>
            </div>
            <div className="space-y-2">
              <h3 className="font-display font-bold text-[#071B35] text-sm">
                Fact-Checking &amp; Pricing Transparency Policy
              </h3>
              <p>{TEQQNO_EDITORIAL_PROFILE.editorialPolicy}</p>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600 border-t border-slate-100">
            {TEQQNO_EDITORIAL_PROFILE.knowsAbout.map((topic) => (
              <span key={topic} className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                <span>{topic}</span>
              </span>
            ))}
          </div>
        </section>

        {/* Dedicated About Page FAQs (100% parity with FAQPage JSON-LD) */}
        <section aria-labelledby="about-faq-heading" className="space-y-5">
          <div className="max-w-2xl space-y-2">
            <h2
              id="about-faq-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-[#071B35] tracking-tight"
            >
              Frequently Asked Questions About TeqqnoWorld
            </h2>
            <p className="text-sm text-slate-600">
              Direct answers about our Bachupally studio, artwork verification, minimum order
              quantities, and GST invoicing.
            </p>
          </div>

          <div className="space-y-3">
            {SEO_ABOUT_FAQS.map((faq, idx) => {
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

        {/* Bottom Direct Contact Strip */}
        <section className="rounded-2xl bg-[#071B35] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Need a Custom Print Sample or Bulk Corporate Quotation?
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Speak directly with our Bachupally, Hyderabad production desk for fabric comparisons,
              custom Pantone guidance, or GST-invoiced bulk orders.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#FF7A00]" />
                {BUSINESS_CONFIG.contact.phone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#FF7A00]" />
                Mon–Sat: 10 AM – 9 PM
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#FF7A00]" />
                Free Pan-India Delivery
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#FF7A00]" />
                Digital Proof Included
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="/bulk"
              onClick={(e) => handleLinkClick(e, () => onNavigate('bulk'))}
              className="inline-flex items-center gap-2 bg-[#FF7A00] hover:bg-[#e06c00] text-white font-display font-semibold text-sm px-5 py-3 rounded-xl transition-colors whitespace-nowrap"
            >
              <span>Request Bulk Quote</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href={getWhatsAppLink('Hi TeqqnoWorld, I would like to discuss a custom printing order.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/15 border border-white/15 text-white font-display font-semibold text-sm px-5 py-3 rounded-xl transition-colors whitespace-nowrap"
            >
              <span>WhatsApp Desk</span>
            </a>
          </div>
        </section>
      </div>
    </div>
  );
};
