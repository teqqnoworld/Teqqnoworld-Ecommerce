import React from 'react';
import { LegalLayout, MerchantPlaceholderNotice } from './LegalLayout';
import { BUSINESS_DETAILS } from '../../data/legalData';
import { BUSINESS_CONFIG } from '../../config/business';
import { Percent, FileText, CheckCircle2, Calculator, ShieldCheck } from 'lucide-react';

interface LegalViewProps {
  onNavigate: (route: string) => void;
}

export const PricingTaxesView: React.FC<LegalViewProps> = ({ onNavigate }) => {
  const toc = [
    { id: 'pricing-structure', title: '1. Transparent Pricing Structure' },
    { id: 'volume-tier-slabs', title: '2. Volume-Tiered Bulk Pricing' },
    { id: 'gst-classification', title: '3. GST Classification & SAC Codes' },
    { id: 'b2b-itc-credit', title: '4. B2B Input Tax Credit (ITC) Claims' },
    { id: 'tax-breakdown-rules', title: '5. CGST, SGST & IGST Distribution' },
    { id: 'quotations-rfqs', title: '6. Enterprise Custom Quotations (RFQ)' },
    { id: 'tax-support', title: '7. Accounts & Invoicing Helpdesk' },
  ];

  return (
    <LegalLayout
      currentRoute="/pricing-and-taxes"
      title="Pricing, Taxes and GST Information"
      description="Clear guidance on GST-inclusive product prices (5% / 18% product-wise), volume tiered bulk discounts, FREE delivery on all orders, and B2B Tax Invoice documentation."
      lastUpdated="November 29, 2026"
      tableOfContents={toc}
      onNavigate={onNavigate}
    >
      <div className="space-y-8 text-slate-700">
        
        {/* Merchant Review Box */}
        <MerchantPlaceholderNotice
          title="GST & Tax Registration Details"
          items={[
            `Verified GSTIN: ${BUSINESS_CONFIG.gstSupplier.gstin} (Registration Type: ${BUSINESS_CONFIG.gstSupplier.registrationType})`,
            `Legal Name: ${BUSINESS_CONFIG.gstSupplier.legalName} | Trade Name: ${BUSINESS_CONFIG.gstSupplier.tradeName}`,
            `State of Registration: ${BUSINESS_CONFIG.gstSupplier.state} (State Code ${BUSINESS_CONFIG.gstSupplier.stateCode})`,
            `Business & Invoice Address: ${BUSINESS_CONFIG.gstSupplier.invoiceAddress}`,
            `GST Portal Address Amendment Status: Separate GST Portal core-field REG-06 amendment pending official approval.`,
          ]}
        />

        {/* 1. Pricing Structure */}
        <section id="pricing-structure">
          <h2 className="text-xl font-bold text-slate-900 border-b border-slate-100 pb-2 mb-3">
            1. Transparent GST-Inclusive Pricing Structure
          </h2>
          <p className="mb-3">
            TeqqnoWorld operates a transparent, factory-direct pricing model. Every product price displayed on our website is a <strong>final GST-inclusive price</strong> in Indian Rupees (INR), paired with <strong>FREE Delivery on All Orders</strong>:
          </p>
          <ul className="list-disc pl-5 space-y-2 mb-3 text-xs sm:text-sm">
            <li>
              <strong>GST-Inclusive Catalog Prices:</strong> All displayed catalog and volume-slab prices already include applicable product-wise GST (5% or 18% depending on product category). No extra GST is added on top of displayed product prices at checkout.
            </li>
            <li>
              <strong>All-Inclusive Customization &amp; Free Delivery:</strong> Standard catalog pricing includes primary logo branding and Pan-India delivery at ₹0.00 across all serviceable PIN codes.
            </li>
            <li>
              <strong>Itemized Checkout &amp; Invoice Tax Breakup:</strong> Before you authorize payment, your cart and checkout clearly show the reverse-calculated Taxable Value, Included GST (5% / 18% product-wise), Coupon Discounts (if applied), Pan-India Delivery (FREE — ₹0.00), and exact Total Payable.
            </li>
          </ul>
        </section>

        {/* 2. Volume Tiers */}
        <section id="volume-tier-slabs">
          <h2 className="text-xl font-bold text-slate-900 border-b border-slate-100 pb-2 mb-3">
            2. Volume-Tiered Bulk Pricing
          </h2>
          <p className="mb-3">
            We reward corporate batch orders with automatic factory volume discounts. Discounts are computed dynamically right on each product page and cart:
          </p>
          <div className="overflow-x-auto mb-3">
            <table className="w-full text-xs text-left border border-slate-200 rounded-xl overflow-hidden">
              <thead className="bg-slate-100 font-bold text-slate-900">
                <tr>
                  <th className="p-3">Order Quantity Slab</th>
                  <th className="p-3">Discount Range</th>
                  <th className="p-3">Ideal For</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                <tr>
                  <td className="p-3 font-semibold text-slate-900">Sample / Pilot (2 to 24 units)</td>
                  <td className="p-3">Base Wholesale Rate</td>
                  <td className="p-3">Initial sample evaluation & executive fitting</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-slate-900">Tier 1: Team Batch (25 to 49 units)</td>
                  <td className="p-3 text-[#FF7A00] font-bold">10% to 15% Volume Rebate</td>
                  <td className="p-3">Department hackathons, offsites & startup teams</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-slate-900">Tier 2: Division Scale (50 to 99 units)</td>
                  <td className="p-3 text-[#FF7A00] font-bold">18% to 25% Volume Rebate</td>
                  <td className="p-3">Quarterly onboarding kits & corporate gifting</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-slate-900">Tier 3: Enterprise Scale (100 to 499 units)</td>
                  <td className="p-3 text-[#FF7A00] font-bold">28% to 35% Factory Rebate</td>
                  <td className="p-3">Annual general meetings & tech conferences</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-slate-900">Tier 4: Enterprise Mass (500+ units)</td>
                  <td className="p-3 text-[#FF7A00] font-bold">Up to 40% Custom Quote</td>
                  <td className="p-3">Custom spun yarn, custom pantone dip dyes</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. GST Classification */}
        <section id="gst-classification">
          <h2 className="text-xl font-bold text-slate-900 border-b border-slate-100 pb-2 mb-3">
            3. Product-Wise GST Rates &amp; HSN/SAC Classification
          </h2>
          <p className="mb-3">
            GST is included in every displayed product price according to the product category:
          </p>
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2 mb-3">
            <p className="font-semibold text-slate-900">5% GST Included</p>
            <p className="text-slate-600">
              Custom Polo T-Shirts (Plain Cotton, Cotton Tipping, JOAB Mars COOLMAX, Fine Matty), 5 Feet Promotional Branding Umbrellas, and Cotton Flexi Caps.
            </p>
            <p className="font-semibold text-slate-900 pt-1">18% GST Included</p>
            <p className="text-slate-600">
              Promotional Ceramic Coffee Mugs, Portable Promo Tables, Promotional Canopy Kiosks, 3×6 ft Rollup Standees, and Premium 300 GSM Visiting Cards.
            </p>
            <p className="text-slate-500 pt-1">
              <strong>Tax Breakup Formula:</strong> Taxable Value = Price ÷ (1 + GST Rate / 100); Included GST = Price − Taxable Value. Individual HSN/SAC codes are printed per line item on finalized tax invoices upon CA verification.
            </p>
          </div>
        </section>

        {/* 4. B2B ITC Credit */}
        <section id="b2b-itc-credit">
          <h2 className="text-xl font-bold text-slate-900 border-b border-slate-100 pb-2 mb-3">
            4. B2B Input Tax Credit (ITC) Documentation
          </h2>
          <div className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-200 text-xs text-emerald-950 mb-3 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-emerald-900 text-sm">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Itemized GST Invoices for Corporate Procurement</span>
            </div>
            <p className="leading-relaxed">
              Every B2B order includes an itemized Tax Invoice showing your company name, billing address, optional 15-digit buyer GSTIN, and product-wise Taxable Value and Included GST breakup (5% / 18%) for accounting and eligible Input Tax Credit documentation.
            </p>
          </div>
          <p className="text-xs text-slate-600">
            <strong>Buyer Duty:</strong> Please verify that the 15-digit GSTIN submitted during checkout is active and exactly matches your entity’s legal registration name on the GST Common Portal.
          </p>
        </section>

        {/* 5. CGST/SGST vs IGST */}
        <section id="tax-breakdown-rules">
          <h2 className="text-xl font-bold text-slate-900 border-b border-slate-100 pb-2 mb-3">
            5. Intra-State vs. Inter-State Tax Distribution
          </h2>
          <p className="mb-2">Tax is itemized according to Place of Supply rules based on our Telangana (State Code 36) facility:</p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-slate-600 mb-3">
            <li>
              <strong>Intra-State Deliveries (Within Telangana — State Code 36):</strong> Included GST is split equally into <strong>CGST + SGST</strong> (2.5% + 2.5% for 5% items; 9% + 9% for 18% items).
            </li>
            <li>
              <strong>Inter-State Deliveries (All Other Indian States &amp; UTs):</strong> Included GST is itemized as <strong>IGST</strong> (5% or 18% per product line).
            </li>
          </ul>
        </section>

        {/* 6. RFQs */}
        <section id="quotations-rfqs">
          <h2 className="text-xl font-bold text-slate-900 border-b border-slate-100 pb-2 mb-3">
            6. Enterprise Custom Quotations (RFQ) & Price Validity
          </h2>
          <p className="mb-3">
            For specialized procurement requests involving custom PMS fabric weaving, custom mold tooling, or multi-location dispatches:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-slate-600 mb-3">
            <li>Our corporate sales desk issues an official written Request For Quotation (RFQ) proforma.</li>
            <li>Quoted prices remain valid for thirty (30) calendar days from issuance date.</li>
            <li>Payment terms, delivery milestones, and volume-tiered rate freezes are documented on the accepted purchase schedule.</li>
          </ul>
        </section>

        {/* 7. Support */}
        <section id="tax-support">
          <h2 className="text-xl font-bold text-slate-900 border-b border-slate-100 pb-2 mb-3">
            7. Accounts & Tax Invoicing Helpdesk
          </h2>
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-1.5">
            <p>
              <strong>Accounts & Billing Inquiries:</strong>{' '}
              <a href={BUSINESS_CONFIG.contact.secondaryMailtoLink} className="text-[#FF7A00] underline">{BUSINESS_CONFIG.contact.secondaryEmail}</a>
              {' / '}
              <a href={`mailto:${BUSINESS_DETAILS.supportEmail}`} className="text-[#FF7A00] underline">{BUSINESS_DETAILS.supportEmail}</a>
            </p>
            <p><strong>Tax Invoice Corrections:</strong> Provide Order Number and revised GSTIN within 7 days of invoice generation.</p>
            <p><strong>Desk Hours:</strong> {BUSINESS_DETAILS.supportHours}</p>
          </div>
        </section>

      </div>
    </LegalLayout>
  );
};
