import { describe, expect, it } from 'bun:test';
import { SAMPLE_DOCUMENTS } from '../../data/defaults';
import {
  buildPdfFileName,
  computeDocumentTotals,
  computeGrandTotal,
  computeItemSubtotal,
  computeTaxAmount,
  DEFAULT_INVOICE_TAX_RATE,
  findDuplicateDocumentNumber,
  formatIndonesianDate,
  formatRupiah,
  formatTaxLabel,
  formatTerbilang,
  generateDocumentNumber,
  generateNextDocumentNumber,
  indexToSequenceLetter,
  normalizeDocumentNumber,
  numberToTerbilang,
  sequenceLetterToIndex,
} from '../formatters';

describe('formatters', () => {
  it('formats Indonesian Rupiah with dot separators', () => {
    expect(formatRupiah(0)).toBe('Rp 0');
    expect(formatRupiah(1380000)).toBe('Rp 1.380.000');
    expect(formatRupiah(13850000)).toBe('Rp 13.850.000');
    expect(formatRupiah(2600000, 'Rp. ')).toBe('Rp. 2.600.000');
  });

  it('formats ISO dates into Indonesian month names', () => {
    expect(formatIndonesianDate('2026-11-23', true)).toBe('23 November 2026');
    expect(formatIndonesianDate('2026-12-09', true)).toBe('09 Desember 2026');
    expect(formatIndonesianDate('2026-12-08', false)).toBe('8 Desember 2026');
  });

  it('converts numbers to Indonesian terbilang accurately', () => {
    expect(numberToTerbilang(0)).toBe('nol');
    expect(numberToTerbilang(11)).toBe('sebelas');
    expect(numberToTerbilang(100)).toBe('seratus');
    expect(numberToTerbilang(1000)).toBe('seribu');
    expect(numberToTerbilang(1380000)).toBe('satu juta tiga ratus delapan puluh ribu');
    expect(numberToTerbilang(2600000)).toBe('dua juta enam ratus ribu');
    expect(numberToTerbilang(13850000)).toBe('tiga belas juta delapan ratus lima puluh ribu');
    expect(numberToTerbilang(1250000000)).toBe('satu miliar dua ratus lima puluh juta');
    expect(formatTerbilang(2600000)).toBe('Terbilang dua juta enam ratus ribu rupiah');
  });

  it('converts sequence letters and indices bijectively', () => {
    expect(indexToSequenceLetter(0)).toBe('A');
    expect(indexToSequenceLetter(1)).toBe('B');
    expect(indexToSequenceLetter(25)).toBe('Z');
    expect(indexToSequenceLetter(26)).toBe('AA');
    expect(indexToSequenceLetter(27)).toBe('AB');

    expect(sequenceLetterToIndex('A')).toBe(0);
    expect(sequenceLetterToIndex('B')).toBe(1);
    expect(sequenceLetterToIndex('Z')).toBe(25);
    expect(sequenceLetterToIndex('AA')).toBe(26);
    expect(sequenceLetterToIndex('AB')).toBe(27);
  });

  it('generates standard VJC document numbers from type and date', () => {
    expect(generateDocumentNumber('penawaran', '2026-11-23')).toBe('2311-A/P/VJC/26');
    expect(generateDocumentNumber('invoice', '2026-12-09')).toBe('0912-A/I/VJC/26');
    expect(generateDocumentNumber('surat_jalan', '2026-12-08')).toBe('0812/SJ/VJC/26');
  });

  it('escalates document numbers automatically on date collisions (A -> B -> C -> AA)', () => {
    // Penawaran escalates A -> B -> C on matching date
    expect(generateNextDocumentNumber('penawaran', '2026-11-23', [])).toBe('2311-A/P/VJC/26');
    expect(
      generateNextDocumentNumber('penawaran', '2026-11-23', ['2311-A/P/VJC/26']),
    ).toBe('2311-B/P/VJC/26');
    expect(
      generateNextDocumentNumber('penawaran', '2026-11-23', [
        '2311-A/P/VJC/26',
        '2311-B/P/VJC/26',
      ]),
    ).toBe('2311-C/P/VJC/26');

    // Different date resets cleanly back to A
    expect(
      generateNextDocumentNumber('penawaran', '2026-11-24', ['2311-A/P/VJC/26']),
    ).toBe('2411-A/P/VJC/26');

    // Z escalates cleanly to AA
    expect(
      generateNextDocumentNumber('penawaran', '2026-11-23', ['2311-Z/P/VJC/26']),
    ).toBe('2311-AA/P/VJC/26');

    // Invoice follows the exact same No. Hal A -> B -> C -> AA format (and handles legacy unsuffixed base)
    expect(generateNextDocumentNumber('invoice', '2026-12-09', [])).toBe('0912-A/I/VJC/26');
    expect(generateNextDocumentNumber('invoice', '2026-12-09', ['0912-A/I/VJC/26'])).toBe(
      '0912-B/I/VJC/26',
    );
    expect(
      generateNextDocumentNumber('invoice', '2026-12-09', [
        '0912-A/I/VJC/26',
        '0912-B/I/VJC/26',
      ]),
    ).toBe('0912-C/I/VJC/26');
    expect(generateNextDocumentNumber('invoice', '2026-12-09', ['0912/I/VJC/26'])).toBe(
      '0912-B/I/VJC/26',
    );
    expect(generateNextDocumentNumber('invoice', '2026-12-09', ['0912-Z/I/VJC/26'])).toBe(
      '0912-AA/I/VJC/26',
    );

    // Surat Jalan base format -> -B on same-day collision
    expect(generateNextDocumentNumber('surat_jalan', '2026-12-08', [])).toBe(
      '0812/SJ/VJC/26',
    );
    expect(
      generateNextDocumentNumber('surat_jalan', '2026-12-08', ['0812/SJ/VJC/26']),
    ).toBe('0812-B/SJ/VJC/26');
  });

  it('normalizes and detects duplicate document numbers across records', () => {
    expect(normalizeDocumentNumber('  0912-a / i / vjc / 26 ')).toBe('0912-A/I/VJC/26');

    const records = [
      { id: 'doc-1', documentNumber: '2311-A/P/VJC/26' },
      { id: 'doc-2', documentNumber: '0912-A/I/VJC/26' },
    ];

    expect(findDuplicateDocumentNumber('2311-A/P/VJC/26', records)?.id).toBe('doc-1');
    expect(findDuplicateDocumentNumber(' 0912-a/i/vjc/26 ', records)?.id).toBe('doc-2');
    expect(findDuplicateDocumentNumber('0912-A/I/VJC/26', records, 'doc-2')).toBeNull();
    expect(findDuplicateDocumentNumber('0912-B/I/VJC/26', records)).toBeNull();
    expect(findDuplicateDocumentNumber('   ', records)).toBeNull();
  });

  it('computes line item subtotals and grand totals', () => {
    expect(
      computeItemSubtotal({
        id: '1',
        description: 'Monitor',
        unitPrice: 1380000,
        qty: 2,
        manualSubtotal: null,
        notes: '',
      }),
    ).toBe(2760000);

    expect(
      computeItemSubtotal({
        id: '2',
        description: 'Paket Lump Sum',
        unitPrice: null,
        qty: 1,
        manualSubtotal: 2600000,
        notes: '',
      }),
    ).toBe(2600000);

    expect(computeGrandTotal(SAMPLE_DOCUMENTS.invoice.items)).toBe(2600000);
    expect(computeGrandTotal(SAMPLE_DOCUMENTS.penawaran.items)).toBe(13850000);
  });

  it('builds URL-safe PDF file names', () => {
    expect(buildPdfFileName(SAMPLE_DOCUMENTS.penawaran)).toBe(
      'Penawaran_2311-A_P_VJC_26_PT.-Mitra-Natura-Raya.pdf',
    );
    expect(buildPdfFileName(SAMPLE_DOCUMENTS.invoice)).toBe(
      'Invoice_0912-A_I_VJC_26_PPPSRS-BOGOR-VALLEY-APARTMENT.pdf',
    );
    expect(buildPdfFileName(SAMPLE_DOCUMENTS.surat_jalan)).toBe(
      'Surat-Jalan_0812_SJ_VJC_26_PPPSRS-BOGOR-VALLEY-APARTMENT.pdf',
    );
  });

  it('computes invoice tax and document totals accurately', () => {
    expect(DEFAULT_INVOICE_TAX_RATE).toBe(11);
    expect(computeTaxAmount(2_600_000, 11)).toBe(286_000);
    expect(computeTaxAmount(1_000_000, 12.5)).toBe(125_000);
    expect(formatTaxLabel(11)).toBe('PPN 11%');
    expect(formatTaxLabel(12.5)).toBe('PPN 12.5%');

    const invoiceNoTax = computeDocumentTotals({
      ...SAMPLE_DOCUMENTS.invoice,
      includeTax: false,
      taxRate: 11,
    });
    expect(invoiceNoTax.subtotal).toBe(2_600_000);
    expect(invoiceNoTax.includeTax).toBe(false);
    expect(invoiceNoTax.taxAmount).toBe(0);
    expect(invoiceNoTax.grandTotal).toBe(2_600_000);

    const invoiceDefaultTax = computeDocumentTotals({
      ...SAMPLE_DOCUMENTS.invoice,
      includeTax: true,
      taxRate: undefined,
    });
    expect(invoiceDefaultTax.includeTax).toBe(true);
    expect(invoiceDefaultTax.taxRate).toBe(11);
    expect(invoiceDefaultTax.taxAmount).toBe(286_000);
    expect(invoiceDefaultTax.grandTotal).toBe(2_886_000);

    const invoiceCustomTax = computeDocumentTotals({
      ...SAMPLE_DOCUMENTS.invoice,
      includeTax: true,
      taxRate: 12,
    });
    expect(invoiceCustomTax.taxAmount).toBe(312_000);
    expect(invoiceCustomTax.grandTotal).toBe(2_912_000);

    const penawaranIgnoredTax = computeDocumentTotals({
      ...SAMPLE_DOCUMENTS.penawaran,
      includeTax: true,
      taxRate: 11,
    });
    expect(penawaranIgnoredTax.includeTax).toBe(false);
    expect(penawaranIgnoredTax.taxAmount).toBe(0);
    expect(penawaranIgnoredTax.grandTotal).toBe(13_850_000);
  });
});
