import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'bun:test';
import { SAMPLE_DOCUMENTS } from '../../data/defaults';
import { generateDocumentPdf, type PdfAssets } from '../pdfGenerator';

function loadDiskAssets(): PdfAssets {
  const publicDir = join(process.cwd(), 'public');
  const toBase64 = (relPath: string) => readFileSync(join(publicDir, relPath)).toString('base64');

  return {
    letterheadBase64: toBase64('assets/vjc-letterhead.png'),
    watermarkBase64: toBase64('assets/vjc-watermark.png'),
    stampBase64: toBase64('assets/vjc-stamp.png'),
    fontRegularBase64: toBase64('fonts/OpenSans-Regular.ttf'),
    fontBoldBase64: toBase64('fonts/OpenSans-Bold.ttf'),
    fontItalicBase64: toBase64('fonts/OpenSans-Italic.ttf'),
    fontBoldItalicBase64: toBase64('fonts/OpenSans-BoldItalic.ttf'),
  };
}

function countPdfPages(bytes: Uint8Array): number {
  const raw = Buffer.from(bytes).toString('latin1');
  const matches = raw.match(/\/Type\s*\/Page\b/g);
  return matches ? matches.length : 0;
}

describe('pdfGenerator', () => {
  const assets = loadDiskAssets();

  it('generates valid 1-page PDFs for all 3 Word sample documents', async () => {
    for (const key of ['penawaran', 'invoice', 'surat_jalan'] as const) {
      const result = await generateDocumentPdf(SAMPLE_DOCUMENTS[key], assets);
      const header = Buffer.from(result.bytes.slice(0, 5)).toString('ascii');

      expect(header).toBe('%PDF-');
      expect(result.bytes.length).toBeGreaterThan(50_000);
      expect(result.blob.type).toBe('application/pdf');
      expect(result.fileName.endsWith('.pdf')).toBe(true);
      expect(countPdfPages(result.bytes)).toBe(1);
    }
  });

  it('automatically paginates onto multiple pages for a 15-item document', async () => {
    const manyItems = Array.from({ length: 15 }, (_, idx) => ({
      id: `stress-${idx + 1}`,
      description: `Perangkat Networking & CCTV Paket Komponen Batch #${idx + 1} dengan Garansi Resmi Distributor`,
      unitPrice: 1_500_000 + idx * 100_000,
      qty: 2,
      manualSubtotal: null,
      notes: '',
    }));

    const result = await generateDocumentPdf(
      {
        ...SAMPLE_DOCUMENTS.invoice,
        items: manyItems,
      },
      assets,
    );

    const header = Buffer.from(result.bytes.slice(0, 5)).toString('ascii');
    expect(header).toBe('%PDF-');
    expect(result.bytes.length).toBeGreaterThan(50_000);
    expect(countPdfPages(result.bytes)).toBeGreaterThanOrEqual(2);
  });

  it('generates valid invoice PDFs with PPN tax row and stamp toggles', async () => {
    for (const includeStamp of [true, false]) {
      const result = await generateDocumentPdf(
        {
          ...SAMPLE_DOCUMENTS.invoice,
          includeTax: true,
          taxRate: 11,
          includeStamp,
        },
        assets,
      );

      const header = Buffer.from(result.bytes.slice(0, 5)).toString('ascii');
      expect(header).toBe('%PDF-');
      expect(result.bytes.length).toBeGreaterThan(50_000);
      expect(result.blob.type).toBe('application/pdf');
      expect(countPdfPages(result.bytes)).toBe(1);
    }
  });

  it('generates valid PDFs with multi-line item descriptions across all document types and paginates cleanly', async () => {
    const multilineItems = [
      {
        id: 'ml-1',
        description: 'Laptop ThinkPad X1 Carbon\n- Intel Core i7 Gen 13\r\n- RAM 16GB LPDDR5\n\nGaransi Resmi 3 Tahun',
        unitPrice: 24_500_000,
        qty: 2,
        manualSubtotal: null,
        notes: 'SN-ML-001',
      },
      {
        id: 'ml-2',
        description: '   \n  ',
        unitPrice: 500_000,
        qty: 1,
        manualSubtotal: null,
        notes: 'Fallback kosong',
      },
    ];

    for (const key of ['penawaran', 'invoice', 'surat_jalan'] as const) {
      const result = await generateDocumentPdf(
        {
          ...SAMPLE_DOCUMENTS[key],
          items: multilineItems,
        },
        assets,
      );

      const header = Buffer.from(result.bytes.slice(0, 5)).toString('ascii');
      expect(header).toBe('%PDF-');
      expect(result.bytes.length).toBeGreaterThan(50_000);
      expect(result.blob.type).toBe('application/pdf');
      expect(countPdfPages(result.bytes)).toBe(1);
    }

    const manyMultilineItems = Array.from({ length: 10 }, (_, idx) => ({
      id: `ml-many-${idx + 1}`,
      description: `Paket Server & Networking #${idx + 1}\n- Rackmount Chassis 2U\n- Dual Redundant PSU\n- Kabel Fiber Optic 10m`,
      unitPrice: 7_500_000,
      qty: 1,
      manualSubtotal: null,
      notes: `Batch ${idx + 1}`,
    }));

    const multiPageResult = await generateDocumentPdf(
      {
        ...SAMPLE_DOCUMENTS.invoice,
        items: manyMultilineItems,
      },
      assets,
    );

    const multiHeader = Buffer.from(multiPageResult.bytes.slice(0, 5)).toString('ascii');
    expect(multiHeader).toBe('%PDF-');
    expect(multiPageResult.bytes.length).toBeGreaterThan(50_000);
    expect(multiPageResult.blob.type).toBe('application/pdf');
    expect(countPdfPages(multiPageResult.bytes)).toBeGreaterThanOrEqual(2);
  });
});
