import { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  FileOutput,
  FileText,
  Hash,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  createDefaultDocument,
  createEmptyLineItem,
  getTodayIsoDate,
  SAMPLE_DOCUMENTS,
} from '../data/defaults';
import {
  DOCUMENT_TYPE_LABELS,
  type CustomerRecord,
  type DocumentData,
  type DocumentType,
  type LineItem,
  type SavedDocumentRecord,
} from '../types/document';
import {
  computeDocumentTotals,
  computeItemSubtotal,
  DEFAULT_INVOICE_TAX_RATE,
  formatRupiah,
  formatTaxLabel,
  formatTerbilang,
  generateNextDocumentNumber,
} from '../utils/formatters';
import { CustomerSelector } from './CustomerSelector';

interface DocumentFormProps {
  doc: DocumentData;
  customers: CustomerRecord[];
  existingNumbers: string[];
  duplicateRecord: SavedDocumentRecord | null;
  isAutoNumber: boolean;
  onToggleAutoNumber: (auto: boolean) => void;
  onClearEditingRecord: () => void;
  onChange: (next: DocumentData) => void;
  onCustomerCreated: (customer: CustomerRecord) => void;
  onConvertToInvoice: () => void;
  onSaveToBucket: () => void;
  isSaving: boolean;
}

const DOC_TYPES: DocumentType[] = ['penawaran', 'invoice', 'surat_jalan'];

export function DocumentForm({
  doc,
  customers,
  existingNumbers,
  duplicateRecord,
  isAutoNumber,
  onToggleAutoNumber,
  onClearEditingRecord,
  onChange,
  onCustomerCreated,
  onConvertToInvoice,
  onSaveToBucket,
  isSaving,
}: DocumentFormProps) {
  const [showSettings, setShowSettings] = useState(false);

  const totals = computeDocumentTotals(doc);
  const autoTerbilang = formatTerbilang(totals.grandTotal);

  const sequenceSuffix = /-\s*([A-Z]+)\//i.exec(doc.documentNumber)?.[1] ?? '';
  const suggestedNumber = generateNextDocumentNumber(doc.type, doc.date, existingNumbers);

  function handleTypeSwitch(nextType: DocumentType) {
    if (nextType === doc.type) return;
    const matchesOldStampDefault = doc.includeStamp === (doc.type !== 'invoice');
    onClearEditingRecord();

    onChange({
      ...doc,
      type: nextType,
      documentNumber: isAutoNumber
        ? generateNextDocumentNumber(nextType, doc.date, existingNumbers)
        : doc.documentNumber,
      includeStamp: matchesOldStampDefault ? nextType !== 'invoice' : doc.includeStamp,
    });
  }

  function handleDateChange(nextDate: string) {
    onChange({
      ...doc,
      date: nextDate,
      documentNumber: isAutoNumber
        ? generateNextDocumentNumber(doc.type, nextDate, existingNumbers)
        : doc.documentNumber,
    });
  }

  function handleEnableAutoNumber() {
    onToggleAutoNumber(true);
    onChange({
      ...doc,
      documentNumber: generateNextDocumentNumber(doc.type, doc.date, existingNumbers),
    });
  }

  function handleLoadSample() {
    const sample = SAMPLE_DOCUMENTS[doc.type];
    const today = getTodayIsoDate();
    onClearEditingRecord();
    onToggleAutoNumber(true);
    onChange({
      ...sample,
      date: today,
      documentNumber: generateNextDocumentNumber(doc.type, today, existingNumbers),
      items: sample.items.map((item) => ({ ...item })),
    });
  }

  function handleReset() {
    const fresh = createDefaultDocument(doc.type);
    onClearEditingRecord();
    onToggleAutoNumber(true);
    onChange({
      ...fresh,
      documentNumber: generateNextDocumentNumber(doc.type, fresh.date, existingNumbers),
    });
  }

  function updateItem(id: string, patch: Partial<LineItem>) {
    onChange({
      ...doc,
      items: doc.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  }

  function addItem() {
    onChange({
      ...doc,
      items: [...doc.items, createEmptyLineItem()],
    });
  }

  function removeItem(id: string) {
    if (doc.items.length <= 1) return;
    onChange({
      ...doc,
      items: doc.items.filter((item) => item.id !== id),
    });
  }

  function moveItem(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= doc.items.length) return;
    const nextItems = [...doc.items];
    const [moved] = nextItems.splice(index, 1);
    nextItems.splice(target, 0, moved);
    onChange({ ...doc, items: nextItems });
  }

  return (
    <div className="ui-enter flex flex-col rounded-[12px] border border-[var(--hairline)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] p-4">
        <div className="grid grid-cols-3 gap-1 rounded-[10px] bg-[var(--surface-sunken)] p-1">
          {DOC_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => handleTypeSwitch(t)}
              className={`ui-transition flex h-8 items-center justify-center rounded-[6px] px-3 text-[13px] font-medium active:scale-[0.98] ${
                doc.type === t
                  ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-[var(--shadow-active)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{DOCUMENT_TYPE_LABELS[t]}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] border border-[var(--hairline-strong)] bg-transparent px-3 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] active:scale-[0.98]"
          >
            <FileText className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
            <span>Contoh Word</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] border border-[var(--hairline-strong)] bg-transparent px-3 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Form Body */}
      <div className="space-y-5 p-4">
        {/* Document Metadata */}
        <section className="space-y-3">
          <h2 className="text-[13px] font-medium text-[var(--text-primary)]">
            Informasi dokumen
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                Customer
              </label>
              <CustomerSelector
                customers={customers}
                customerId={doc.customerId}
                customerName={doc.customerName}
                onSelect={({ id, name }) =>
                  onChange({ ...doc, customerId: id, customerName: name })
                }
                onCustomerCreated={onCustomerCreated}
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                  {doc.type === 'penawaran'
                    ? 'No. hal'
                    : doc.type === 'invoice'
                      ? 'No. invoice'
                      : 'No. surat'}
                </label>
                {isAutoNumber && (
                  <span className="text-[12px] tabular-nums text-[var(--accent)]">
                    Otomatis{sequenceSuffix ? ` · ${sequenceSuffix}` : ''}
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={doc.documentNumber}
                  onChange={(e) => {
                    onToggleAutoNumber(false);
                    onChange({ ...doc, documentNumber: e.target.value });
                  }}
                  placeholder={
                    doc.type === 'penawaran'
                      ? '2311-A/P/VJC/26'
                      : doc.type === 'invoice'
                        ? '0912-A/I/VJC/26'
                        : '0812/SJ/VJC/26'
                  }
                  style={duplicateRecord ? { borderColor: 'var(--semantic-negative)' } : undefined}
                  className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
                <button
                  type="button"
                  onClick={handleEnableAutoNumber}
                  title="Hitung nomor otomatis berdasarkan tanggal & riwayat dokumen"
                  className={`ui-transition inline-flex h-9 shrink-0 items-center gap-2 rounded-[8px] border px-3 text-[12px] font-medium active:scale-[0.98] ${
                    isAutoNumber
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--hairline-strong)] bg-[var(--surface-page)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Hash className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>Auto</span>
                </button>
              </div>
              {duplicateRecord && (
                <div
                  className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--hairline)] px-3 py-2 text-[12px] text-[var(--text-primary)]"
                  style={{ backgroundColor: 'var(--semantic-negative-soft)' }}
                >
                  <span className="inline-flex items-center gap-2">
                    <AlertCircle
                      className="h-4 w-4 shrink-0"
                      strokeWidth={1.5}
                      style={{ color: 'var(--semantic-negative)' }}
                    />
                    <span>
                      Nomor sudah digunakan ({duplicateRecord.customerName || duplicateRecord.fileName})
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleEnableAutoNumber}
                    className="font-medium text-[var(--accent)] hover:underline"
                  >
                    Gunakan {suggestedNumber}
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                  Kota
                </label>
                <input
                  type="text"
                  value={doc.city}
                  onChange={(e) => onChange({ ...doc, city: e.target.value })}
                  placeholder="Bogor"
                  className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={doc.date}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-2 text-[13px] tabular-nums text-[var(--text-primary)]"
                />
              </div>
            </div>

            {doc.type === 'penawaran' && (
              <>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Perihal
                  </label>
                  <input
                    type="text"
                    value={doc.subject}
                    onChange={(e) => onChange({ ...doc, subject: e.target.value })}
                    placeholder="Penawaran Harga"
                    className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Teks pembuka
                  </label>
                  <textarea
                    rows={2}
                    value={doc.introText}
                    onChange={(e) => onChange({ ...doc, introText: e.target.value })}
                    className="ui-transition w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                Stempel &amp; tanda tangan
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-[10px] bg-[var(--surface-sunken)] p-1">
                <button
                  type="button"
                  onClick={() => onChange({ ...doc, includeStamp: true })}
                  className={`ui-transition h-8 rounded-[6px] px-3 text-[12px] font-medium active:scale-[0.98] ${
                    doc.includeStamp
                      ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-[var(--shadow-active)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Stempel &amp; tanda tangan VJC
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...doc, includeStamp: false })}
                  className={`ui-transition h-8 rounded-[6px] px-3 text-[12px] font-medium active:scale-[0.98] ${
                    !doc.includeStamp
                      ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-[var(--shadow-active)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Kosongkan
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Line Items Editor */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-[13px] font-medium text-[var(--text-primary)]">
                Daftar barang &amp; jasa
              </h2>
              <span className="text-[12px] tabular-nums text-[var(--text-muted)]">
                {doc.items.length}
              </span>
            </div>
            <button
              type="button"
              onClick={addItem}
              className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] border border-[var(--hairline-strong)] bg-transparent px-3 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.98]"
            >
              <Plus className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
              <span>Tambah item</span>
            </button>
          </div>

          <div className="space-y-3">
            {doc.items.map((item, idx) => {
              const subtotal = computeItemSubtotal(item);
              return (
                <div
                  key={item.id}
                  className="space-y-3 rounded-[8px] border border-[var(--hairline)] bg-[var(--surface-page)] p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] tabular-nums text-[var(--text-muted)]">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveItem(idx, -1)}
                        disabled={idx === 0}
                        title="Pindah ke atas"
                        aria-label={`Pindah item ${idx + 1} ke atas`}
                        className="ui-transition inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-primary)] disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(idx, 1)}
                        disabled={idx === doc.items.length - 1}
                        title="Pindah ke bawah"
                        aria-label={`Pindah item ${idx + 1} ke bawah`}
                        className="ui-transition inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-primary)] disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        disabled={doc.items.length <= 1}
                        title="Hapus item"
                        aria-label={`Hapus item ${idx + 1}`}
                        className="ui-transition inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-raised)] hover:text-[var(--semantic-negative)] disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor={`item-description-${item.id}`}
                        className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
                      >
                        Deskripsi barang
                      </label>
                      <textarea
                        id={`item-description-${item.id}`}
                        rows={Math.max(2, Math.min(8, item.description.split(/\r\n|\r|\n/).length))}
                        value={item.description}
                        onChange={(e) => updateItem(item.id, { description: e.target.value })}
                        placeholder="Nama atau spesifikasi barang (Enter untuk baris baru)"
                        className="ui-transition w-full resize-y rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 py-2 text-[13px] leading-snug text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                      />
                    </div>

                    {doc.type === 'surat_jalan' ? (
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                            Qty
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={item.qty}
                            onChange={(e) =>
                              updateItem(item.id, {
                                qty: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 text-[13px] tabular-nums text-[var(--text-primary)]"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                            Keterangan (serial number / catatan)
                          </label>
                          <input
                            type="text"
                            value={item.notes}
                            onChange={(e) => updateItem(item.id, { notes: e.target.value })}
                            placeholder="Contoh: CBT01913354100240"
                            className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="grid grid-cols-12 gap-2">
                          <div className="col-span-5">
                            <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                              Harga satuan (Rp)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={item.unitPrice ?? ''}
                              onChange={(e) => {
                                const raw = e.target.value;
                                updateItem(item.id, {
                                  unitPrice: raw === '' ? null : Math.max(0, Number(raw) || 0),
                                });
                              }}
                              placeholder={doc.type === 'invoice' ? 'Opsional' : '0'}
                              className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 text-[13px] tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                            />
                          </div>
                          <div className="col-span-3">
                            <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                              Qty
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={item.qty}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  qty: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 text-[13px] tabular-nums text-[var(--text-primary)]"
                            />
                          </div>
                          <div className="col-span-4">
                            <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                              Subtotal
                            </label>
                            <div className="flex h-9 items-center justify-end rounded-[8px] border border-[var(--hairline)] bg-[var(--surface-sunken)] px-3 text-[13px] font-medium tabular-nums text-[var(--text-primary)]">
                              {formatRupiah(subtotal)}
                            </div>
                          </div>
                        </div>

                        {doc.type === 'invoice' && item.unitPrice == null && (
                          <div>
                            <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                              Subtotal manual (jika harga satuan dikosongkan)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={item.manualSubtotal ?? ''}
                              onChange={(e) => {
                                const raw = e.target.value;
                                updateItem(item.id, {
                                  manualSubtotal:
                                    raw === '' ? null : Math.max(0, Number(raw) || 0),
                                });
                              }}
                              placeholder="Nominal subtotal lump-sum"
                              className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 text-[13px] tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Live Grand Total, Tax & Terbilang */}
        {doc.type !== 'surat_jalan' && (
          <section className="space-y-3 rounded-[8px] border border-[var(--hairline)] bg-[var(--surface-sunken)] p-4">
            {doc.type === 'invoice' && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] pb-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-medium text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={Boolean(doc.includeTax)}
                    onChange={(e) =>
                      onChange({
                        ...doc,
                        includeTax: e.target.checked,
                        taxRate: doc.taxRate ?? DEFAULT_INVOICE_TAX_RATE,
                      })
                    }
                    className="h-4 w-4 rounded-[4px] border-[var(--hairline-strong)] accent-[var(--accent)]"
                  />
                  <span>Sertakan pajak (PPN)</span>
                </label>

                {doc.includeTax && (
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] text-[var(--text-secondary)]">Tarif (%)</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={doc.taxRate ?? DEFAULT_INVOICE_TAX_RATE}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        onChange({
                          ...doc,
                          taxRate: Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) : 0,
                        });
                      }}
                      className="ui-transition h-8 w-20 rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-2 text-right text-[12px] tabular-nums text-[var(--text-primary)]"
                    />
                  </div>
                )}
              </div>
            )}

            {totals.includeTax && (
              <div className="space-y-1 text-[12px]">
                <div className="flex items-center justify-between text-[var(--text-secondary)]">
                  <span>Subtotal</span>
                  <span className="tabular-nums text-[var(--text-primary)]">
                    {formatRupiah(totals.subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--text-secondary)]">
                  <span>{formatTaxLabel(totals.taxRate)}</span>
                  <span className="tabular-nums text-[var(--text-primary)]">
                    {formatRupiah(totals.taxAmount)}
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                Grand total
              </span>
              <span className="text-[20px] leading-7 font-medium tabular-nums text-[var(--text-primary)]">
                {formatRupiah(totals.grandTotal)}
              </span>
            </div>

            {doc.type === 'invoice' && (
              <div className="border-t border-[var(--hairline)] pt-3">
                <p className="text-[12px] text-[var(--text-secondary)]">
                  Terbilang otomatis:{' '}
                  <span className="font-medium text-[var(--text-primary)]">{autoTerbilang}</span>
                </p>
                <input
                  type="text"
                  value={doc.terbilangOverride}
                  onChange={(e) => onChange({ ...doc, terbilangOverride: e.target.value })}
                  placeholder={`Override terbilang (opsional): ${autoTerbilang}`}
                  className="ui-transition mt-2 h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            )}
          </section>
        )}

        {/* Collapsible Watermark, Signer & Footer Settings */}
        <section className="rounded-[8px] border border-[var(--hairline)]">
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className="ui-transition flex h-10 w-full items-center justify-between px-3 text-left text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
          >
            <span>Tanda tangan, stempel &amp; catatan</span>
            {showSettings ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
            )}
          </button>

          {showSettings && (
            <div className="space-y-3 border-t border-[var(--hairline)] p-3">
              <div className="flex flex-wrap gap-4">
                <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-medium text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={doc.includeWatermark}
                    onChange={(e) => onChange({ ...doc, includeWatermark: e.target.checked })}
                    className="h-4 w-4 rounded-[4px] border-[var(--hairline-strong)] accent-[var(--accent)]"
                  />
                  <span>Watermark VJC</span>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Nama penandatangan
                  </label>
                  <input
                    type="text"
                    value={doc.signerName}
                    onChange={(e) => onChange({ ...doc, signerName: e.target.value })}
                    className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] text-[var(--text-primary)]"
                  />
                </div>

                {doc.type === 'invoice' && (
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                      No. telepon penandatangan
                    </label>
                    <input
                      type="text"
                      value={doc.signerPhone}
                      onChange={(e) => onChange({ ...doc, signerPhone: e.target.value })}
                      className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] tabular-nums text-[var(--text-primary)]"
                    />
                  </div>
                )}

                {doc.type !== 'penawaran' && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                      Nama penerima (kosongkan untuk garis kosong)
                    </label>
                    <input
                      type="text"
                      value={doc.receiverName}
                      onChange={(e) => onChange({ ...doc, receiverName: e.target.value })}
                      placeholder="(________________________)"
                      className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                )}
              </div>

              {doc.type === 'penawaran' && (
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                      Catatan penawaran baris 1
                    </label>
                    <input
                      type="text"
                      value={doc.penawaranNote1}
                      onChange={(e) => onChange({ ...doc, penawaranNote1: e.target.value })}
                      className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                      Catatan penawaran baris 2
                    </label>
                    <input
                      type="text"
                      value={doc.penawaranNote2}
                      onChange={(e) => onChange({ ...doc, penawaranNote2: e.target.value })}
                      className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] text-[var(--text-primary)]"
                    />
                  </div>
                </div>
              )}

              {doc.type !== 'surat_jalan' && (
                <div className="space-y-3 border-t border-[var(--hairline)] pt-3">
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                      Syarat &amp; ketentuan footer
                    </label>
                    <input
                      type="text"
                      value={doc.footerTerms}
                      onChange={(e) => onChange({ ...doc, footerTerms: e.target.value })}
                      className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                      Info rekening pembayaran
                    </label>
                    <input
                      type="text"
                      value={doc.footerPayment}
                      onChange={(e) => onChange({ ...doc, footerPayment: e.target.value })}
                      className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                        Keterangan sah
                      </label>
                      <input
                        type="text"
                        value={doc.footerValidity}
                        onChange={(e) => onChange({ ...doc, footerValidity: e.target.value })}
                        className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                        Penutup
                      </label>
                      <input
                        type="text"
                        value={doc.footerClosing}
                        onChange={(e) => onChange({ ...doc, footerClosing: e.target.value })}
                        className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="sticky bottom-0 z-10 flex flex-wrap gap-2 rounded-b-[12px] border-t border-[var(--hairline)] bg-[var(--surface-card)] p-4">
        {doc.type === 'penawaran' && (
          <button
            type="button"
            onClick={onConvertToInvoice}
            disabled={isSaving}
            title="Ubah penawaran ini menjadi draf Invoice baru"
            className="ui-transition inline-flex h-9 items-center justify-center gap-2 rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)] px-3 text-[13px] font-medium text-[var(--accent)] hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FileOutput className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>Jadikan Invoice</span>
          </button>
        )}
        <button
          type="button"
          onClick={onSaveToBucket}
          disabled={isSaving || Boolean(duplicateRecord) || !doc.documentNumber.trim()}
          className="ui-transition inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-[8px] bg-[var(--btn-primary-bg)] px-4 text-[13px] font-medium text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={1.5} />
          ) : (
            <FileCheck2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          )}
          <span>{isSaving ? 'Menyimpan PDF' : 'Simpan & buat PDF'}</span>
        </button>
      </div>
    </div>
  );
}
