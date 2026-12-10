import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Loader2,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  Truck,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { createCustomer, deleteCustomer } from '../lib/customerService';
import { deleteSavedDocument, fetchDocumentBlob } from '../lib/storageService';
import { SUPABASE_SQL_EDITOR_URL } from '../lib/supabase';
import {
  DOCUMENT_TYPE_LABELS,
  type CustomerRecord,
  type DatabaseConnectionStatus,
  type DocumentData,
  type DocumentType,
  type SavedDocumentRecord,
} from '../types/document';
import { formatFileSize, formatIndonesianDate, formatRupiah } from '../utils/formatters';

interface OverviewDashboardProps {
  records: SavedDocumentRecord[];
  customers: CustomerRecord[];
  dbStatus: DatabaseConnectionStatus;
  isLoading: boolean;
  onRefresh: () => void;
  onLoadToEditor: (payload: DocumentData) => void;
  onCreateNew: (type: DocumentType, customer?: CustomerRecord) => void;
  onOpenSetup: () => void;
  onCustomerChanged: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

type FilterType = 'all' | DocumentType;

const TYPE_BADGE_CLASS: Record<DocumentType, string> = {
  penawaran:
    'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
  invoice:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  surat_jalan:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
};

export function OverviewDashboard({
  records,
  customers,
  dbStatus,
  isLoading,
  onRefresh,
  onLoadToEditor,
  onCreateNew,
  onOpenSetup,
  onCustomerChanged,
  onNotify,
}: OverviewDashboardProps) {
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [filterCustomer, setFilterCustomer] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [showCustomersPanel, setShowCustomersPanel] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [isSavingCustomer, setIsSavingCustomer] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewModal, setPreviewModal] = useState<{
    record: SavedDocumentRecord;
    url: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (previewModal?.url) {
        URL.revokeObjectURL(previewModal.url);
      }
    };
  }, [previewModal]);

  const stats = useMemo(() => {
    const penawaran = records.filter((r) => r.type === 'penawaran');
    const invoice = records.filter((r) => r.type === 'invoice');
    const suratJalan = records.filter((r) => r.type === 'surat_jalan');

    const invoiceTotal = invoice.reduce((sum, r) => sum + (r.grandTotal ?? 0), 0);
    const penawaranTotal = penawaran.reduce((sum, r) => sum + (r.grandTotal ?? 0), 0);

    return {
      total: records.length,
      penawaranCount: penawaran.length,
      invoiceCount: invoice.length,
      suratJalanCount: suratJalan.length,
      invoiceTotal,
      penawaranTotal,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((rec) => {
      if (filterType !== 'all' && rec.type !== filterType) return false;
      if (filterCustomer !== 'all') {
        const matchesCustomer =
          rec.customerId === filterCustomer ||
          rec.customerName.trim().toLowerCase() ===
            customers
              .find((c) => c.id === filterCustomer)
              ?.name.trim()
              .toLowerCase();
        if (!matchesCustomer) return false;
      }
      if (!q) return true;
      return (
        rec.documentNumber.toLowerCase().includes(q) ||
        rec.customerName.toLowerCase().includes(q) ||
        rec.fileName.toLowerCase().includes(q)
      );
    });
  }, [records, filterType, filterCustomer, customers, query]);

  async function handlePreview(record: SavedDocumentRecord) {
    setBusyId(record.id);
    try {
      const blob = await fetchDocumentBlob(record);
      const url = URL.createObjectURL(blob);
      setPreviewModal({ record, url });
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal membuka pratinjau PDF.',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDownload(record: SavedDocumentRecord) {
    setBusyId(record.id);
    try {
      const blob = await fetchDocumentBlob(record);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = record.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal mengunduh file PDF.',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteDoc(record: SavedDocumentRecord) {
    if (!window.confirm(`Hapus PDF "${record.fileName}"?`)) return;
    setBusyId(record.id);
    try {
      await deleteSavedDocument(record);
      onNotify('success', `Dokumen ${record.fileName} berhasil dihapus.`);
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal menghapus file PDF.',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!newCustomerName.trim()) {
      onNotify('error', 'Nama customer wajib diisi.');
      return;
    }
    setIsSavingCustomer(true);
    try {
      const { customer } = await createCustomer({
        name: newCustomerName,
        phone: newCustomerPhone,
        address: newCustomerAddress,
      });
      setNewCustomerName('');
      setNewCustomerPhone('');
      setNewCustomerAddress('');
      onCustomerChanged();
      onNotify('success', `Customer "${customer.name}" ditambahkan ke daftar.`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal menambah customer.',
      );
    } finally {
      setIsSavingCustomer(false);
    }
  }

  async function handleDeleteCustomer(customer: CustomerRecord) {
    if (!window.confirm(`Hapus customer "${customer.name}" dari daftar?`)) return;
    try {
      await deleteCustomer(customer);
      onCustomerChanged();
      onNotify('success', `Customer "${customer.name}" dihapus.`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal menghapus customer.',
      );
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Migration Required Notice */}
      {dbStatus === 'migration_required' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-bold">
                Database Supabase (vjc-invoice) belum diinisialisasi
              </p>
              <p className="text-xs opacity-90">
                Saat ini data berjalan di penyimpanan lokal browser sementara. Jalankan{' '}
                <code className="font-semibold">supabase/schema.sql</code> satu kali di
                Supabase SQL Editor agar tabel <strong>customers</strong>,{' '}
                <strong>generated_documents</strong>, dan bucket <strong>documents</strong>{' '}
                aktif.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenSetup}
              className="rounded-xl bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500"
            >
              Lihat &amp; Copy SQL Setup
            </button>
            <a
              href={SUPABASE_SQL_EDITOR_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-slate-800"
            >
              <span>Buka SQL Editor</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Total Dokumen
            </span>
            <div className="rounded-xl bg-indigo-50 p-2 text-[#1d1478] dark:bg-indigo-950/70 dark:text-indigo-300">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stats.penawaranCount} Penawaran &bull; {stats.invoiceCount} Invoice &bull;{' '}
            {stats.suratJalanCount} Surat Jalan
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Total Nilai Invoice
            </span>
            <div className="rounded-xl bg-sky-50 p-2 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
              <Receipt className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatRupiah(stats.invoiceTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Dari {stats.invoiceCount} invoice tersimpan
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Total Nilai Penawaran
            </span>
            <div className="rounded-xl bg-violet-50 p-2 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatRupiah(stats.penawaranTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Dari {stats.penawaranCount} penawaran harga
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Customer Terdaftar
            </span>
            <div className="rounded-xl bg-emerald-50 p-2 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {customers.length}
          </p>
          <button
            type="button"
            onClick={() => setShowCustomersPanel((prev) => !prev)}
            className="mt-1 text-xs font-semibold text-[#1d1478] hover:underline dark:text-indigo-400"
          >
            {showCustomersPanel ? 'Tutup Daftar Customer' : 'Kelola Daftar Customer →'}
          </button>
        </div>
      </section>

      {/* Quick Create Strip */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Buat Dokumen Cepat (Nomor Otomatis)
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCreateNew('penawaran')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1d1478] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#170f61] dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Penawaran Baru</span>
          </button>
          <button
            type="button"
            onClick={() => onCreateNew('invoice')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
          >
            <Receipt className="h-3.5 w-3.5" />
            <span>Invoice Baru</span>
          </button>
          <button
            type="button"
            onClick={() => onCreateNew('surat_jalan')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            <Truck className="h-3.5 w-3.5" />
            <span>Surat Jalan Baru</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCustomersPanel((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Users className="h-3.5 w-3.5" />
            <span>{showCustomersPanel ? 'Sembunyikan Customer' : 'Direktori Customer'}</span>
          </button>
        </div>
      </section>

      {/* Expandable Customer Directory */}
      {showCustomersPanel && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Direktori Customer ({customers.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tambah customer baru atau langsung buat dokumen untuk customer terpilih.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleAddCustomer}
            className="mb-4 grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <input
              type="text"
              value={newCustomerName}
              onChange={(e) => setNewCustomerName(e.target.value)}
              placeholder="Nama customer baru *"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-[#1d1478] sm:col-span-4 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <input
              type="text"
              value={newCustomerPhone}
              onChange={(e) => setNewCustomerPhone(e.target.value)}
              placeholder="No. Telepon (opsional)"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-[#1d1478] sm:col-span-3 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <input
              type="text"
              value={newCustomerAddress}
              onChange={(e) => setNewCustomerAddress(e.target.value)}
              placeholder="Alamat (opsional)"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-[#1d1478] sm:col-span-3 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={isSavingCustomer}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1d1478] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#170f61] disabled:opacity-60 sm:col-span-2 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              {isSavingCustomer ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>Tambah</span>
            </button>
          </form>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
            {customers.map((c) => {
              const docCount = records.filter(
                (r) =>
                  r.customerId === c.id ||
                  r.customerName.trim().toLowerCase() === c.name.trim().toLowerCase(),
              ).length;
              return (
                <div
                  key={c.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-800 dark:bg-slate-950/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {c.name}
                      </h3>
                      {(c.phone || c.address) && (
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {[c.phone, c.address].filter(Boolean).join(' • ')}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        {docCount} dokumen tersimpan
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomer(c)}
                      title="Hapus customer"
                      className="rounded-lg p-1 text-rose-500 transition hover:bg-rose-50 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onCreateNew('penawaran', c)}
                      className="rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
                    >
                      + Penawaran
                    </button>
                    <button
                      type="button"
                      onClick={() => onCreateNew('invoice', c)}
                      className="rounded-lg bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/60"
                    >
                      + Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => onCreateNew('surat_jalan', c)}
                      className="rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
                    >
                      + Surat Jalan
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Documents Overview Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Type Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'Semua', count: stats.total },
                { id: 'penawaran', label: 'Penawaran', count: stats.penawaranCount },
                { id: 'invoice', label: 'Invoice', count: stats.invoiceCount },
                { id: 'surat_jalan', label: 'Surat Jalan', count: stats.suratJalanCount },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilterType(pill.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  filterType === pill.id
                    ? 'bg-[#1d1478] text-white dark:bg-indigo-600'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    filterType === pill.id
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            ))}
          </div>

          {/* Customer Filter, Search & Refresh */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterCustomer}
              onChange={(e) => setFilterCustomer(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="all">Semua Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-60">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nomor, customer, file..."
                className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-sm text-slate-900 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Table Content */}
        {isLoading && records.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-500 dark:text-slate-400">
            <Loader2 className="h-7 w-7 animate-spin text-[#1d1478] dark:text-indigo-400" />
            <p className="mt-2 text-sm">Memuat overview dokumen...</p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-2xl bg-slate-100 p-4 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
              <FileCheck2 className="h-8 w-8" />
            </div>
            <h3 className="mt-3 text-base font-bold text-slate-800 dark:text-slate-200">
              {records.length === 0
                ? 'Belum ada dokumen PDF tersimpan'
                : 'Tidak ada dokumen yang cocok'}
            </h3>
            <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
              {records.length === 0
                ? 'Buat Penawaran, Invoice, atau Surat Jalan lalu simpan ke bucket agar muncul di overview ini.'
                : 'Coba ubah filter jenis dokumen, customer, atau kata kunci pencarian.'}
            </p>
            {records.length === 0 && (
              <button
                type="button"
                onClick={() => onCreateNew('penawaran')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#1d1478] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#170f61] dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                <FilePlus2 className="h-4 w-4" />
                <span>Buat Dokumen Pertama</span>
              </button>
            )}
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:text-slate-500">
                  <th className="py-2.5 pr-3">Jenis</th>
                  <th className="px-3 py-2.5">Nomor Dokumen</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Tanggal</th>
                  <th className="px-3 py-2.5">Grand Total</th>
                  <th className="px-3 py-2.5">Penyimpanan</th>
                  <th className="py-2.5 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRecords.map((rec) => {
                  const busy = busyId === rec.id;
                  return (
                    <tr
                      key={rec.id}
                      className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-flex rounded-lg border px-2 py-0.5 text-xs font-semibold ${TYPE_BADGE_CLASS[rec.type]}`}
                        >
                          {DOCUMENT_TYPE_LABELS[rec.type]}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-900 dark:text-slate-100">
                        <div>{rec.documentNumber || '-'}</div>
                        <div className="text-xs font-normal text-slate-400 dark:text-slate-500">
                          {rec.fileName} &bull; {formatFileSize(rec.fileSize)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-slate-700 dark:text-slate-300">
                        {rec.customerName || '-'}
                      </td>
                      <td className="px-3 py-3 text-slate-600 dark:text-slate-400">
                        {formatIndonesianDate(rec.date, true)}
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-800 dark:text-slate-200">
                        {rec.grandTotal != null ? formatRupiah(rec.grandTotal) : '-'}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium ${
                            rec.storageProvider === 'supabase'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {rec.storageProvider === 'supabase' ? (
                            <Database className="h-3 w-3" />
                          ) : (
                            <HardDrive className="h-3 w-3" />
                          )}
                          <span>
                            {rec.storageProvider === 'supabase' ? 'Supabase' : 'Local'}
                          </span>
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handlePreview(rec)}
                            disabled={busy}
                            title="Pratinjau PDF"
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            {busy ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(rec)}
                            disabled={busy}
                            title="Download PDF"
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-[#1d1478] transition hover:bg-indigo-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          {rec.payload && (
                            <button
                              type="button"
                              onClick={() => onLoadToEditor(rec.payload!)}
                              disabled={busy}
                              title="Muat ulang ke editor"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              <UploadCloud className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteDoc(rec)}
                            disabled={busy}
                            title="Hapus PDF"
                            className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* PDF Preview Modal */}
      {previewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
          <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:border dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {previewModal.record.fileName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {previewModal.record.customerName} &bull;{' '}
                  {previewModal.record.documentNumber}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewModal.url}
                  download={previewModal.record.fileName}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1d1478] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#170f61] dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download PDF</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewModal(null)}
                  className="rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <iframe
              src={previewModal.url}
              title={previewModal.record.fileName}
              className="h-full w-full flex-1 bg-slate-100 dark:bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
}
