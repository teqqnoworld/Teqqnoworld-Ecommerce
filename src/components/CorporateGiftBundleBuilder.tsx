import React, { useState, useMemo } from 'react';
import {
  Package,
  Check,
  Plus,
  Trash2,
  ShoppingCart,
  Upload,
  X,
  TrendingDown,
} from 'lucide-react';
import { WhatsAppIcon } from './WhatsAppIcon';
import { PRODUCTS } from '../data/mockData';
import { Product, CartItem, ProductColor } from '../types';
import { compressImageFile } from '../utils/imageCompressor';
import { VoiceInstructionsCard } from './VoiceInstructionsCard';
import { FREE_DELIVERY_SHORT_LABEL } from '../data/taxConfig';
import { formatCurrencyINR } from '../data/pricingRules';
import {
  getBulkProductThumbnail,
  getShortBulkProductLabel,
} from '../utils/bulkQuoteHelpers';
import {
  CORPORATE_KIT_MIN_QTY,
  CORPORATE_KIT_PRESETS,
  GIFT_BOX_OPTIONS,
  BundleItemSelection,
  buildBundleWhatsAppUrl,
  calculateBundleItemUnitRate,
  clampBundleKitQuantity,
  computeCorporateBundleQuote,
  getBundleEligibleProducts,
  getDefaultBundleSelections,
} from '../utils/bundleBuilderHelpers';

interface CorporateGiftBundleBuilderProps {
  onAddToCart?: (item: CartItem) => void;
  onClose?: () => void;
  isModal?: boolean;
}

export const CorporateGiftBundleBuilder: React.FC<CorporateGiftBundleBuilderProps> = ({
  onAddToCart,
  onClose,
  isModal = false,
}) => {
  // Step 1: Selected Luxury Gift Box
  const [selectedBoxId, setSelectedBoxId] = useState<string>(GIFT_BOX_OPTIONS[0].id);
  const selectedBox =
    GIFT_BOX_OPTIONS.find((b) => b.id === selectedBoxId) || GIFT_BOX_OPTIONS[0];
  const [voiceNoteUrl, setVoiceNoteUrl] = useState<string | null>(null);
  const [voiceNotes, setVoiceNotes] = useState<string>('');

  // Step 2: Eligible Gift-Box Merchandise Items (resolved by stable IDs)
  const availableItems = useMemo(() => getBundleEligibleProducts(PRODUCTS), []);

  const [selectedItems, setSelectedItems] = useState<BundleItemSelection[]>(() =>
    getDefaultBundleSelections(getBundleEligibleProducts(PRODUCTS))
  );

  // Step 3: Branding & Logo (clean empty defaults — never injects fake company names)
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoFileName, setLogoFileName] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');

  // Step 4: Kit Quantity (MOQ 25 Kits)
  const [kitQuantity, setKitQuantity] = useState<number>(50);

  const [addedToast, setAddedToast] = useState(false);
  const [bundleNotice, setBundleNotice] = useState<string | null>(null);

  const toggleItem = (prod: Product) => {
    const exists = selectedItems.find((i) => i.product.id === prod.id);
    if (exists) {
      if (selectedItems.length <= 2) {
        setBundleNotice('A corporate gift bundle must contain at least 2 merchandise items.');
        setTimeout(() => setBundleNotice(null), 3200);
        return;
      }
      setBundleNotice(null);
      setSelectedItems(selectedItems.filter((i) => i.product.id !== prod.id));
    } else {
      if (selectedItems.length >= 4) {
        setBundleNotice('Maximum 4 merchandise items fit comfortably inside one rigid gift box.');
        setTimeout(() => setBundleNotice(null), 3200);
        return;
      }
      setBundleNotice(null);
      const defaultSize = prod.sizes
        ? prod.sizes.find((s) => s === 'L' || s.startsWith('L ')) || prod.sizes[0]
        : undefined;
      setSelectedItems([
        ...selectedItems,
        {
          product: prod,
          color: prod.colors[0],
          size: defaultSize,
        },
      ]);
    }
  };

  const updateItemColor = (productId: string, color: ProductColor) => {
    setSelectedItems((prev) =>
      prev.map((item) => (item.product.id === productId ? { ...item, color } : item))
    );
  };

  const updateItemSize = (productId: string, size: string) => {
    setSelectedItems((prev) =>
      prev.map((item) => (item.product.id === productId ? { ...item, size } : item))
    );
  };

  const safeKitQuantity = clampBundleKitQuantity(kitQuantity);

  // Single-source-of-truth mixed-GST calculation (grandTotal === discountedKitPrice * qty)
  const bundleCalculation = useMemo(
    () =>
      computeCorporateBundleQuote({
        selectedItems,
        selectedBox,
        kitQuantity: safeKitQuantity,
        bundleDiscountPercent: 10,
      }),
    [selectedItems, selectedBox, safeKitQuantity]
  );

  // Add to Cart handler (uses GST-inclusive grandTotal so Cart & Checkout match 100%)
  const handleAddBundleToCart = () => {
    if (!onAddToCart) return;

    const primaryThumb = selectedItems[0]
      ? getBulkProductThumbnail(selectedItems[0].product)
      : '/assets/products/prod_tipping_polo.webp';
    const cleanCompany = companyName.trim();
    const itemSummaryList = selectedItems.map((item, idx) => {
      const line = bundleCalculation.items[idx];
      const packInfo = line && line.packLabel !== '1 pc' ? ` (${line.packLabel})` : '';
      return `${line?.shortLabel || getShortBulkProductLabel(item.product)}${packInfo} [${item.color.name}${item.size ? `, ${item.size}` : ''}]`;
    });

    const kitProduct: Product = {
      id: `bundle-kit-${Date.now()}`,
      slug: 'corporate-gift-bundle-kit',
      name: `Corporate Gift Kit (${selectedItems.length} Items + ${selectedBox.name})`,
      category: 'corporate-gifting',
      basePrice: bundleCalculation.discountedKitPrice,
      mrp: bundleCalculation.individualItemsTotal,
      tieredPricing: [
        { minQty: CORPORATE_KIT_MIN_QTY, price: bundleCalculation.discountedKitPrice },
      ],
      rating: 5.0,
      reviewCount: 48,
      moq: CORPORATE_KIT_MIN_QTY,
      dispatchTime: '4–6 Days',
      badge: 'Corporate Bundle',
      description: `Customized Executive Gift Set featuring ${selectedItems
        .map((i) => getShortBulkProductLabel(i.product))
        .join(' + ')} packaged in ${selectedBox.name} with custom die-cut foam inlay and company branding.`,
      shortDesc: `Curated ${selectedItems.length}-item executive gift kit.`,
      printMethods: ['Precision Embroidery', 'Laser Engraving', 'High-Precision UV'],
      colors: [
        {
          name: selectedBox.name,
          hex: selectedBox.color,
          garmentHex: selectedBox.color,
          imageFront: primaryThumb,
        },
      ],
      features: [
        `${selectedBox.name} with custom EVA foam insert`,
        ...selectedItems.map((i) => `${getShortBulkProductLabel(i.product)} with custom logo`),
        '100% Pre-Press Digital Proof Verification',
        'FREE Insured Pan-India Dispatch',
      ],
      specs: {
        'Box Specification': selectedBox.name,
        'Items Count': `${selectedItems.length} Curated Items`,
        'Packaging Type': 'Individual Gift Box Packing',
        Branding: 'Logo Applied Across Kit Items',
      },
      productType: 'kit',
    };

    const noteParts: string[] = [];
    if (cleanCompany) noteParts.push(`Company: ${cleanCompany}`);
    noteParts.push(`Kit Items: ${itemSummaryList.join(', ')}`);
    noteParts.push(`Box: ${selectedBox.name}`);
    if (voiceNotes.trim()) noteParts.push(`Notes: ${voiceNotes.trim()}`);

    const cartItem: CartItem = {
      id: `cart-bundle-${Date.now()}`,
      product: kitProduct,
      color: kitProduct.colors[0],
      quantity: safeKitQuantity,
      unitPrice: bundleCalculation.discountedKitPrice,
      totalPrice: bundleCalculation.grandTotal,
      printMethod: 'High-Precision UV',
      printPlacement: 'Custom Kit Branding & Box Inlay',
      previewUrl: logoPreview || undefined,
      artworkStatus: logoPreview ? 'uploaded' : 'no_artwork',
      customNotes: noteParts.join(' | '),
      voiceNoteUrl: voiceNoteUrl || undefined,
    };

    onAddToCart(cartItem);
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 3200);
  };

  // WhatsApp Hamper Quote
  const whatsAppUrl = useMemo(
    () =>
      buildBundleWhatsAppUrl({
        selectedItems,
        selectedBox,
        kitQuantity: safeKitQuantity,
        quote: bundleCalculation,
        companyName,
        notes: voiceNotes,
      }),
    [selectedItems, selectedBox, safeKitQuantity, bundleCalculation, companyName, voiceNotes]
  );

  const gstSlabText =
    bundleCalculation.slabSummary.map((s) => `${s.gstRate}%`).join(' / ') || '5% / 18%';

  return (
    <div
      className={`bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-[0_24px_60px_-16px_rgba(7,27,53,0.28)] overflow-hidden w-full animate-admin-scale-in ${
        isModal
          ? 'max-w-5xl mx-auto my-auto max-h-[92vh] sm:max-h-[88vh] flex flex-col'
          : 'max-w-7xl mx-auto my-4 sm:my-8'
      }`}
    >
      {/* Header */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#071B35] via-[#0C264A] to-[#071B35] text-white p-5 sm:p-6 lg:p-7 shrink-0 border-b border-white/10">
        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Gift Bundle Builder"
            className="relative z-20 float-right text-slate-300 hover:text-white p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <div className="relative z-10 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-300 mb-2 pr-10 sm:pr-0">
          <span className="text-[#FF9E44] font-semibold">Corporate Kit Studio</span>
          <span aria-hidden="true">·</span>
          <span className="text-emerald-300 font-semibold">Extra 10% Bundle Savings</span>
          <span aria-hidden="true">·</span>
          <span>MOQ {CORPORATE_KIT_MIN_QTY} Kits</span>
        </div>

        <h2 className="relative z-10 font-display text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-white max-w-2xl">
          Corporate Gift Bundle &amp; Welcome Kit Builder
        </h2>
        <p className="relative z-10 text-slate-300 text-xs sm:text-sm mt-1.5 max-w-2xl leading-relaxed">
          Curate employee onboarding hampers, client gifting kits, and conference welcome boxes — priced with GST included and FREE Pan-India delivery.
        </p>

        {bundleNotice && (
          <div
            role="status"
            className="relative z-10 mt-3 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs font-medium"
          >
            {bundleNotice}
          </div>
        )}
      </div>

      {/* Main Builder Grid */}
      <div
        className={`grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 lg:gap-8 p-4 sm:p-6 lg:p-8 ${
          isModal ? 'overflow-y-auto flex-1 overscroll-contain' : ''
        }`}
      >
        {/* Left 7 Columns: Configuration Controls */}
        <div className="lg:col-span-7 space-y-6">
          {/* STEP 1: Choose Packaging Box */}
          <section aria-labelledby="bundle-step-1">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3
                id="bundle-step-1"
                className="text-sm font-display font-bold text-[#071B35] flex items-center gap-2"
              >
                <span className="w-5 h-5 rounded-full bg-[#071B35] text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                  1
                </span>
                <span>Select Rigid Gift Box Packaging</span>
              </h3>
              <span className="text-xs text-zinc-500">Includes custom die-cut foam inlay</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {GIFT_BOX_OPTIONS.map((box) => {
                const isSelected = box.id === selectedBoxId;
                return (
                  <button
                    key={box.id}
                    type="button"
                    onClick={() => setSelectedBoxId(box.id)}
                    aria-pressed={isSelected}
                    className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer flex flex-col justify-between min-h-[144px] ${
                      isSelected
                        ? 'border-[#FF7A00] bg-orange-50/40 ring-1 ring-[#FF7A00]/25'
                        : 'border-zinc-200 hover:border-zinc-300 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3.5 h-3.5 rounded border border-black/15 shrink-0"
                            style={{ backgroundColor: box.color }}
                            aria-hidden="true"
                          />
                          <span
                            className={`text-[11px] font-semibold ${
                              isSelected ? 'text-[#C85A00]' : 'text-zinc-500'
                            }`}
                          >
                            {box.badge}
                          </span>
                        </div>
                        {isSelected && (
                          <Check className="w-4 h-4 text-[#FF7A00] shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <div className="font-bold text-xs text-zinc-900 leading-snug">{box.name}</div>
                      <p className="text-[11px] text-zinc-500 mt-1 line-clamp-2 leading-relaxed">
                        {box.description}
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-zinc-200/70 font-mono tabular-nums font-bold text-xs text-[#071B35]">
                      +{formatCurrencyINR(box.price)}/kit
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* STEP 2: Choose 2–4 Merchandise Items */}
          <section aria-labelledby="bundle-step-2">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3
                id="bundle-step-2"
                className="text-sm font-display font-bold text-[#071B35] flex items-center gap-2"
              >
                <span className="w-5 h-5 rounded-full bg-[#071B35] text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                  2
                </span>
                <span>Choose Merchandise Inside Each Kit (2 to 4 Items)</span>
              </h3>
              <span className="text-xs font-mono tabular-nums font-semibold text-[#C85A00]">
                {selectedItems.length} of 4 selected
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {availableItems.map((prod) => {
                const selection = selectedItems.find((i) => i.product.id === prod.id);
                const isIncluded = Boolean(selection);
                const rateInfo = calculateBundleItemUnitRate(prod, safeKitQuantity);
                const thumbSrc = getBulkProductThumbnail(prod);
                const shortLabel = getShortBulkProductLabel(prod);

                return (
                  <div
                    key={prod.id}
                    className={`p-3.5 rounded-2xl border transition-colors flex flex-col gap-3 ${
                      isIncluded
                        ? 'border-[#FF7A00] bg-orange-50/20'
                        : 'border-zinc-200 bg-white hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={thumbSrc}
                          alt={shortLabel}
                          width={48}
                          height={48}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-xl object-contain bg-zinc-50 border border-zinc-200/80 p-1 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-zinc-900 leading-snug line-clamp-2">
                            {shortLabel}
                          </div>
                          <div className="text-[11px] text-zinc-600 font-mono tabular-nums mt-0.5">
                            {formatCurrencyINR(rateInfo.unitRatePerKit)}
                            <span className="text-zinc-400">
                              {' '}
                              / {rateInfo.packLabel === '1 pc' ? 'kit' : rateInfo.packLabel}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleItem(prod)}
                        aria-label={
                          isIncluded
                            ? `Remove ${shortLabel} from kit`
                            : `Add ${shortLabel} to kit`
                        }
                        className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-semibold transition-colors shrink-0 whitespace-nowrap cursor-pointer inline-flex items-center gap-1 ${
                          isIncluded
                            ? 'bg-[#071B35] text-white hover:bg-zinc-800'
                            : 'bg-zinc-100 text-zinc-800 hover:bg-[#FF7A00] hover:text-white'
                        }`}
                      >
                        {isIncluded ? (
                          <>
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Add</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Inline Color & Size Controls when selected */}
                    {isIncluded && selection && (prod.colors.length > 1 || (prod.sizes && prod.sizes.length > 0)) && (
                      <div className="pt-2.5 border-t border-zinc-200/70 flex flex-wrap items-center justify-between gap-2">
                        {prod.colors.length > 1 && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11px] text-zinc-500 mr-0.5">Shade:</span>
                            {prod.colors.slice(0, 6).map((c) => {
                              const activeColor = selection.color.name === c.name;
                              return (
                                <button
                                  key={c.name}
                                  type="button"
                                  onClick={() => updateItemColor(prod.id, c)}
                                  title={c.name}
                                  aria-label={`Select ${c.name} for ${shortLabel}`}
                                  aria-pressed={activeColor}
                                  className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                                    activeColor
                                      ? 'border-[#FF7A00] ring-2 ring-[#FF7A00]/35 scale-110'
                                      : 'border-black/20 hover:scale-105'
                                  }`}
                                  style={{ backgroundColor: c.hex || c.garmentHex }}
                                />
                              );
                            })}
                          </div>
                        )}

                        {prod.sizes && prod.sizes.length > 0 && (
                          <label className="flex items-center gap-1.5 text-[11px] text-zinc-600">
                            <span>Size:</span>
                            <select
                              value={selection.size || prod.sizes[0]}
                              onChange={(e) => updateItemSize(prod.id, e.target.value)}
                              aria-label={`Select size for ${shortLabel}`}
                              className="text-[11px] font-medium text-zinc-900 bg-white border border-zinc-300 rounded-lg px-2 py-1 outline-none focus:border-[#FF7A00]"
                            >
                              {prod.sizes.map((sz) => (
                                <option key={sz} value={sz}>
                                  {sz}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* STEP 3: Company & Logo Branding */}
          <section
            aria-labelledby="bundle-step-3"
            className="p-4 bg-zinc-50/80 rounded-2xl border border-zinc-200/90 space-y-3"
          >
            <h3
              id="bundle-step-3"
              className="text-sm font-display font-bold text-[#071B35] flex items-center gap-2"
            >
              <span className="w-5 h-5 rounded-full bg-[#071B35] text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                3
              </span>
              <span>Company Branding (Applied Across Kit Items)</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="bundle-company-name"
                  className="block text-[11px] font-medium text-zinc-600 mb-1"
                >
                  Company / Brand Name (Optional)
                </label>
                <input
                  id="bundle-company-name"
                  type="text"
                  placeholder="e.g. TechNova Solutions Pvt. Ltd."
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-3 py-2.5 min-h-[42px] text-xs border border-zinc-300 rounded-xl bg-white outline-none focus:border-[#FF7A00] focus:ring-2 focus:ring-[#FF7A00]/15 text-zinc-900 placeholder:text-zinc-400"
                />
              </div>

              <div>
                <span className="block text-[11px] font-medium text-zinc-600 mb-1">
                  Company Logo Artwork (Optional)
                </span>
                <div className="flex items-center gap-2.5 bg-white px-2.5 py-1.5 min-h-[42px] border border-zinc-300 rounded-xl text-xs">
                  {logoPreview ? (
                    <img
                      src={logoPreview}
                      alt="Uploaded company logo preview"
                      width={30}
                      height={30}
                      className="w-7 h-7 rounded-lg object-contain border border-zinc-200 bg-zinc-50 shrink-0"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-lg bg-zinc-100 text-zinc-500 flex items-center justify-center shrink-0">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                  )}
                  <span className="text-[11px] text-zinc-600 truncate flex-1">
                    {logoPreview ? logoFileName || 'Logo attached' : 'PNG, SVG, or JPG'}
                  </span>
                  <label className="cursor-pointer text-xs font-semibold text-[#C85A00] hover:text-[#FF7A00] hover:underline px-1.5 whitespace-nowrap">
                    <span>{logoPreview ? 'Replace' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setLogoFileName(file.name);
                        try {
                          const { dataUrl } = await compressImageFile(file, {
                            maxWidth: 1200,
                            maxHeight: 1200,
                            quality: 0.85,
                            format: 'image/webp',
                          });
                          setLogoPreview(dataUrl);
                        } catch {
                          const reader = new FileReader();
                          reader.onload = () => setLogoPreview(reader.result as string);
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          </section>

          {/* STEP 4: Kit Quantity & Next Volume Slab Nudge */}
          <section
            aria-labelledby="bundle-step-4"
            className="p-4 bg-zinc-50/80 rounded-2xl border border-zinc-200/90 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3
                id="bundle-step-4"
                className="text-sm font-display font-bold text-[#071B35] flex items-center gap-2"
              >
                <span className="w-5 h-5 rounded-full bg-[#071B35] text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                  4
                </span>
                <span>
                  Kit Quantity:{' '}
                  <strong className="font-mono tabular-nums text-[#071B35]">
                    {safeKitQuantity} Kits
                  </strong>
                </span>
              </h3>
              <span className="text-xs font-medium text-emerald-700">
                10% Bundle Discount Applied
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {CORPORATE_KIT_PRESETS.map((qty) => (
                <button
                  key={qty}
                  type="button"
                  onClick={() => setKitQuantity(qty)}
                  aria-pressed={safeKitQuantity === qty}
                  className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-mono tabular-nums font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    safeKitQuantity === qty
                      ? 'bg-[#FF7A00] text-white shadow-xs'
                      : 'bg-white border border-zinc-200 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50'
                  }`}
                >
                  {qty} Kits
                </button>
              ))}

              <div className="flex items-center gap-1.5 ml-auto">
                <label htmlFor="bundle-custom-qty" className="text-[11px] text-zinc-500">
                  Custom:
                </label>
                <input
                  id="bundle-custom-qty"
                  type="number"
                  min={CORPORATE_KIT_MIN_QTY}
                  max={5000}
                  step={5}
                  value={kitQuantity}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    if (!Number.isNaN(parsed)) setKitQuantity(parsed);
                  }}
                  onBlur={() => setKitQuantity(clampBundleKitQuantity(kitQuantity))}
                  className="w-20 px-2.5 py-2 min-h-[40px] text-xs font-mono tabular-nums font-bold text-zinc-900 bg-white border border-zinc-300 rounded-xl outline-none focus:border-[#FF7A00]"
                />
              </div>
            </div>

            {/* Live Next-Slab Bulk Upgrade Nudge */}
            {bundleCalculation.nextTierNudge && (
              <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs">
                <div className="flex items-center gap-2 text-emerald-900 min-w-0">
                  <TrendingDown className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>
                    Upgrade by{' '}
                    <strong className="font-mono tabular-nums">
                      +{bundleCalculation.nextTierNudge.deltaKits} kits
                    </strong>{' '}
                    to unlock{' '}
                    <strong className="font-mono tabular-nums">
                      {formatCurrencyINR(bundleCalculation.nextTierNudge.newKitPrice)}/kit
                    </strong>{' '}
                    (save ₹
                    {bundleCalculation.nextTierNudge.totalExtraSavings.toLocaleString('en-IN')}{' '}
                    extra)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setKitQuantity(bundleCalculation.nextTierNudge!.targetKits)}
                  className="px-3 py-1.5 min-h-[34px] rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Switch to {bundleCalculation.nextTierNudge.targetKits} Kits
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Right 5 Columns: Live Hamper Summary & Exact GST-Inclusive Totals */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-slate-50/70 rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
            <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-200">
              <div>
                <div className="text-[11px] font-medium text-slate-500">
                  Live Kit Summary · 4–6 Days Dispatch
                </div>
                <h3 className="font-display font-bold text-base text-[#071B35] mt-0.5">
                  {selectedBox.name}
                </h3>
                <div className="text-xs text-slate-500 mt-0.5">
                  {companyName.trim()
                    ? `Custom branded for ${companyName.trim()}`
                    : `${selectedItems.length} curated items · Logo printed across kit`}
                </div>
              </div>
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 relative border border-black/10"
                style={{ backgroundColor: selectedBox.color }}
                aria-hidden="true"
              >
                <Package className="w-5 h-5" />
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#FF7A00] text-white text-[10px] font-bold flex items-center justify-center font-mono">
                  {selectedItems.length}
                </span>
              </div>
            </div>

            {/* Itemized Hamper Contents with Real Thumbnails */}
            <div className="space-y-2">
              {selectedItems.map((item, idx) => {
                const line = bundleCalculation.items[idx];
                if (!line) return null;
                return (
                  <div
                    key={item.product.id}
                    className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-white border border-slate-200/80 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={line.thumbnailSrc}
                        alt={line.shortLabel}
                        width={36}
                        height={36}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-lg object-contain bg-zinc-50 border border-zinc-100 p-0.5 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-zinc-900 truncate">
                          {line.shortLabel}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          {item.color.name}
                          {item.size ? ` · ${item.size}` : ''}
                          {line.packLabel !== '1 pc' ? ` · ${line.packLabel}` : ''} ·{' '}
                          {line.gstRatePercent}% GST
                        </div>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-zinc-800 shrink-0">
                      {formatCurrencyINR(line.unitRatePerKit)}
                    </span>
                  </div>
                );
              })}

              <div className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl bg-white/70 border border-dashed border-slate-300 text-xs">
                <span className="text-slate-600 font-medium truncate">
                  + {selectedBox.name} (18% GST)
                </span>
                <span className="font-mono tabular-nums font-semibold text-slate-800 shrink-0">
                  {formatCurrencyINR(selectedBox.price)}
                </span>
              </div>
            </div>

            {/* Price Breakdown */}
            <div className="space-y-2 text-xs pt-2 border-t border-slate-200">
              <div className="flex justify-between text-zinc-600">
                <span>Standard Individual Value:</span>
                <span className="font-mono tabular-nums line-through text-zinc-400">
                  {formatCurrencyINR(bundleCalculation.individualItemsTotal)} / kit
                </span>
              </div>

              <div className="flex justify-between text-zinc-900 font-bold">
                <span>Bundle Rate (10% Off):</span>
                <span className="font-mono tabular-nums text-[#C85A00]">
                  {formatCurrencyINR(bundleCalculation.discountedKitPrice)} / kit
                </span>
              </div>

              <div className="flex justify-between text-zinc-600">
                <span>Taxable Value ({safeKitQuantity} kits):</span>
                <span className="font-mono tabular-nums text-zinc-900">
                  ₹
                  {bundleCalculation.taxableSubtotal.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>

              <div className="flex justify-between text-zinc-600 text-[11px]">
                <span>Included GST ({gstSlabText}):</span>
                <span className="font-mono tabular-nums">
                  ₹
                  {bundleCalculation.gstAmount.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>

              <div className="flex justify-between text-zinc-600 text-[11px]">
                <span>Pan-India Delivery:</span>
                <span className="font-mono text-emerald-700 font-semibold">
                  {FREE_DELIVERY_SHORT_LABEL}
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-emerald-800 text-xs font-semibold">
                <span>Total Bundle Savings ({safeKitQuantity} kits):</span>
                <span className="font-mono tabular-nums font-bold">
                  Save ₹{bundleCalculation.totalBundleSavings.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="pt-3 border-t-2 border-slate-200 flex justify-between items-baseline gap-2">
                <div>
                  <div className="text-xs font-bold text-[#071B35] uppercase tracking-wider">
                    Grand Total (Incl. GST)
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    FREE Delivery · Itemized B2B GST Invoice
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span
                    data-testid="bundle-grand-total"
                    className="font-display text-2xl font-bold font-mono tabular-nums text-[#071B35]"
                  >
                    ₹
                    {bundleCalculation.grandTotal.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>
            </div>

            {/* Voice / Text Instructions */}
            <VoiceInstructionsCard
              voiceNoteUrl={voiceNoteUrl}
              onVoiceNoteChange={setVoiceNoteUrl}
              textNotes={voiceNotes}
              onTextNotesChange={setVoiceNotes}
              title="Add Kit Instructions"
              subtitle="Share welcome card copy, size split, or multi-office delivery notes"
              compact
            />

            {/* Primary & Secondary Actions */}
            <div className="space-y-2.5 pt-1">
              {onAddToCart && (
                <button
                  type="button"
                  onClick={handleAddBundleToCart}
                  className="w-full bg-[#FF7A00] hover:bg-[#e56d00] text-white text-xs sm:text-sm font-semibold py-3 px-4 min-h-[46px] rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {addedToast ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Added {safeKitQuantity} Custom Kits to Cart</span>
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                      <span>Add {safeKitQuantity} Custom Kits to Cart</span>
                    </>
                  )}
                </button>
              )}

              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-[#1EBE5D] hover:bg-[#19a851] text-white text-xs sm:text-sm font-semibold py-3 px-4 min-h-[44px] rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <WhatsAppIcon className="w-4 h-4 text-white" />
                <span>Send Kit Quote on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
