import type { DocumentData, DocumentType, LineItem } from '../types/document';

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const TERBILANG_WORDS = [
  '',
  'satu',
  'dua',
  'tiga',
  'empat',
  'lima',
  'enam',
  'tujuh',
  'delapan',
  'sembilan',
  'sepuluh',
  'sebelas',
] as const;

/** Formats a numeric amount into Indonesian Rupiah with dot thousand separators. */
export function formatRupiah(amount: number, prefix = 'Rp '): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const digits = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${prefix}${digits}`;
}

function parseIsoDateParts(isoDate: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

/** Formats YYYY-MM-DD into Indonesian display format, e.g. "09 Desember 2026". */
export function formatIndonesianDate(isoDate: string, padDay = true): string {
  const { year, month, day } = parseIsoDateParts(isoDate);
  const dayStr = padDay ? String(day).padStart(2, '0') : String(day);
  const monthName = INDONESIAN_MONTHS[month - 1] ?? INDONESIAN_MONTHS[0];
  return `${dayStr} ${monthName} ${year}`;
}

function convertIntegerToTerbilang(n: number): string {
  if (n < 12) {
    return TERBILANG_WORDS[n] ?? '';
  }
  if (n < 20) {
    return `${convertIntegerToTerbilang(n - 10)} belas`;
  }
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const rem = n % 10;
    return `${convertIntegerToTerbilang(tens)} puluh${rem ? ` ${convertIntegerToTerbilang(rem)}` : ''}`;
  }
  if (n < 200) {
    const rem = n - 100;
    return `seratus${rem ? ` ${convertIntegerToTerbilang(rem)}` : ''}`;
  }
  if (n < 1000) {
    const hundreds = Math.floor(n / 100);
    const rem = n % 100;
    return `${convertIntegerToTerbilang(hundreds)} ratus${rem ? ` ${convertIntegerToTerbilang(rem)}` : ''}`;
  }
  if (n < 2000) {
    const rem = n - 1000;
    return `seribu${rem ? ` ${convertIntegerToTerbilang(rem)}` : ''}`;
  }
  if (n < 1_000_000) {
    const thousands = Math.floor(n / 1000);
    const rem = n % 1000;
    return `${convertIntegerToTerbilang(thousands)} ribu${rem ? ` ${convertIntegerToTerbilang(rem)}` : ''}`;
  }
  if (n < 1_000_000_000) {
    const millions = Math.floor(n / 1_000_000);
    const rem = n % 1_000_000;
    return `${convertIntegerToTerbilang(millions)} juta${rem ? ` ${convertIntegerToTerbilang(rem)}` : ''}`;
  }
  if (n < 1_000_000_000_000) {
    const billions = Math.floor(n / 1_000_000_000);
    const rem = n % 1_000_000_000;
    return `${convertIntegerToTerbilang(billions)} miliar${rem ? ` ${convertIntegerToTerbilang(rem)}` : ''}`;
  }
  const trillions = Math.floor(n / 1_000_000_000_000);
  const rem = n % 1_000_000_000_000;
  return `${convertIntegerToTerbilang(trillions)} triliun${rem ? ` ${convertIntegerToTerbilang(rem)}` : ''}`;
}

/** Converts a non-negative integer into Indonesian spoken words ("nol" .. "triliun"). */
export function numberToTerbilang(n: number): string {
  if (!Number.isFinite(n)) return 'nol';
  const rounded = Math.round(n);
  if (rounded === 0) return 'nol';
  if (rounded < 0) {
    return `minus ${convertIntegerToTerbilang(Math.abs(rounded))}`.replace(/\s+/g, ' ').trim();
  }
  return convertIntegerToTerbilang(rounded).replace(/\s+/g, ' ').trim();
}

/** Formats a numeric amount into the Invoice Terbilang line. */
export function formatTerbilang(n: number): string {
  return `Terbilang ${numberToTerbilang(n)} rupiah`;
}

const MAX_SEQUENCE_LETTER_LENGTH = 6;
const MAX_COLLISION_STEPS = 10_000;

/** Converts a 0-based index into spreadsheet-style uppercase letters (0 -> A, 25 -> Z, 26 -> AA). */
export function indexToSequenceLetter(index: number): string {
  if (!Number.isFinite(index)) return 'A';
  const floored = Math.floor(index);
  if (!Number.isSafeInteger(floored) || floored < 0) return 'A';
  let n = floored;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

/** Converts uppercase sequence letters back into a 0-based index (A -> 0, Z -> 25, AA -> 26). */
export function sequenceLetterToIndex(letters: string): number {
  const upper = letters.trim().toUpperCase();
  if (
    upper.length === 0 ||
    upper.length > MAX_SEQUENCE_LETTER_LENGTH ||
    !/^[A-Z]+$/.test(upper)
  ) {
    return -1;
  }
  let total = 0;
  for (let i = 0; i < upper.length; i++) {
    total = total * 26 + (upper.charCodeAt(i) - 64);
  }
  const idx = total - 1;
  return Number.isSafeInteger(idx) && idx >= 0 ? idx : -1;
}

/** Normalizes a document number for case- and whitespace-insensitive duplicate comparisons. */
export function normalizeDocumentNumber(value: string): string {
  return value.trim().replace(/\s+/g, '').toUpperCase();
}

/** Finds an existing record whose normalized document number matches the candidate (excluding an edited record). */
export function findDuplicateDocumentNumber<T extends { id: string; documentNumber: string }>(
  candidate: string,
  records: T[],
  excludeRecordId?: string | null,
): T | null {
  const normalized = normalizeDocumentNumber(candidate);
  if (!normalized) return null;
  return (
    records.find(
      (rec) =>
        rec.id !== excludeRecordId &&
        normalizeDocumentNumber(rec.documentNumber) === normalized,
    ) ?? null
  );
}

/**
 * Generates the next automatic date-matched VJC document number,
 * applying No. Hal sequencing (A -> B -> C ... -> AA) to both Penawaran and Invoice
 * and escalating on existing collisions.
 */
export function generateNextDocumentNumber(
  type: DocumentType,
  isoDate: string,
  existingNumbers: string[],
): string {
  const { year, month, day } = parseIsoDateParts(isoDate);
  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  const yy = String(year).slice(-2);

  const normalizedSet = new Set(existingNumbers.map(normalizeDocumentNumber).filter(Boolean));

  if (type === 'penawaran' || type === 'invoice') {
    const code = type === 'penawaran' ? 'P' : 'I';
    const suffixPattern = new RegExp(
      `^${dd}${mm}-([A-Z]{1,${MAX_SEQUENCE_LETTER_LENGTH}})/${code}/VJC/${yy}$`,
      'i',
    );
    const legacyBasePattern = new RegExp(`^${dd}${mm}/${code}/VJC/${yy}$`, 'i');

    let maxIdx = -1;
    for (const num of existingNumbers) {
      const trimmed = num.trim();
      const match = suffixPattern.exec(trimmed);
      if (match?.[1]) {
        const parsed = sequenceLetterToIndex(match[1]);
        if (parsed >= 0) {
          maxIdx = Math.max(maxIdx, parsed);
        }
      } else if (legacyBasePattern.test(trimmed)) {
        maxIdx = Math.max(maxIdx, 0);
      }
    }

    let nextIdx = maxIdx + 1;
    let candidate = `${dd}${mm}-${indexToSequenceLetter(nextIdx)}/${code}/VJC/${yy}`;
    let steps = 0;
    while (normalizedSet.has(normalizeDocumentNumber(candidate)) && steps < MAX_COLLISION_STEPS) {
      steps += 1;
      nextIdx += 1;
      candidate = `${dd}${mm}-${indexToSequenceLetter(nextIdx)}/${code}/VJC/${yy}`;
    }
    return candidate;
  }

  const basePattern = new RegExp(`^${dd}${mm}/SJ/VJC/${yy}$`, 'i');
  const suffixPattern = new RegExp(
    `^${dd}${mm}-([A-Z]{1,${MAX_SEQUENCE_LETTER_LENGTH}})/SJ/VJC/${yy}$`,
    'i',
  );

  let maxIdx = -1;
  for (const num of existingNumbers) {
    const trimmed = num.trim();
    if (basePattern.test(trimmed)) {
      maxIdx = Math.max(maxIdx, 0);
      continue;
    }
    const match = suffixPattern.exec(trimmed);
    if (match?.[1]) {
      const parsed = sequenceLetterToIndex(match[1]);
      if (parsed >= 0) {
        maxIdx = Math.max(maxIdx, parsed);
      }
    }
  }

  if (maxIdx === -1) {
    const baseCandidate = `${dd}${mm}/SJ/VJC/${yy}`;
    if (!normalizedSet.has(normalizeDocumentNumber(baseCandidate))) {
      return baseCandidate;
    }
    maxIdx = 0;
  }

  let nextIdx = maxIdx + 1;
  let candidate = `${dd}${mm}-${indexToSequenceLetter(nextIdx)}/SJ/VJC/${yy}`;
  let steps = 0;
  while (normalizedSet.has(normalizeDocumentNumber(candidate)) && steps < MAX_COLLISION_STEPS) {
    steps += 1;
    nextIdx += 1;
    candidate = `${dd}${mm}-${indexToSequenceLetter(nextIdx)}/SJ/VJC/${yy}`;
  }
  return candidate;
}

/** Builds a VJC document number matching DDMM(-A)/CODE/VJC/YY. */
export function generateDocumentNumber(type: DocumentType, isoDate: string): string {
  return generateNextDocumentNumber(type, isoDate, []);
}

/** Computes a line item subtotal, respecting manual lump-sum overrides when unit price is unset. */
export function computeItemSubtotal(item: LineItem): number {
  if (item.manualSubtotal != null && item.unitPrice == null) {
    return Number.isFinite(item.manualSubtotal) ? item.manualSubtotal : 0;
  }
  const unitPrice = item.unitPrice ?? 0;
  const qty = Number.isFinite(item.qty) ? item.qty : 0;
  return unitPrice * qty;
}

export const DEFAULT_INVOICE_TAX_RATE = 11;

/** Computes the grand total across all line items (before tax). */
export function computeGrandTotal(items: LineItem[]): number {
  return items.reduce((sum, item) => sum + computeItemSubtotal(item), 0);
}

/** Computes rounded tax amount from a subtotal and percentage rate. */
export function computeTaxAmount(
  subtotal: number,
  taxRate = DEFAULT_INVOICE_TAX_RATE,
): number {
  const safeSubtotal = Number.isFinite(subtotal) ? subtotal : 0;
  const safeRate = Number.isFinite(taxRate) && taxRate > 0 ? taxRate : 0;
  return Math.round(safeSubtotal * (safeRate / 100));
}

/** Formats the Invoice tax row label (e.g. "PPN 11%"). */
export function formatTaxLabel(taxRate = DEFAULT_INVOICE_TAX_RATE): string {
  const safeRate =
    Number.isFinite(taxRate) && taxRate >= 0 ? taxRate : DEFAULT_INVOICE_TAX_RATE;
  const formatted = Number.isInteger(safeRate)
    ? String(safeRate)
    : String(Number(safeRate.toFixed(2)));
  return `PPN ${formatted}%`;
}

/** Computes subtotal, optional Invoice tax, and grand total consistently across UI, storage, and PDF. */
export function computeDocumentTotals(
  doc: Pick<DocumentData, 'type' | 'items' | 'includeTax' | 'taxRate'>,
): {
  subtotal: number;
  includeTax: boolean;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
} {
  const subtotal = computeGrandTotal(doc.items);
  const includeTax = doc.type === 'invoice' && Boolean(doc.includeTax);
  const taxRate =
    typeof doc.taxRate === 'number' && Number.isFinite(doc.taxRate) && doc.taxRate >= 0
      ? doc.taxRate
      : DEFAULT_INVOICE_TAX_RATE;
  const taxAmount = includeTax ? computeTaxAmount(subtotal, taxRate) : 0;
  return {
    subtotal,
    includeTax,
    taxRate,
    taxAmount,
    grandTotal: subtotal + taxAmount,
  };
}

const BIDI_AND_CONTROL_RE =
  /[\u0000-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d] as const; // %PDF-

function isTrimEdgeChar(ch: string): boolean {
  return ch === '-' || ch === '_' || ch === '.';
}

function trimSlugEdges(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && isTrimEdgeChar(value[start])) start += 1;
  while (end > start && isTrimEdgeChar(value[end - 1])) end -= 1;
  return value.slice(start, end);
}

function sanitizeSlugSegment(value: string): string {
  const cleaned = value
    .slice(0, 256)
    .trim()
    .replace(/[/\\]+/g, '_')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-');
  return trimSlugEdges(cleaned);
}

/** Sanitizes an untrusted filename for browser downloads and enforces a safe .pdf suffix. */
export function sanitizePdfDownloadFileName(rawName: string): string {
  const stripped = rawName
    .slice(0, 256)
    .replace(BIDI_AND_CONTROL_RE, '')
    .replace(/[/\\:*?"<>|]+/g, '_')
    .trim();
  const withoutPdf = stripped.replace(/\.pdf$/i, '');
  const safeStem = trimSlugEdges(
    withoutPdf
      .replace(/[^a-zA-Z0-9._ -]+/g, '-')
      .replace(/\s+/g, ' ')
      .trim(),
  ).slice(0, 120);
  return `${safeStem || 'dokumen'}.pdf`;
}

/** Validates %PDF- magic bytes and re-wraps bytes as application/pdf to block active MIME types. */
export async function validateAndNormalizePdfBlob(blob: Blob): Promise<Blob> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (
    bytes.length < PDF_MAGIC.length ||
    PDF_MAGIC.some((expected, idx) => bytes[idx] !== expected)
  ) {
    throw new Error('File yang diterima bukan dokumen PDF yang valid.');
  }
  return new Blob([bytes], { type: 'application/pdf' });
}

/** Builds a URL-safe PDF file name from document type, number, and customer. */
export function buildPdfFileName(doc: DocumentData): string {
  const typePrefixMap: Record<DocumentType, string> = {
    penawaran: 'Penawaran',
    invoice: 'Invoice',
    surat_jalan: 'Surat-Jalan',
  };
  const parts = [
    typePrefixMap[doc.type],
    sanitizeSlugSegment(doc.documentNumber),
    sanitizeSlugSegment(doc.customerName).slice(0, 48),
  ].filter(Boolean);

  return `${parts.join('_')}.pdf`;
}

/** Formats file size in bytes into a readable label. */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
