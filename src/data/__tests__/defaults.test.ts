import { describe, expect, it } from 'bun:test';
import type { DocumentData } from '../../types/document';
import {
  convertPenawaranToInvoice,
  DEFAULT_SIGNER_PHONE,
  SAMPLE_DOCUMENTS,
} from '../defaults';

describe('convertPenawaranToInvoice', () => {
  it('converts a penawaran to an invoice with fresh collision-free numbering and resets invoice defaults', () => {
    const source: DocumentData = {
      ...SAMPLE_DOCUMENTS.penawaran,
      customerId: 'cust-123',
      customerName: 'PT. Maju Bersama',
      city: 'Jakarta',
      date: '2026-11-23',
      documentNumber: '2311-A/P/VJC/26',
      includeTax: true,
      taxRate: 12,
      terbilangOverride: 'Custom override',
      includeStamp: true,
      includeWatermark: false,
      signerName: 'Budi Santoso',
      signerPhone: '+62 812-3456-7890',
      receiverName: 'Andi',
      footerTerms: 'Custom terms',
      footerPayment: 'Custom payment',
      footerValidity: 'Custom validity',
      footerClosing: 'Custom closing',
      items: [
        {
          id: 'orig-1',
          description: 'Laptop ThinkPad\n- Intel Core i7\n- RAM 16GB',
          unitPrice: 15_000_000,
          qty: 2,
          manualSubtotal: null,
          notes: 'Unit A',
        },
        {
          id: 'orig-2',
          description: 'Instalasi & Konfigurasi',
          unitPrice: null,
          qty: 1,
          manualSubtotal: 1_500_000,
          notes: 'Paket',
        },
      ],
    };

    const first = convertPenawaranToInvoice(source, [], '2026-12-14');
    expect(first.type).toBe('invoice');
    expect(first.date).toBe('2026-12-14');
    expect(first.documentNumber).toBe('1412-A/I/VJC/26');
    expect(first.customerId).toBe('cust-123');
    expect(first.customerName).toBe('PT. Maju Bersama');
    expect(first.city).toBe('Jakarta');
    expect(first.includeWatermark).toBe(false);
    expect(first.signerName).toBe('Budi Santoso');
    expect(first.signerPhone).toBe('+62 812-3456-7890');
    expect(first.receiverName).toBe('Andi');
    expect(first.footerTerms).toBe('Custom terms');
    expect(first.footerPayment).toBe('Custom payment');
    expect(first.footerValidity).toBe('Custom validity');
    expect(first.footerClosing).toBe('Custom closing');

    // Invoice-specific resets
    expect(first.includeStamp).toBe(false);
    expect(first.includeTax).toBe(false);
    expect(first.taxRate).toBe(12);
    expect(first.terbilangOverride).toBe('');

    // Preserves item contents including multi-line description
    expect(first.items).toHaveLength(2);
    expect(first.items[0]?.description).toBe('Laptop ThinkPad\n- Intel Core i7\n- RAM 16GB');
    expect(first.items[0]?.unitPrice).toBe(15_000_000);
    expect(first.items[0]?.qty).toBe(2);
    expect(first.items[1]?.manualSubtotal).toBe(1_500_000);
    expect(first.items[1]?.notes).toBe('Paket');

    // Deep-clones items with fresh IDs so edits do not mutate source
    expect(first.items[0]?.id).not.toBe('orig-1');
    expect(first.items[1]?.id).not.toBe('orig-2');
    first.items[0]!.description = 'Edited';
    expect(source.items[0]?.description).toBe('Laptop ThinkPad\n- Intel Core i7\n- RAM 16GB');

    // Escalates invoice number on same-day collision (-A -> -B)
    const second = convertPenawaranToInvoice(source, ['1412-A/I/VJC/26'], '2026-12-14');
    expect(second.documentNumber).toBe('1412-B/I/VJC/26');
  });

  it('falls back to default signer phone and non-empty item list when missing', () => {
    const source: DocumentData = {
      ...SAMPLE_DOCUMENTS.penawaran,
      signerPhone: '   ',
      items: [],
    };

    const converted = convertPenawaranToInvoice(source, [], '2026-12-14');
    expect(converted.signerPhone).toBe(DEFAULT_SIGNER_PHONE);
    expect(converted.items).toHaveLength(1);
    expect(converted.items[0]?.description).toBe('');
    expect(converted.items[0]?.qty).toBe(1);
  });
});
