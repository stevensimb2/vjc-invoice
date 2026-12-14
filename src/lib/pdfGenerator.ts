import { jsPDF } from 'jspdf';
import autoTable, { type CellHookData, type RowInput, type Styles } from 'jspdf-autotable';
import type { DocumentData } from '../types/document';
import {
  buildPdfFileName,
  computeDocumentTotals,
  computeGrandTotal,
  computeItemSubtotal,
  formatIndonesianDate,
  formatRupiah,
  formatTaxLabel,
  formatTerbilang,
} from '../utils/formatters';

export interface PdfAssets {
  letterheadBase64: string;
  watermarkBase64: string;
  stampBase64: string;
  fontRegularBase64: string;
  fontBoldBase64: string;
  fontItalicBase64: string;
  fontBoldItalicBase64: string;
}

export interface GeneratedPdfResult {
  blob: Blob;
  bytes: Uint8Array;
  fileName: string;
}

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN_X = 25.4;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2; // 159.2 mm
const BOTTOM_LIMIT = PAGE_HEIGHT - 25.4; // 271.6 mm

const BORDER_BLUE: [number, number, number] = [96, 202, 243]; // #60CAF3
const BAND_BLUE: [number, number, number] = [202, 237, 251]; // #CAEDFB

let cachedAssetsPromise: Promise<PdfAssets> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function fetchAsBase64(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Gagal memuat aset PDF: ${url} (${res.status})`);
  }
  return arrayBufferToBase64(await res.arrayBuffer());
}

/** Loads and memoizes PNGs and Open Sans TTFs from /public in the browser. */
export async function loadBrowserPdfAssets(): Promise<PdfAssets> {
  if (!cachedAssetsPromise) {
    cachedAssetsPromise = Promise.all([
      fetchAsBase64('/assets/vjc-letterhead.png'),
      fetchAsBase64('/assets/vjc-watermark.png'),
      fetchAsBase64('/assets/vjc-stamp.png'),
      fetchAsBase64('/fonts/OpenSans-Regular.ttf'),
      fetchAsBase64('/fonts/OpenSans-Bold.ttf'),
      fetchAsBase64('/fonts/OpenSans-Italic.ttf'),
      fetchAsBase64('/fonts/OpenSans-BoldItalic.ttf'),
    ]).then(
      ([
        letterheadBase64,
        watermarkBase64,
        stampBase64,
        fontRegularBase64,
        fontBoldBase64,
        fontItalicBase64,
        fontBoldItalicBase64,
      ]) => ({
        letterheadBase64,
        watermarkBase64,
        stampBase64,
        fontRegularBase64,
        fontBoldBase64,
        fontItalicBase64,
        fontBoldItalicBase64,
      }),
    );
  }
  return cachedAssetsPromise;
}

function registerOpenSans(pdf: jsPDF, assets: PdfAssets): void {
  pdf.addFileToVFS('OpenSans-Regular.ttf', assets.fontRegularBase64);
  pdf.addFont('OpenSans-Regular.ttf', 'OpenSans', 'normal');

  pdf.addFileToVFS('OpenSans-Bold.ttf', assets.fontBoldBase64);
  pdf.addFont('OpenSans-Bold.ttf', 'OpenSans', 'bold');

  pdf.addFileToVFS('OpenSans-Italic.ttf', assets.fontItalicBase64);
  pdf.addFont('OpenSans-Italic.ttf', 'OpenSans', 'italic');

  pdf.addFileToVFS('OpenSans-BoldItalic.ttf', assets.fontBoldItalicBase64);
  pdf.addFont('OpenSans-BoldItalic.ttf', 'OpenSans', 'bolditalic');

  pdf.setFont('OpenSans', 'normal');
}

function drawPageBackdrop(pdf: jsPDF, assets: PdfAssets, includeWatermark: boolean): void {
  pdf.addImage(assets.letterheadBase64, 'PNG', 0, 0, PAGE_WIDTH, 42);
  if (includeWatermark) {
    pdf.addImage(assets.watermarkBase64, 'PNG', 36.6, 96, 136.8, 96);
  }
}

function drawWrappedLines(
  pdf: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineStepMm: number,
  align: 'left' | 'center' | 'right' = 'left',
): number {
  const lines = pdf.splitTextToSize(text, maxWidth) as string[];
  lines.forEach((line, idx) => {
    pdf.text(line, x, y + idx * lineStepMm, { align });
  });
  return y + Math.max(1, lines.length) * lineStepMm;
}

function renderGridTable2Accent4(
  pdf: JsPdfWithAutoTable,
  assets: PdfAssets,
  includeWatermark: boolean,
  startY: number,
  head: RowInput[],
  body: RowInput[],
  columnStyles: Record<number, Partial<Styles>>,
  summaryRowCount: number,
): number {
  const summaryStartIndex = summaryRowCount > 0 ? body.length - summaryRowCount : body.length;

  autoTable(pdf, {
    startY,
    margin: { left: MARGIN_X, right: MARGIN_X, top: 48, bottom: 25.4 },
    theme: 'plain',
    head,
    body,
    styles: {
      font: 'OpenSans',
      fontSize: 10,
      textColor: [0, 0, 0],
      lineWidth: 0,
      cellPadding: { top: 1.8, right: 2.2, bottom: 1.8, left: 2.2 },
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      font: 'OpenSans',
      fontStyle: 'bold',
      fontSize: 10,
      textColor: [0, 0, 0],
      fillColor: [255, 255, 255],
      halign: 'center',
      lineWidth: 0,
      cellPadding: { top: 2.0, right: 2.2, bottom: 2.4, left: 2.2 },
    },
    columnStyles,
    willDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawPageBackdrop(pdf, assets, includeWatermark);
      }
    },
    didParseCell: (data: CellHookData) => {
      if (data.section === 'body') {
        const isSummaryRow = data.row.index >= summaryStartIndex;
        if (!isSummaryRow && data.row.index % 2 === 0) {
          data.cell.styles.fillColor = BAND_BLUE;
        }
        if (data.column.index === 0 && !isSummaryRow) {
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
    didDrawCell: (data: CellHookData) => {
      const { x, y, width, height } = data.cell;
      pdf.setDrawColor(...BORDER_BLUE);

      if (data.section === 'head') {
        // Thick 1.5pt bottom border only, matching Grid Table 2 Accent 4 firstRow
        pdf.setLineWidth(0.53);
        pdf.line(x, y + height, x + width, y + height);
        return;
      }

      if (data.section === 'body') {
        pdf.setLineWidth(0.2);
        // Top & bottom borders across all body cells
        pdf.line(x, y, x + width, y);
        pdf.line(x, y + height, x + width, y + height);
        // Internal vertical dividers only (omit outer left on col 0 and outer right on last col)
        if (data.column.index > 0) {
          pdf.line(x, y, x, y + height);
        }
      }
    },
  });

  return pdf.lastAutoTable?.finalY ?? startY + 20;
}

function formatItemDescription(description: string): string {
  return description.trim() ? description.replace(/\r\n?/g, '\n') : '-';
}

function drawPenawaran(pdf: JsPdfWithAutoTable, doc: DocumentData, assets: PdfAssets): void {
  pdf.setTextColor(0, 0, 0);
  pdf.setFont('OpenSans', 'bold');
  pdf.setFontSize(18);
  pdf.text('Penawaran', MARGIN_X, 54);

  pdf.setFont('OpenSans', 'normal');
  pdf.setFontSize(11);
  pdf.text(`${doc.city || 'Bogor'}, ${formatIndonesianDate(doc.date, true)}`, PAGE_WIDTH - MARGIN_X, 63, {
    align: 'right',
  });

  let metaY = 75;
  pdf.text('Customer', MARGIN_X, metaY);
  const afterCustomerY = drawWrappedLines(pdf, doc.customerName || '-', 56, metaY, CONTENT_WIDTH - 30.6, 5.2);
  metaY = Math.max(metaY + 6, afterCustomerY + 0.8);

  pdf.text('No. Hal', MARGIN_X, metaY);
  pdf.text(doc.documentNumber || '-', 56, metaY);
  metaY += 6;

  pdf.text('Perihal', MARGIN_X, metaY);
  pdf.text(doc.subject || 'Penawaran Harga', 56, metaY);
  metaY += 9;

  pdf.text('Dengan Hormat,', MARGIN_X, metaY);
  metaY += 6;

  const afterIntroY = drawWrappedLines(pdf, doc.introText, MARGIN_X, metaY, CONTENT_WIDTH, 5.0);
  const tableStartY = afterIntroY + 4;

  const grandTotal = computeGrandTotal(doc.items);
  const bodyRows: RowInput[] = doc.items.map((item, idx) => [
    String(idx + 1),
    formatItemDescription(item.description),
    item.unitPrice != null ? formatRupiah(item.unitPrice) : '-',
    String(item.qty ?? 0),
    formatRupiah(computeItemSubtotal(item)),
  ]);

  bodyRows.push([
    {
      content: 'Grand Total',
      colSpan: 4,
      styles: { halign: 'center', fontStyle: 'bold' },
    },
    {
      content: formatRupiah(grandTotal),
      styles: { halign: 'center', fontStyle: 'bold' },
    },
  ]);

  const lastY = renderGridTable2Accent4(
    pdf,
    assets,
    doc.includeWatermark,
    tableStartY,
    [['No.', 'Description', 'Unit Price', 'Qty', 'Subtotal']],
    bodyRows,
    {
      0: { cellWidth: 11.2, halign: 'center' },
      1: { cellWidth: 71.0, halign: 'left' },
      2: { cellWidth: 32.5, halign: 'center' },
      3: { cellWidth: 12.0, halign: 'center' },
      4: { cellWidth: 32.5, halign: 'center' },
    },
    1,
  );

  let yBase = lastY + 8;
  if (lastY > 205) {
    pdf.addPage();
    drawPageBackdrop(pdf, assets, doc.includeWatermark);
    yBase = 52;
  }

  // Left block: italic notes + gray 8pt terms/payment/closing
  let leftY = yBase;
  pdf.setTextColor(0, 0, 0);
  pdf.setFont('OpenSans', 'italic');
  pdf.setFontSize(10);
  if (doc.penawaranNote1.trim()) {
    leftY = drawWrappedLines(pdf, doc.penawaranNote1.trim(), MARGIN_X, leftY, 94, 4.5);
  }
  if (doc.penawaranNote2.trim()) {
    leftY = drawWrappedLines(pdf, doc.penawaranNote2.trim(), MARGIN_X, leftY, 94, 4.5);
  }

  leftY += 4.5;
  pdf.setTextColor(127, 127, 127);
  pdf.setFont('OpenSans', 'normal');
  pdf.setFontSize(8);

  if (doc.footerTerms.trim()) {
    leftY = drawWrappedLines(pdf, doc.footerTerms.trim(), MARGIN_X, leftY, 94, 3.6);
  }
  if (doc.footerPayment.trim()) {
    leftY = drawWrappedLines(pdf, doc.footerPayment.trim(), MARGIN_X, leftY, 94, 3.6);
  }
  if (doc.footerValidity.trim()) {
    leftY = drawWrappedLines(pdf, doc.footerValidity.trim(), MARGIN_X, leftY, 94, 3.6);
  }
  if (doc.footerClosing.trim()) {
    leftY += 3.5;
    pdf.setFont('OpenSans', 'bold');
    drawWrappedLines(pdf, doc.footerClosing.trim(), MARGIN_X, leftY, 94, 3.6);
  }

  // Right block: Hormat Kami + optional VJC stamp + signer name
  pdf.setTextColor(0, 0, 0);
  pdf.setFont('OpenSans', 'normal');
  pdf.setFontSize(11);
  pdf.text('Hormat Kami', 158, yBase, { align: 'center' });

  if (doc.includeStamp) {
    pdf.addImage(assets.stampBase64, 'PNG', 158 - 53.4 / 2, yBase + 2, 53.4, 35.3);
  }

  pdf.text(doc.signerName || 'Vens Jaya Computindo', 158, yBase + 38, { align: 'center' });
}

function drawInvoice(pdf: JsPdfWithAutoTable, doc: DocumentData, assets: PdfAssets): void {
  pdf.setTextColor(0, 0, 0);
  pdf.setFont('OpenSans', 'bold');
  pdf.setFontSize(18);
  pdf.text('Invoice', MARGIN_X, 54);

  pdf.setFont('OpenSans', 'normal');
  pdf.setFontSize(11);
  pdf.text(`${doc.city || 'Bogor'}, ${formatIndonesianDate(doc.date, true)}`, PAGE_WIDTH - MARGIN_X, 63, {
    align: 'right',
  });

  let metaY = 77;
  pdf.text('Customer', MARGIN_X, metaY);
  const afterCustomerY = drawWrappedLines(pdf, doc.customerName || '-', 56, metaY, CONTENT_WIDTH - 30.6, 5.2);
  metaY = Math.max(metaY + 6, afterCustomerY + 0.8);

  pdf.text('No. Invoice', MARGIN_X, metaY);
  pdf.text(doc.documentNumber || '-', 56, metaY);
  const tableStartY = Math.max(98, metaY + 8);

  const totals = computeDocumentTotals(doc);
  const bodyRows: RowInput[] = doc.items.map((item, idx) => [
    String(idx + 1),
    formatItemDescription(item.description),
    item.unitPrice != null ? formatRupiah(item.unitPrice) : '',
    String(item.qty ?? 0),
    formatRupiah(computeItemSubtotal(item)),
  ]);

  if (totals.includeTax) {
    bodyRows.push([
      {
        content: formatTaxLabel(totals.taxRate),
        colSpan: 4,
        styles: { halign: 'center', fontStyle: 'bold' },
      },
      {
        content: formatRupiah(totals.taxAmount),
        styles: { halign: 'center', fontStyle: 'bold' },
      },
    ]);
  }

  bodyRows.push([
    {
      content: 'Grand Total',
      colSpan: 4,
      styles: { halign: 'center', fontStyle: 'bold' },
    },
    {
      content: formatRupiah(totals.grandTotal),
      styles: { halign: 'center', fontStyle: 'bold' },
    },
  ]);

  const lastY = renderGridTable2Accent4(
    pdf,
    assets,
    doc.includeWatermark,
    tableStartY,
    [['No.', 'Description', 'Unit Price', 'Qty', 'Subtotal']],
    bodyRows,
    {
      0: { cellWidth: 11.2, halign: 'center' },
      1: { cellWidth: 71.0, halign: 'left' },
      2: { cellWidth: 32.5, halign: 'center' },
      3: { cellWidth: 12.0, halign: 'center' },
      4: { cellWidth: 32.5, halign: 'center' },
    },
    totals.includeTax ? 2 : 1,
  );

  // Terbilang right-aligned directly below table
  const terbilangText = doc.terbilangOverride.trim() || formatTerbilang(totals.grandTotal);
  pdf.setFont('OpenSans', 'italic');
  pdf.setFontSize(10);
  pdf.setTextColor(0, 0, 0);
  const terbilangBottomY = drawWrappedLines(
    pdf,
    terbilangText,
    PAGE_WIDTH - MARGIN_X,
    lastY + 6,
    CONTENT_WIDTH,
    4.5,
    'right',
  );

  let sigY = terbilangBottomY + 12;
  if (sigY + 58 > BOTTOM_LIMIT) {
    pdf.addPage();
    drawPageBackdrop(pdf, assets, doc.includeWatermark);
    sigY = 54;
  }

  // Signature block: Hormat Kami (left) & Penerima (right)
  pdf.setFont('OpenSans', 'normal');
  pdf.setFontSize(10);
  pdf.text('Hormat Kami,', 52, sigY, { align: 'center' });
  pdf.text('Penerima', 158, sigY, { align: 'center' });

  if (doc.includeStamp) {
    pdf.addImage(assets.stampBase64, 'PNG', 52 - 53.4 / 2, sigY + 1.5, 53.4, 35.3);
  }

  pdf.setFontSize(11);
  pdf.text(doc.signerName || 'Vens Jaya Computindo', 52, sigY + 34, { align: 'center' });
  if (doc.signerPhone.trim()) {
    pdf.setFontSize(10.5);
    pdf.text(doc.signerPhone.trim(), 52, sigY + 39.2, { align: 'center' });
  }

  pdf.setFontSize(11);
  const receiverLabel = doc.receiverName.trim()
    ? `(${doc.receiverName.trim()})`
    : '(________________________)';
  pdf.text(receiverLabel, 158, sigY + 34, { align: 'center' });

  // Bottom-left footer notes
  let footerY = sigY + 49;
  pdf.setFontSize(8.5);
  pdf.setTextColor(51, 51, 51);
  pdf.setFont('OpenSans', 'normal');
  if (doc.footerTerms.trim()) {
    footerY = drawWrappedLines(pdf, doc.footerTerms.trim(), MARGIN_X, footerY, 110, 3.9);
  }

  const paymentLine = [doc.footerPayment.trim(), doc.footerValidity.trim()].filter(Boolean).join(' ');
  if (paymentLine) {
    pdf.setTextColor(68, 68, 68);
    footerY = drawWrappedLines(pdf, paymentLine, MARGIN_X, footerY, 110, 3.9);
  }

  if (doc.footerClosing.trim()) {
    pdf.setTextColor(51, 51, 51);
    pdf.setFont('OpenSans', 'bold');
    drawWrappedLines(pdf, doc.footerClosing.trim(), MARGIN_X, footerY + 0.6, 110, 3.9);
  }
  pdf.setTextColor(0, 0, 0);
}

function drawSuratJalan(pdf: JsPdfWithAutoTable, doc: DocumentData, assets: PdfAssets): void {
  pdf.setTextColor(0, 0, 0);
  pdf.setFont('OpenSans', 'bold');
  pdf.setFontSize(16);
  pdf.text('Surat Jalan', MARGIN_X, 56);

  pdf.setFont('OpenSans', 'normal');
  pdf.setFontSize(10.5);
  pdf.text(`${doc.city || 'Bogor'}, ${formatIndonesianDate(doc.date, false)}`, PAGE_WIDTH - MARGIN_X, 56, {
    align: 'right',
  });

  let metaY = 66;
  pdf.text('Customer', MARGIN_X, metaY);
  const afterCustomerY = drawWrappedLines(pdf, doc.customerName || '-', 54, metaY, CONTENT_WIDTH - 28.6, 5.0);
  metaY = Math.max(metaY + 6, afterCustomerY + 0.8);

  pdf.text('No. Surat', MARGIN_X, metaY);
  pdf.text(doc.documentNumber || '-', 54, metaY);
  const tableStartY = Math.max(82, metaY + 6);

  const bodyRows: RowInput[] = doc.items.map((item, idx) => [
    String(idx + 1),
    formatItemDescription(item.description),
    String(item.qty ?? 0),
    item.notes || '',
  ]);

  const lastY = renderGridTable2Accent4(
    pdf,
    assets,
    doc.includeWatermark,
    tableStartY,
    [['No.', 'Description', 'Qty', 'Keterangan']],
    bodyRows,
    {
      0: { cellWidth: 11.7, halign: 'center' },
      1: { cellWidth: 86.8, halign: 'left' },
      2: { cellWidth: 12.7, halign: 'center' },
      3: { cellWidth: 48.0, halign: 'left' },
    },
    0,
  );

  let sigY = lastY + 16;
  if (sigY + 42 > BOTTOM_LIMIT) {
    pdf.addPage();
    drawPageBackdrop(pdf, assets, doc.includeWatermark);
    sigY = 54;
  }

  pdf.setTextColor(0, 0, 0);
  pdf.setFont('OpenSans', 'normal');
  pdf.setFontSize(10.5);
  pdf.text('Hormat Kami,', 52, sigY, { align: 'center' });
  pdf.text('Penerima', 158, sigY, { align: 'center' });

  if (doc.includeStamp) {
    pdf.addImage(assets.stampBase64, 'PNG', 52 - 53.4 / 2, sigY + 1, 53.4, 35.3);
  }

  pdf.text(doc.signerName || 'Vens Jaya Computindo', 52, sigY + 33, { align: 'center' });
  const receiverLabel = doc.receiverName.trim()
    ? `(${doc.receiverName.trim()})`
    : '(________________________)';
  pdf.text(receiverLabel, 158, sigY + 33, { align: 'center' });
}

/** Generates an A4 vector PDF matching VJC Microsoft Word templates. */
export async function generateDocumentPdf(
  doc: DocumentData,
  assetsOverride?: PdfAssets,
): Promise<GeneratedPdfResult> {
  const assets = assetsOverride ?? (await loadBrowserPdfAssets());
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  }) as JsPdfWithAutoTable;

  registerOpenSans(pdf, assets);
  drawPageBackdrop(pdf, assets, doc.includeWatermark);

  switch (doc.type) {
    case 'penawaran':
      drawPenawaran(pdf, doc, assets);
      break;
    case 'invoice':
      drawInvoice(pdf, doc, assets);
      break;
    case 'surat_jalan':
      drawSuratJalan(pdf, doc, assets);
      break;
  }

  const arrayBuffer = pdf.output('arraybuffer');
  const bytes = new Uint8Array(arrayBuffer);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const fileName = buildPdfFileName(doc);

  return { blob, bytes, fileName };
}
