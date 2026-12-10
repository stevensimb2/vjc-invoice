import type { DocumentData, DocumentType, LineItem } from '../types/document';
import { DEFAULT_INVOICE_TAX_RATE, generateDocumentNumber } from '../utils/formatters';

export const DEFAULT_INTRO_TEXT =
  'Sehubungan dengan adanya permintaan penawaran harga, maka dengan ini kami Vens Jaya Computindo memberikan penawaran harga. Berikut spesifikasi yang bapak/ibu minta dan harganya. Harga dan ketersediaan barang bisa berubah sewaktu-waktu.';

export const DEFAULT_PENAWARAN_NOTE_1 = 'Harga dan ketersediaan barang bisa berubah sewaktu-waktu.';
export const DEFAULT_PENAWARAN_NOTE_2 = 'Mohon infokan sebelum PO.';
export const DEFAULT_FOOTER_TERMS =
  '# Barang yang sudah dibeli tidak dapat ditukar atau dikembalikan, no install software';
export const DEFAULT_FOOTER_PAYMENT =
  'Pembayaran ditujukan a.n. Rubianto S. 8255161004 bank BCA.';
export const DEFAULT_FOOTER_VALIDITY = '#Invoice ini sah jika ada bukti transfer#';
export const DEFAULT_FOOTER_CLOSING = 'Thank you for your business!';

export function createEmptyLineItem(id?: string): LineItem {
  return {
    id: id ?? `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    description: '',
    unitPrice: null,
    qty: 1,
    manualSubtotal: null,
    notes: '',
  };
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultDocument(type: DocumentType): DocumentData {
  const today = getTodayIsoDate();
  return {
    type,
    city: 'Bogor',
    date: today,
    customerName: '',
    documentNumber: generateDocumentNumber(type, today),
    subject: 'Penawaran Harga',
    introText: DEFAULT_INTRO_TEXT,
    items: [createEmptyLineItem('item-1')],
    includeTax: false,
    taxRate: DEFAULT_INVOICE_TAX_RATE,
    terbilangOverride: '',
    includeStamp: type !== 'invoice',
    includeWatermark: true,
    signerName: 'Vens Jaya Computindo',
    signerPhone: '+62 851 7303 8819',
    receiverName: '',
    penawaranNote1: DEFAULT_PENAWARAN_NOTE_1,
    penawaranNote2: DEFAULT_PENAWARAN_NOTE_2,
    footerTerms: DEFAULT_FOOTER_TERMS,
    footerPayment: DEFAULT_FOOTER_PAYMENT,
    footerValidity: DEFAULT_FOOTER_VALIDITY,
    footerClosing: DEFAULT_FOOTER_CLOSING,
  };
}

export const SAMPLE_DOCUMENTS: Record<DocumentType, DocumentData> = {
  penawaran: {
    type: 'penawaran',
    city: 'Bogor',
    date: '2026-11-23',
    customerName: 'PT. Mitra Natura Raya',
    documentNumber: '2311-A/P/VJC/26',
    subject: 'Penawaran Harga',
    introText: DEFAULT_INTRO_TEXT,
    items: [
      {
        id: 'sample-pen-1',
        description: 'Nikon Forestry Pro II Laser Rangefinder (Garansi Resmi)',
        unitPrice: 13850000,
        qty: 1,
        manualSubtotal: null,
        notes: '',
      },
    ],
    terbilangOverride: '',
    includeTax: false,
    taxRate: DEFAULT_INVOICE_TAX_RATE,
    includeStamp: true,
    includeWatermark: true,
    signerName: 'Vens Jaya Computindo',
    signerPhone: '+62 851 7303 8819',
    receiverName: '',
    penawaranNote1: DEFAULT_PENAWARAN_NOTE_1,
    penawaranNote2: DEFAULT_PENAWARAN_NOTE_2,
    footerTerms: DEFAULT_FOOTER_TERMS,
    footerPayment: DEFAULT_FOOTER_PAYMENT,
    footerValidity: DEFAULT_FOOTER_VALIDITY,
    footerClosing: DEFAULT_FOOTER_CLOSING,
  },
  invoice: {
    type: 'invoice',
    city: 'Bogor',
    date: '2026-12-09',
    customerName: 'PPPSRS BOGOR VALLEY APARTMENT',
    documentNumber: '0912-A/I/VJC/26',
    subject: 'Penawaran Harga',
    introText: DEFAULT_INTRO_TEXT,
    items: [
      {
        id: 'sample-inv-1',
        description: 'Penambahan monitor CCTV Dahua Audio 22”',
        unitPrice: 1380000,
        qty: 1,
        manualSubtotal: null,
        notes: '',
      },
      {
        id: 'sample-inv-2',
        description: 'Jasa Instalasi, Kabel HDMI & Material Pendukung',
        unitPrice: 1220000,
        qty: 1,
        manualSubtotal: null,
        notes: '',
      },
    ],
    terbilangOverride: '',
    includeTax: false,
    taxRate: DEFAULT_INVOICE_TAX_RATE,
    includeStamp: false,
    includeWatermark: true,
    signerName: 'Vens Jaya Computindo',
    signerPhone: '+62 851 7303 8819',
    receiverName: '',
    penawaranNote1: DEFAULT_PENAWARAN_NOTE_1,
    penawaranNote2: DEFAULT_PENAWARAN_NOTE_2,
    footerTerms: DEFAULT_FOOTER_TERMS,
    footerPayment: DEFAULT_FOOTER_PAYMENT,
    footerValidity: DEFAULT_FOOTER_VALIDITY,
    footerClosing: DEFAULT_FOOTER_CLOSING,
  },
  surat_jalan: {
    type: 'surat_jalan',
    city: 'Bogor',
    date: '2026-12-08',
    customerName: 'PPPSRS BOGOR VALLEY APARTMENT',
    documentNumber: '0812/SJ/VJC/26',
    subject: 'Penawaran Harga',
    introText: DEFAULT_INTRO_TEXT,
    items: [
      {
        id: 'sample-sj-1',
        description: 'Monitor Dahua 22” Audio',
        unitPrice: null,
        qty: 1,
        manualSubtotal: null,
        notes: 'CBT01913354100240',
      },
    ],
    terbilangOverride: '',
    includeTax: false,
    taxRate: DEFAULT_INVOICE_TAX_RATE,
    includeStamp: true,
    includeWatermark: true,
    signerName: 'Vens Jaya Computindo',
    signerPhone: '+62 851 7303 8819',
    receiverName: '',
    penawaranNote1: DEFAULT_PENAWARAN_NOTE_1,
    penawaranNote2: DEFAULT_PENAWARAN_NOTE_2,
    footerTerms: DEFAULT_FOOTER_TERMS,
    footerPayment: DEFAULT_FOOTER_PAYMENT,
    footerValidity: DEFAULT_FOOTER_VALIDITY,
    footerClosing: DEFAULT_FOOTER_CLOSING,
  },
};
