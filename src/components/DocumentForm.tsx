import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Download,
  FileCheck2,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { createDefaultDocument, createEmptyLineItem, SAMPLE_DOCUMENTS } from '../data/defaults';
import {
  DOCUMENT_TYPE_LABELS,
  type CustomerRecord,
  type DocumentData,
  type DocumentType,
  type LineItem,
} from '../types/document';
import {
  computeGrandTotal,
  computeItemSubtotal,
  formatRupiah,
  formatTerbilang,
  generateNextDocumentNumber,
} from '../utils/formatters';
import { CustomerSelector } from './CustomerSelector';

interface DocumentFormProps {
  doc: DocumentData;
  customers: CustomerRecord[];
  existingNumbers: string[];
  isAutoNumber: boolean;
  onToggleAutoNumber: (auto: boolean) => void;
  onChange: (next: DocumentData) => void;
  onCustomerCreated: (customer: CustomerRecord) => void;
  onSaveToBucket: () => void;
  onDownloadOnly: () => void;
  isSaving: boolean;
  isDownloading: boolean;
}

const DOC_TYPES: DocumentType[] = ['penawaran', 'invoice', 'surat_jalan'];

export function DocumentForm({
  doc,
  customers,
  existingNumbers,
  isAutoNumber,
  onToggleAutoNumber,
  onChange,
  onCustomerCreated,
  onSaveToBucket,
  onDownloadOnly,
  isSaving,
  isDownloading,
}: DocumentFormProps) {
  const [showSettings, setShowSettings] = useState(false);

  const grandTotal = computeGrandTotal(doc.items);
  const autoTerbilang = formatTerbilang(grandTotal);

  const sequenceSuffix = /-\s*([A-Z]+)\//i.exec(doc.documentNumber)?.[1] ?? '';

  function handleTypeSwitch(nextType: DocumentType) {
    if (nextType === doc.type) return;
    const matchesOldStampDefault = doc.includeStamp === (doc.type !== 'invoice');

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
    onToggleAutoNumber(false);
    onChange({
      ...sample,
      items: sample.items.map((item) => ({ ...item })),
    });
  }

  function handleReset() {
    const fresh = createDefaultDocument(doc.type);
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
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Type Switcher + Preset Toolbar */}
      <div className="border-b border-slate-200 p-4 sm:p-5 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid grid-cols-3 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {DOC_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeSwitch(t)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  doc.type === t
                    ? 'bg-[#1d1478] text-white shadow-sm dark:bg-indigo-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {DOCUMENT_TYPE_LABELS[t]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-800 transition hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Isi Contoh Word</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* Form Body */}
      <div className="space-y-6 p-4 sm:p-5">
        {/* Document Metadata */}
        <section className="space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Informasi Dokumen
          </h2>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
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
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {doc.type === 'penawaran'
                    ? 'No. Hal'
                    : doc.type === 'invoice'
                      ? 'No. Invoice'
                      : 'No. Surat'}
                </label>
                {isAutoNumber && (
                  <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-[#1d1478] dark:bg-indigo-950/70 dark:text-indigo-300">
                    Otomatis{sequenceSuffix ? ` • ${sequenceSuffix}` : ''}
                  </span>
                )}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={doc.documentNumber}
                  onChange={(e) => {
                    onToggleAutoNumber(false);
                    onChange({ ...doc, documentNumber: e.target.value });
                  }}
                  placeholder="0912/I/VJC/26"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1d1478] focus:ring-2 focus:ring-[#1d1478]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:ring-indigo-400/20"
                />
                <button
                  type="button"
                  onClick={handleEnableAutoNumber}
                  title="Hitung nomor otomatis berdasarkan tanggal & riwayat dokumen"
                  className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                    isAutoNumber
                      ? 'border-indigo-200 bg-indigo-50 text-[#1d1478] dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300'
                      : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>Auto</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Kota
                </label>
                <input
                  type="text"
                  value={doc.city}
                  onChange={(e) => onChange({ ...doc, city: e.target.value })}
                  placeholder="Bogor"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1d1478] focus:ring-2 focus:ring-[#1d1478]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:ring-indigo-400/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={doc.date}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1d1478] focus:ring-2 focus:ring-[#1d1478]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:ring-indigo-400/20"
                />
              </div>
            </div>

            {doc.type === 'penawaran' && (
              <>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Perihal
                  </label>
                  <input
                    type="text"
                    value={doc.subject}
                    onChange={(e) => onChange({ ...doc, subject: e.target.value })}
                    placeholder="Penawaran Harga"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1d1478] focus:ring-2 focus:ring-[#1d1478]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:ring-indigo-400/20"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Teks Pembuka
                  </label>
                  <textarea
                    rows={3}
                    value={doc.introText}
                    onChange={(e) => onChange({ ...doc, introText: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1d1478] focus:ring-2 focus:ring-[#1d1478]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:ring-indigo-400/20"
                  />
                </div>
              </>
            )}
          </div>
        </section>

        {/* Line Items Editor */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Item Barang / Jasa ({doc.items.length})
            </h2>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1 rounded-lg bg-[#1d1478] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#170f61] dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Item</span>
            </button>
          </div>

          <div className="space-y-3">
            {doc.items.map((item, idx) => {
              const subtotal = computeItemSubtotal(item);
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-slate-700"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="inline-flex items-center rounded-md bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-900 dark:bg-sky-950/80 dark:text-sky-300">
                      Item #{idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveItem(idx, -1)}
                        disabled={idx === 0}
                        title="Pindah ke atas"
                        className="rounded-lg p-1 text-slate-500 transition hover:bg-white hover:text-slate-800 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(idx, 1)}
                        disabled={idx === doc.items.length - 1}
                        title="Pindah ke bawah"
                        className="rounded-lg p-1 text-slate-500 transition hover:bg-white hover:text-slate-800 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        disabled={doc.items.length <= 1}
                        title="Hapus item"
                        className="rounded-lg p-1 text-rose-500 transition hover:bg-rose-50 disabled:opacity-30 dark:text-rose-400 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Description / Nama Barang
                      </label>
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => updateItem(item.id, { description: e.target.value })}
                        placeholder="Nama atau spesifikasi barang"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-[#1d1478] focus:ring-2 focus:ring-[#1d1478]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-indigo-400"
                      />
                    </div>

                    {doc.type === 'surat_jalan' ? (
                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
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
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-[#1d1478] focus:ring-2 focus:ring-[#1d1478]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-indigo-400"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                            Keterangan (Serial Number / Catatan)
                          </label>
                          <input
                            type="text"
                            value={item.notes}
                            onChange={(e) => updateItem(item.id, { notes: e.target.value })}
                            placeholder="Contoh: CBT01913354100240"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-[#1d1478] focus:ring-2 focus:ring-[#1d1478]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-indigo-400"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="grid grid-cols-12 gap-2.5">
                          <div className="col-span-5">
                            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                              Unit Price (Rp)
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
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-[#1d1478] focus:ring-2 focus:ring-[#1d1478]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-indigo-400"
                            />
                          </div>
                          <div className="col-span-3">
                            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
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
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-[#1d1478] focus:ring-2 focus:ring-[#1d1478]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-indigo-400"
                            />
                          </div>
                          <div className="col-span-4">
                            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                              Subtotal
                            </label>
                            <div className="flex h-[34px] items-center rounded-lg border border-sky-200 bg-sky-50 px-2.5 text-xs font-bold text-slate-800 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-200">
                              {formatRupiah(subtotal)}
                            </div>
                          </div>
                        </div>

                        {doc.type === 'invoice' && item.unitPrice == null && (
                          <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                              Subtotal Manual (jika Unit Price dikosongkan)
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
                              placeholder="Masukkan nominal subtotal lump-sum"
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-[#1d1478] focus:ring-2 focus:ring-[#1d1478]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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

        {/* Live Grand Total & Terbilang */}
        {doc.type !== 'surat_jalan' && (
          <section className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 dark:border-sky-900/80 dark:bg-sky-950/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-sky-900 dark:text-sky-300">
                Grand Total
              </span>
              <span className="text-lg font-extrabold text-[#1d1478] dark:text-indigo-300">
                {formatRupiah(grandTotal)}
              </span>
            </div>

            {doc.type === 'invoice' && (
              <div className="mt-2.5 border-t border-sky-200/80 pt-2.5 dark:border-sky-900/80">
                <p className="text-xs italic text-slate-700 dark:text-slate-300">
                  Otomatis: <span className="font-medium">{autoTerbilang}</span>
                </p>
                <input
                  type="text"
                  value={doc.terbilangOverride}
                  onChange={(e) => onChange({ ...doc, terbilangOverride: e.target.value })}
                  placeholder={`Override Terbilang (opsional): ${autoTerbilang}`}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-[#1d1478] focus:ring-2 focus:ring-[#1d1478]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            )}
          </section>
        )}

        {/* Collapsible Signature, Stamp & Footer Settings */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60"
          >
            <span>Pengaturan Tanda Tangan, Stempel &amp; Catatan</span>
            {showSettings ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>

          {showSettings && (
            <div className="space-y-3.5 border-t border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex flex-wrap gap-4">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={doc.includeStamp}
                    onChange={(e) => onChange({ ...doc, includeStamp: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-[#1d1478] focus:ring-[#1d1478] dark:border-slate-600"
                  />
                  <span>Sertakan Stempel &amp; Tanda Tangan VJC</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={doc.includeWatermark}
                    onChange={(e) => onChange({ ...doc, includeWatermark: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-[#1d1478] focus:ring-[#1d1478] dark:border-slate-600"
                  />
                  <span>Sertakan Watermark VJC</span>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Nama Penandatangan
                  </label>
                  <input
                    type="text"
                    value={doc.signerName}
                    onChange={(e) => onChange({ ...doc, signerName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                {doc.type === 'invoice' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      No. Telepon Penandatangan
                    </label>
                    <input
                      type="text"
                      value={doc.signerPhone}
                      onChange={(e) => onChange({ ...doc, signerPhone: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                )}

                {doc.type !== 'penawaran' && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Nama Penerima (kosongkan untuk garis kosong)
                    </label>
                    <input
                      type="text"
                      value={doc.receiverName}
                      onChange={(e) => onChange({ ...doc, receiverName: e.target.value })}
                      placeholder="(________________________)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                )}
              </div>

              {doc.type === 'penawaran' && (
                <div className="grid grid-cols-1 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Catatan Penawaran Baris 1
                    </label>
                    <input
                      type="text"
                      value={doc.penawaranNote1}
                      onChange={(e) => onChange({ ...doc, penawaranNote1: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Catatan Penawaran Baris 2
                    </label>
                    <input
                      type="text"
                      value={doc.penawaranNote2}
                      onChange={(e) => onChange({ ...doc, penawaranNote2: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              {doc.type !== 'surat_jalan' && (
                <div className="space-y-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Syarat &amp; Ketentuan Footer
                    </label>
                    <input
                      type="text"
                      value={doc.footerTerms}
                      onChange={(e) => onChange({ ...doc, footerTerms: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Info Rekening Pembayaran
                    </label>
                    <input
                      type="text"
                      value={doc.footerPayment}
                      onChange={(e) => onChange({ ...doc, footerPayment: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Keterangan Sah
                      </label>
                      <input
                        type="text"
                        value={doc.footerValidity}
                        onChange={(e) => onChange({ ...doc, footerValidity: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Penutup
                      </label>
                      <input
                        type="text"
                        value={doc.footerClosing}
                        onChange={(e) => onChange({ ...doc, footerClosing: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
      <div className="sticky bottom-0 z-10 flex flex-col gap-2 rounded-b-2xl border-t border-slate-200 bg-white/95 p-4 backdrop-blur sm:flex-row dark:border-slate-800 dark:bg-slate-900/95">
        <button
          type="button"
          onClick={onSaveToBucket}
          disabled={isSaving || isDownloading}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1d1478] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#170f61] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
        >
          {isSaving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileCheck2 className="h-4 w-4" />
          )}
          <span>{isSaving ? 'Menyimpan PDF...' : 'Simpan ke Bucket & Buat PDF'}</span>
        </button>

        <button
          type="button"
          onClick={onDownloadOnly}
          disabled={isSaving || isDownloading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {isDownloading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span>Download PDF</span>
        </button>
      </div>
    </div>
  );
}
