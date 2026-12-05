import React, { useMemo, useState } from 'react';
import { 
  X, Upload, CheckCircle2, AlertCircle, Loader2, 
  Building2, Mail, Phone, User, Package, FileText, Check, ShieldCheck 
} from 'lucide-react';
import { useRequestQuote } from '../hooks/useSupabase';
import { isSupabaseConfigured } from '../lib/supabase';
import { uploadDataUrlToStorage } from '../services/supabaseService';
import { PRODUCTS } from '../data/mockData';
import { calculateProductPrice, formatCurrencyINR } from '../data/pricingRules';
import { compressImageFile } from '../utils/imageCompressor';
import { VoiceInstructionsCard } from './VoiceInstructionsCard';
import { WhatsAppIcon } from './WhatsAppIcon';
import { triggerCelebration } from '../services/celebrationService';
import { trackQuoteRequest } from '../utils/analyticsTracker';
import { getProductH1 } from '../config/seoRoutes';
import { FREE_DELIVERY_SHORT_LABEL } from '../data/taxConfig';
import {
  buildPostSubmitBulkWhatsAppUrl,
  clampBulkQuantity,
  computeBulkQuoteEstimate,
  getBulkProductThumbnail,
  getQuickSlabPresets,
} from '../utils/bulkQuoteHelpers';

interface RequestQuoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedProductId?: string;
  prefilledLogoUrl?: string | null;
  prefilledColorName?: string;
  prefilledPlacement?: string;
  onSuccess?: (orderId: string) => void;
}

export const RequestQuoteModal: React.FC<RequestQuoteModalProps> = ({
  isOpen,
  onClose,
  preselectedProductId,
  prefilledLogoUrl,
  prefilledColorName,
  prefilledPlacement,
  onSuccess,
}) => {
  const { submitQuote, isSubmitting, isSuccess, error, result, reset } = useRequestQuote();

  // Form State
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [productId, setProductId] = useState(preselectedProductId || PRODUCTS[0].id);
  const [quantity, setQuantity] = useState(50);
  const [customNotes, setCustomNotes] = useState(
    prefilledColorName || prefilledPlacement
      ? `Preferences: Color: ${prefilledColorName || 'Default'}, Placement: ${prefilledPlacement || 'Chest'}`
      : ''
  );
  
  // File & voice note state
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(prefilledLogoUrl || null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [voiceNoteUrl, setVoiceNoteUrl] = useState<string | null>(null);

  const selectedProduct = useMemo(
    () => PRODUCTS.find((p) => p.id === productId) || PRODUCTS[0],
    [productId]
  );

  const liveEstimate = useMemo(
    () =>
      computeBulkQuoteEstimate({
        product: selectedProduct,
        quantity,
      }),
    [selectedProduct, quantity]
  );

  const quickSlabs = useMemo(
    () => getQuickSlabPresets(selectedProduct.id, undefined, true).slice(0, 4),
    [selectedProduct.id]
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
        companyName: company || undefined,
        notes: customNotes || undefined,
      }),
    [result?.orderId, liveEstimate, customerName, company, customNotes]
  );

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileError(null);
    if (file.size > 25 * 1024 * 1024) {
      setFileError('File size exceeds 25 MB limit.');
      return;
    }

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
      console.warn('[RequestQuoteModal] Compression fallback to FileReader:', err);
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
      const storageUrl = await uploadDataUrlToStorage(voiceNoteUrl, 'modal_rfq_voice').catch(() => null);
      if (storageUrl) uploadedVoiceUrl = storageUrl;
    }

    const combinedNotes = [
      customNotes.trim(),
      uploadedVoiceUrl ? `[VoiceNote: ${uploadedVoiceUrl}]` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const res = await submitQuote({
      customerName,
      customerEmail,
      company,
      phone,
      productId,
      quantity,
      customNotes: combinedNotes,
      logoFile,
      existingLogoUrl: !logoFile && prefilledLogoUrl ? prefilledLogoUrl : undefined,
    });

    if (res.success) {
      const selectedProd = PRODUCTS.find((p) => p.id === productId);
      const estimatedLeadValue =
        selectedProd && Number.isFinite(quantity) && quantity >= 1
          ? calculateProductPrice(selectedProd.id, quantity).totalPrice
          : undefined;
      trackQuoteRequest({
        leadId: res.orderId,
        formName: 'request_quote_modal',
        productId,
        productName: selectedProd?.name,
        quantity,
        valueInr: estimatedLeadValue,
      });
      triggerCelebration({
        level: 'premium',
        sound: 'celebration',
        eventKey: `quote-request:${res.orderId || Date.now()}`,
        dedupeWindowMs: 3000,
        action: 'quote_request_submitted',
      });
      if (res.orderId && onSuccess) {
        onSuccess(res.orderId);
      }
    }
  };

  const handleModalClose = () => {
    reset();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Request a Custom Quote"
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-[#071B35]/75 animate-fade-in"
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 text-[#0B0B0D] shadow-2xl relative max-h-[92vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-zinc-100 gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-zinc-500 mb-1">
              <span className="font-semibold text-[#B85000]">Direct Factory Corporate RFQ</span>
              <span aria-hidden="true">·</span>
              <span>GST Tax Invoice</span>
              <span aria-hidden="true">·</span>
              <span>Free 1:1 Digital Proof</span>
            </div>
            <h3 className="font-display font-bold text-xl text-zinc-900 leading-tight">
              Request a Custom Quote
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Share your quantities and brand logo for factory-direct wholesale pricing from our Hyderabad studio.
            </p>
          </div>

          <button
            type="button"
            onClick={handleModalClose}
            aria-label="Close Quote Request Modal"
            className="text-zinc-400 hover:text-zinc-700 p-2 rounded-full hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success View */}
        {isSuccess ? (
          <div className="py-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h4 className="font-display font-bold text-xl text-zinc-900">
                Quote Request Received!
              </h4>
              <p className="text-xs text-zinc-600 max-w-md mx-auto">
                Our Bachupally, Hyderabad corporate desk has received your specification and artwork for your free 1:1 digital proof.
              </p>
            </div>

            <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-4 max-w-md mx-auto text-left space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-zinc-200/60">
                <span className="text-zinc-500">Reference ID:</span>
                <span className="font-mono font-bold text-zinc-900">{result?.orderId || 'PENDING'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-200/60">
                <span className="text-zinc-500">Customer:</span>
                <span className="font-semibold text-zinc-900">{customerName} ({company || 'Corporate'})</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-200/60">
                <span className="text-zinc-500">Product:</span>
                <span className="font-semibold text-zinc-900">{liveEstimate.productTitle}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-200/60">
                <span className="text-zinc-500">Target Quantity:</span>
                <span className="font-mono tabular-nums font-bold text-[#B85000]">
                  {liveEstimate.quantity.toLocaleString('en-IN')} {liveEstimate.unitLabel}s
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-200/60">
                <span className="text-zinc-500">Estimated Total (Incl. {liveEstimate.gstRatePercent}% GST):</span>
                <span className="font-mono tabular-nums font-bold text-zinc-900">
                  {formatCurrencyINR(liveEstimate.grandTotal)}
                </span>
              </div>
              {result?.logoUrl && (
                <div className="flex items-center justify-between py-1">
                  <span className="text-zinc-500">Brand Artwork:</span>
                  <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Attached for Pre-Press Proof
                  </span>
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <a
                href={postSubmitWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto bg-[#1EBE5D] hover:bg-[#19a851] text-white font-display font-bold text-xs py-3 px-5 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 min-h-[44px]"
              >
                <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
                <span>Fast-Track Quote on WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={handleModalClose}
                className="w-full sm:w-auto bg-[#071B35] hover:bg-[#0D2B52] text-white font-display font-bold text-xs py-3 px-5 rounded-xl transition-all cursor-pointer min-h-[44px]"
              >
                Done
              </button>
              <button
                type="button"
                onClick={reset}
                className="w-full sm:w-auto bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-display font-semibold text-xs py-3 px-4 rounded-xl transition-colors cursor-pointer min-h-[44px]"
              >
                New Quote
              </button>
            </div>
          </div>
        ) : (
          /* Form View */
          <form onSubmit={handleSubmit} className="space-y-4 my-5">
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {fileError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{fileError}</span>
              </div>
            )}

            {/* Customer Name & Company */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#FF7A00]" />
                  <span>Full Name *</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Sharma"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 border border-zinc-200 rounded-xl outline-none focus:border-[#FF7A00] bg-zinc-50"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#FF7A00]" />
                  <span>Company / Organization Name</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Acme Tech Solutions"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 border border-zinc-200 rounded-xl outline-none focus:border-[#FF7A00] bg-zinc-50"
                />
              </div>
            </div>

            {/* Email & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#FF7A00]" />
                  <span>Business Email *</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="procurement@company.com"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 border border-zinc-200 rounded-xl outline-none focus:border-[#FF7A00] bg-zinc-50"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#FF7A00]" />
                  <span>Phone / WhatsApp *</span>
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 border border-zinc-200 rounded-xl outline-none focus:border-[#FF7A00] bg-zinc-50"
                />
              </div>
            </div>

            {/* Product & Quantity */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-[#FF7A00]" />
                  <span>Product Model *</span>
                </label>
                <select
                  value={productId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setProductId(nextId);
                    setQuantity((prev) => clampBulkQuantity(nextId, prev));
                  }}
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 border border-zinc-200 rounded-xl outline-none focus:border-[#FF7A00] bg-zinc-50"
                >
                  {PRODUCTS.map((prod) => (
                    <option key={prod.id} value={prod.id}>
                      {getProductH1(prod.id, prod.name)} (MOQ: {prod.moq})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1 flex items-center justify-between">
                  <span>Target Quantity *</span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    MOQ: {liveEstimate.moq} {liveEstimate.unitLabel}s
                  </span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={liveEstimate.moq}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    onBlur={() => setQuantity((q) => Math.max(liveEstimate.moq, q))}
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 border border-zinc-200 rounded-xl outline-none focus:border-[#FF7A00] bg-zinc-50 font-mono tabular-nums font-bold"
                  />
                  <div className="flex items-center gap-1">
                    {quickSlabs.slice(0, 3).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setQuantity(q)}
                        className={`text-[10px] px-2 py-2 rounded-lg border cursor-pointer font-mono tabular-nums whitespace-nowrap shrink-0 ${
                          liveEstimate.quantity === q
                            ? 'bg-[#0B0B0D] text-white border-[#0B0B0D]'
                            : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Instant Estimate Preview Strip */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={selectedThumb}
                    alt={liveEstimate.productTitle}
                    width={36}
                    height={36}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      Est. {formatCurrencyINR(liveEstimate.unitPrice)}/{liveEstimate.unitLabel} ·{' '}
                      {liveEstimate.quantity.toLocaleString('en-IN')} {liveEstimate.unitLabel}s
                    </div>
                    <div className="text-[11px] text-slate-600">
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
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80 text-[11px]">
                  <span className="text-slate-600">
                    Next slab: <strong className="text-slate-900">{liveEstimate.nextSlabNudge.actionLabel}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity(liveEstimate.nextSlabNudge!.targetQty)}
                    className="font-semibold text-[#B85000] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Upgrade ({liveEstimate.nextSlabNudge.savingsBadge})
                  </button>
                </div>
              )}
            </div>

            {/* Logo Upload Box */}
            <div>
              <label className="block text-[11px] font-semibold text-zinc-700 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-[#FF7A00]" />
                  <span>Company Logo / Vector File</span>
                </span>
                <span className="text-[10px] text-zinc-500">Optional · Max 25 MB</span>
              </label>

              <div className="border-2 border-dashed border-zinc-200 hover:border-[#FF7A00] rounded-2xl p-4 bg-zinc-50/70 transition-all flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {logoPreview ? (
                    <div className="w-12 h-12 rounded-xl bg-white border border-zinc-200 flex items-center justify-center p-1 overflow-hidden shrink-0 shadow-2xs">
                      <img src={logoPreview} alt="Uploaded Logo" className="w-full h-full object-contain" />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-orange-50 text-[#FF7A00] flex items-center justify-center shrink-0">
                      <Upload className="w-5 h-5" />
                    </div>
                  )}

                  <div className="text-left">
                    <p className="text-xs font-bold text-zinc-800">
                      {logoFile ? logoFile.name : (prefilledLogoUrl ? 'Logo attached from Mockup Tool' : 'Select logo file')}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      PNG, JPG, SVG, or Vector PDF (Max 15MB)
                    </p>
                  </div>
                </div>

                <label className="bg-white hover:bg-zinc-100 text-zinc-800 border border-zinc-300 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer shadow-2xs transition-colors shrink-0">
                  <span>{logoPreview ? 'Change File' : 'Browse'}</span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.svg,.pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Voice Instructions */}
            <VoiceInstructionsCard
              voiceNoteUrl={voiceNoteUrl}
              onVoiceNoteChange={setVoiceNoteUrl}
              textNotes={customNotes}
              onTextNotesChange={setCustomNotes}
              title="Record Voice Instructions"
              subtitle="Dictate in EN/HI or attach an audio note alongside your RFQ"
              hideTextArea
              compact
            />

            {/* Custom Notes */}
            <div>
              <label className="block text-[11px] font-semibold text-zinc-700 mb-1 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#FF7A00]" />
                <span>Custom Notes / Special Instructions</span>
              </label>
              <textarea
                rows={2}
                placeholder="Mention print placement (e.g. left chest), specific Pantone colors, or target delivery deadline."
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 border border-zinc-200 rounded-xl outline-none focus:border-[#FF7A00] bg-zinc-50 resize-none"
              />
            </div>

            {/* B2B Trust Reassurance Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 rounded-xl text-slate-700">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>GST-Registered Hyderabad Studio · Free 1:1 Digital Proof Before Printing</span>
              </div>
              <span className="font-semibold text-emerald-700 whitespace-nowrap">{FREE_DELIVERY_SHORT_LABEL}</span>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#FF7A00] hover:bg-[#e06c00] active:scale-[0.99] disabled:opacity-75 text-white font-display font-bold py-3.5 px-6 rounded-xl shadow-lg shadow-[#FF7A00]/25 transition-all flex items-center justify-center gap-2 cursor-pointer text-sm min-h-[46px]"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting Your Custom Quote Request...</span>
                  </>
                ) : (
                  <span>Submit RFQ &amp; Request Official Quotation</span>
                )}
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
};
