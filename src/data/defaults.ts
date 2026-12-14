import type { DocumentData, DocumentType, LineItem } from '../types/document';
import {
  DEFAULT_INVOICE_TAX_RATE,
  generateDocumentNumber,
  generateNextDocumentNumber,
} from '../utils/formatters';

const envMeta = (import.meta as { env?: Record<string, string | undefined> }).env;

export const DEFAULT_INTRO_TEXT =
  'Sehubungan dengan adanya permintaan penawaran harga, maka dengan ini kami Vens Jaya Computindo memberikan penawaran harga. Berikut spesifikasi yang bapak/ibu minta dan harganya. Harga dan ketersediaan barang bisa berubah sewaktu-waktu.';

export const DEFAULT_PENAWARAN_NOTE_1 = 'Harga dan ketersediaan barang bisa berubah sewaktu-waktu.';
export const DEFAULT_PENAWARAN_NOTE_2 = 'Mohon infokan sebelum PO.';
export const DEFAULT_FOOTER_TERMS =
  '# Barang yang sudah dibeli tidak dapat ditukar atau dikembalikan, no install software';
export const DEFAULT_FOOTER_PAYMENT =
  (envMeta?.VITE_COMPANY_PAYMENT_TERMS ?? '').trim() ||
  'Pembayaran transfer sesuai informasi rekening resmi perusahaan.';
export const DEFAULT_SIGNER_PHONE =
  (envMeta?.VITE_COMPANY_PHONE ?? '').trim() || '+62 800-0000-0000';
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
    signerPhone: DEFAULT_SIGNER_PHONE,
    receiverName: '',
    penawaranNote1: DEFAULT_PENAWARAN_NOTE_1,
    penawaranNote2: DEFAULT_PENAWARAN_NOTE_2,
    footerTerms: DEFAULT_FOOTER_TERMS,
    footerPayment: DEFAULT_FOOTER_PAYMENT,
    footerValidity: DEFAULT_FOOTER_VALIDITY,
    footerClosing: DEFAULT_FOOTER_CLOSING,
  };
}

/** Converts a Penawaran document into a fresh, collision-free Invoice draft without mutating the source. */
export function convertPenawaranToInvoice(
  source: DocumentData,
  existingNumbers: string[] = [],
  isoDate: string = getTodayIsoDate(),
): DocumentData {
  const base = createDefaultDocument('invoice');
  const date = isoDate || base.date;
  const clonedItems: LineItem[] =
    source.items.length > 0
      ? source.items.map((item, idx) => ({
          ...item,
          id: `item-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        }))
      : base.items;

  return {
    ...base,
    type: 'invoice',
    city: source.city || base.city,
    date,
    customerId: source.customerId ?? null,
    customerName: source.customerName,
    documentNumber: generateNextDocumentNumber('invoice', date, existingNumbers),
    subject: source.subject,
    introText: source.introText,
    items: clonedItems,
    includeTax: false,
    taxRate:
      typeof source.taxRate === 'number' && Number.isFinite(source.taxRate)
        ? source.taxRate
        : DEFAULT_INVOICE_TAX_RATE,
    terbilangOverride: '',
    includeStamp: false,
    includeWatermark: source.includeWatermark ?? base.includeWatermark,
    signerName: source.signerName || base.signerName,
    signerPhone: source.signerPhone?.trim() ? source.signerPhone : base.signerPhone,
    receiverName: source.receiverName ?? '',
    penawaranNote1: source.penawaranNote1,
    penawaranNote2: source.penawaranNote2,
    footerTerms: source.footerTerms ?? base.footerTerms,
    footerPayment: source.footerPayment ?? base.footerPayment,
    footerValidity: source.footerValidity ?? base.footerValidity,
    footerClosing: source.footerClosing ?? base.footerClosing,
  };
}

export const SAMPLE_DOCUMENTS: Record<DocumentType, DocumentData> = {
  penawaran: {
    type: 'penawaran',
    city: 'Bogor',
    date: '2026-11-23',
    customerName: 'PT. Contoh Mitra Nusantara',
    documentNumber: '2311-A/P/VJC/26',
    subject: 'Penawaran Harga',
    introText: DEFAULT_INTRO_TEXT,
    items: [
      {
        id: 'sample-pen-1',
        description: 'Perangkat Laser Rangefinder Pro (Garansi Resmi)',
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
    signerPhone: DEFAULT_SIGNER_PHONE,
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
    customerName: 'PT. Contoh Karya Mandiri',
    documentNumber: '0912-A/I/VJC/26',
    subject: 'Penawaran Harga',
    introText: DEFAULT_INTRO_TEXT,
    items: [
      {
        id: 'sample-inv-1',
        description: 'Monitor Display 22" Full HD',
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
    signerPhone: DEFAULT_SIGNER_PHONE,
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
    customerName: 'PT. Contoh Karya Mandiri',
    documentNumber: '0812/SJ/VJC/26',
    subject: 'Penawaran Harga',
    introText: DEFAULT_INTRO_TEXT,
    items: [
      {
        id: 'sample-sj-1',
        description: 'Monitor Display 22" Full HD',
        unitPrice: null,
        qty: 1,
        manualSubtotal: null,
        notes: 'SN-CONTOH-0001',
      },
    ],
    terbilangOverride: '',
    includeTax: false,
    taxRate: DEFAULT_INVOICE_TAX_RATE,
    includeStamp: true,
    includeWatermark: true,
    signerName: 'Vens Jaya Computindo',
    signerPhone: DEFAULT_SIGNER_PHONE,
    receiverName: '',
    penawaranNote1: DEFAULT_PENAWARAN_NOTE_1,
    penawaranNote2: DEFAULT_PENAWARAN_NOTE_2,
    footerTerms: DEFAULT_FOOTER_TERMS,
    footerPayment: DEFAULT_FOOTER_PAYMENT,
    footerValidity: DEFAULT_FOOTER_VALIDITY,
    footerClosing: DEFAULT_FOOTER_CLOSING,
  },
};
