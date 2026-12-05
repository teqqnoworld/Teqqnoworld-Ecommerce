import React, { useState, useEffect } from 'react';
import { 
  Truck, 
  Search, 
  CheckCircle2, 
  Clock, 
  Package, 
  MapPin, 
  ExternalLink, 
  Copy, 
  Check, 
  X, 
  AlertCircle,
  ShieldCheck,
  Download,
  PhoneCall,
  RefreshCw
} from 'lucide-react';
import { Order } from '../types';
import { trackPublicOrder, type PublicOrderTrackingResult } from '../services/supabaseService';
import { supabase } from '../lib/supabase';
import { WhatsAppIcon } from './WhatsAppIcon';
import { BUSINESS_CONFIG } from '../config/business';
import {
  buildTrackingSupportWhatsAppUrl,
  getTrackingEmptyStateMode,
} from '../utils/customerJourneyHelpers';

interface OrderTrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  initialOrderNumber?: string;
  onSelectProof?: (order: Order) => void;
  allowLocalFallback?: boolean;
}

export const OrderTrackingModal: React.FC<OrderTrackingModalProps> = ({
  isOpen,
  onClose,
  orders,
  initialOrderNumber = '',
  onSelectProof,
  allowLocalFallback = false,
}) => {
  const [searchQuery, setSearchQuery] = useState(initialOrderNumber);
  const [contactQuery, setContactQuery] = useState('');
  const [hasCustomerSession, setHasCustomerSession] = useState(false);
  const [copiedAwb, setCopiedAwb] = useState(false);
  const [liveTrackedOrder, setLiveTrackedOrder] = useState<PublicOrderTrackingResult | null>(null);
  const [isSearchingLive, setIsSearchingLive] = useState(false);
  const [trackingNotice, setTrackingNotice] = useState<string | null>(null);
  const [hasSubmittedLookup, setHasSubmittedLookup] = useState(Boolean(initialOrderNumber));

  // Detect signed-in customer session so logged-in customers can track their own orders directly
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setHasCustomerSession(Boolean(data?.session?.access_token));
      })
      .catch(() => {
        if (active) setHasCustomerSession(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Sync initial search query when modal opens; clear stale tracking state on close
  useEffect(() => {
    if (!isOpen) {
      setLiveTrackedOrder(null);
      setTrackingNotice(null);
      setHasSubmittedLookup(false);
      return;
    }
    if (initialOrderNumber) {
      setSearchQuery(initialOrderNumber);
      setTrackingNotice(null);
      setHasSubmittedLookup(true);
    }
  }, [isOpen, initialOrderNumber]);

  const executeLiveTrackingLookup = async (orderRefInput: string, contactInput: string) => {
    const cleanRef = orderRefInput.trim();
    const cleanContact = contactInput.trim();
    if (!cleanRef) {
      setLiveTrackedOrder(null);
      setTrackingNotice(null);
      setHasSubmittedLookup(false);
      return;
    }
    setHasSubmittedLookup(true);
    if (!hasCustomerSession && !cleanContact) {
      setLiveTrackedOrder(null);
      setTrackingNotice(
        'Enter your registered email or 10-digit phone number alongside the Order ID / AWB to verify and track this order.'
      );
      return;
    }

    setIsSearchingLive(true);
    setTrackingNotice(null);
    try {
      const res = await trackPublicOrder({
        orderRef: cleanRef,
        contact: cleanContact || undefined,
      });
      if (res.success && res.tracking) {
        setLiveTrackedOrder(res.tracking);
        setTrackingNotice(null);
      } else {
        setLiveTrackedOrder(null);
        setTrackingNotice(
          res.message ||
            'No matching order was found. Please check your Order ID / AWB and registered contact details.'
        );
      }
    } finally {
      setIsSearchingLive(false);
    }
  };

  // Auto-sync live status for authenticated customers viewing an order
  useEffect(() => {
    if (!isOpen || !hasCustomerSession) return;
    const query = searchQuery.trim();
    if (!query) {
      setLiveTrackedOrder(null);
      return;
    }
    let isMounted = true;
    setIsSearchingLive(true);
    trackPublicOrder({ orderRef: query })
      .then((res) => {
        if (!isMounted) return;
        if (res.success && res.tracking) {
          setLiveTrackedOrder(res.tracking);
          setTrackingNotice(null);
        } else {
          setLiveTrackedOrder(null);
        }
        setIsSearchingLive(false);
      })
      .catch(() => {
        if (isMounted) setIsSearchingLive(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, searchQuery, hasCustomerSession]);

  if (!isOpen) return null;

  // Guests must NEVER see cached localStorage orders without server verification via POST /api/orders/track.
  // Only authenticated customers (viewing their own scoped orders) or explicit Admin Hub inspection may use localMatch.
  const canUseLocalOrders = hasCustomerSession || allowLocalFallback;
  const scopedLocalOrders = canUseLocalOrders ? orders : [];
  const trimmedQuery = searchQuery.trim().toLowerCase();
  const localMatch = canUseLocalOrders
    ? trimmedQuery
      ? scopedLocalOrders.find(
          (o) =>
            o.orderNumber.toLowerCase() === trimmedQuery ||
            o.id.toLowerCase() === trimmedQuery ||
            (o.trackingNumber && o.trackingNumber.toLowerCase() === trimmedQuery)
        )
      : scopedLocalOrders[0]
    : undefined;

  // Helper to ensure legacy BlueDart mock strings are upgraded cleanly to Delhivery Express
  const normalizeCourier = (partner?: string | null) => {
    if (!partner || /bluedart|blue\s*dart/i.test(partner)) return 'Delhivery Express';
    return partner;
  };
  const normalizeTracking = (awb?: string | null) => {
    if (!awb) return undefined;
    if (awb === 'BD-AIR-8920194812') return 'DLV-EXP-8920194812';
    return awb;
  };

  // Derive consolidated active order (strictly sanitized — zero PII from public tracking response)
  const activeOrder: Order | null = localMatch
    ? {
        ...localMatch,
        courierPartner: normalizeCourier(liveTrackedOrder?.courierPartner || localMatch.courierPartner),
        trackingNumber: normalizeTracking(liveTrackedOrder?.trackingNumber || localMatch.trackingNumber),
        orderStatus:
          liveTrackedOrder?.status === 'dispatched'
            ? 'Dispatched'
            : liveTrackedOrder?.status === 'delivered'
              ? 'Delivered'
              : liveTrackedOrder?.status === 'in-production'
                ? 'Manufacturing'
                : localMatch.orderStatus,
        proofStatus:
          liveTrackedOrder?.status === 'approved' ||
          liveTrackedOrder?.status === 'in-production' ||
          liveTrackedOrder?.status === 'dispatched' ||
          liveTrackedOrder?.status === 'delivered'
            ? 'Approved by Client'
            : localMatch.proofStatus,
      }
    : liveTrackedOrder
      ? {
          id: liveTrackedOrder.orderId,
          orderNumber: liveTrackedOrder.orderNumber,
          createdAt: liveTrackedOrder.createdAt,
          items: [],
          subtotal: 0,
          gstRate: 0.18,
          gstAmount: 0,
          shippingFee: 0,
          total: 0,
          shippingAddress: {
            fullName: 'Verified Customer',
            email: '',
            phone: '',
            street: '',
            city: 'Pan India',
            state: 'India',
            pincode: '',
            isB2BInvoice: true,
          },
          proofStatus:
            liveTrackedOrder.status === 'approved' ||
            liveTrackedOrder.status === 'in-production' ||
            liveTrackedOrder.status === 'dispatched' ||
            liveTrackedOrder.status === 'delivered'
              ? 'Approved by Client'
              : 'Proof Ready - Needs Approval',
          orderStatus:
            liveTrackedOrder.status === 'dispatched'
              ? 'Dispatched'
              : liveTrackedOrder.status === 'delivered'
                ? 'Delivered'
                : liveTrackedOrder.status === 'in-production'
                  ? 'Manufacturing'
                  : 'Artwork Verification',
          estimatedDispatch: liveTrackedOrder.estimatedDispatch,
          trackingNumber: normalizeTracking(liveTrackedOrder.trackingNumber),
          courierPartner: normalizeCourier(liveTrackedOrder.courierPartner),
          paymentMode: 'Full Prepaid (100% Online)',
          paymentStatus: 'Paid in Full (Razorpay)',
        }
      : null;

  const handleCopyAwb = (awb: string) => {
    navigator.clipboard.writeText(awb);
    setCopiedAwb(true);
    setTimeout(() => setCopiedAwb(false), 2000);
  };

  // 6-Stage Timeline Configuration
  const stages = [
    {
      id: 1,
      title: 'Order Confirmed',
      desc: 'Payment mode verified via B2B gateway',
      timestamp: activeOrder ? new Date(activeOrder.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Logged',
      isCompleted: true,
      isCurrent: false,
    },
    {
      id: 2,
      title: 'Pre-Press Artwork & Pantone Proof',
      desc: activeOrder?.proofStatus === 'Approved by Client' ? 'Approved & signed-off by client' : 'Digital proof awaiting client approval',
      timestamp: activeOrder?.proofStatus === 'Approved by Client' ? 'Signed Off' : 'Active Checkpoint',
      isCompleted: activeOrder?.proofStatus === 'Approved by Client',
      isCurrent: activeOrder?.proofStatus !== 'Approved by Client',
    },
    {
      id: 3,
      title: 'Factory Direct Production',
      desc: 'DTF transfer printing & 12-needle Tajima embroidery line',
      timestamp: activeOrder?.orderStatus === 'Manufacturing' || activeOrder?.orderStatus === 'Dispatched' || activeOrder?.orderStatus === 'Delivered' ? 'In Progress' : 'Queued',
      isCompleted: activeOrder?.orderStatus === 'Dispatched' || activeOrder?.orderStatus === 'Delivered',
      isCurrent: activeOrder?.orderStatus === 'Manufacturing',
    },
    {
      id: 4,
      title: 'Quality Check & Packaging',
      desc: 'GSM tolerance audit, double-stitch test, individual polybag seal',
      timestamp: activeOrder?.orderStatus === 'Dispatched' || activeOrder?.orderStatus === 'Delivered' ? 'Passed QA' : 'Pending',
      isCompleted: activeOrder?.orderStatus === 'Dispatched' || activeOrder?.orderStatus === 'Delivered',
      isCurrent: activeOrder?.orderStatus === 'Quality Check',
    },
    {
      id: 5,
      title: `Dispatched via ${activeOrder?.courierPartner || 'Delhivery Express'}`,
      desc: `Waybill AWB: ${activeOrder?.trackingNumber || 'Awaiting Manifest'}`,
      timestamp: activeOrder?.orderStatus === 'Dispatched' || activeOrder?.orderStatus === 'Delivered' ? 'In Transit' : `Est. ${activeOrder?.estimatedDispatch}`,
      isCompleted: activeOrder?.orderStatus === 'Delivered',
      isCurrent: activeOrder?.orderStatus === 'Dispatched',
    },
    {
      id: 6,
      title: 'Out for Delivery & Delivered',
      desc: `Destination: ${activeOrder?.shippingAddress.city}, ${activeOrder?.shippingAddress.state}`,
      timestamp: activeOrder?.orderStatus === 'Delivered' ? 'Delivered' : 'Awaiting Hub Arrival',
      isCompleted: activeOrder?.orderStatus === 'Delivered',
      isCurrent: false,
    },
  ];

  const completedStagesCount = stages.filter((s) => s.isCompleted).length;
  const activeStageNumber = Math.max(
    1,
    stages.findIndex((s) => s.isCurrent || (!s.isCompleted && !s.isCurrent)) + 1
  );
  const progressPercent = Math.min(100, Math.max(18, Math.round((completedStagesCount / stages.length) * 100) + 12));

  const emptyStateMode = getTrackingEmptyStateMode({
    searchQuery,
    trackingNotice,
    isSearchingLive,
    hasSubmittedLookup,
  });
  const trackingSupportWhatsAppUrl = buildTrackingSupportWhatsAppUrl(searchQuery, contactQuery);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Track Order"
      className="fixed inset-0 z-50 bg-[#071B35]/70 backdrop-blur-sm flex items-start sm:items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl sm:rounded-3xl max-w-3xl w-full border border-slate-200/80 shadow-[0_28px_70px_-15px_rgba(7,27,53,0.4)] overflow-hidden my-3 sm:my-6 max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] flex flex-col animate-admin-scale-in"
      >
        {/* Top Brand Navy Header */}
        <div className="relative overflow-hidden bg-gradient-to-r from-[#071B35] via-[#0B2347] to-[#071B35] text-white px-4 sm:px-7 py-4 sm:py-6 shrink-0 border-b border-white/10">
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-300">
                <span className="text-[#FF9E44] font-semibold">Live Order &amp; Delhivery Tracker</span>
                <span aria-hidden="true">·</span>
                <span>{isSearchingLive ? 'Checking live status...' : 'Bachupally, Hyderabad Dispatch'}</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white mt-1.5 tracking-tight">
                Track Your Consignment &amp; Proof Status
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Check digital proof approval, production progress, and Delhivery air waybill updates.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tracking modal"
              className="text-slate-300 hover:text-white p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-7 space-y-6 overflow-y-auto flex-1 bg-[#F8FAFC]">
          {/* Verified Order Tracking Form (Dual-Factor for Guests, 1-Click for Signed-In Customers) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void executeLiveTrackingLookup(searchQuery, contactQuery);
            }}
            className="space-y-2.5 animate-admin-fade-up"
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Order ID (e.g. TQ-89201) or Delhivery AWB..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-[#FF7900] focus:ring-2 focus:ring-[#FF7900]/15 text-[#071B35] shadow-2xs transition-all min-h-[42px]"
                />
              </div>
              {!hasCustomerSession && (
                <div className="relative flex-1">
                  <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Registered Email or 10-Digit Phone..."
                    value={contactQuery}
                    onChange={(e) => setContactQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-[#FF7900] focus:ring-2 focus:ring-[#FF7900]/15 text-[#071B35] shadow-2xs transition-all min-h-[42px]"
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={isSearchingLive}
                className="px-4 py-2.5 rounded-xl bg-[#071B35] hover:bg-[#0B2347] disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap min-h-[42px] cursor-pointer transition-colors"
              >
                {isSearchingLive ? 'Verifying...' : 'Track Order'}
              </button>
              {scopedLocalOrders.length > 1 && (
                <select
                  value={activeOrder?.orderNumber || ''}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="px-3.5 py-2.5 text-xs font-mono font-semibold border border-slate-200 rounded-xl bg-white text-[#071B35] outline-none focus:border-[#FF7900] shadow-2xs min-h-[42px] cursor-pointer"
                >
                  {scopedLocalOrders.map((o) => (
                    <option key={o.id} value={o.orderNumber}>
                      {o.orderNumber}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {trackingNotice && !activeOrder && emptyStateMode !== 'not_found' && (
              <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl px-3.5 py-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{trackingNotice}</span>
              </div>
            )}
          </form>

          {activeOrder ? (
            <div className="space-y-5">
              {/* Order Overview Summary Banner with Delhivery Courier & Animated Route */}
              <div className="relative overflow-hidden p-5 rounded-2xl bg-gradient-to-br from-[#071B35] via-[#0B2347] to-[#0D274A] text-white shadow-lg border border-white/10 space-y-4 animate-admin-fade-up">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -bottom-12 w-52 h-52 rounded-full bg-[#FF7900]/15 blur-2xl animate-portal-glow"
                />
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono font-bold text-base text-[#FF7900] bg-[#FF7900]/15 border border-[#FF7900]/30 px-2.5 py-0.5 rounded-lg">
                        {activeOrder.orderNumber}
                      </span>
                      <span className="text-xs text-slate-300 font-medium">
                        {activeOrder.items.length > 0
                          ? activeOrder.items.reduce((sum, i) => sum + i.quantity, 0)
                          : liveTrackedOrder?.quantity || 1}{' '}
                        Total Units
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#FF7900] shrink-0" />
                      <span>
                        {localMatch ? (
                          <>
                            Deliver to: <strong className="text-white">{activeOrder.shippingAddress.fullName}</strong> ({activeOrder.shippingAddress.city}, {activeOrder.shippingAddress.pincode})
                          </>
                        ) : (
                          <>
                            Status verified via encrypted TeqqnoWorld tracking · Est. Dispatch:{' '}
                            <strong className="text-white">{activeOrder.estimatedDispatch}</strong>
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end gap-1.5">
                    <span className="text-[11px] font-medium text-slate-400">
                      Official Courier Partner
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-2 font-mono text-xs font-bold text-white bg-white/10 hover:bg-white/15 border border-white/15 px-3 py-1.5 rounded-xl transition-colors">
                        <Truck className="w-3.5 h-3.5 text-[#FF7900] animate-tracking-truck" />
                        <span>{activeOrder.courierPartner || 'Delhivery Express'}</span>
                      </span>
                      {activeOrder.trackingNumber && (
                        <button
                          type="button"
                          onClick={() => handleCopyAwb(activeOrder.trackingNumber!)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FF7900]/15 hover:bg-[#FF7900] text-[#FF9E44] hover:text-white border border-[#FF7900]/35 transition-all cursor-pointer text-[11px] font-mono font-semibold"
                          title="Copy Delhivery AWB Number"
                        >
                          <span>{activeOrder.trackingNumber}</span>
                          {copiedAwb ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Animated Live Delhivery Transit Progress Strip */}
                <div className="relative z-10 pt-3 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Package className="w-3 h-3 text-[#FF9E44]" />
                      Hyderabad Hub
                    </span>
                    <span className="text-[#FF9E44] font-semibold">
                      Stage {activeStageNumber}/6 · {activeOrder.orderStatus}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      {activeOrder.shippingAddress.city}
                      <MapPin className="w-3 h-3 text-emerald-400" />
                    </span>
                  </div>
                  <div className="relative h-2 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="relative h-full rounded-full bg-gradient-to-r from-[#FF7900] via-[#FF9E44] to-emerald-400 transition-all duration-700 ease-out overflow-hidden"
                      style={{ width: `${progressPercent}%` }}
                    >
                      <div className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-tracking-shimmer" />
                    </div>
                  </div>
                </div>
              </div>

              {/* 6-Stage Timeline Display */}
              <div className="p-5 sm:p-6 bg-white rounded-2xl border border-slate-200/90 shadow-xs space-y-6 animate-admin-fade-up" style={{ animationDelay: '70ms' }}>
                <div className="text-xs font-bold uppercase tracking-wider text-[#071B35] flex items-center justify-between pb-3 border-b border-slate-100">
                  <span>Production &amp; Delhivery Milestones</span>
                  <span className="text-[11px] font-mono font-bold text-[#FF7900] bg-orange-50 border border-orange-200/80 px-2.5 py-0.5 rounded-full">
                    Stage {activeStageNumber} of 6
                  </span>
                </div>

                <div className="relative pl-6 sm:pl-8 space-y-6 before:absolute before:left-3 sm:before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                  {stages.map((st, idx) => (
                    <div
                      key={st.id}
                      className="relative flex items-start gap-4 animate-admin-fade-up group"
                      style={{ animationDelay: `${idx * 55}ms` }}
                    >
                      {/* Step Icon Node */}
                      <div className={`absolute -left-6 sm:-left-8 w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 group-hover:scale-105 ${
                        st.isCompleted
                          ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                          : st.isCurrent
                          ? 'bg-[#FF7900] text-white ring-4 ring-[#FF7900]/20 shadow-md shadow-[#FF7900]/30'
                          : 'bg-white border-2 border-slate-300 text-slate-400'
                      }`}>
                        {st.isCurrent && (
                          <span className="absolute inset-0 rounded-full bg-[#FF7900] animate-tracking-ring pointer-events-none" />
                        )}
                        <span className="relative z-10">
                          {st.isCompleted ? <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : st.id}
                        </span>
                      </div>

                      {/* Step Content */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h4 className={`text-xs sm:text-sm font-bold transition-colors ${
                            st.isCompleted || st.isCurrent ? 'text-[#071B35]' : 'text-slate-400'
                          }`}>
                            {st.title}
                          </h4>
                          <span className={`text-[11px] font-mono ${st.isCurrent ? 'text-[#FF7900] font-semibold' : 'text-slate-500'}`}>
                            {st.timestamp}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{st.desc}</p>

                        {/* If Proofing stage is pending, provide quick proof approval button */}
                        {st.id === 2 && activeOrder.proofStatus === 'Proof Ready - Needs Approval' && onSelectProof && (
                          <div className="mt-2.5 p-3 rounded-xl bg-orange-50 border border-orange-200 flex flex-wrap items-center justify-between gap-3">
                            <div className="text-xs text-orange-950 font-medium">
                              Digital proof ready for sign-off. Production on hold until verified.
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectProof(activeOrder);
                                onClose();
                              }}
                              className="bg-[#071B35] hover:bg-[#0B2347] text-white text-xs font-semibold px-3.5 py-2 rounded-xl whitespace-nowrap cursor-pointer transition-colors"
                            >
                              Review &amp; Approve Proof
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Consignment Items Breakdown (only shown when itemized lines are loaded) */}
              {activeOrder.items.length > 0 && (
                <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#071B35]">
                    Package Contents ({activeOrder.items.length}{' '}
                    {activeOrder.items.length === 1 ? 'Line' : 'Lines'})
                  </div>
                  <div className="divide-y divide-slate-100">
                    {activeOrder.items.map((item, idx) => (
                      <div key={idx} className="py-2.5 flex items-center justify-between text-xs gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-semibold text-[#071B35] truncate">{item.product.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {item.color.name} {item.size ? `· Size ${item.size}` : ''} · Print: {item.printMethod}
                          </div>
                        </div>
                        <div className="font-mono font-bold text-[#071B35] bg-slate-100 px-2.5 py-1 rounded-lg shrink-0">
                          {item.quantity} units
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : emptyStateMode === 'searching' ? (
            <div className="py-12 px-5 bg-white rounded-2xl border border-slate-200 text-center space-y-2.5">
              <RefreshCw className="w-6 h-6 text-[#FF7900] animate-spin mx-auto" aria-hidden="true" />
              <div className="font-display font-bold text-sm text-[#071B35]">
                Looking up your order...
              </div>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Verifying your Order ID and live Delhivery dispatch milestone from our Bachupally facility.
              </p>
            </div>
          ) : emptyStateMode === 'not_found' ? (
            <div className="py-10 px-5 bg-white rounded-2xl border border-slate-200 text-center space-y-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-600">
                <AlertCircle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <div className="font-display font-bold text-sm text-[#071B35]">
                  No matching order found
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  Double-check your Order ID (e.g. <span className="font-mono text-slate-700">TQ-89201</span>) and registered mobile number or email, or ask our dispatch desk directly on WhatsApp.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <a
                  href={trackingSupportWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#1EBE5D] hover:bg-[#19a851] text-white text-xs font-semibold transition-colors"
                >
                  <WhatsAppIcon className="w-4 h-4 text-white" />
                  <span>Check Status on WhatsApp</span>
                </a>
                <a
                  href={BUSINESS_CONFIG.contact.telLink}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 text-[#071B35] text-xs font-semibold transition-colors"
                >
                  <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Call {BUSINESS_CONFIG.contact.phone}</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="py-10 px-5 bg-white rounded-2xl border border-slate-200 text-center space-y-3.5">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-[#071B35]">
                <Truck className="w-6 h-6 text-[#FF7900]" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <div className="font-display font-bold text-sm text-[#071B35]">
                  Enter your Order ID or Delhivery AWB above
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  Track digital proof sign-off, production status, and live Delhivery Express transit from our Bachupally, Hyderabad printing facility.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <a
                  href={trackingSupportWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-xl bg-[#1EBE5D] hover:bg-[#19a851] text-white text-xs font-semibold transition-colors"
                >
                  <WhatsAppIcon className="w-4 h-4 text-white" />
                  <span>Need Help? Message Dispatch Desk</span>
                </a>
                <a
                  href={BUSINESS_CONFIG.contact.telLink}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-[#071B35] text-xs font-semibold transition-colors"
                >
                  <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{BUSINESS_CONFIG.contact.phone}</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
