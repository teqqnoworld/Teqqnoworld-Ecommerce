import React, { useMemo, useState } from 'react';
import { 
  Download, CheckCircle2, Send, Check, 
  Upload, Loader2, AlertCircle, ShieldCheck 
} from 'lucide-react';
import { BulkEnquirySubmission } from '../types';
import { BUSINESS_CONFIG, getWhatsAppLink } from '../config/business';
import { WhatsAppIcon } from './WhatsAppIcon';
import { useRequestQuote } from '../hooks/useSupabase';
import { isSupabaseConfigured } from '../lib/supabase';
import { uploadDataUrlToStorage } from '../services/supabaseService';
import { PRODUCTS } from '../data/mockData';
import { calculateProductPrice, formatCurrencyINR } from '../data/pricingRules';
import { compressImageFile } from '../utils/imageCompressor';
import { VoiceInstructionsCard } from './VoiceInstructionsCard';
import { triggerCelebration } from '../services/celebrationService';
import { trackQuoteRequest } from '../utils/analyticsTracker';
import {
  buildPostSubmitBulkWhatsAppUrl,
  clampBulkQuantity,
  computeBulkQuoteEstimate,
  getBulkProductThumbnail,
  getBulkSliderBounds,
  getCorporateBulkPresets,
} from '../utils/bulkQuoteHelpers';
import { FREE_DELIVERY_SHORT_LABEL } from '../data/taxConfig';
import {
  SEO_BULK_FAQS,
  SEO_BULK_META,
  SEO_CATEGORIES,
  getProductH1,
} from '../config/seoRoutes';

interface BulkEnquirySectionProps {
  prefilledItemName?: string;
  prefilledQty?: number;
  onEnquirySubmitted?: (enquiry: BulkEnquirySubmission) => void;
  standalonePage?: boolean;
  onNavigateRoute?: (route: string) => void;
  onSelectCategory?: (categorySlug: string) => void;
  onOpenDownloadCatalog?: () => void;
}

export const BulkEnquirySection: React.FC<BulkEnquirySectionProps> = ({
  prefilledItemName = '',
  prefilledQty = 250,
  onEnquirySubmitted,
  standalonePage = false,
  onNavigateRoute,
  onSelectCategory,
  onOpenDownloadCatalog,
}) => {
  const { submitQuote, isSubmitting, isSuccess, error, result, reset } = useRequestQuote();

  const [customerName, setCustomerName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedProductId, setSelectedProductId] = useState(PRODUCTS[0].id);
  const [quantity, setQuantity] = useState(prefilledQty);
  const [customNotes, setCustomNotes] = useState(prefilledItemName || '');
  const [voiceNoteUrl, setVoiceNoteUrl] = useState<string | null>(null);
  
  // Brand logo file state
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const selectedProduct = useMemo(
    () => PRODUCTS.find((p) => p.id === selectedProductId) || PRODUCTS[0],
    [selectedProductId]
  );

  const sliderBounds = useMemo(
    () => getBulkSliderBounds(selectedProduct.id),
    [selectedProduct.id]
  );

  const quickSlabs = useMemo(
    () => getCorporateBulkPresets(selectedProduct.id),
    [selectedProduct.id]
  );

  const liveEstimate = useMemo(
    () =>
      computeBulkQuoteEstimate({
        product: selectedProduct,
        quantity,
      }),
    [selectedProduct, quantity]
  );

  const selectedThumb = useMemo(
    () => getBulkProductThumbnail(selectedProduct),
    [selectedProduct]
  );

  const postSubmitWhatsAppUrl = useMemo(
    () =>
      buildPostSubmitBulkWhatsAppUrl({
        referenceId: result?.orderId || undefined,
        productTitle: liveEstimate.productTitle,
        quantity: liveEstimate.quantity,
        unitLabel: liveEstimate.unitLabel,
        unitPrice: liveEstimate.unitPrice,
        totalPrice: liveEstimate.grandTotal,
        gstRatePercent: liveEstimate.gstRatePercent,
        customerName: customerName || undefined,
        companyName: companyName || undefined,
        notes: customNotes || undefined,
      }),
    [result?.orderId, liveEstimate, customerName, companyName, customNotes]
  );

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { file: compressedFile, dataUrl } = await compressImageFile(file, {
        maxWidth: 1200,
        maxHeight: 1200,
        quality: 0.8,
        format: 'image/webp',
      });
      setLogoFile(compressedFile);
      setLogoPreview(dataUrl);
    } catch (err) {
      console.warn('[BulkEnquirySection] Compression fallback to FileReader:', err);
      setLogoFile(file);
      const reader = new FileReader();
      reader.onload = (event) => {
        setLogoPreview(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    let uploadedVoiceUrl: string | null = voiceNoteUrl;
    if (voiceNoteUrl && voiceNoteUrl.startsWith('data:') && isSupabaseConfigured()) {
      const storageUrl = await uploadDataUrlToStorage(voiceNoteUrl, 'rfq_voice_note').catch(() => null);
      if (storageUrl) uploadedVoiceUrl = storageUrl;
    }

    const combinedNotes = [
      customNotes.trim(),
      uploadedVoiceUrl ? `[VoiceNote: ${uploadedVoiceUrl}]` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const quoteRes = await submitQuote({
      customerName: customerName || 'Corporate Client',
      customerEmail: email,
      company: companyName,
      phone,
      productId: selectedProductId,
      quantity,
      customNotes: combinedNotes,
      logoFile,
    });

    if (quoteRes.success) {
      const selectedProd = PRODUCTS.find((p) => p.id === selectedProductId);
      const estimatedLeadValue =
        selectedProd && Number.isFinite(quantity) && quantity >= 1
          ? calculateProductPrice(selectedProd.id, quantity).totalPrice
          : undefined;
      trackQuoteRequest({
        leadId: quoteRes.orderId,
        formName: 'bulk_enquiry_section',
        productId: selectedProductId,
        productName: selectedProd?.name,
        quantity,
        valueInr: estimatedLeadValue,
      });
      triggerCelebration({
        level: 'premium',
        sound: 'celebration',
        eventKey: `bulk-enquiry:${quoteRes.orderId || Date.now()}`,
        dedupeWindowMs: 3000,
        action: 'bulk_enquiry_submitted',
      });
      if (onEnquirySubmitted) {
        const submission: BulkEnquirySubmission = {
          id: quoteRes.orderId || `RFQ-${Math.floor(100000 + Math.random() * 900000)}`,
          companyName: companyName || 'Corporate Client',
          contactPerson: customerName || 'Procurement Lead',
          email,
          phone,
          productCategory: PRODUCTS.find(p => p.id === selectedProductId)?.category || 'apparel',
          estimatedQty: quantity,
          targetDeliveryDate: 'Within 7 Days',
          customizationDetails: customNotes || prefilledItemName || 'Bulk production enquiry',
          hasGst: true,
          createdAt: new Date().toISOString(),
          status: 'Received',
        };
        onEnquirySubmitted(submission);
      }
    }
  };


  return (
    <section id="bulk-enquiry-section" className="py-14 sm:py-20 bg-[#16171B] text-white border-b border-[#2A2A30] relative overflow-hidden">
      {/* Background ambient glow */}
      <div className="absolute top-1/2 right-1/4 w-[320px] sm:w-[500px] h-[320px] sm:h-[500px] bg-[#FF7A00]/8 rounded-full blur-[110px] sm:blur-[130px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          
          {/* Left Column (7 cols desktop): Enterprise Pitch & Checklist */}
          <div className="lg:col-span-7 space-y-5 sm:space-y-6 text-left">
            
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#202127] border border-[#2F3038] text-[11px] font-mono font-semibold uppercase tracking-wider text-[#FF7A00]">
              ENTERPRISE & BULK SOLUTIONS
            </div>

            {standalonePage ? (
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight">
                {SEO_BULK_META.h1}
              </h1>
            ) : (
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight">
                Equip Your Entire Organization With Cohesive Branded Merchandise
              </h2>
            )}

            <p className="text-zinc-300 text-xs sm:text-sm leading-relaxed max-w-xl">
              Order bulk custom &amp; digital printing from our Bachupally, Hyderabad facility with Pan-India delivery—including 300 GSM Visiting Cards, Custom Polo T-Shirts, Cotton Caps, Ceramic Mugs, Promotional Umbrellas, Promo Tables, Rollup Standees, and Promotional Canopy Kiosks.
            </p>

            {/* 4 Feature Bullets with orange checkmarks */}
            <div className="space-y-3 pt-2">
              <div className="flex items-start gap-3 text-xs sm:text-sm group cursor-default">
                <div className="w-5 h-5 rounded-full bg-[#FF7A00]/20 text-[#FF7A00] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-115 group-hover:bg-[#FF7A00] group-hover:text-white transition-all duration-300 shadow-2xs">
                  <Check className="w-3.5 h-3.5" />
                </div>
                <div className="text-zinc-300 group-hover:text-white transition-colors">
                  <strong className="text-white">Tiered bulk pricing:</strong> Tiered INR bulk discounts with custom enterprise pricing for large corporate orders.
                </div>
              </div>

              <div className="flex items-start gap-3 text-xs sm:text-sm group cursor-default">
                <div className="w-5 h-5 rounded-full bg-[#FF7A00]/20 text-[#FF7A00] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-115 group-hover:bg-[#FF7A00] group-hover:text-white transition-all duration-300 shadow-2xs">
                  <Check className="w-3.5 h-3.5" />
                </div>
                <div className="text-zinc-300 group-hover:text-white transition-colors">
                  <strong className="text-white">Dedicated Account Manager:</strong> Direct single-point contact for pre-press artwork proofs and order coordination.
                </div>
              </div>

              <div className="flex items-start gap-3 text-xs sm:text-sm group cursor-default">
                <div className="w-5 h-5 rounded-full bg-[#FF7A00]/20 text-[#FF7A00] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-115 group-hover:bg-[#FF7A00] group-hover:text-white transition-all duration-300 shadow-2xs">
                  <Check className="w-3.5 h-3.5" />
                </div>
                <div className="text-zinc-300 group-hover:text-white transition-colors">
                  <strong className="text-white">Product-Wise GST Tax Invoicing (5% / 18%):</strong> Compliant GSTIN billing with free 1:1 digital proof approval before production starts.
                </div>
              </div>

              <div className="flex items-start gap-3 text-xs sm:text-sm group cursor-default">
                <div className="w-5 h-5 rounded-full bg-[#FF7A00]/20 text-[#FF7A00] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-115 group-hover:bg-[#FF7A00] group-hover:text-white transition-all duration-300 shadow-2xs">
                  <Check className="w-3.5 h-3.5" />
                </div>
                <div className="text-zinc-300 group-hover:text-white transition-colors">
                  <strong className="text-white">Pan-India Corporate Dispatch:</strong> Printed at our Bachupally, Hyderabad facility with Pan-India corporate dispatch.
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 pt-3 sm:pt-4">
              <a
                href={getWhatsAppLink('Hi TeqqnoWorld, we have an enterprise bulk merchandise requirement.')}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto justify-center bg-[#1EBE5D] hover:bg-[#19a851] text-white font-display font-semibold text-xs sm:text-sm px-5 py-3.5 min-h-[46px] rounded-xl shadow-lg transition-all flex items-center gap-2 group cursor-pointer"
              >
                <WhatsAppIcon className="w-4 h-4 text-white group-hover:animate-icon-ring transition-transform shrink-0" />
                <span>Chat on WhatsApp</span>
              </a>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                {onOpenDownloadCatalog ? (
                  <button
                    type="button"
                    onClick={onOpenDownloadCatalog}
                    className="w-full sm:w-auto bg-[#202127] hover:bg-[#282a32] text-white border border-[#3A3B45] hover:border-[#FF7A00]/40 font-display font-medium text-xs sm:text-sm px-5 py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 group cursor-pointer min-h-[46px]"
                  >
                    <Download className="w-4 h-4 text-zinc-400 group-hover:text-[#FF7A00] group-hover:translate-y-0.5 transition-all duration-300 shrink-0" />
                    <span>Download Product Catalog</span>
                  </button>
                ) : (
                  <a
                    href="/catalog"
                    onClick={(e) => {
                      if (onNavigateRoute && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                        e.preventDefault();
                        onNavigateRoute('catalog');
                      }
                    }}
                    className="w-full sm:w-auto bg-[#202127] hover:bg-[#282a32] text-white border border-[#3A3B45] hover:border-[#FF7A00]/40 font-display font-medium text-xs sm:text-sm px-5 py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 group cursor-pointer min-h-[46px]"
                  >
                    <Download className="w-4 h-4 text-zinc-400 group-hover:text-[#FF7A00] transition-all duration-300 shrink-0" />
                    <span>Browse Full Product Catalog</span>
                  </a>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400 pt-1">
              <span>Call Bulk Desk:</span>
              {BUSINESS_CONFIG.contact.phones.map((item, idx) => (
                <React.Fragment key={item.raw}>
                  <a
                    href={item.telLink}
                    className="font-semibold text-zinc-200 hover:text-[#FF7A00] transition-colors"
                  >
                    {item.display}
                  </a>
                  {idx < BUSINESS_CONFIG.contact.phones.length - 1 && (
                    <span className="text-zinc-600" aria-hidden="true">/</span>
                  )}
                </React.Fragment>
              ))}
            </div>

          </div>

          {/* Right Column (5 cols desktop): White RFQ Estimator Card */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-2xl p-4 sm:p-7 text-[#0B0B0D] shadow-2xl border border-white/20">
              
              <div className="mb-4 pb-3 border-b border-zinc-100 flex items-center justify-between gap-2">
                <div>
                  {standalonePage ? (
                    <h2 className="font-display font-bold text-lg text-[#0B0B0D]">
                      Instant Bulk Quote Request
                    </h2>
                  ) : (
                    <h3 className="font-display font-bold text-lg text-[#0B0B0D]">
                      Instant Bulk Quote Request
                    </h3>
                  )}
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Share your quantities and brand logo for a tailored INR corporate quote.
                  </p>
                </div>
                <div className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  <ShieldCheck className="w-3 h-3 text-emerald-600" />
                  <span>GST Ready</span>
                </div>
              </div>

              {isSuccess ? (
                <div className="py-8 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div className="font-display font-bold text-base text-[#0B0B0D]">
                    Bulk Quote Request Received!
                  </div>
                  <div className="text-xs text-zinc-600 space-y-1.5">
                    <p>
                      Quote Reference: <strong className="font-mono text-[#B85000]">{result?.orderId || 'PENDING'}</strong>
                    </p>
                    <p>
                      Thank you! We received your bulk enquiry for{' '}
                      <strong>
                        {liveEstimate.quantity.toLocaleString('en-IN')} {liveEstimate.unitLabel}s
                      </strong>{' '}
                      of <strong>{liveEstimate.productTitle}</strong> (Est.{' '}
                      <strong className="font-mono tabular-nums text-zinc-900">
                        {formatCurrencyINR(liveEstimate.grandTotal)}
                      </strong>{' '}
                      incl. {liveEstimate.gstRatePercent}% GST). Our Hyderabad corporate desk will send your official quotation and free digital proof to <strong>{email}</strong>.
                    </p>
                    {result?.logoUrl && (
                      <p className="text-[11px] text-emerald-700 bg-emerald-50 py-1 px-2 rounded-lg border border-emerald-200 inline-block mt-1">
                        ✓ Brand logo attached for pre-press proof
                      </p>
                    )}
                  </div>
                  <div className="pt-2 flex flex-col gap-2">
                    <a
                      href={postSubmitWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full bg-[#1EBE5D] hover:bg-[#19a851] text-white font-display font-bold text-xs py-3 px-4 rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 min-h-[44px]"
                    >
                      <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
                      <span>Send Quote Ref on WhatsApp for Faster Proof</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => reset()}
                      className="text-xs font-semibold text-[#B85000] hover:underline cursor-pointer py-1.5"
                    >
                      Submit Another Estimate
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3">
                  {error && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  {/* Customer Name & Company */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="rfq-full-name" className="block text-[11px] font-semibold text-zinc-700 mb-0.5">Your Full Name *</label>
                      <input
                        id="rfq-full-name"
                        type="text"
                        required
                        placeholder="e.g. Anand Verma"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full text-xs px-3 py-2 border border-zinc-200 rounded-xl outline-none focus:border-[#FF7A00] bg-zinc-50 min-h-[40px]"
                      />
                    </div>
                    <div>
                      <label htmlFor="rfq-company-name" className="block text-[11px] font-semibold text-zinc-700 mb-0.5">Company Name</label>
                      <input
                        id="rfq-company-name"
                        type="text"
                        placeholder="e.g. Infosys, Razorpay"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className="w-full text-xs px-3 py-2 border border-zinc-200 rounded-xl outline-none focus:border-[#FF7A00] bg-zinc-50 min-h-[40px]"
                      />
                    </div>
                  </div>

                  {/* Email & Phone */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="rfq-email" className="block text-[11px] font-semibold text-zinc-700 mb-0.5">Contact Email *</label>
                      <input
                        id="rfq-email"
                        type="email"
                        required
                        placeholder="procurement@corp.in"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full text-xs px-3 py-2 border border-zinc-200 rounded-xl outline-none focus:border-[#FF7A00] bg-zinc-50 min-h-[40px]"
                      />
                    </div>

                    <div>
                      <label htmlFor="rfq-phone" className="block text-[11px] font-semibold text-zinc-700 mb-0.5">Phone / WhatsApp *</label>
                      <input
                        id="rfq-phone"
                        type="tel"
                        required
                        placeholder="+91 98765 43210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full text-xs px-3 py-2 border border-zinc-200 rounded-xl outline-none focus:border-[#FF7A00] bg-zinc-50 min-h-[40px]"
                      />
                    </div>
                  </div>

                  {/* Merchandise Product Model */}
                  <div>
                    <label htmlFor="rfq-product-select" className="block text-[11px] font-semibold text-zinc-700 mb-0.5">Select Merchandise Product</label>
                    <select
                      id="rfq-product-select"
                      aria-label="Select Merchandise Product"
                      value={selectedProductId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setSelectedProductId(nextId);
                        setQuantity((prev) => clampBulkQuantity(nextId, prev));
                      }}
                      className="w-full text-xs px-3 py-2 border border-zinc-200 rounded-xl outline-none focus:border-[#FF7A00] bg-zinc-50 min-h-[40px]"
                    >
                      {PRODUCTS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {getProductH1(p.id, p.name)} (MOQ: {p.moq} {p.id === 'prod-visiting-card-300gsm' ? 'cards' : 'pcs'})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Brand Logo Upload */}
                  <div>
                    <div className="text-[11px] font-semibold text-zinc-700 mb-0.5 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <Upload className="w-3 h-3 text-[#FF7A00]" />
                        <span>Upload Brand Logo (PNG, SVG, PDF)</span>
                      </span>
                      <span className="text-[10px] text-zinc-500">Optional</span>
                    </div>

                    <div className="flex items-center gap-2 p-2 border border-dashed border-zinc-300 rounded-xl bg-zinc-50 hover:bg-orange-50/20 transition-colors">
                      {logoPreview ? (
                        <div className="w-8 h-8 rounded bg-white border border-zinc-200 flex items-center justify-center p-0.5 shrink-0">
                          <img
                            src={logoPreview}
                            alt="Logo preview"
                            width={32}
                            height={32}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="w-8 h-8 rounded bg-zinc-100 flex items-center justify-center text-zinc-600 shrink-0">
                          <Upload className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 text-left">
                        <p className="text-[11px] font-medium text-zinc-700 truncate">
                          {logoFile ? logoFile.name : 'Attach company logo for digital proof'}
                        </p>
                        <p className="text-[9px] text-zinc-600">PNG, JPG, SVG or PDF • Max 15MB</p>
                      </div>
                      <label htmlFor="rfq-logo-upload" className="bg-white hover:bg-zinc-100 border border-zinc-300 text-zinc-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg cursor-pointer shrink-0 shadow-2xs">
                        <span>{logoFile ? 'Change' : 'Attach'}</span>
                        <input
                          id="rfq-logo-upload"
                          type="file"
                          accept=".png,.jpg,.jpeg,.svg,.pdf"
                          aria-label="Upload Brand Logo"
                          onChange={handleLogoFileChange}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Quantity Slider & MOQ-Safe Chips */}
                  <div>
                    <div className="flex justify-between items-center text-[11px] font-semibold text-zinc-700 mb-1">
                      <label htmlFor="rfq-target-quantity">Target Quantity</label>
                      <span className="font-mono tabular-nums font-bold text-[#B85000] text-xs bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                        {liveEstimate.quantity.toLocaleString('en-IN')} {liveEstimate.unitLabel}s
                      </span>
                    </div>

                    <input
                      id="rfq-target-quantity"
                      type="range"
                      min={sliderBounds.min}
                      max={Math.max(sliderBounds.max, 1000)}
                      step={sliderBounds.step}
                      value={Math.min(Math.max(sliderBounds.max, 1000), Math.max(sliderBounds.min, liveEstimate.quantity))}
                      aria-label="Target order quantity"
                      onChange={(e) => setQuantity(parseInt(e.target.value, 10))}
                      className="w-full accent-[#FF7A00] h-1.5 bg-zinc-200 rounded-lg cursor-pointer"
                    />

                    {/* Product-Specific MOQ-Safe Quick Quantity Chips */}
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {quickSlabs.map((q) => (
                        <button
                          type="button"
                          key={q}
                          onClick={() => setQuantity(q)}
                          className={`px-2.5 py-1 text-[10px] font-mono tabular-nums rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            liveEstimate.quantity === q
                              ? 'bg-[#0B0B0D] text-white border-[#0B0B0D] font-bold'
                              : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:border-zinc-300'
                          }`}
                        >
                          {q.toLocaleString('en-IN')} {liveEstimate.unitLabel}s
                        </button>
                      ))}
                    </div>

                    {/* Live Instant Estimate Preview Strip */}
                    <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={selectedThumb}
                            alt={liveEstimate.productTitle}
                            width={32}
                            height={32}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-md object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-900 truncate">
                              Est. {formatCurrencyINR(liveEstimate.unitPrice)}/{liveEstimate.unitLabel}
                            </div>
                            <div className="text-[10px] text-slate-600">
                              Incl. {liveEstimate.gstRatePercent}% GST · {FREE_DELIVERY_SHORT_LABEL}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums text-sm font-bold text-[#071B35]">
                            {formatCurrencyINR(liveEstimate.grandTotal)}
                          </div>
                          {liveEstimate.totalSavings > 0 && (
                            <div className="text-[10px] font-mono font-semibold text-emerald-700">
                              Save ₹{liveEstimate.totalSavings.toLocaleString('en-IN')}
                            </div>
                          )}
                        </div>
                      </div>

                      {liveEstimate.nextSlabNudge && (
                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80 text-[10px]">
                          <span className="text-slate-600">
                            Next slab: <strong className="text-slate-900">{liveEstimate.nextSlabNudge.actionLabel}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setQuantity(liveEstimate.nextSlabNudge!.targetQty)}
                            className="font-semibold text-[#B85000] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Apply ({liveEstimate.nextSlabNudge.savingsBadge})
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Voice Instructions & Notes */}
                  <VoiceInstructionsCard
                    voiceNoteUrl={voiceNoteUrl}
                    onVoiceNoteChange={setVoiceNoteUrl}
                    textNotes={customNotes}
                    onTextNotesChange={setCustomNotes}
                    title="Voice Instructions for RFQ"
                    subtitle="Speak your quantity, printing or deadline requirements"
                    notesLabel="Requirement Notes (EN/HI Voice-to-Text supported):"
                    notesPlaceholder="e.g. Need 300 polo T-shirts with embroidered logo by next Friday."
                    compact
                  />

                  {/* Submit Button */}
                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full bg-[#FF7A00] hover:bg-[#e06c00] active:scale-98 disabled:opacity-75 text-white font-display font-bold py-3 px-4 rounded-xl shadow-lg shadow-[#FF7A00]/25 transition-all text-xs sm:text-sm flex items-center justify-center gap-2 group cursor-pointer min-h-[44px]"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-white" />
                          <span>Uploading Logo & Submitting Quote...</span>
                        </>
                      ) : (
                        <>
                          <span>Request Bulk Quote</span>
                          <Send className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

            </div>
          </div>

        </div>

        {standalonePage && (
          <div className="mt-12 sm:mt-16 pt-10 border-t border-[#2A2A30] space-y-10">
            {/* Crawlable Bulk Category & Utility Links */}
            <div className="space-y-4">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Explore Bulk Printing Categories &amp; Planning Tools
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 max-w-3xl">
                Compare verified specifications, minimum order quantities, and tiered INR pricing slabs across our Hyderabad custom printing studio before requesting your bulk quotation.
              </p>
              <nav aria-label="Bulk printing categories and tools" className="flex flex-wrap items-center gap-2.5 pt-1">
                {SEO_CATEGORIES.map((cat) => (
                  <a
                    key={cat.slug}
                    href={`/category/${cat.slug}`}
                    onClick={(e) => {
                      if (onSelectCategory && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                        e.preventDefault();
                        onSelectCategory(cat.slug);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#202127] hover:bg-[#2a2c35] text-zinc-200 hover:text-[#FF7A00] border border-[#2F3038] hover:border-[#FF7A00]/40 text-xs font-medium transition-colors"
                  >
                    {cat.name}
                  </a>
                ))}
                <a
                  href="/catalog"
                  onClick={(e) => {
                    if (onNavigateRoute && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                      e.preventDefault();
                      onNavigateRoute('catalog');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#FF7A00] hover:bg-[#e06c00] text-white text-xs font-semibold transition-colors"
                >
                  All Custom Products Catalog
                </a>
                <a
                  href="/quote-calculator"
                  onClick={(e) => {
                    if (onNavigateRoute && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                      e.preventDefault();
                      onNavigateRoute('quote-calculator');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#202127] hover:bg-[#2a2c35] text-orange-300 border border-[#FF7A00]/30 text-xs font-medium transition-colors"
                >
                  Bulk Quote Calculator
                </a>
                <a
                  href="/contact-us"
                  onClick={(e) => {
                    if (onNavigateRoute && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                      e.preventDefault();
                      onNavigateRoute('/contact-us');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#202127] hover:bg-[#2a2c35] text-zinc-200 hover:text-white border border-[#2F3038] text-xs font-medium transition-colors"
                >
                  Contact Bachupally Studio
                </a>
              </nav>
            </div>

            {/* Bulk FAQs (matches FAQPage JSON-LD verbatim) */}
            <div className="space-y-4">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Frequently Asked Questions — Bulk Corporate &amp; Digital Printing
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {SEO_BULK_FAQS.map((faq) => (
                  <div
                    key={faq.question}
                    className="rounded-2xl bg-[#202127] border border-[#2F3038] p-5 space-y-2"
                  >
                    <h3 className="font-display text-sm sm:text-base font-bold text-white leading-snug">
                      {faq.question}
                    </h3>
                    <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                      {faq.answer}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
