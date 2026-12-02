import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Order, TaxInvoice, UserProfile, Product } from '../types';
import { CustomOrderRow } from '../lib/supabase';
import { BUSINESS_CONFIG } from '../config/business';
import {
  SUPPLIER_STATE_CODE,
  SUPPLIER_STATE_NAME,
  TAX_MODE_INCLUSIVE_V2,
  calculateInclusiveCartTaxBreakdown,
  getActiveStatutorySupplierDetails,
  getProductGstRate,
  getVerifiedHsnSacDisplay,
  getVerifiedSupplierGstin,
  isIntrastateSupply,
  parseTaxSnapshotNote,
  roundInr2,
  stripTaxSnapshotFromNotes,
} from '../data/taxConfig';

/**
 * Resilient jsPDF instance constructor that works across all bundler environments (Vite, Rollup, ESM, CJS).
 */
function createPdfDocument(options: { orientation?: 'portrait' | 'landscape'; unit?: string; format?: string } = { orientation: 'portrait', unit: 'mm', format: 'a4' }): any {
  let DocConstructor: any = jsPDF;
  if (typeof DocConstructor !== 'function') {
    DocConstructor = (jsPDF as any)?.jsPDF || (jsPDF as any)?.default;
  }
  if (typeof DocConstructor !== 'function' && typeof window !== 'undefined') {
    DocConstructor = (window as any)?.jspdf?.jsPDF || (window as any)?.jsPDF;
  }
  return new DocConstructor(options);
}

/**
 * Resilient autoTable caller that works whether autoTable is a direct function or plugin.
 */
function renderAutoTable(doc: any, options: any) {
  let tableFn: any = autoTable;
  if (typeof tableFn !== 'function') {
    tableFn = (autoTable as any)?.default || (autoTable as any)?.autoTable;
  }
  if (typeof tableFn === 'function') {
    tableFn(doc, options);
  } else if (typeof doc.autoTable === 'function') {
    doc.autoTable(options);
  } else {
    console.error('[PDF] autoTable function could not be resolved');
  }
}

/**
 * Resilient PDF download helper with fallback to Blob URL for iframe sandboxes.
 */
function downloadPdf(doc: any, fileName: string) {
  try {
    doc.save(fileName);
  } catch (err) {
    console.warn('[PDF] Standard doc.save failed, using direct Blob fallback download:', err);
    try {
      const blob = doc.output('blob');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 1500);
    } catch (fallbackErr) {
      console.error('[PDF] Fallback download failed:', fallbackErr);
    }
  }
}

// Format currency in Indian format (exact 2 decimals when fractional so Taxable + GST = Grand Total)
function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? roundInr2(amount) : 0;
  const formatted =
    safe % 1 !== 0
      ? safe.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : safe.toLocaleString('en-IN');
  return 'Rs. ' + formatted;
}

// Convert amount to words (Indian Numbering System)
function amountToWords(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded === 0) return 'Zero Rupees Only';

  const singleDigits = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertTwoDigits(n: number): string {
    if (n === 0) return '';
    if (n < 10) return singleDigits[n];
    if (n < 20) return teens[n - 10];
    return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + singleDigits[n % 10] : '');
  }

  function convertThreeDigits(n: number): string {
    const hundred = Math.floor(n / 100);
    const rest = n % 100;
    let str = '';
    if (hundred > 0) {
      str += singleDigits[hundred] + ' Hundred';
      if (rest > 0) str += ' and ';
    }
    if (rest > 0) {
      str += convertTwoDigits(rest);
    }
    return str;
  }

  let num = rounded;
  let result = '';

  const crores = Math.floor(num / 10000000);
  num %= 10000000;
  const lakhs = Math.floor(num / 100000);
  num %= 100000;
  const thousands = Math.floor(num / 1000);
  num %= 1000;
  const remaining = num;

  if (crores > 0) {
    result += convertThreeDigits(crores) + ' Crore ';
  }
  if (lakhs > 0) {
    result += convertThreeDigits(lakhs) + ' Lakh ';
  }
  if (thousands > 0) {
    result += convertThreeDigits(thousands) + ' Thousand ';
  }
  if (remaining > 0) {
    result += convertThreeDigits(remaining) + ' ';
  }

  return 'Rupees ' + result.trim() + ' Only';
}

/**
 * Draws the standard TeqqnoWorld Header & Company Details on the PDF.
 */
function drawInvoiceHeader(
  doc: any,
  invoiceNumber: string,
  dateStr: string,
  orderRef: string,
  options?: { isInclusiveV2?: boolean }
) {
  const isInclusiveV2 = options?.isInclusiveV2 ?? true;
  const statutorySupplier = getActiveStatutorySupplierDetails();
  const verifiedGstin = statutorySupplier.gstin ?? getVerifiedSupplierGstin();

  // Brand header bar (Orange accent)
  doc.setFillColor(255, 122, 0); // #FF7A00
  doc.rect(14, 12, 6, 20, 'F');

  // Brand Name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(11, 11, 13);
  doc.text('TEQQNOWORLD', 24, 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text('CUSTOM MERCHANDISE & INDUSTRIAL PRINTING SOLUTIONS', 24, 27);
  doc.text('B2B CORPORATE PRINTING FACILITY • ISO 9001:2015 COMPLIANT', 24, 31);

  // Top Right: Tax Invoice Badge
  doc.setFillColor(245, 245, 248);
  doc.setDrawColor(210, 210, 220);
  doc.roundedRect(128, 12, 68, 26, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 122, 0);
  doc.text('TAX INVOICE', 162, 18, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(80, 80, 80);
  doc.text('ORIGINAL FOR RECIPIENT', 162, 23, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(11, 11, 13);
  doc.text(`Invoice #: ${invoiceNumber}`, 162, 28, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`Date: ${dateStr}  |  Order: ${orderRef}`, 162, 33, { align: 'center' });

  // Thin separator rule
  doc.setDrawColor(220, 220, 230);
  doc.line(14, 40, 196, 40);

  // Two Column Entity Box: Supplier Details vs Bill To Details
  // Column 1: Supplier (TeqqnoWorld)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(11, 11, 13);
  doc.text('SUPPLIER / ISSUER DETAILS:', 14, 46);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(`${statutorySupplier.legalName} (Trade Name: ${statutorySupplier.tradeName})`, 14, 50.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  const addressLines: string[] = doc.splitTextToSize(statutorySupplier.invoiceAddressFull, 92);
  let metaY = 54.5;
  addressLines.forEach((line: string) => {
    doc.text(line, 14, metaY);
    metaY += 3.4;
  });
  metaY += 0.6;

  doc.text(
    verifiedGstin
      ? `GSTIN: ${verifiedGstin}  |  ${statutorySupplier.registrationType}  |  State: ${statutorySupplier.stateName} (${statutorySupplier.stateCode})`
      : `Supplier GSTIN: Pending Verification  |  State: ${SUPPLIER_STATE_NAME} (${SUPPLIER_STATE_CODE})`,
    14,
    metaY
  );
  doc.text(
    isInclusiveV2
      ? 'Pricing: Product-Wise GST Inclusive (5% / 18%)  |  Delivery: FREE'
      : 'Custom Printing & Corporate Branding Supply',
    14,
    metaY + 3.6
  );
  doc.text(
    `Contact: ${BUSINESS_CONFIG.contact.phonesDisplay}  |  Email: ${BUSINESS_CONFIG.contact.email}`,
    14,
    metaY + 7.2
  );
}

/**
 * Builds the jsPDF document for a Customer Order Tax Invoice (shared by browser download & automated tests).
 */
export function buildOrderTaxInvoicePdfDocument(order: Order): any {
  const doc = createPdfDocument({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

    const invoiceNumber = `TW-INV-${order.orderNumber}`;
    const dateStr = new Date(order.createdAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const isInclusive = order.taxMode === TAX_MODE_INCLUSIVE_V2 || Boolean(order.taxSnapshot);
    const isIntrastate =
      order.taxSnapshot != null
        ? order.taxSnapshot.is_intrastate
        : isIntrastateSupply(order.shippingAddress?.state, order.shippingAddress?.gstin);

    drawInvoiceHeader(doc, invoiceNumber, dateStr, order.orderNumber, { isInclusiveV2: isInclusive });

    // Column 2: Customer / Billed To
    const startX = 110;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(11, 11, 13);
    doc.text('BILLED & DELIVERED TO:', startX, 46);

    const clientName = order.shippingAddress.fullName || 'Valued Corporate Buyer';
    const company = order.shippingAddress.companyName ? `${order.shippingAddress.companyName}` : '';

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(company ? `${company}` : clientName, startX, 51);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(60, 60, 60);
    if (company && clientName) {
      doc.text(`Attn: ${clientName}`, startX, 55);
    }
    const street = order.shippingAddress.street || 'Registered Corporate Address';
    const cityStatePin = `${order.shippingAddress.city || 'Hyderabad'}, ${order.shippingAddress.state || 'Telangana'} - ${order.shippingAddress.pincode || '500081'}`;
    doc.text(street.length > 40 ? street.substring(0, 40) + '...' : street, startX, company && clientName ? 59 : 55);
    doc.text(cityStatePin, startX, company && clientName ? 63 : 59);

    const gstin = order.shippingAddress.gstin || 'B2C (Unregistered Buyer)';
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 122, 0);
    doc.text(`GSTIN: ${gstin}`, startX, company && clientName ? 67 : 63);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(60, 60, 60);
    doc.text(`Phone: ${order.shippingAddress.phone || 'On file'}  |  Email: ${order.shippingAddress.email}`, startX, company && clientName ? 71 : 67);

    const inclusiveSummary = isInclusive
      ? calculateInclusiveCartTaxBreakdown(
          order.items.map((item) => ({
            productId: item.product.id,
            productSlug: item.product.slug,
            productName: item.product.name,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            lineTotal: item.unitPrice * item.quantity,
          })),
          {
            discountAmount: order.discountAmount || order.taxSnapshot?.discount_amount || 0,
            isIntrastate,
          }
        )
      : null;

    // Line items table
    const tableBody = order.items.map((item, idx) => {
      const descLines = [
        item.product.name,
        [
          item.color?.name ? `Color: ${item.color.name}` : null,
          item.size ? `Size: ${item.size}` : null,
          item.printMethod ? `Method: ${item.printMethod}` : null,
          item.printPlacement ? `Placement: ${item.printPlacement}` : null,
        ].filter(Boolean).join(' • '),
      ].filter(Boolean);

      if (isInclusive && inclusiveSummary) {
        const line = inclusiveSummary.lines[idx];
        const hsnLabel =
          line?.hsnSacVerified && line?.hsnSacCode
            ? line.hsnSacCode
            : 'Pending CA';
        return [
          idx + 1,
          descLines.join('\n'),
          hsnLabel,
          item.quantity,
          formatINR(item.unitPrice),
          formatINR(line?.taxableValue ?? 0),
          `${line?.gstRate ?? getProductGstRate(item.product.id, item.product.slug)}%`,
          formatINR(line?.gstAmount ?? 0),
          formatINR(line?.netInclusiveTotal ?? item.unitPrice * item.quantity),
        ];
      }

      // Historic order line
      const lineTaxable = item.unitPrice * item.quantity;
      const legacyRate = order.gstRate || 0.18;
      const lineTax = roundInr2(lineTaxable * legacyRate);
      return [
        idx + 1,
        descLines.join('\n'),
        '9989',
        item.quantity,
        formatINR(item.unitPrice),
        formatINR(lineTaxable),
        `${Math.round(legacyRate * 100)}%`,
        formatINR(lineTax),
        formatINR(roundInr2(lineTaxable + lineTax)),
      ];
    });

    renderAutoTable(doc, {
      startY: 77,
      head: [
        ['#', 'Item Description & Custom Specs', 'HSN/SAC', 'Qty', isInclusive ? 'Incl. Rate' : 'Unit Rate', 'Taxable Val', 'GST', 'Tax Amt', 'Total Amount'],
      ],
      body: tableBody,
      theme: 'grid',
      headStyles: {
        fillColor: [14, 15, 20],
        textColor: [255, 255, 255],
        fontSize: 7.5,
        fontStyle: 'bold',
        halign: 'left',
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 58 },
        2: { cellWidth: 18, halign: 'center' },
        3: { cellWidth: 11, halign: 'center' },
        4: { cellWidth: 19, halign: 'right' },
        5: { cellWidth: 20, halign: 'right' },
        6: { cellWidth: 11, halign: 'center' },
        7: { cellWidth: 17, halign: 'right' },
        8: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
      },
      styles: {
        fontSize: 7.2,
        cellPadding: 2.8,
        textColor: [30, 30, 30],
      },
      margin: { left: 14, right: 14 },
    });

    // Final Y coordinate after table
    const finalY = doc.lastAutoTable?.finalY || 140;

    // Summary & Totals Box
    const totalsStartY = finalY + 5;

    // Amount in words box (Left)
    doc.setDrawColor(220, 220, 230);
    doc.setFillColor(250, 250, 253);
    doc.roundedRect(14, totalsStartY, 105, 34, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(11, 11, 13);
    doc.text('TOTAL AMOUNT IN WORDS:', 18, totalsStartY + 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(60, 60, 60);
    const words = amountToWords(order.total);
    doc.text(doc.splitTextToSize(words, 98), 18, totalsStartY + 12);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(30, 150, 60);
    doc.text(
      isInclusive
        ? 'GST Included in Displayed Prices · FREE Delivery on All Orders'
        : 'Official Computer-Generated Tax Invoice',
      18,
      totalsStartY + 29
    );

    // Totals Calculation (Right)
    const rightBoxX = 124;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);

    const resolvedTaxable =
      isInclusive && inclusiveSummary
        ? order.taxableSubtotal ?? order.taxSnapshot?.taxable_value ?? inclusiveSummary.taxableSubtotal
        : order.subtotal;
    const resolvedCgst =
      isInclusive && inclusiveSummary
        ? order.cgstAmount ?? order.taxSnapshot?.cgst_amount ?? inclusiveSummary.cgstAmount
        : isIntrastate
          ? roundInr2(order.gstAmount / 2)
          : 0;
    const resolvedSgst =
      isInclusive && inclusiveSummary
        ? order.sgstAmount ?? order.taxSnapshot?.sgst_amount ?? inclusiveSummary.sgstAmount
        : isIntrastate
          ? roundInr2(order.gstAmount - resolvedCgst)
          : 0;
    const resolvedIgst =
      isInclusive && inclusiveSummary
        ? order.igstAmount ?? order.taxSnapshot?.igst_amount ?? inclusiveSummary.igstAmount
        : isIntrastate
          ? 0
          : order.gstAmount;

    doc.text('Total Taxable Value:', rightBoxX, totalsStartY + 5);
    doc.text(formatINR(resolvedTaxable), 196, totalsStartY + 5, { align: 'right' });

    if (isIntrastate) {
      doc.text(isInclusive ? 'Included CGST (Telangana 36):' : 'Central GST (CGST):', rightBoxX, totalsStartY + 10);
      doc.text(formatINR(resolvedCgst), 196, totalsStartY + 10, { align: 'right' });

      doc.text(isInclusive ? 'Included SGST (Telangana 36):' : 'State GST (SGST):', rightBoxX, totalsStartY + 15);
      doc.text(formatINR(resolvedSgst), 196, totalsStartY + 15, { align: 'right' });
    } else {
      doc.text(isInclusive ? 'Included IGST (Interstate):' : 'Integrated GST (IGST):', rightBoxX, totalsStartY + 10);
      doc.text(formatINR(resolvedIgst), 196, totalsStartY + 10, { align: 'right' });
    }

    doc.text('Pan-India Delivery:', rightBoxX, totalsStartY + 20);
    doc.text(order.shippingFee === 0 ? 'FREE (Rs. 0.00)' : formatINR(order.shippingFee), 196, totalsStartY + 20, { align: 'right' });

    // Grand Total Bar
    doc.setFillColor(14, 15, 20);
    doc.rect(rightBoxX, totalsStartY + 25, 72, 8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text('GRAND TOTAL (INR):', rightBoxX + 3, totalsStartY + 30.5);
    doc.setTextColor(255, 122, 0);
    doc.text(formatINR(order.total), 193, totalsStartY + 30.5, { align: 'right' });

    // Terms & Declarations
    const termsY = totalsStartY + 40;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(11, 11, 13);
    doc.text('DECLARATION & TERMS:', 14, termsY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 100, 100);
    doc.text('1. We declare that this invoice shows the actual price of the goods and services described and that all particulars are true and correct.', 14, termsY + 4);
    doc.text(
      isInclusive
        ? '2. Product-wise GST (5% / 18%) is included in displayed product prices. HSN/SAC codes marked Pending CA are subject to final CA verification.'
        : '2. Official tax invoice issued for custom merchandise supply as per order record.',
      14,
      termsY + 8
    );
    doc.text('3. Custom merchandise manufactured against pre-approved digital artwork. No Return / Replacement Only for verified defects within 24 hrs.', 14, termsY + 12);
    doc.text(`4. Jurisdiction: Disputes subject to competent courts in ${BUSINESS_CONFIG.legal.jurisdictionCity}.`, 14, termsY + 16);

    // Digital Signature & Seal Box
    const signBoxX = 135;
    const signBoxY = termsY - 2;
    doc.setDrawColor(200, 200, 210);
    doc.roundedRect(signBoxX, signBoxY, 61, 28, 1.5, 1.5, 'D');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(11, 11, 13);
    doc.text('For TEQQNOWORLD', signBoxX + 30.5, signBoxY + 5, { align: 'center' });

    // Stylized Digital Seal Stamp
    doc.setDrawColor(255, 122, 0);
    doc.setFillColor(255, 245, 235);
    doc.roundedRect(signBoxX + 8, signBoxY + 8, 45, 12, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(255, 122, 0);
    doc.text('DIGITALLY GENERATED', signBoxX + 30.5, signBoxY + 13, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(80, 80, 80);
    doc.text('AUTHORISED B2B DISPATCH SIGNATORY', signBoxX + 30.5, signBoxY + 17, { align: 'center' });

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6);
    doc.setTextColor(120, 120, 120);
    doc.text('Computer Generated • No Physical Signature Required', signBoxX + 30.5, signBoxY + 24, { align: 'center' });

    return doc;
}

/**
 * 1. Generates and downloads a complete Tax Invoice PDF for an Order.
 */
export function generateOrderTaxInvoicePdf(order: Order): boolean {
  try {
    const doc = buildOrderTaxInvoicePdfDocument(order);
    downloadPdf(doc, `TeqqnoWorld_Tax_Invoice_${order.orderNumber}.pdf`);
    return true;
  } catch (error) {
    console.error('[PDF Generation Error]:', error);
    return false;
  }
}

/**
 * Builds the jsPDF document for a CustomerDashboard TaxInvoice record (shared by browser download & automated tests).
 */
export function buildTaxInvoicePdfDocument(invoice: TaxInvoice, userProfile?: UserProfile | null): any {
  const doc = createPdfDocument({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

    const isInclusive = invoice.taxMode === TAX_MODE_INCLUSIVE_V2;
    drawInvoiceHeader(doc, invoice.invoiceNumber, invoice.date, invoice.orderNumber, { isInclusiveV2: isInclusive });

    // Customer Info
    const startX = 110;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(11, 11, 13);
    doc.text('BILLED & DELIVERED TO:', startX, 46);

    const clientName = userProfile?.name || 'Valued Customer';
    const company = userProfile?.companyName || clientName;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(company, startX, 51);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(60, 60, 60);
    if (userProfile?.companyName && userProfile?.name) {
      doc.text(`Attn: ${clientName}`, startX, 55);
    }
    const savedAddr = userProfile?.savedAddresses?.[0];
    doc.text(savedAddr?.street || 'Registered Delivery Address', startX, 59);
    doc.text(
      savedAddr
        ? `${savedAddr.city}, ${savedAddr.state} - ${savedAddr.pincode}`
        : 'Hyderabad, Telangana - 500081',
      startX,
      63
    );

    const gstin = userProfile?.gstin || 'B2C / Unregistered';
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 122, 0);
    doc.text(`GSTIN: ${gstin}`, startX, 67);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(60, 60, 60);
    doc.text(`Email: ${userProfile?.email || 'On file'}  |  Phone: ${userProfile?.mobile || 'On file'}`, startX, 71);

    const totalTax = roundInr2(invoice.cgst + invoice.sgst + invoice.igst);
    const rateCol = invoice.gstRatesLabel || (isInclusive ? '5%/18%' : '18%');

    // Consolidated line item breakdown
    const tableBody = [
      [
        1,
        `Custom Corporate Merchandise Order (Ref #${invoice.orderNumber})\nSpecification: Custom printed order as per approved digital proof.`,
        isInclusive ? 'Pending CA' : '9989',
        invoice.itemsCount,
        formatINR(invoice.itemsCount > 0 ? invoice.totalAmount / invoice.itemsCount : invoice.totalAmount),
        formatINR(invoice.taxableValue),
        rateCol,
        formatINR(totalTax),
        formatINR(invoice.totalAmount),
      ],
    ];

    renderAutoTable(doc, {
      startY: 77,
      head: [
        ['#', 'Item Description & Custom Specs', 'HSN/SAC', 'Qty', 'Avg Rate', 'Taxable Val', 'GST', 'Tax Amt', 'Total Amount'],
      ],
      body: tableBody,
      theme: 'grid',
      headStyles: {
        fillColor: [14, 15, 20],
        textColor: [255, 255, 255],
        fontSize: 7.5,
        fontStyle: 'bold',
        halign: 'left',
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 58 },
        2: { cellWidth: 18, halign: 'center' },
        3: { cellWidth: 11, halign: 'center' },
        4: { cellWidth: 19, halign: 'right' },
        5: { cellWidth: 20, halign: 'right' },
        6: { cellWidth: 13, halign: 'center' },
        7: { cellWidth: 15, halign: 'right' },
        8: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
      },
      styles: {
        fontSize: 7.2,
        cellPadding: 2.8,
        textColor: [30, 30, 30],
      },
      margin: { left: 14, right: 14 },
    });

    const finalY = doc.lastAutoTable?.finalY || 120;
    const totalsStartY = finalY + 6;

    // Words Box
    doc.setDrawColor(220, 220, 230);
    doc.setFillColor(250, 250, 253);
    doc.roundedRect(14, totalsStartY, 105, 32, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(11, 11, 13);
    doc.text('TOTAL AMOUNT IN WORDS:', 18, totalsStartY + 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(60, 60, 60);
    const words = amountToWords(invoice.totalAmount);
    doc.text(doc.splitTextToSize(words, 98), 18, totalsStartY + 12);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(30, 150, 60);
    doc.text(
      isInclusive
        ? 'GST Included in Product Prices · FREE Delivery on All Orders'
        : 'Official Computer-Generated Tax Invoice',
      18,
      totalsStartY + 27
    );

    // Totals Box (Right)
    const rightBoxX = 124;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);

    doc.text('Total Taxable Value:', rightBoxX, totalsStartY + 5);
    doc.text(formatINR(invoice.taxableValue), 196, totalsStartY + 5, { align: 'right' });

    if (invoice.cgst > 0) {
      doc.text(isInclusive ? 'Included CGST (Telangana 36):' : 'Central GST (CGST):', rightBoxX, totalsStartY + 10);
      doc.text(formatINR(invoice.cgst), 196, totalsStartY + 10, { align: 'right' });

      doc.text(isInclusive ? 'Included SGST (Telangana 36):' : 'State GST (SGST):', rightBoxX, totalsStartY + 15);
      doc.text(formatINR(invoice.sgst), 196, totalsStartY + 15, { align: 'right' });
    } else {
      doc.text(isInclusive ? 'Included IGST (Interstate):' : 'Integrated GST (IGST):', rightBoxX, totalsStartY + 10);
      doc.text(formatINR(invoice.igst), 196, totalsStartY + 10, { align: 'right' });
    }

    const shipFee = invoice.shippingFee ?? 0;
    doc.text('Pan-India Delivery:', rightBoxX, totalsStartY + 20);
    doc.text(shipFee === 0 ? 'FREE (Rs. 0.00)' : formatINR(shipFee), 196, totalsStartY + 20, { align: 'right' });

    // Grand Total Bar
    doc.setFillColor(14, 15, 20);
    doc.rect(rightBoxX, totalsStartY + 24, 72, 8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text('GRAND TOTAL (INR):', rightBoxX + 3, totalsStartY + 29.5);
    doc.setTextColor(255, 122, 0);
    doc.text(formatINR(invoice.totalAmount), 193, totalsStartY + 29.5, { align: 'right' });

    // Terms
    const termsY = totalsStartY + 38;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(11, 11, 13);
    doc.text('DECLARATION & TERMS:', 14, termsY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 100, 100);
    doc.text(
      isInclusive
        ? '1. Product-wise GST (5% / 18%) is included in displayed prices. HSN/SAC codes pending CA verification where indicated.'
        : '1. Official tax invoice issued for custom merchandise supply as per order record.',
      14,
      termsY + 4
    );
    doc.text('2. Computer-generated tax invoice for accounting and records.', 14, termsY + 8);
    doc.text(`3. Jurisdiction: Courts of competent jurisdiction in ${BUSINESS_CONFIG.legal.jurisdictionCity}.`, 14, termsY + 12);

    // Signature Box
    const signBoxX = 135;
    const signBoxY = termsY - 2;
    doc.setDrawColor(200, 200, 210);
    doc.roundedRect(signBoxX, signBoxY, 61, 26, 1.5, 1.5, 'D');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(11, 11, 13);
    doc.text('For TEQQNOWORLD', signBoxX + 30.5, signBoxY + 5, { align: 'center' });

    doc.setDrawColor(255, 122, 0);
    doc.setFillColor(255, 245, 235);
    doc.roundedRect(signBoxX + 8, signBoxY + 8, 45, 10, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(255, 122, 0);
    doc.text('DIGITALLY GENERATED', signBoxX + 30.5, signBoxY + 12.5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(80, 80, 80);
    doc.text('AUTHORISED DISPATCH SIGNATORY', signBoxX + 30.5, signBoxY + 16, { align: 'center' });

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6);
    doc.setTextColor(120, 120, 120);
    doc.text('Computer Generated • No Physical Signature Required', signBoxX + 30.5, signBoxY + 22, { align: 'center' });

    return doc;
}

/**
 * 2. Generates and downloads a Tax Invoice PDF from a CustomerDashboard TaxInvoice item.
 */
export function generateTaxInvoicePdf(invoice: TaxInvoice, userProfile?: UserProfile | null): boolean {
  try {
    const doc = buildTaxInvoicePdfDocument(invoice, userProfile);
    downloadPdf(doc, invoice.pdfFileName || `TeqqnoWorld_Tax_Invoice_${invoice.invoiceNumber}.pdf`);
    return true;
  } catch (error) {
    console.error('[PDF Generation Error]:', error);
    return false;
  }
}

/**
 * Builds the jsPDF document for an Admin Hub order row (shared by browser download & automated tests).
 */
export function buildAdminOrderInvoicePdfDocument(order: CustomOrderRow, products?: Product[]): any {
  const doc = createPdfDocument({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

    const displayOrderNum = order.id.startsWith('TQ-') 
      ? order.id 
      : `TQ-${order.id.slice(0, 8).toUpperCase()}`;
    const invoiceNumber = `TW-INV-${displayOrderNum}`;

    const dateStr = order.created_at
      ? new Date(order.created_at).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : new Date().toLocaleDateString('en-IN');

    const taxSnapshot = parseTaxSnapshotNote(order.custom_notes);
    const isInclusive = Boolean(taxSnapshot);
    const cleanNotes = stripTaxSnapshotFromNotes(order.custom_notes);

    drawInvoiceHeader(doc, invoiceNumber, dateStr, displayOrderNum, { isInclusiveV2: isInclusive });

    // Customer / Bill To Box
    const startX = 110;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(11, 11, 13);
    doc.text('BILLED & DELIVERED TO:', startX, 46);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(order.company || order.customer_name || 'Buyer', startX, 51);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(60, 60, 60);
    if (order.company && order.customer_name) {
      doc.text(`Attn: ${order.customer_name}`, startX, 55);
    }
    doc.text(`Phone: ${order.phone || 'On Record'}`, startX, order.company && order.customer_name ? 59 : 55);
    doc.text(`Email: ${order.customer_email || 'On Record'}`, startX, order.company && order.customer_name ? 63 : 59);

    // Parse custom notes for GSTIN / Address if recorded
    let parsedGstin = 'B2C / Unregistered';
    let parsedAddress = 'Delivery Address on Record';
    if (cleanNotes) {
      const parts = cleanNotes.split('|');
      for (const p of parts) {
        if (p.includes('GSTIN:')) parsedGstin = p.replace('GSTIN:', '').trim();
        if (p.includes('Address:')) parsedAddress = p.replace('Address:', '').trim();
      }
    }

    doc.text(parsedAddress.length > 40 ? parsedAddress.substring(0, 40) + '...' : parsedAddress, startX, order.company && order.customer_name ? 67 : 63);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 122, 0);
    doc.text(`GSTIN: ${parsedGstin}`, startX, order.company && order.customer_name ? 71 : 67);

    // Resolve line items & totals — TAX_SNAPSHOT_V2 first, then stored DB columns (historic-safe), then legacy fallback
    const matchedProduct = products?.find(p => p.id === order.product_id);
    const productName = matchedProduct?.name || 'Custom Corporate Merchandise';
    const qty = order.quantity || 1;

    let tableBody: any[] = [];
    let totalTaxable = 0;
    let totalGst = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;
    let shippingFee = 0;
    let grandTotal = 0;
    let isIntrastate = isIntrastateSupply(parsedAddress, parsedGstin === 'B2C / Unregistered' ? undefined : parsedGstin);

    if (taxSnapshot) {
      isIntrastate = taxSnapshot.is_intrastate;
      totalTaxable = taxSnapshot.taxable_value;
      totalGst = taxSnapshot.gst_amount;
      totalCgst = taxSnapshot.cgst_amount;
      totalSgst = taxSnapshot.sgst_amount;
      totalIgst = taxSnapshot.igst_amount;
      shippingFee = taxSnapshot.shipping_fee;
      grandTotal = taxSnapshot.final_total;

      tableBody = taxSnapshot.lines.map((line, idx) => [
        idx + 1,
        `${line.product_name}${idx === 0 && cleanNotes ? `\nSpecs: ${cleanNotes.slice(0, 120)}` : ''}`,
        line.hsn_verified && line.hsn_sac ? line.hsn_sac : 'Pending CA',
        line.qty,
        formatINR(line.unit_price),
        formatINR(line.taxable_value),
        `${line.gst_rate}%`,
        formatINR(line.gst_amount),
        formatINR(line.net_total),
      ]);
    } else {
      // Historic order — read stored DB columns directly without reinterpreting
      const unitPrice =
        typeof order.unit_price_inr === 'number' && order.unit_price_inr > 0
          ? order.unit_price_inr
          : matchedProduct?.basePrice || 250;
      totalTaxable =
        typeof order.subtotal_inr === 'number' && order.subtotal_inr > 0
          ? order.subtotal_inr
          : typeof order.line_total_inr === 'number' && order.line_total_inr > 0
            ? order.line_total_inr
            : unitPrice * qty;
      totalGst =
        typeof order.gst_inr === 'number' && Number.isFinite(order.gst_inr)
          ? order.gst_inr
          : Math.round(totalTaxable * 0.18);
      shippingFee =
        typeof order.shipping_fee_inr === 'number' && Number.isFinite(order.shipping_fee_inr)
          ? order.shipping_fee_inr
          : 0;
      grandTotal =
        typeof order.final_total_inr === 'number' && order.final_total_inr > 0
          ? order.final_total_inr
          : roundInr2(totalTaxable + totalGst + shippingFee);
      if (isIntrastate) {
        totalCgst = roundInr2(totalGst / 2);
        totalSgst = roundInr2(totalGst - totalCgst);
      } else {
        totalIgst = totalGst;
      }
      const ratePct = totalTaxable > 0 && totalGst > 0 ? Math.round((totalGst / totalTaxable) * 100) : 18;
      tableBody = [
        [
          1,
          `${productName}\nSpecs: ${(cleanNotes || 'Custom order with digital proof.').slice(0, 140)}`,
          '9989',
          qty,
          formatINR(unitPrice),
          formatINR(totalTaxable),
          `${ratePct}%`,
          formatINR(totalGst),
          formatINR(roundInr2(totalTaxable + totalGst)),
        ],
      ];
    }

    renderAutoTable(doc, {
      startY: 77,
      head: [
        ['#', 'Item Description & Custom Specs', 'HSN/SAC', 'Qty', isInclusive ? 'Incl. Rate' : 'Unit Rate', 'Taxable Val', 'GST', 'Tax Amt', 'Total Amount'],
      ],
      body: tableBody,
      theme: 'grid',
      headStyles: {
        fillColor: [14, 15, 20],
        textColor: [255, 255, 255],
        fontSize: 7.5,
        fontStyle: 'bold',
        halign: 'left',
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 58 },
        2: { cellWidth: 18, halign: 'center' },
        3: { cellWidth: 11, halign: 'center' },
        4: { cellWidth: 19, halign: 'right' },
        5: { cellWidth: 20, halign: 'right' },
        6: { cellWidth: 11, halign: 'center' },
        7: { cellWidth: 17, halign: 'right' },
        8: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
      },
      styles: {
        fontSize: 7.2,
        cellPadding: 2.8,
        textColor: [30, 30, 30],
      },
      margin: { left: 14, right: 14 },
    });

    const finalY = doc.lastAutoTable?.finalY || 120;
    const totalsStartY = finalY + 6;

    // Words Box
    doc.setDrawColor(220, 220, 230);
    doc.setFillColor(250, 250, 253);
    doc.roundedRect(14, totalsStartY, 105, 32, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(11, 11, 13);
    doc.text('TOTAL AMOUNT IN WORDS:', 18, totalsStartY + 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(60, 60, 60);
    doc.text(doc.splitTextToSize(amountToWords(grandTotal), 98), 18, totalsStartY + 12);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(30, 150, 60);
    doc.text(
      isInclusive
        ? 'GST Included in Product Prices · FREE Delivery on All Orders'
        : 'Official Computer-Generated Tax Invoice',
      18,
      totalsStartY + 27
    );

    // Totals Box
    const rightBoxX = 124;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);

    doc.text('Total Taxable Value:', rightBoxX, totalsStartY + 5);
    doc.text(formatINR(totalTaxable), 196, totalsStartY + 5, { align: 'right' });

    if (isIntrastate) {
      doc.text(isInclusive ? 'Included CGST (Telangana 36):' : 'Central GST (CGST):', rightBoxX, totalsStartY + 10);
      doc.text(formatINR(totalCgst), 196, totalsStartY + 10, { align: 'right' });

      doc.text(isInclusive ? 'Included SGST (Telangana 36):' : 'State GST (SGST):', rightBoxX, totalsStartY + 15);
      doc.text(formatINR(totalSgst), 196, totalsStartY + 15, { align: 'right' });
    } else {
      doc.text(isInclusive ? 'Included IGST (Interstate):' : 'Integrated GST (IGST):', rightBoxX, totalsStartY + 10);
      doc.text(formatINR(totalIgst), 196, totalsStartY + 10, { align: 'right' });
    }

    doc.text('Pan-India Delivery:', rightBoxX, totalsStartY + 20);
    doc.text(shippingFee === 0 ? 'FREE (Rs. 0.00)' : formatINR(shippingFee), 196, totalsStartY + 20, { align: 'right' });

    // Grand Total Bar
    doc.setFillColor(14, 15, 20);
    doc.rect(rightBoxX, totalsStartY + 24, 72, 8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text('GRAND TOTAL (INR):', rightBoxX + 3, totalsStartY + 29.5);
    doc.setTextColor(255, 122, 0);
    doc.text(formatINR(grandTotal), 193, totalsStartY + 29.5, { align: 'right' });

    // Signature Box
    const termsY = totalsStartY + 37;
    const signBoxX = 135;
    const signBoxY = termsY;
    doc.setDrawColor(200, 200, 210);
    doc.roundedRect(signBoxX, signBoxY, 61, 26, 1.5, 1.5, 'D');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(11, 11, 13);
    doc.text('For TEQQNOWORLD', signBoxX + 30.5, signBoxY + 5, { align: 'center' });

    doc.setDrawColor(255, 122, 0);
    doc.setFillColor(255, 245, 235);
    doc.roundedRect(signBoxX + 8, signBoxY + 8, 45, 10, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(255, 122, 0);
    doc.text('DIGITALLY GENERATED', signBoxX + 30.5, signBoxY + 12.5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(80, 80, 80);
    doc.text('AUTHORISED DISPATCH SIGNATORY', signBoxX + 30.5, signBoxY + 16, { align: 'center' });

    return doc;
}

/**
 * 3. Generates and downloads an official Tax Invoice PDF for an Admin Hub order row.
 */
export function generateAdminOrderInvoicePdf(order: CustomOrderRow, products?: Product[]): boolean {
  try {
    const displayOrderNum = order.id.startsWith('TQ-')
      ? order.id
      : `TQ-${order.id.slice(0, 8).toUpperCase()}`;
    const doc = buildAdminOrderInvoicePdfDocument(order, products);
    downloadPdf(doc, `TeqqnoWorld_Tax_Invoice_${displayOrderNum}.pdf`);
    return true;
  } catch (error) {
    console.error('[Admin PDF Generation Error]:', error);
    return false;
  }
}

/**
 * 4. Generates and downloads an authentic, beautifully styled B2B Corporate Catalogue PDF.
 */
export function generateCorporateCataloguePdf(item: {
  id: string;
  title: string;
  category: string;
  pages: number;
  description: string;
  downloadFileName: string;
}): boolean {
  try {
    const doc = createPdfDocument({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    // Dark luxury cover header
    doc.setFillColor(14, 15, 20);
    doc.rect(0, 0, 210, 65, 'F');

    // Orange Accent Line
    doc.setFillColor(255, 122, 0);
    doc.rect(0, 64, 210, 2, 'F');

    // Cover Text
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(255, 122, 0);
    doc.text('TEQQNOWORLD ENTERPRISE B2B PROCUREMENT', 14, 18);

    doc.setFontSize(22);
    doc.setTextColor(255, 255, 255);
    doc.text(doc.splitTextToSize(item.title.toUpperCase(), 180), 14, 28);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(180, 180, 190);
    doc.text(`Category: ${item.category}  |  Official 2026 Procurement Guide  |  ${item.pages} Pages Comprehensive Spec`, 14, 52);
    doc.text(`Published By TeqqnoWorld Industrial Printing & Apparel Labs • Hyderabad, India`, 14, 57);

    // Body Overview
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(11, 11, 13);
    doc.text('EXECUTIVE PROCUREMENT SUMMARY', 14, 78);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    const descLines = doc.splitTextToSize(item.description, 182);
    doc.text(descLines, 14, 85);

    // Capabilities Matrix Table
    const specsTable = [
      ['Turnaround SLA', '24 to 48 Hours Express Dispatch from Hyderabad Central Facility'],
      ['Quality Tolerance', 'Zero-Variance Pantone PMS Color Matching & Pre-Press Sign-Off'],
      ['Branding Methods', '12-Needle Precision Tajima Embroidery, 8-Color DTF, UV Flatbed, Fiber Laser'],
      ['Volume Discount', 'Tiered Pricing Slabs with GST-Inclusive Pricing (5% / 18%) & FREE Delivery'],
      ['Pan-India Logistics', 'Priority Air Express via BlueDart Apex Air with Live Tracking Integration'],
      ['Artwork Proofing', 'Interactive 1:1 Scale Vector Proofs on Web with Real-Time Client Approval'],
    ];

    renderAutoTable(doc, {
      startY: 105,
      head: [['Core Manufacturing Benchmark', 'Factory Engineering Standard']],
      body: specsTable,
      theme: 'striped',
      headStyles: {
        fillColor: [255, 122, 0],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9,
      },
      styles: {
        fontSize: 8.5,
        cellPadding: 4,
        textColor: [40, 40, 40],
      },
      columnStyles: {
        0: { cellWidth: 60, fontStyle: 'bold' },
        1: { cellWidth: 122 },
      },
      margin: { left: 14, right: 14 },
    });

    const finalY = doc.lastAutoTable?.finalY || 165;

    // Contact & Ordering Instructions Box
    doc.setDrawColor(255, 122, 0);
    doc.setFillColor(254, 248, 240);
    doc.roundedRect(14, finalY + 10, 182, 45, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(11, 11, 13);
    doc.text('CORPORATE PROCUREMENT HOTLINE & SAMPLE REQUESTS', 20, finalY + 18);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(60, 60, 60);
    doc.text(`Official Website: ${BUSINESS_CONFIG.contact.websiteUrl} (Direct 2D Live Mockup Engine)`, 20, finalY + 25);
    doc.text(`B2B Procurement Helpline: ${BUSINESS_CONFIG.contact.phonesDisplay} (Connect directly with production desk)`, 20, finalY + 30);
    doc.text(`Procurement RFQ Email: ${BUSINESS_CONFIG.contact.email}`, 20, finalY + 35);
    doc.text(`Registered Facility: ${BUSINESS_CONFIG.address.full}`, 20, finalY + 40);

    // Footer
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(140, 140, 140);
    doc.text(`© ${new Date().getFullYear()} TeqqnoWorld. Custom Corporate Merchandising & Digital Printing Solutions. All Rights Reserved.`, 105, 285, { align: 'center' });

    downloadPdf(doc, item.downloadFileName || `TeqqnoWorld_${item.id}.pdf`);
    return true;
  } catch (error) {
    console.error('[Catalog PDF Generation Error]:', error);
    return false;
  }
}

/**
 * Generates and downloads an Admin Coupon & Offer Usage Analytics Report PDF.
 */
export function generateCouponAnalyticsReportPdf(params: {
  generatedAt: string;
  filterSummary: string;
  kpis: {
    totalCoupons: number;
    activeCoupons: number;
    scheduledCoupons: number;
    expiredCoupons: number;
    totalRedemptions: number;
    totalDiscountGivenInr: number;
    totalShippingSavedInr: number;
    ordersGeneratedCount: number;
    totalRevenueGeneratedInr: number;
  };
  coupons: Array<{
    code: string;
    name: string;
    campaignName?: string;
    offerType: string;
    discountValue: number;
    effectiveStatus?: string;
    status: string;
    usageCount: number;
    totalUsageLimit?: number | null;
    totalDiscountGiven: number;
    totalRevenueGenerated: number;
  }>;
  redemptions: Array<{
    couponCode: string;
    orderNumber?: string;
    orderId: string;
    customerName?: string;
    customerEmail?: string;
    discountInr: number;
    shippingSavedInr: number;
    finalTotalInr: number;
    redeemedAt: string;
  }>;
}): boolean {
  try {
    const doc = createPdfDocument({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    // Header Banner (TeqqnoWorld Dark Navy + Orange)
    doc.setFillColor(7, 27, 53);
    doc.rect(0, 0, 210, 32, 'F');
    doc.setFillColor(255, 122, 0);
    doc.rect(0, 32, 210, 2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(255, 255, 255);
    doc.text('TEQQNO', 14, 15);
    doc.setTextColor(255, 122, 0);
    doc.text('WORLD', 42, 15);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text('COUPON & OFFER PERFORMANCE REPORT', 196, 14, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(203, 213, 225);
    doc.text(`Generated: ${new Date(params.generatedAt).toLocaleString('en-IN')}`, 196, 20, { align: 'right' });
    doc.text(`Filters: ${params.filterSummary || 'All Time / All Campaigns'}`, 14, 24);

    // KPI Summary Strip
    const kpiBoxes = [
      { label: 'Total Coupons', val: String(params.kpis.totalCoupons) },
      { label: 'Active / Scheduled', val: `${params.kpis.activeCoupons} / ${params.kpis.scheduledCoupons}` },
      { label: 'Total Redemptions', val: String(params.kpis.totalRedemptions) },
      { label: 'Discount Given', val: `Rs. ${params.kpis.totalDiscountGivenInr.toLocaleString('en-IN')}` },
      { label: 'Orders Revenue', val: `Rs. ${params.kpis.totalRevenueGeneratedInr.toLocaleString('en-IN')}` },
    ];

    const boxW = 35;
    kpiBoxes.forEach((box, idx) => {
      const x = 14 + idx * 36.8;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(x, 40, boxW, 18, 1.5, 1.5, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(box.label.toUpperCase(), x + 3, 46);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(7, 27, 53);
      doc.text(box.val, x + 3, 54);
    });

    // Coupon Performance Table
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(7, 27, 53);
    doc.text('1. Coupon Portfolio Summary', 14, 67);

    renderAutoTable(doc, {
      startY: 70,
      head: [['Code', 'Campaign / Name', 'Offer', 'Status', 'Uses', 'Discount (INR)', 'Revenue (INR)']],
      body: params.coupons.slice(0, 40).map((c) => [
        c.code,
        `${c.name}${c.campaignName ? ` (${c.campaignName})` : ''}`,
        c.offerType === 'percentage'
          ? `${c.discountValue}%`
          : c.offerType === 'fixed'
          ? `Rs. ${c.discountValue}`
          : 'Free Ship',
        String(c.effectiveStatus || c.status).toUpperCase(),
        c.totalUsageLimit ? `${c.usageCount}/${c.totalUsageLimit}` : String(c.usageCount),
        `Rs. ${Math.round(c.totalDiscountGiven || 0).toLocaleString('en-IN')}`,
        `Rs. ${Math.round(c.totalRevenueGenerated || 0).toLocaleString('en-IN')}`,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [7, 27, 53], textColor: [255, 255, 255], fontSize: 7.5 },
      styles: { fontSize: 7.2, cellPadding: 2.5 },
      margin: { left: 14, right: 14 },
    });

    const nextY = Math.min(240, (doc.lastAutoTable?.finalY || 130) + 10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(7, 27, 53);
    doc.text('2. Recent Redemptions Ledger', 14, nextY);

    renderAutoTable(doc, {
      startY: nextY + 3,
      head: [['Date', 'Code', 'Order Ref', 'Customer', 'Discount', 'Order Total']],
      body:
        params.redemptions.length > 0
          ? params.redemptions.slice(0, 50).map((r) => [
              new Date(r.redeemedAt).toLocaleDateString('en-IN'),
              r.couponCode,
              r.orderNumber || r.orderId.slice(0, 12),
              r.customerName || r.customerEmail || 'Guest',
              `Rs. ${Math.round((r.discountInr || 0) + (r.shippingSavedInr || 0)).toLocaleString('en-IN')}`,
              `Rs. ${Math.round(r.finalTotalInr || 0).toLocaleString('en-IN')}`,
            ])
          : [['—', 'No redemptions recorded in selected filter window', '—', '—', '—', '—']],
      theme: 'striped',
      headStyles: { fillColor: [255, 122, 0], textColor: [255, 255, 255], fontSize: 7.5 },
      styles: { fontSize: 7.2, cellPadding: 2.5 },
      margin: { left: 14, right: 14 },
    });

    downloadPdf(doc, `TeqqnoWorld_Coupon_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
    return true;
  } catch (error) {
    console.error('[Coupon Report PDF Error]:', error);
    return false;
  }
}

