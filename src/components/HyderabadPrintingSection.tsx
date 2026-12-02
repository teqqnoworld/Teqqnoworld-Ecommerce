import React from 'react';
import {
  MapPin,
  Clock,
  ExternalLink,
  ArrowRight,
  Printer,
  CreditCard,
  Shirt,
  Coffee,
  Truck,
  Phone,
} from 'lucide-react';
import { BUSINESS_CONFIG } from '../config/business';

interface HyderabadPrintingSectionProps {
  onNavigate: (tabOrRoute: string) => void;
  onSelectCategory: (categoryId: string) => void;
}

const SERVICE_CARDS = [
  {
    icon: CreditCard,
    title: 'Visiting Cards & Digital Printing',
    description:
      'Sharp 300 GSM double-sided business cards with clean trim lines, free 1-hour digital proofing, and bulk INR slabs.',
    href: '/category/visiting-cards-printing',
    categoryId: 'visiting-cards-printing',
    linkLabel: 'Visiting Cards',
  },
  {
    icon: Shirt,
    title: 'Custom Polo T-Shirts & Apparel',
    description:
      'Pure cotton, COOLMAX, and matty polo T-shirts customized with company logo embroidery or DTF printing from 2 pieces.',
    href: '/category/custom-polo-t-shirts',
    categoryId: 'custom-polo-t-shirts',
    linkLabel: 'Polo T-Shirts',
  },
  {
    icon: Coffee,
    title: 'Ceramic Mugs & Corporate Gifts',
    description:
      'Branded 325 ml ceramic coffee mugs, cotton caps, and event display stands built for employee onboarding and client gifting.',
    href: '/category/corporate-gifting-drinkware',
    categoryId: 'corporate-gifting-drinkware',
    linkLabel: 'Mugs & Gifts',
  },
] as const;

export const HyderabadPrintingSection: React.FC<HyderabadPrintingSectionProps> = ({
  onNavigate,
  onSelectCategory,
}) => {
  return (
    <section
      id="hyderabad-printing-services"
      aria-labelledby="hyderabad-printing-heading"
      className="py-16 sm:py-20 bg-white border-b border-[#E5E5EA] scroll-mt-32"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left 7 Columns: Hyderabad Local Printing Services Overview */}
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-50 border border-orange-200/80 text-[#B85000] text-[11px] font-mono font-bold uppercase tracking-wider">
              <Printer className="w-3.5 h-3.5 text-[#FF7A00]" />
              <span>Bachupally, Hyderabad Printing Facility</span>
            </div>

            <h2
              id="hyderabad-printing-heading"
              className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#071B35] leading-tight"
            >
              Custom &amp; Digital Printing Services in Bachupally, Hyderabad
            </h2>

            <p className="text-zinc-600 text-sm sm:text-[15px] leading-relaxed">
              Operating from our printing facility in{' '}
              <strong className="font-semibold text-[#071B35]">Bachupally, Hyderabad</strong>,
              TeqqnoWorld serves local businesses, startups, and corporate teams across Hyderabad
              and Telangana with in-house custom and digital printing — plus reliable{' '}
              <strong className="font-semibold text-[#071B35]">Pan-India delivery</strong> across
              19,000+ PIN codes.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              {SERVICE_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="rounded-2xl border border-zinc-200/90 bg-[#FAFAFC] p-4 flex flex-col justify-between gap-3 hover:border-[#FF7A00]/50 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="w-9 h-9 rounded-xl bg-orange-50 border border-orange-200/70 text-[#FF7A00] flex items-center justify-center">
                        <Icon className="w-4.5 h-4.5" />
                      </div>
                      <h3 className="font-display font-bold text-sm text-[#071B35] leading-snug">
                        {card.title}
                      </h3>
                      <p className="text-xs text-zinc-600 leading-relaxed">{card.description}</p>
                    </div>
                    <a
                      href={card.href}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                          e.preventDefault();
                          onSelectCategory(card.categoryId);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#B85000] hover:text-[#FF7A00] transition-colors group"
                    >
                      <span>{card.linkLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </a>
                  </div>
                );
              })}
            </div>

            {/* Primary Crawlable Visiting Card + Local AEO + About Links */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="/custom-printing-hyderabad"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                    e.preventDefault();
                    onNavigate('/custom-printing-hyderabad');
                  }
                }}
                className="inline-flex items-center gap-2 bg-[#FF7A00] hover:bg-[#e06c00] text-white font-display font-semibold text-xs sm:text-sm px-5 py-3 rounded-xl shadow-sm transition-colors group"
              >
                <span>Hyderabad Printing Rates &amp; Guide</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </a>

              <a
                href="/about"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                    e.preventDefault();
                    onNavigate('/about');
                  }
                }}
                className="inline-flex items-center gap-2 bg-white hover:bg-zinc-50 text-[#071B35] border border-zinc-300 hover:border-[#071B35] font-display font-semibold text-xs sm:text-sm px-5 py-3 rounded-xl transition-colors"
              >
                <span>About Our Studio</span>
              </a>

              <a
                href="/contact-us"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                    e.preventDefault();
                    onNavigate('/contact-us');
                  }
                }}
                className="inline-flex items-center gap-2 text-[#071B35] hover:text-[#FF7A00] font-display font-semibold text-xs sm:text-sm px-2 py-2 transition-colors"
              >
                <span>Contact Desk</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Right 5 Columns: Dark Navy Verified Hyderabad Location & Service Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-[#071B35] text-white p-6 sm:p-7 border border-[#143054] shadow-lg space-y-5">
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#FF7A00]">
                  VISIT OR ORDER DIRECTLY
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                  {BUSINESS_CONFIG.name} — {BUSINESS_CONFIG.address.locality},{' '}
                  {BUSINESS_CONFIG.address.city}
                </h3>
              </div>

              <div className="space-y-4 text-xs sm:text-sm text-zinc-200">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#FF7A00] shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <div className="font-semibold text-white">Shop &amp; Printing Facility</div>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      {BUSINESS_CONFIG.address.full}
                    </p>
                    <a
                      href={BUSINESS_CONFIG.maps.directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF7A00] hover:text-orange-300 transition-colors"
                    >
                      <span>Get Directions on Google Maps</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-3 border-t border-white/10">
                  <Phone className="w-4 h-4 text-[#FF7A00] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold text-white">Call Our Hyderabad Desk</div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      {BUSINESS_CONFIG.contact.phones.map((item, idx) => (
                        <React.Fragment key={item.raw}>
                          <a
                            href={item.telLink}
                            className="font-semibold text-zinc-200 hover:text-[#FF7A00] transition-colors"
                          >
                            {item.display}
                          </a>
                          {idx < BUSINESS_CONFIG.contact.phones.length - 1 && (
                            <span className="text-zinc-500" aria-hidden="true">/</span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-3 border-t border-white/10">
                  <Clock className="w-4 h-4 text-[#FF7A00] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-semibold text-white">Operating Hours</div>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      {BUSINESS_CONFIG.contact.hours}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-3 border-t border-white/10">
                  <Truck className="w-4 h-4 text-[#FF7A00] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-semibold text-white">
                      Hyderabad Dispatch &amp; Pan-India Delivery
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      24–48 hour express dispatch from our Bachupally facility after digital proof
                      approval, with GST-inclusive pricing, FREE Pan-India delivery, and itemized GST tax invoices for B2B orders.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
