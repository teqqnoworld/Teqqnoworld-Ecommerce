import React, { useEffect, useMemo, useState } from 'react';
import { X, Trash2, ShoppingBag, ArrowRight, ShieldCheck, Tag, Plus, Minus, Truck, Clock, Lock, Sparkles, ChevronDown, ChevronUp, TrendingDown } from 'lucide-react';
import { CartItem, Product, UserProfile } from '../types';
import { DelhiveryPincodeCheckResult } from '../services/paymentAndLogisticsService';
import { getSavedDelhiveryCheck, subscribeDelhiveryCheck } from '../services/delhiveryPincodeStore';
import {
  ActiveRecoveryCoupon,
  formatRemainingCountdown,
  getActiveRecoveryCoupon,
  subscribeRecoveryCoupon,
} from '../services/aisensyService';
import { triggerCelebration } from '../services/celebrationService';
import {
  fetchMyPrivateOffers,
  fetchPublicStorefrontOffers,
  validateCouponServer,
} from '../services/couponService';
import type { CouponValidationResult, PublicCouponSummary } from '../types/coupon';
import {
  FREE_DELIVERY_LABEL,
  FREE_DELIVERY_SHORT_LABEL,
  calculateInclusiveCartTaxBreakdown,
  getProductGstRate,
} from '../data/taxConfig';
import { PRODUCTS } from '../data/mockData';
import { getProductH1 } from '../config/seoRoutes';
import { getWhatsAppLink } from '../config/business';
import { WhatsAppIcon } from './WhatsAppIcon';
import {
  buildCartWhatsAppQuoteMessage,
  getCartItemNextTierNudge,
  getCartItemThumbnail,
  getEmptyCartBestsellers,
} from '../utils/cartDrawerHelpers';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onProceedToCheckout: () => void;
  onOpenDeliveryCheck?: () => void;
  onSelectProduct?: (product: Product) => void;
  onExploreCatalog?: () => void;
  user?: UserProfile | null;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
  onOpenDeliveryCheck,
  onSelectProduct,
  onExploreCatalog,
  user,
}) => {
  const [couponCode, setCouponCode] = useState(() => {
    try {
      return sessionStorage.getItem('teqqno_applied_coupon') || '';
    } catch {
      return '';
    }
  });
  const [appliedCode, setAppliedCode] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('teqqno_applied_coupon') || null;
    } catch {
      return null;
    }
  });
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [serverValidation, setServerValidation] = useState<CouponValidationResult | null>(null);
  const [publicOffers, setPublicOffers] = useState<PublicCouponSummary[]>([]);
  const [privateOffers, setPrivateOffers] = useState<PublicCouponSummary[]>([]);
  const [recoveryCoupon, setRecoveryCoupon] = useState<ActiveRecoveryCoupon | null>(() =>
    getActiveRecoveryCoupon()
  );
  const [recoveryCountdown, setRecoveryCountdown] = useState<string>(() => {
    const active = getActiveRecoveryCoupon();
    return active ? formatRemainingCountdown(active.expiresAt) : '';
  });
  const [savedDelivery, setSavedDelivery] = useState<DelhiveryPincodeCheckResult | null>(() =>
    getSavedDelhiveryCheck()
  );

  useEffect(() => {
    return subscribeDelhiveryCheck(setSavedDelivery);
  }, []);

  useEffect(() => {
    const unsub = subscribeRecoveryCoupon((next) => {
      setRecoveryCoupon(next);
      try {
        const applied = sessionStorage.getItem('teqqno_applied_coupon');
        setAppliedCode(applied || null);
        if (applied) setCouponCode(applied);
      } catch {}
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!recoveryCoupon) {
      setRecoveryCountdown('');
      return;
    }
    const tick = () => {
      const fresh = getActiveRecoveryCoupon();
      if (!fresh) {
        setRecoveryCoupon(null);
        setRecoveryCountdown('');
        if (appliedCode === 'SAVE5NOW' || appliedCode === 'TEQQNO5') {
          setAppliedCode(null);
          setServerValidation(null);
          setCouponMessage(null);
          setCouponError('5% OFF limited-time coupon expired.');
        }
        return;
      }
      setRecoveryCountdown(formatRemainingCountdown(fresh.expiresAt));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [recoveryCoupon, appliedCode]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [items]
  );

  const cartLinesForServer = useMemo(
    () =>
      items.map((item) => ({
        productId: item.product.id,
        productName: item.product.name,
        category: item.product.category,
        size: item.size,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
      })),
    [items]
  );

  // Fetch eligible public offers & customer-specific private offers when drawer opens
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetchPublicStorefrontOffers().then((res) => {
      if (active) setPublicOffers(res.coupons || []);
    });
    if (user?.id) {
      fetchMyPrivateOffers().then((res) => {
        if (active) setPrivateOffers(res.privateOffers || []);
      });
    } else {
      setPrivateOffers([]);
    }
    return () => {
      active = false;
    };
  }, [isOpen, user?.id]);

  // Keep applied coupon server-validated whenever cart contents or user changes
  useEffect(() => {
    if (!isOpen || !appliedCode || items.length === 0) {
      if (!appliedCode) setServerValidation(null);
      return;
    }
    let cancelled = false;
    const activeRec = getActiveRecoveryCoupon();
    validateCouponServer({
      code: appliedCode,
      subtotal,
      items: cartLinesForServer,
      recoveryToken: activeRec?.recoveryToken,
    }).then((res) => {
      if (cancelled) return;
      if (res.valid) {
        setServerValidation(res);
        setCouponError(null);
      } else {
        setServerValidation(null);
        setAppliedCode(null);
        setCouponMessage(null);
        setCouponError(res.message);
        try {
          sessionStorage.removeItem('teqqno_applied_coupon');
        } catch {}
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, appliedCode, subtotal, cartLinesForServer, user?.id, items.length]);

  const [showTaxBreakdown, setShowTaxBreakdown] = useState(false);

  if (!isOpen) return null;

  const couponDiscount = serverValidation?.valid ? serverValidation.discountAmount : 0;
  const localTaxBreakdown = calculateInclusiveCartTaxBreakdown(
    items.map((item) => ({
      productId: item.product.id,
      productSlug: item.product.slug,
      productName: item.product.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.totalPrice !== undefined ? item.totalPrice : item.unitPrice * item.quantity,
    })),
    { discountAmount: couponDiscount, isIntrastate: false }
  );
  const shippingFee = 0; // FREE Delivery on All Orders
  const taxableSubtotal = serverValidation?.valid
    ? serverValidation.taxableSubtotal
    : localTaxBreakdown.taxableSubtotal;
  const gstAmount = serverValidation?.valid
    ? serverValidation.gstAmount
    : localTaxBreakdown.gstAmount;
  const total = serverValidation?.valid
    ? serverValidation.finalTotal
    : localTaxBreakdown.finalTotal;

  const applyCodeValue = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      setCouponError('Please enter a coupon code.');
      setCouponMessage(null);
      return;
    }
    setValidatingCoupon(true);
    setCouponError(null);
    try {
      const activeRec = getActiveRecoveryCoupon();
      const res = await validateCouponServer({
        code,
        subtotal,
        items: cartLinesForServer,
        recoveryToken: activeRec?.recoveryToken,
      });

      if (!res.valid) {
        setServerValidation(null);
        setAppliedCode(null);
        setCouponMessage(null);
        setCouponError(res.message || 'Invalid or ineligible coupon code.');
        try {
          sessionStorage.removeItem('teqqno_applied_coupon');
        } catch {}
        return;
      }

      const canonical = res.code || code;
      setServerValidation(res);
      setAppliedCode(canonical);
      setCouponCode(canonical);
      setCouponError(null);
      setCouponMessage(res.message);
      try {
        sessionStorage.setItem('teqqno_applied_coupon', canonical);
      } catch {}
      triggerCelebration({
        level: 'premium',
        sound: 'celebration',
        eventKey: `coupon-applied:${canonical}`,
        dedupeWindowMs: 4000,
        action: canonical === 'SAVE5NOW' ? 'discount_applied' : 'coupon_applied',
      });
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCode(null);
    setCouponCode('');
    setServerValidation(null);
    setCouponMessage(null);
    setCouponError(null);
    try {
      sessionStorage.removeItem('teqqno_applied_coupon');
    } catch {}
  };

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    void applyCodeValue(couponCode);
  };

  const emptyCartBestsellers = useMemo(() => getEmptyCartBestsellers(PRODUCTS), []);

  const cartWhatsAppQuoteHref = getWhatsAppLink(
    buildCartWhatsAppQuoteMessage({
      items,
      totalPayable: total,
      couponCode: appliedCode,
      couponDiscount,
      deliveryPincode: savedDelivery?.serviceable ? savedDelivery.pincode : null,
      deliveryCity: savedDelivery?.serviceable ? savedDelivery.city : null,
    })
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your Merchandise Cart"
      className="fixed inset-0 z-50 overflow-hidden"
    >
      {/* Backdrop (solid translucent tint for crisp mobile/desktop performance) */}
      <div
        className="absolute inset-0 bg-[#071B35]/65 transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10 h-[100dvh]">
        <div className="w-screen max-w-md h-full bg-white shadow-2xl flex flex-col justify-between">
          
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-[#E5E5EA] flex items-center justify-between bg-[#FAF9FD]">
            <div className="flex items-center gap-2 group cursor-default min-w-0">
              <ShoppingBag className="w-5 h-5 text-[#FF7A00] animate-icon-wiggle shrink-0" />
              <h2 className="font-display font-bold text-base sm:text-lg text-[#0B0B0D] truncate">
                Your Merchandise Cart ({items.length})
              </h2>
            </div>
            <button
              onClick={onClose}
              aria-label="Close cart"
              className="w-10 h-10 flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-800 hover:bg-zinc-200/60 transition-colors group cursor-pointer shrink-0"
            >
              <X className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" />
            </button>
          </div>

          {/* Free Delivery Banner */}
          <div className="bg-emerald-50/70 px-5 py-3 border-b border-emerald-200/70 text-xs">
            <span className="text-emerald-800 font-semibold flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{FREE_DELIVERY_LABEL} · All prices inclusive of GST</span>
            </span>
          </div>

          {/* Items List */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
            {items.length === 0 ? (
              <div className="py-6 space-y-5">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-zinc-100 flex items-center justify-center mx-auto text-zinc-500">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <div className="font-display font-bold text-base text-[#0B1530]">Your cart is empty</div>
                  <p className="text-xs text-zinc-500 max-w-xs mx-auto leading-relaxed">
                    Start with a ready-to-print bestseller below — GST-inclusive pricing, free digital proof, and FREE Pan-India delivery.
                  </p>
                </div>

                {/* Ready-to-Print Bestsellers Discovery */}
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-zinc-500 px-0.5">
                    Popular Ready-to-Print Products
                  </div>
                  <div className="space-y-2">
                    {emptyCartBestsellers.map((entry) => (
                      <button
                        key={entry.product.id}
                        type="button"
                        onClick={() => {
                          if (onSelectProduct) {
                            onSelectProduct(entry.product);
                          } else {
                            onClose();
                          }
                        }}
                        className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-zinc-200/90 hover:border-[#FF7A00] bg-white hover:bg-orange-50/30 transition-all text-left cursor-pointer group"
                      >
                        <div className="w-12 h-12 rounded-lg border border-zinc-200 bg-zinc-50 overflow-hidden shrink-0 flex items-center justify-center">
                          <img
                            src={entry.thumbnailSrc}
                            alt={entry.displayTitle}
                            width={48}
                            height={48}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-contain p-0.5"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-display font-bold text-[#0B1530] group-hover:text-[#FF7A00] truncate transition-colors">
                            {entry.displayTitle}
                          </div>
                          <div className="text-[11px] text-zinc-500 font-mono tabular-nums mt-0.5 flex items-center gap-1.5">
                            <span className="font-bold text-[#0B1530]">
                              ₹{entry.startingPrice.toLocaleString('en-IN')}/{entry.unitLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>MOQ {entry.moqText}</span>
                            {entry.maxBulkDiscountPercent > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-emerald-700 font-semibold">
                                  Up to {entry.maxBulkDiscountPercent}% off
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#FF7A00] shrink-0 transition-colors" />
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (onExploreCatalog) {
                      onExploreCatalog();
                    } else {
                      onClose();
                    }
                  }}
                  className="w-full bg-[#0B1530] hover:bg-[#172852] text-white text-xs font-display font-semibold py-3 px-4 rounded-xl min-h-[44px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Explore All Custom Products</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              items.map((item) => {
                const displayTitle = getProductH1(item.product.id, item.product.name);
                const thumbnailSrc = getCartItemThumbnail(item);
                const bulkNudge = getCartItemNextTierNudge(item);
                const isVisitingCardItem =
                  item.product.productType === 'visiting-card' ||
                  item.product.id === 'prod-visiting-card-300gsm';

                return (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-[#E5E5EA] p-3.5 space-y-2.5 relative"
                >
                  <div className="flex items-start justify-between gap-3">
                    {/* Real Product Thumbnail */}
                    <div className="w-14 h-14 rounded-xl border border-zinc-200 bg-zinc-50 overflow-hidden shrink-0 flex items-center justify-center">
                      <img
                        src={thumbnailSrc}
                        alt={`${displayTitle} – ${item.color.name}`}
                        width={56}
                        height={56}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-contain p-0.5"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-mono text-zinc-400 uppercase truncate">
                        {item.product.category} · {item.printMethod}
                      </div>
                      <h4 className="font-display font-bold text-xs sm:text-sm text-[#0B1530] leading-snug line-clamp-2">
                        {displayTitle}
                      </h4>
                      <div className="text-[11px] text-zinc-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>Color: <strong className="text-zinc-700">{item.color.name}</strong></span>
                        {item.size && <span>· Size: <strong className="text-zinc-700">{item.size}</strong></span>}
                      </div>
                      {item.sizeDistribution && Object.keys(item.sizeDistribution).length > 0 && (
                        <div className="text-[11px] text-zinc-600 font-mono mt-1 bg-zinc-50 px-2 py-1 rounded border border-zinc-200/60">
                          <span className="font-semibold text-zinc-700">Sizes: </span>
                          {Object.entries(item.sizeDistribution)
                            .filter(([_, q]) => q > 0)
                            .map(([sz, q]) => `${sz}: ${q}`)
                            .join(', ')}
                        </div>
                      )}
                      {item.voiceNoteUrl && (
                        <div className="mt-2 bg-emerald-50/80 border border-emerald-200 rounded-lg p-2 space-y-1.5">
                          <div className="text-[10px] text-emerald-700 font-mono font-semibold flex items-center gap-1">
                            <span>Voice instructions attached</span>
                          </div>
                          <audio controls src={item.voiceNoteUrl} className="w-full h-8 rounded-md" />
                        </div>
                      )}
                      {(item.frontArtwork || item.backArtwork || item.artwork) && (
                        <div className="text-[10px] text-[#B85000] bg-[#FF7A00]/10 px-2 py-0.5 rounded-md inline-block mt-1 font-mono font-medium">
                          {item.frontArtwork && item.backArtwork ? (
                            <span>Front: {item.frontPlacement} · Back: {item.backPlacement}</span>
                          ) : item.frontArtwork ? (
                            <span>Front: {item.frontPlacement}</span>
                          ) : item.backArtwork ? (
                            <span>Back: {item.backPlacement}</span>
                          ) : (
                            <span>Custom Artwork: {item.printPlacement}</span>
                          )}
                          <span> ({item.printMethod})</span>
                        </div>
                      )}

                      {/* Visiting card front and back thumbnail badges */}
                      {item.visitingCardDesign && (
                        <div className="flex flex-wrap items-center gap-2 mt-2 pt-2 border-t border-zinc-100">
                          <div className="flex items-center gap-1.5">
                            <div className="w-12 h-7 rounded border border-zinc-300 bg-white shadow-2xs overflow-hidden flex items-center justify-center p-0.5">
                              {item.visitingCardDesign.frontDataUrl ? (
                                <img
                                  src={item.visitingCardDesign.frontDataUrl}
                                  alt="Front Card"
                                  width={48}
                                  height={28}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-full h-full object-contain"
                                />
                              ) : (
                                <span className="text-[8px] font-mono text-zinc-400">Blank</span>
                              )}
                            </div>
                            <span className="text-[9px] font-mono text-zinc-600 font-bold">Front</span>
                          </div>

                          <span className="text-zinc-300">·</span>

                          <div className="flex items-center gap-1.5">
                            <div className="w-12 h-7 rounded border border-zinc-300 bg-white shadow-2xs overflow-hidden flex items-center justify-center p-0.5">
                              {item.visitingCardDesign.backDataUrl ? (
                                <img
                                  src={item.visitingCardDesign.backDataUrl}
                                  alt="Back Card"
                                  width={48}
                                  height={28}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-full h-full object-contain"
                                />
                              ) : (
                                <span className="text-[8px] font-mono text-zinc-400">Blank</span>
                              )}
                            </div>
                            <span className="text-[9px] font-mono text-zinc-600 font-bold">Back</span>
                          </div>

                          <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-mono font-medium ml-auto">
                            300 GSM · 92×52mm
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`Remove ${displayTitle}`}
                      className="text-zinc-400 hover:text-red-600 transition-colors w-9 h-9 flex items-center justify-center rounded-lg hover:bg-red-50 -mr-1.5 -mt-1.5 shrink-0 cursor-pointer"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Quantity and Price */}
                  <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 border border-zinc-200 rounded-xl p-0.5 bg-zinc-50">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.id, isVisitingCardItem ? -100 : -1)}
                        aria-label={`Decrease quantity for ${displayTitle}`}
                        className="w-8 h-8 sm:w-7 sm:h-7 flex items-center justify-center hover:bg-zinc-200 rounded-lg text-zinc-700 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono font-bold px-2 text-zinc-900 tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.id, isVisitingCardItem ? 100 : 1)}
                        aria-label={`Increase quantity for ${displayTitle}`}
                        className="w-8 h-8 sm:w-7 sm:h-7 flex items-center justify-center hover:bg-zinc-200 rounded-lg text-zinc-700 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right">
                      <div className="text-[10px] text-zinc-500 font-mono tabular-nums">
                        ₹{item.unitPrice.toLocaleString('en-IN')} / {isVisitingCardItem ? 'card' : 'pc'} · Incl. {getProductGstRate(item.product.id, item.product.slug)}% GST
                      </div>
                      <div className="font-display font-bold text-sm text-[#0B1530] tabular-nums">
                        ₹{(item.totalPrice !== undefined ? item.totalPrice : item.unitPrice * item.quantity).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>

                  {/* 1-Tap Next Bulk Slab Savings Nudge */}
                  {bulkNudge && (
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(item.id, bulkNudge.deltaToAdd)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/90 text-emerald-900 text-[11px] transition-colors cursor-pointer min-h-[38px]"
                      aria-label={`Add ${bulkNudge.deltaToAdd} more of ${displayTitle} to unlock ₹${bulkNudge.newUnitPrice} per ${bulkNudge.unitLabel} and save ₹${bulkNudge.totalSavingsAtTarget}`}
                    >
                      <span className="inline-flex items-center gap-1.5 font-mono font-bold text-emerald-800 truncate">
                        <TrendingDown className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">{bulkNudge.actionLabel}</span>
                      </span>
                      <span className="font-mono font-bold text-emerald-700 shrink-0 tabular-nums">
                        {bulkNudge.savingsBadge}
                      </span>
                    </button>
                  )}
                </div>
                );
              })
            )}
          </div>

          {/* Footer & Checkout Trigger */}
          {items.length > 0 && (
            <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom,0px))] border-t border-[#E5E5EA] bg-[#FAF9FD] space-y-3">
              
              {/* Promo code input + Server-verified Public & Private Offer Chips */}
              <div className="space-y-2">
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Voucher (e.g. WELCOME10)"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    className="flex-1 border border-zinc-300 rounded-lg px-3 py-1.5 text-xs uppercase font-mono outline-none focus:border-[#FF7A00] bg-white"
                  />
                  {appliedCode ? (
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="bg-zinc-200 hover:bg-zinc-300 text-zinc-800 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={validatingCoupon}
                      className="bg-[#0B0B0D] hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      {validatingCoupon ? '...' : 'Apply'}
                    </button>
                  )}
                </form>

                {recoveryCoupon && recoveryCountdown && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-[#FF7A00]/45 text-[11px] text-[#071B35]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Clock className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                      <span className="truncate font-semibold">
                        5% OFF ({recoveryCoupon.code}) · {recoveryCountdown} left
                      </span>
                    </div>
                    {appliedCode !== 'SAVE5NOW' ? (
                      <button
                        type="button"
                        onClick={() => void applyCodeValue('SAVE5NOW')}
                        className="font-mono font-bold text-[#FF7A00] hover:underline shrink-0 cursor-pointer"
                      >
                        Apply 5% →
                      </button>
                    ) : (
                      <span className="font-mono font-bold text-emerald-700 shrink-0">ACTIVE</span>
                    )}
                  </div>
                )}

                {/* Customer-Specific Private Offers (only visible to this logged-in customer) */}
                {!appliedCode && privateOffers.length > 0 && (
                  <div className="space-y-1.5">
                    {privateOffers.slice(0, 2).map((offer) => (
                      <button
                        key={offer.id}
                        type="button"
                        onClick={() => void applyCodeValue(offer.code)}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-indigo-950 text-white border border-indigo-400/50 text-[11px] hover:border-[#FF7A00] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 font-medium truncate">
                          <Lock className="w-3 h-3 text-[#FF7A00] shrink-0" />
                          <span className="truncate">Exclusive for you: {offer.name}</span>
                        </span>
                        <span className="font-mono font-bold text-[#FFD700] shrink-0">
                          {offer.code} →
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Active Public Festival / Storefront Offers */}
                {!appliedCode && !recoveryCoupon && (
                  <div className="space-y-1.5">
                    {(publicOffers.length > 0 ? publicOffers.slice(0, 2) : []).map((offer) => (
                      <button
                        key={offer.id}
                        type="button"
                        onClick={() => void applyCodeValue(offer.code)}
                        className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#17171C] text-white border border-[#FF7A00]/45 text-[11px] hover:border-[#FF7A00] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 font-medium truncate">
                          {offer.isFestival ? (
                            <Sparkles className="w-3 h-3 text-[#FF7A00] shrink-0" />
                          ) : (
                            <Tag className="w-3 h-3 text-[#FF7A00] shrink-0" />
                          )}
                          <span className="truncate">{offer.name}</span>
                        </span>
                        <span className="font-mono font-bold text-[#FFD700] shrink-0">
                          {offer.code} →
                        </span>
                      </button>
                    ))}
                    {publicOffers.length === 0 && (
                      <button
                        type="button"
                        onClick={() => void applyCodeValue('WELCOME10')}
                        className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#17171C] text-white border border-[#FF7A00]/45 text-[11px] hover:border-[#FF7A00] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 font-medium">
                          <Tag className="w-3 h-3 text-[#FF7A00]" />
                          <span>New Customer? Tap for <strong>10% OFF</strong></span>
                        </span>
                        <span className="font-mono font-bold text-[#FFD700]">WELCOME10 →</span>
                      </button>
                    )}
                  </div>
                )}

                {couponMessage && (
                  <div className="text-[11px] text-emerald-700 font-medium">
                    {couponMessage}
                  </div>
                )}
                {couponError && (
                  <div className="text-[11px] text-rose-600 font-medium">
                    {couponError}
                  </div>
                )}
              </div>

              {/* Price Breakdown (GST-Inclusive, Zero Extra Delivery Charge) */}
              <div className="space-y-1.5 text-xs text-zinc-600">
                <div className="flex justify-between">
                  <span>Product Total (Incl. GST):</span>
                  <span className="font-mono text-zinc-800">₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-medium">
                    <span>
                      Discount ({appliedCode}
                      {serverValidation?.badgeText ? ` · ${serverValidation.badgeText}` : ''}):
                    </span>
                    <span className="font-mono">-₹{couponDiscount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Pan-India Delivery:</span>
                  <span className="font-mono text-emerald-600 font-semibold">
                    {FREE_DELIVERY_SHORT_LABEL}
                  </span>
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowTaxBreakdown((prev) => !prev)}
                    aria-expanded={showTaxBreakdown}
                    className="w-full flex items-center justify-between text-[11px] text-zinc-500 hover:text-[#0B0B0D] transition-colors cursor-pointer"
                  >
                    <span>
                      Includes GST: ₹{gstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (No extra GST added)
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-semibold text-[#FF7A00]">
                      {showTaxBreakdown ? 'Hide' : 'Breakup'}
                      {showTaxBreakdown ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </span>
                  </button>
                  {showTaxBreakdown && (
                    <div className="mt-1.5 p-2.5 rounded-lg bg-white border border-zinc-200 space-y-1 text-[11px]">
                      <div className="flex justify-between text-zinc-600">
                        <span>Taxable Value:</span>
                        <span className="font-mono text-zinc-800">₹{taxableSubtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      {localTaxBreakdown.slabSummary.map((slab) => (
                        <div key={slab.gstRate} className="flex justify-between text-zinc-600">
                          <span>Included GST ({slab.gstRate}% slab):</span>
                          <span className="font-mono text-zinc-800">₹{slab.gstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      ))}
                      <div className="flex justify-between text-zinc-500 pt-1 border-t border-zinc-100">
                        <span>Delivery Charges:</span>
                        <span className="font-mono text-emerald-700 font-semibold">₹0.00 (FREE)</span>
                      </div>
                    </div>
                  )}
                </div>
                <div className="pt-2 border-t border-zinc-200 flex justify-between font-display font-bold text-base text-[#0B0B0D]">
                  <span>Total Payable (Incl. GST):</span>
                  <span className="text-[#FF7A00]">₹{total.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {/* Delhivery Pincode Serviceability Line */}
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-zinc-200 text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Truck className={`w-3.5 h-3.5 shrink-0 ${savedDelivery?.serviceable ? 'text-emerald-600' : 'text-[#FF7A00]'}`} />
                  <span className="truncate text-zinc-700 font-medium">
                    {savedDelivery?.serviceable
                      ? `Delhivery · ${savedDelivery.city || savedDelivery.pincode} (${savedDelivery.estimatedDays || '2–4 days'})`
                      : 'Check Delhivery availability in your area'}
                  </span>
                </div>
                {onOpenDeliveryCheck && (
                  <button
                    type="button"
                    onClick={onOpenDeliveryCheck}
                    className="text-[#FF7A00] hover:underline font-semibold shrink-0 cursor-pointer"
                  >
                    {savedDelivery?.serviceable ? 'Change' : 'Check PIN'}
                  </button>
                )}
              </div>

              {/* Checkout + WhatsApp Proforma / PO Quote Backup Actions */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onProceedToCheckout}
                  className="w-full bg-[#FF7A00] hover:bg-[#e06c00] text-white font-display font-semibold py-3 px-4 rounded-xl shadow-lg shadow-[#FF7A00]/25 transition-all flex items-center justify-center gap-2 hover:-translate-y-0.5 active:translate-y-0 text-sm group cursor-pointer min-h-[46px]"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform duration-300" />
                </button>

                <a
                  href={cartWhatsAppQuoteHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Get WhatsApp Quote or Proforma Invoice for this cart"
                  className="w-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-semibold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 text-xs min-h-[42px]"
                >
                  <WhatsAppIcon variant="badge" className="w-4 h-4 shrink-0" />
                  <span>Get WhatsApp Quote / PO Invoice</span>
                </a>
              </div>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500 cursor-default">
                <ShieldCheck className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                <span>Includes free 1:1 digital proof approval before print</span>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
