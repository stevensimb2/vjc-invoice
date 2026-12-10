import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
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
  onLoadToEditor: (payload: DocumentData, recordId?: string) => void;
  onCreateNew: (type: DocumentType, customer?: CustomerRecord) => void;
  onOpenSetup: () => void;
  onCustomerChanged: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

type FilterType = 'all' | DocumentType;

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
        err instanceof Error ? err.message : 'Gagal membuka pratinjau PDF',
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
        err instanceof Error ? err.message : 'Gagal mengunduh file PDF',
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
      onNotify('success', `Dokumen ${record.fileName} dihapus`);
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal menghapus file PDF',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!newCustomerName.trim()) {
      onNotify('error', 'Nama customer wajib diisi');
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
      onNotify('success', `Customer "${customer.name}" ditambahkan ke daftar`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal menambah customer',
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
      onNotify('success', `Customer "${customer.name}" dihapus`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal menghapus customer',
      );
    }
  }

  const penawaranPct = stats.total > 0 ? (stats.penawaranCount / stats.total) * 100 : 0;
  const invoicePct = stats.total > 0 ? (stats.invoiceCount / stats.total) * 100 : 0;
  const suratJalanPct = stats.total > 0 ? (stats.suratJalanCount / stats.total) * 100 : 0;

  return (
    <div className="ui-enter space-y-6">
      {dbStatus === 'migration_required' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--hairline)] bg-[var(--surface-card)] px-4 py-3 text-[13px] text-[var(--text-primary)] shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className="h-4 w-4 shrink-0"
              strokeWidth={1.5}
              style={{ color: 'var(--semantic-warning)' }}
            />
            <span>Schema Supabase belum aktif — berjalan di penyimpanan lokal sementara</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSetup}
              className="ui-transition inline-flex h-8 items-center rounded-[8px] border border-[var(--hairline-strong)] bg-transparent px-3 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.98]"
            >
              Salin SQL
            </button>
            <a
              href={SUPABASE_SQL_EDITOR_URL}
              target="_blank"
              rel="noreferrer"
              className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] border border-[var(--hairline-strong)] bg-transparent px-3 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.98]"
            >
              <span>Buka SQL Editor</span>
              <ExternalLink className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
            </a>
          </div>
        </div>
      )}

      {/* Header bar: one primary CTA + quiet secondary shortcuts */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-[20px] leading-7 font-medium text-[var(--text-primary)]">
            Ringkasan Dokumen
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Vens Jaya Computindo — Penawaran, Invoice, dan Surat Jalan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCreateNew('penawaran')}
            className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] bg-[var(--btn-primary-bg)] px-3 text-[13px] font-medium text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>Buat Dokumen</span>
          </button>

          <button
            type="button"
            onClick={() => onCreateNew('invoice')}
            className="ui-transition inline-flex h-8 items-center rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.98]"
          >
            <span>Invoice</span>
          </button>

          <button
            type="button"
            onClick={() => onCreateNew('surat_jalan')}
            className="ui-transition inline-flex h-8 items-center rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.98]"
          >
            <span>Surat Jalan</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCustomersPanel((prev) => !prev)}
            className={`ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] border px-3 text-[13px] font-medium active:scale-[0.98] ${
              showCustomersPanel
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                : 'border-[var(--hairline-strong)] bg-[var(--surface-card)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
            }`}
          >
            <Users className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
            <span>Customer</span>
            <span className="font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
              {customers.length}
            </span>
          </button>
        </div>
      </div>

      {/* Asymmetric Summary Strip */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="grid grid-cols-1 divide-y divide-[var(--hairline)] rounded-[12px] border border-[var(--hairline)] bg-[var(--surface-card)] shadow-[var(--shadow-card)] sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:col-span-8">
          <div className="p-4">
            <div className="text-[12px] text-[var(--text-muted)]">Nilai invoice</div>
            <p className="mt-2 truncate font-mono text-[22px] leading-7 font-medium tabular-nums text-[var(--text-primary)]">
              {formatRupiah(stats.invoiceTotal)}
            </p>
            <p className="mt-1 text-[12px] tabular-nums text-[var(--text-secondary)]">
              {stats.invoiceCount} invoice tersimpan
            </p>
          </div>

          <div className="p-4">
            <div className="text-[12px] text-[var(--text-muted)]">Nilai penawaran</div>
            <p className="mt-2 truncate font-mono text-[22px] leading-7 font-medium tabular-nums text-[var(--text-primary)]">
              {formatRupiah(stats.penawaranTotal)}
            </p>
            <p className="mt-1 text-[12px] tabular-nums text-[var(--text-secondary)]">
              {stats.penawaranCount} penawaran tersimpan
            </p>
          </div>

          <div className="p-4">
            <div className="text-[12px] text-[var(--text-muted)]">Customer terdaftar</div>
            <p className="mt-2 font-mono text-[22px] leading-7 font-medium tabular-nums text-[var(--text-primary)]">
              {customers.length}
            </p>
            <button
              type="button"
              onClick={() => setShowCustomersPanel((prev) => !prev)}
              className="mt-1 text-[12px] font-medium text-[var(--accent)] hover:underline"
            >
              {showCustomersPanel ? 'Tutup direktori' : 'Kelola direktori'}
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-[12px] border border-[var(--hairline)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)] lg:col-span-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[12px] text-[var(--text-muted)]">Komposisi dokumen</span>
            <span className="font-mono text-[13px] font-medium tabular-nums text-[var(--text-primary)]">
              {stats.total} total
            </span>
          </div>

          <div
            className="mt-3 flex h-2 w-full overflow-hidden rounded-[4px] bg-[var(--surface-sunken)]"
            role="img"
            aria-label={`Penawaran ${stats.penawaranCount}, Invoice ${stats.invoiceCount}, Surat Jalan ${stats.suratJalanCount}`}
          >
            {penawaranPct > 0 && (
              <div
                style={{ width: `${penawaranPct}%`, backgroundColor: 'var(--bar-penawaran)' }}
              />
            )}
            {invoicePct > 0 && (
              <div
                style={{ width: `${invoicePct}%`, backgroundColor: 'var(--bar-invoice)' }}
              />
            )}
            {suratJalanPct > 0 && (
              <div
                style={{ width: `${suratJalanPct}%`, backgroundColor: 'var(--bar-surat-jalan)' }}
              />
            )}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <div>
              <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                <span
                  className="h-2 w-2 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: 'var(--bar-penawaran)' }}
                  aria-hidden="true"
                />
                <span>Penawaran</span>
              </div>
              <div className="mt-1 font-mono text-[12px] font-medium tabular-nums text-[var(--text-primary)]">
                {stats.penawaranCount}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                <span
                  className="h-2 w-2 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: 'var(--bar-invoice)' }}
                  aria-hidden="true"
                />
                <span>Invoice</span>
              </div>
              <div className="mt-1 font-mono text-[12px] font-medium tabular-nums text-[var(--text-primary)]">
                {stats.invoiceCount}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                <span
                  className="h-2 w-2 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: 'var(--bar-surat-jalan)' }}
                  aria-hidden="true"
                />
                <span>Surat Jalan</span>
              </div>
              <div className="mt-1 font-mono text-[12px] font-medium tabular-nums text-[var(--text-primary)]">
                {stats.suratJalanCount}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Expandable Customer Directory */}
      {showCustomersPanel && (
        <section className="ui-enter rounded-[12px] border border-[var(--hairline)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-[14px] font-medium text-[var(--text-primary)]">
                Direktori customer
              </h3>
              <span className="font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
                {customers.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowCustomersPanel(false)}
              aria-label="Tutup direktori customer"
              className="ui-transition inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            </button>
          </div>

          <form
            onSubmit={handleAddCustomer}
            className="mb-4 grid grid-cols-1 gap-2 rounded-[8px] border border-[var(--hairline)] bg-[var(--surface-page)] p-3 sm:grid-cols-12"
          >
            <input
              type="text"
              value={newCustomerName}
              onChange={(e) => setNewCustomerName(e.target.value)}
              placeholder="Nama customer baru"
              className="ui-transition h-9 rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] sm:col-span-4"
            />
            <input
              type="text"
              value={newCustomerPhone}
              onChange={(e) => setNewCustomerPhone(e.target.value)}
              placeholder="No. telepon (opsional)"
              className="ui-transition h-9 rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] sm:col-span-3"
            />
            <input
              type="text"
              value={newCustomerAddress}
              onChange={(e) => setNewCustomerAddress(e.target.value)}
              placeholder="Alamat (opsional)"
              className="ui-transition h-9 rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] sm:col-span-3"
            />
            <button
              type="submit"
              disabled={isSavingCustomer}
              className="ui-transition inline-flex h-9 items-center justify-center gap-2 rounded-[8px] bg-[var(--btn-primary-bg)] px-3 text-[13px] font-medium text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] disabled:opacity-60 sm:col-span-2"
            >
              {isSavingCustomer ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={1.5} />
              ) : (
                <Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              )}
              <span>Tambah</span>
            </button>
          </form>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {customers.map((c) => {
              const docCount = records.filter(
                (r) =>
                  r.customerId === c.id ||
                  r.customerName.trim().toLowerCase() === c.name.trim().toLowerCase(),
              ).length;
              return (
                <div
                  key={c.id}
                  className="flex flex-col justify-between rounded-[8px] border border-[var(--hairline)] bg-[var(--surface-page)] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                        {c.name}
                      </h4>
                      {(c.phone || c.address) && (
                        <p className="mt-1 truncate text-[12px] text-[var(--text-secondary)]">
                          {[c.phone, c.address].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      <p className="mt-1 font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
                        {docCount} dokumen
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomer(c)}
                      title="Hapus customer"
                      aria-label={`Hapus ${c.name}`}
                      className="ui-transition inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-raised)] hover:text-[var(--semantic-negative)]"
                    >
                      <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onCreateNew('penawaran', c)}
                      className="ui-transition inline-flex h-7 items-center rounded-[6px] border border-[var(--hairline)] bg-[var(--surface-card)] px-2 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                    >
                      <span>Penawaran</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCreateNew('invoice', c)}
                      className="ui-transition inline-flex h-7 items-center rounded-[6px] border border-[var(--hairline)] bg-[var(--surface-card)] px-2 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                    >
                      <span>Invoice</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCreateNew('surat_jalan', c)}
                      className="ui-transition inline-flex h-7 items-center rounded-[6px] border border-[var(--hairline)] bg-[var(--surface-card)] px-2 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                    >
                      <span>Surat Jalan</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Documents Ledger Table */}
      <section className="overflow-hidden rounded-[12px] border border-[var(--hairline)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]">
        <div className="flex flex-col gap-3 border-b border-[var(--hairline)] p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-[10px] bg-[var(--surface-sunken)] p-1">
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
                className={`ui-transition inline-flex h-8 items-center gap-2 rounded-[6px] px-3 text-[13px] font-medium active:scale-[0.98] ${
                  filterType === pill.id
                    ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-[var(--shadow-active)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{pill.label}</span>
                <span className="font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
                  {pill.count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterCustomer}
              onChange={(e) => setFilterCustomer(e.target.value)}
              aria-label="Filter customer"
              className="ui-transition h-8 rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] font-medium text-[var(--text-primary)]"
            >
              <option value="all">Semua customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-56">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 shrink-0 -translate-y-1/2 text-[var(--text-muted)]"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nomor atau customer"
                className="ui-transition h-8 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] pr-3 pl-9 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] border border-[var(--hairline-strong)] bg-transparent px-3 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.98] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 shrink-0 text-[var(--text-muted)] ${isLoading ? 'animate-spin' : ''}`}
                strokeWidth={1.5}
              />
              <span>Muat ulang</span>
            </button>
          </div>
        </div>

        {isLoading && records.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-[var(--text-secondary)]">
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[var(--text-muted)]" strokeWidth={1.5} />
            <p className="mt-3 text-[13px]">Memuat daftar dokumen</p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--hairline)] bg-[var(--surface-page)] text-[var(--text-muted)]">
              <FileCheck2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            </div>
            <h3 className="mt-3 text-[14px] font-medium text-[var(--text-primary)]">
              {records.length === 0
                ? 'Belum ada dokumen PDF tersimpan'
                : 'Tidak ada dokumen yang cocok'}
            </h3>
            <p className="mt-1 max-w-md text-[13px] text-[var(--text-secondary)]">
              {records.length === 0
                ? 'Buat Penawaran, Invoice, atau Surat Jalan untuk mulai mencatat arsip'
                : 'Ubah filter jenis dokumen, customer, atau kata kunci pencarian'}
            </p>
            {records.length === 0 && (
              <button
                type="button"
                onClick={() => onCreateNew('penawaran')}
                className="ui-transition mt-4 inline-flex h-8 items-center gap-2 rounded-[8px] bg-[var(--btn-primary-bg)] px-3 text-[13px] font-medium text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98]"
              >
                <Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>Buat dokumen pertama</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--hairline)] text-[12px] font-medium text-[var(--text-muted)]">
                  <th className="py-3 pr-3 pl-4">Nomor dokumen</th>
                  <th className="px-3 py-3">Jenis</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3">Tanggal</th>
                  <th className="px-3 py-3 text-right">Total</th>
                  <th className="px-3 py-3">Penyimpanan</th>
                  <th className="py-3 pr-4 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                {filteredRecords.map((rec) => {
                  const busy = busyId === rec.id;
                  return (
                    <tr
                      key={rec.id}
                      className="ui-transition hover:bg-[var(--surface-hover)]"
                    >
                      <td className="py-3 pr-3 pl-4">
                        <div className="font-mono text-[13px] font-medium tabular-nums text-[var(--text-primary)]">
                          {rec.documentNumber || '-'}
                        </div>
                        <div className="mt-1 font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
                          {rec.fileName} · {formatFileSize(rec.fileSize)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[13px] text-[var(--text-secondary)]">
                        {DOCUMENT_TYPE_LABELS[rec.type]}
                      </td>
                      <td className="px-3 py-3 text-[13px] text-[var(--text-primary)]">
                        {rec.customerName || '-'}
                      </td>
                      <td className="px-3 py-3 font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                        {formatIndonesianDate(rec.date, true)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[13px] font-medium tabular-nums text-[var(--text-primary)]">
                        {rec.grandTotal != null ? formatRupiah(rec.grandTotal) : '-'}
                      </td>
                      <td className="px-3 py-3 text-[12px] text-[var(--text-muted)]">
                        {rec.storageProvider === 'supabase' ? 'Supabase' : 'Lokal'}
                      </td>
                      <td className="py-3 pr-4 pl-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handlePreview(rec)}
                            disabled={busy}
                            title="Pratinjau PDF"
                            aria-label={`Pratinjau ${rec.fileName}`}
                            className="ui-transition inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-transparent text-[var(--text-muted)] hover:border-[var(--hairline)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-primary)] disabled:opacity-50"
                          >
                            {busy ? (
                              <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={1.5} />
                            ) : (
                              <Eye className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(rec)}
                            disabled={busy}
                            title="Unduh PDF"
                            aria-label={`Unduh ${rec.fileName}`}
                            className="ui-transition inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-transparent text-[var(--text-muted)] hover:border-[var(--hairline)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-primary)] disabled:opacity-50"
                          >
                            <Download className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                          </button>
                          {rec.payload && (
                            <button
                              type="button"
                              onClick={() => onLoadToEditor(rec.payload!, rec.id)}
                              disabled={busy}
                              title="Muat ke editor"
                              className="ui-transition inline-flex h-8 items-center gap-2 rounded-[6px] border border-transparent px-2 text-[12px] font-medium text-[var(--text-secondary)] hover:border-[var(--hairline)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-primary)] disabled:opacity-50"
                            >
                              <UploadCloud className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                              <span>Edit</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteDoc(rec)}
                            disabled={busy}
                            title="Hapus PDF"
                            aria-label={`Hapus ${rec.fileName}`}
                            className="ui-transition inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-transparent text-[var(--text-muted)] hover:border-[var(--hairline)] hover:bg-[var(--surface-raised)] hover:text-[var(--semantic-negative)] disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="ui-enter flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[12px] border border-[var(--hairline)] bg-[var(--surface-card)] shadow-[var(--shadow-float)]">
            <div className="flex items-center justify-between border-b border-[var(--hairline)] px-4 py-3">
              <div>
                <h3 className="font-mono text-[13px] font-medium text-[var(--text-primary)]">
                  {previewModal.record.fileName}
                </h3>
                <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                  {previewModal.record.customerName} ·{' '}
                  <span className="font-mono tabular-nums">
                    {previewModal.record.documentNumber}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewModal.url}
                  download={previewModal.record.fileName}
                  className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] bg-[var(--btn-primary-bg)] px-3 text-[12px] font-medium text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98]"
                >
                  <Download className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>Unduh</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewModal(null)}
                  aria-label="Tutup pratinjau"
                  className="ui-transition inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                </button>
              </div>
            </div>

            <iframe
              src={previewModal.url}
              title={previewModal.record.fileName}
              className="h-full w-full flex-1 bg-[var(--surface-sunken)]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
