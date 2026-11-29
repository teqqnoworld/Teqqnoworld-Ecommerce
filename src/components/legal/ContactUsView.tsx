import React, { useState } from 'react';
import { LegalLayout } from './LegalLayout';
import { BUSINESS_DETAILS } from '../../data/legalData';
import { BUSINESS_CONFIG, getWhatsAppLink } from '../../config/business';
import { 
  Mail, 
  MapPin, 
  Clock, 
  MessageSquare, 
  CheckCircle2, 
  Send, 
  AlertCircle,
  ExternalLink,
  Building,
  Phone,
  ArrowRight
} from 'lucide-react';
import { WhatsAppIcon } from '../WhatsAppIcon';

interface LegalViewProps {
  onNavigate: (route: string) => void;
}

export const ContactUsView: React.FC<LegalViewProps> = ({ onNavigate }) => {
  // Form State
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [category, setCategory] = useState('Custom Printing & Design Proofs');
  const [message, setMessage] = useState('');
  
  // Submission Status
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    // Client-side validations
    if (!fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid corporate or personal email address.');
      return;
    }
    if (!phone.trim() || phone.replace(/[^0-9]/g, '').length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!message.trim() || message.trim().length < 10) {
      setErrorMsg('Please provide a message with at least 10 characters.');
      return;
    }

    setIsSubmitting(true);

    // Save to local storage log for reference
    try {
      const existingInquiries = JSON.parse(localStorage.getItem('teqqno_inquiries') || '[]');
      existingInquiries.push({
        id: `inq-${Date.now()}`,
        fullName,
        email,
        phone,
        orderNumber,
        category,
        message,
        timestamp: new Date().toISOString()
      });
      localStorage.setItem('teqqno_inquiries', JSON.stringify(existingInquiries));
    } catch (e) {
      console.error(e);
    }

    // Save to Supabase backend
    import('../../lib/supabase').then(async ({ saveAppointmentToSupabase }) => {
      try {
        await saveAppointmentToSupabase({
          name: fullName,
          email,
          phone,
          appointmentDate: new Date().toISOString().split('T')[0],
          appointmentTime: 'Immediate Inquiry',
          serviceType: category,
          meetingMode: 'Contact Form',
          notes: `[Order #${orderNumber || 'N/A'}] ${message}`,
        });
      } catch (err) {
        console.warn('Supabase contact submission notice:', err);
      } finally {
        setIsSubmitting(false);
        setIsSubmitted(true);
      }
    }).catch(() => {
      setIsSubmitting(false);
      setIsSubmitted(true);
    });
  };

  const handleResetForm = () => {
    setFullName('');
    setEmail('');
    setPhone('');
    setOrderNumber('');
    setMessage('');
    setIsSubmitted(false);
  };

  const handleSpaLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    route: string
  ) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      onNavigate(route);
    }
  };

  return (
    <LegalLayout
      currentRoute="/contact-us"
      title="Contact TeqqnoWorld – Custom Printing Shop in Bachupally, Hyderabad"
      description="Connect directly with our Bachupally, Hyderabad custom and digital printing studio for 300 GSM visiting cards, polo T-shirts, corporate gifts, bulk printing quotes, and order support."
      lastUpdated="October 25, 2026"
      onNavigate={onNavigate}
      badgeLabel="Bachupally, Hyderabad · Custom Printing Shop"
      breadcrumbSection={null}
      breadcrumbLabel="Contact Us"
      hidePolicyFooterCta={true}
      hidePolicyMeta={true}
      supportBoxHeading="Direct Printing Desk"
      supportBoxDescription="Call, WhatsApp, or email our Bachupally, Hyderabad printing desk for visiting cards, custom apparel, GST invoices, or bulk orders."
      sidebarDirectoryHeading="Helpful Links & Policies"
    >
      <div className="space-y-10 text-slate-700 not-prose">

        {/* 1. Direct Contact Information */}
        <section aria-labelledby="contact-channels-heading" className="space-y-4">
          <div>
            <h2 id="contact-channels-heading" className="font-display text-xl font-bold text-[#0B1530] tracking-tight">
              Contact Information &amp; Support Channels
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Call, WhatsApp, or email our Bachupally, Hyderabad team directly for visiting card printing, custom merchandise quotes, artwork checks, and order tracking.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Card 1: Direct Call & WhatsApp Desk */}
            <div className="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/50 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-[#25D366] text-white flex items-center justify-center mb-3 shadow-xs">
                  <Phone className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-display font-bold text-slate-900 text-sm">Call &amp; WhatsApp Desk</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Speak directly with our Hyderabad printing desk for visiting cards, custom T-shirts, artwork review, and bulk order updates.
                </p>
                <div className="mt-3 space-y-2">
                  {BUSINESS_CONFIG.contact.phones.map((item) => (
                    <a
                      key={item.raw}
                      href={item.telLink}
                      className="flex items-center gap-2 font-mono font-bold text-slate-900 hover:text-[#FF7A00] text-sm transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                      <span>{item.display}</span>
                    </a>
                  ))}
                </div>
              </div>
              <a
                href={getWhatsAppLink('Hello TeqqnoWorld, I have an enquiry regarding custom printing')}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white font-semibold text-xs transition-colors shadow-2xs"
              >
                <WhatsAppIcon className="w-3.5 h-3.5 text-white shrink-0" />
                <span>Chat on WhatsApp</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>

            {/* Card 2: Official Business Emails */}
            <div className="p-5 rounded-2xl border border-orange-200 bg-orange-50/40 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-[#FF7A00] text-white flex items-center justify-center mb-3 shadow-xs">
                  <Mail className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-slate-900 text-sm">Business &amp; Artwork Email Desk</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Send print-ready artwork files (.pdf, .png, .ai, .eps), corporate RFQs, and GST billing requests to either official address.
                </p>
                <div className="mt-3 space-y-2">
                  {BUSINESS_CONFIG.contact.emails.map((addr) => (
                    <a
                      key={addr}
                      href={`mailto:${addr}`}
                      className="flex items-center gap-2 font-mono font-bold text-slate-900 hover:text-[#FF7A00] text-sm transition-colors break-all"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                      <span>{addr}</span>
                    </a>
                  ))}
                </div>
              </div>
              <a
                href={`mailto:${BUSINESS_DETAILS.supportEmail}`}
                className="mt-4 inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-xl bg-[#FF7A00] hover:bg-[#e66e00] text-white font-semibold text-xs transition-colors shadow-2xs"
              >
                <span>Email Support Desk</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* 2. Business Location & Operating Hours */}
        <section aria-labelledby="location-hours-heading" className="space-y-4">
          <h2 id="location-hours-heading" className="font-display text-xl font-bold text-[#0B1530] tracking-tight">
            Business Location &amp; Operating Hours
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#0B1530] text-white flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4 text-[#FF7A00]" />
                  </div>
                  <h3 className="font-display font-bold text-slate-900 text-sm">
                    Bachupally, Hyderabad Printing Studio
                  </h3>
                </div>
                <address className="not-italic text-xs sm:text-sm text-slate-700 leading-relaxed pt-1">
                  {BUSINESS_CONFIG.address.full}
                </address>
              </div>
              <a
                href={BUSINESS_CONFIG.maps.directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-xl bg-[#0B1530] hover:bg-[#14234a] text-white font-semibold text-xs transition-colors"
              >
                <MapPin className="w-3.5 h-3.5 text-[#FF7A00]" />
                <span>View on Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FFF0E2] text-[#FF7A00] flex items-center justify-center shrink-0 border border-orange-200">
                    <Clock className="w-4 h-4" />
                  </div>
                  <h3 className="font-display font-bold text-slate-900 text-sm">
                    Verified Store &amp; Support Hours
                  </h3>
                </div>
                <p className="text-sm font-semibold text-[#0B1530] pt-1">
                  {BUSINESS_CONFIG.contact.hours}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Serving local customers in Bachupally, Kukatpally, Miyapur, and across Hyderabad alongside Pan-India custom printing dispatch.
                </p>
              </div>
              <div className="pt-2 border-t border-slate-200 text-xs text-slate-600 flex items-center justify-between gap-2">
                <span>Typical enquiry response:</span>
                <span className="font-semibold text-slate-900">2–4 business hours</span>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Interactive Contact Form */}
        <section aria-labelledby="customer-support-form-heading" className="bg-slate-50/70 p-6 sm:p-8 rounded-2xl border border-slate-200/90">
          <div className="max-w-2xl mb-6">
            <h2 id="customer-support-form-heading" className="font-display text-xl font-bold text-[#0B1530] flex items-center gap-2 tracking-tight">
              <MessageSquare className="w-5 h-5 text-[#FF7A00] shrink-0" />
              <span>Customer Support &amp; Custom Printing Enquiry</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Fill out the form below with your custom printing requirements, visiting card specifications, or order question. Our team typically responds within 2 to 4 business hours.
            </p>
          </div>

          {isSubmitted ? (
            <div className="bg-white p-6 rounded-2xl border border-emerald-200 shadow-xs space-y-4 text-center max-w-lg mx-auto">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="font-display font-bold text-base text-slate-900">Enquiry Received Successfully!</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Thank you, <strong>{fullName}</strong>. We have received your enquiry regarding &ldquo;{category}&rdquo;. Our printing and customer support team will contact you at <strong>{email}</strong> or <strong>{phone}</strong> shortly.
              </p>

              {/* Instant WhatsApp & Reset Action */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <a
                  href={getWhatsAppLink(`Hi TeqqnoWorld, I just submitted an enquiry regarding ${category}. Name: ${fullName}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5 text-white" />
                  <span>Follow-Up on WhatsApp</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium text-xs cursor-pointer"
                >
                  Submit Another Message
                </button>
              </div>

              <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                Need urgent assistance? Call {BUSINESS_CONFIG.contact.phone} or {BUSINESS_CONFIG.contact.secondaryPhone} during store hours ({BUSINESS_CONFIG.contact.hours}).
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              
              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Your Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Arjun Mehta"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#FF7A00] focus:ring-1 focus:ring-[#FF7A00]"
                  />
                </div>

                {/* Email Address */}
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Business / Personal Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. arjun@company.in"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#FF7A00] focus:ring-1 focus:ring-[#FF7A00]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Mobile Number */}
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Mobile Number (for WhatsApp/SMS) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 12345"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#FF7A00] focus:ring-1 focus:ring-[#FF7A00]"
                  />
                </div>

                {/* Order Number (Optional) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Order Number (Optional if existing order)
                  </label>
                  <input
                    type="text"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="e.g. TQ-98104"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#FF7A00] focus:ring-1 focus:ring-[#FF7A00]"
                  />
                </div>
              </div>

              {/* Category Dropdown */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Enquiry Category <span className="text-red-500">*</span>
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#FF7A00] focus:ring-1 focus:ring-[#FF7A00]"
                >
                  <option value="Custom Printing & Design Proofs">Custom Printing & Artwork Pre-Press Proofs</option>
                  <option value="Bulk Order Quotation (RFQ)">Bulk Enterprise Orders & Tiered Quotations (RFQ)</option>
                  <option value="Order Tracking & Shipping SLA">Order Milestone Tracking & Dispatch Schedules</option>
                  <option value="Payment & GST Tax Invoicing">Payment Gateway & GST Tax Invoicing</option>
                  <option value="Damaged, Defective or Replacement Claim">Report Damaged, Defective or Misprinted Items</option>
                  <option value="Vendor Onboarding & Legal Inquiry">Vendor Onboarding & Legal Compliance</option>
                  <option value="General Support">General Store Support</option>
                </select>
              </div>

              {/* Message */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Your Detailed Message <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Provide details about your custom printing requirements, quantity estimates, preferred delivery dates, or specific issue..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#FF7A00] focus:ring-1 focus:ring-[#FF7A00]"
                />
              </div>

              {/* Submit Button */}
              <div className="pt-2 flex items-center justify-between gap-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-[#FF7A00] hover:bg-[#e66e00] text-white text-xs font-bold px-6 py-3 rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-70"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Transmitting Inquiry...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit Inquiry to Helpdesk</span>
                    </>
                  )}
                </button>

                <span className="text-[11px] text-slate-400">
                  Standard response SLA: 2–4 business hours
                </span>
              </div>

            </form>
          )}
        </section>

        {/* 4. Explore Custom Printing Services (Crawlable Internal Links) */}
        <section aria-labelledby="printing-services-links-heading" className="p-6 rounded-2xl bg-[#0B1530] text-white space-y-4">
          <div>
            <h2 id="printing-services-links-heading" className="font-display text-lg font-bold text-white tracking-tight">
              Explore Custom Printing Services in Hyderabad
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Jump directly to our most requested digital printing products, corporate catalog, or bulk enquiry desk.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a
              href="/category/visiting-cards-printing"
              onClick={(e) => handleSpaLinkClick(e, '/category/visiting-cards-printing')}
              className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-[#FF7A00] border border-white/15 text-xs font-semibold text-white transition-colors"
            >
              <span>Visiting Card Printing in Hyderabad</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </a>
            <a
              href="/product/premium-300-gsm-visiting-card"
              onClick={(e) => handleSpaLinkClick(e, '/product/premium-300-gsm-visiting-card')}
              className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-[#FF7A00] border border-white/15 text-xs font-semibold text-white transition-colors"
            >
              <span>300 GSM Double-Sided Visiting Cards</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </a>
            <a
              href="/catalog"
              onClick={(e) => handleSpaLinkClick(e, '/catalog')}
              className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-[#FF7A00] border border-white/15 text-xs font-semibold text-white transition-colors"
            >
              <span>Browse Full Custom Printing Catalog</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </a>
            <a
              href="/bulk"
              onClick={(e) => handleSpaLinkClick(e, '/bulk')}
              className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-[#FF7A00] border border-white/15 text-xs font-semibold text-white transition-colors"
            >
              <span>Bulk Corporate Printing &amp; RFQ</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </a>
          </div>
        </section>

        {/* 5. Statutory Grievance Redressal Card */}
        <section aria-labelledby="grievance-officer-heading" className="p-6 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
          <h2 id="grievance-officer-heading" className="flex items-center gap-2 text-slate-900 font-display font-bold text-base">
            <Building className="w-4 h-4 text-[#FF7A00] shrink-0" />
            <span>Statutory Nodal &amp; Grievance Officer</span>
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            In compliance with Rule 5(9) of the Consumer Protection (E-Commerce) Rules, 2020 and Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021:
          </p>
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Nodal Grievance Officer</span>
              <span className="font-semibold text-slate-900">{BUSINESS_DETAILS.grievanceOfficerPlaceholder}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Direct Redressal Email</span>
              <a href={`mailto:${BUSINESS_DETAILS.supportEmail}`} className="font-semibold text-[#FF7A00] underline">{BUSINESS_DETAILS.supportEmail}</a>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Response Acknowledgment</span>
              <span className="font-semibold text-slate-900">Within 48 hours</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Resolution Standard</span>
              <span className="font-semibold text-slate-900">Within 30 calendar days</span>
            </div>
          </div>
        </section>

      </div>
    </LegalLayout>
  );
};
