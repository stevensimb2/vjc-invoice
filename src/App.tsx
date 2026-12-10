import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Plus, X } from 'lucide-react';
import { DocumentForm } from './components/DocumentForm';
import { DocumentPreview } from './components/DocumentPreview';
import { Navbar, type AppTab } from './components/Navbar';
import { OverviewDashboard } from './components/OverviewDashboard';
import { SupabaseSetupModal } from './components/SupabaseSetupModal';
import { createDefaultDocument, SAMPLE_DOCUMENTS } from './data/defaults';
import { useTheme } from './hooks/useTheme';
import { listCustomers } from './lib/customerService';
import { generateDocumentPdf } from './lib/pdfGenerator';
import { listSavedDocumentsWithStatus, saveDocumentPdf } from './lib/storageService';
import type {
  CustomerRecord,
  DatabaseConnectionStatus,
  DocumentData,
  DocumentType,
  SavedDocumentRecord,
} from './types/document';
import { generateNextDocumentNumber } from './utils/formatters';

interface ToastState {
  type: 'success' | 'error';
  message: string;
  downloadUrl?: string;
  fileName?: string;
  nextNumber?: string;
  nextType?: DocumentType;
}

function triggerBrowserDownload(url: string, fileName: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function combineDbStatus(
  docsStatus: DatabaseConnectionStatus,
  customersStatus: DatabaseConnectionStatus,
): DatabaseConnectionStatus {
  if (docsStatus === 'migration_required' || customersStatus === 'migration_required') {
    return 'migration_required';
  }
  if (docsStatus === 'connected' && customersStatus === 'connected') {
    return 'connected';
  }
  return 'local';
}

export function App() {
  const { isDark, toggleTheme } = useTheme();
  const [doc, setDoc] = useState<DocumentData>(() => ({
    ...SAMPLE_DOCUMENTS.penawaran,
    items: SAMPLE_DOCUMENTS.penawaran.items.map((item) => ({ ...item })),
  }));
  const [isAutoNumber, setIsAutoNumber] = useState(true);
  const [activeTab, setActiveTab] = useState<AppTab>('editor');
  const [savedDocs, setSavedDocs] = useState<SavedDocumentRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [dbStatus, setDbStatus] = useState<DatabaseConnectionStatus>('local');
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSetupOpen, setIsSetupOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const existingNumbers = useMemo(
    () => savedDocs.map((d) => d.documentNumber),
    [savedDocs],
  );

  const refreshData = useCallback(async () => {
    setIsLoadingList(true);
    try {
      const [docsResult, customersResult] = await Promise.all([
        listSavedDocumentsWithStatus(),
        listCustomers(),
      ]);
      setSavedDocs(docsResult.records);
      setCustomers(customersResult.customers);
      setDbStatus(combineDbStatus(docsResult.dbStatus, customersResult.dbStatus));
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal memuat data dokumen & customer.',
      });
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  // Keep auto-numbered documentNumber synced with existing records when auto mode is active
  useEffect(() => {
    if (!isAutoNumber) return;
    const nextNumber = generateNextDocumentNumber(doc.type, doc.date, existingNumbers);
    if (nextNumber !== doc.documentNumber) {
      setDoc((prev) => ({ ...prev, documentNumber: nextNumber }));
    }
  }, [isAutoNumber, doc.type, doc.date, doc.documentNumber, existingNumbers]);

  function handleCustomerCreated(customer: CustomerRecord) {
    setCustomers((prev) => {
      if (prev.some((c) => c.id === customer.id)) return prev;
      return [...prev, customer].sort((a, b) => a.name.localeCompare(b.name, 'id'));
    });
  }

  async function handleSaveToBucket() {
    setIsSaving(true);
    try {
      const { blob, fileName } = await generateDocumentPdf(doc);
      const { record, downloadUrl, fallbackUsed } = await saveDocumentPdf(doc, blob, fileName);

      // Pause auto-numbering on the currently visible saved doc so its number stays as saved
      setIsAutoNumber(false);

      const updatedNumbers = Array.from(new Set([...existingNumbers, doc.documentNumber]));
      const nextNum = generateNextDocumentNumber(doc.type, doc.date, updatedNumbers);

      await refreshData();

      setToast({
        type: 'success',
        message:
          record.storageProvider === 'supabase'
            ? `PDF "${fileName}" berhasil disimpan ke Supabase Bucket & Database.`
            : fallbackUsed
              ? `PDF "${fileName}" disimpan ke Local Bucket (jalankan SQL setup agar tersimpan ke Supabase).`
              : `PDF "${fileName}" tersimpan di Local Bucket.`,
        downloadUrl,
        fileName,
        nextNumber: nextNum,
        nextType: doc.type,
      });
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyimpan PDF.',
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDownloadOnly() {
    setIsDownloading(true);
    try {
      const { blob, fileName } = await generateDocumentPdf(doc);
      const url = URL.createObjectURL(blob);
      triggerBrowserDownload(url, fileName);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal membuat file PDF.',
      });
    } finally {
      setIsDownloading(false);
    }
  }

  function handleLoadToEditor(payload: DocumentData) {
    setIsAutoNumber(false);
    setDoc({
      ...payload,
      items: payload.items.map((item) => ({ ...item })),
    });
    setActiveTab('editor');
    setToast({
      type: 'success',
      message: `Dokumen ${payload.documentNumber} dimuat ke editor.`,
    });
  }

  function handleCreateNew(type: DocumentType, customer?: CustomerRecord) {
    const fresh = createDefaultDocument(type);
    const nextNumber = generateNextDocumentNumber(type, fresh.date, existingNumbers);
    setIsAutoNumber(true);
    setDoc({
      ...fresh,
      customerId: customer?.id ?? null,
      customerName: customer?.name ?? '',
      documentNumber: nextNumber,
    });
    setActiveTab('editor');
    setToast(null);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        savedCount={savedDocs.length}
        dbStatus={dbStatus}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onOpenSetup={() => setIsSetupOpen(true)}
      />

      {toast && (
        <div className="mx-auto max-w-[1600px] px-4 pt-4 sm:px-6">
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-xs ${
              toast.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              )}
              <span className="font-medium">{toast.message}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {toast.downloadUrl && toast.fileName && (
                <button
                  type="button"
                  onClick={() => triggerBrowserDownload(toast.downloadUrl!, toast.fileName!)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download PDF</span>
                </button>
              )}
              {toast.nextNumber && toast.nextType && (
                <button
                  type="button"
                  onClick={() => handleCreateNew(toast.nextType!)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#1d1478] px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-[#170f61] dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Buat Berikutnya ({toast.nextNumber})</span>
                </button>
              )}
              {toast.type === 'success' && activeTab !== 'overview' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-700 dark:bg-slate-900 dark:text-emerald-300 dark:hover:bg-slate-800"
                >
                  Lihat Overview
                </button>
              )}
              <button
                type="button"
                onClick={() => setToast(null)}
                className="rounded-lg p-1 opacity-70 transition hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6">
        {activeTab === 'editor' ? (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <DocumentForm
                doc={doc}
                customers={customers}
                existingNumbers={existingNumbers}
                isAutoNumber={isAutoNumber}
                onToggleAutoNumber={setIsAutoNumber}
                onChange={setDoc}
                onCustomerCreated={handleCustomerCreated}
                onSaveToBucket={handleSaveToBucket}
                onDownloadOnly={handleDownloadOnly}
                isSaving={isSaving}
                isDownloading={isDownloading}
              />
            </div>
            <div className="lg:sticky lg:top-[76px] lg:col-span-7">
              <DocumentPreview doc={doc} />
            </div>
          </div>
        ) : (
          <OverviewDashboard
            records={savedDocs}
            customers={customers}
            dbStatus={dbStatus}
            isLoading={isLoadingList}
            onRefresh={refreshData}
            onLoadToEditor={handleLoadToEditor}
            onCreateNew={handleCreateNew}
            onOpenSetup={() => setIsSetupOpen(true)}
            onCustomerChanged={refreshData}
            onNotify={(type, message) => setToast({ type, message })}
          />
        )}
      </main>

      <SupabaseSetupModal
        isOpen={isSetupOpen}
        dbStatus={dbStatus}
        onClose={() => setIsSetupOpen(false)}
      />
    </div>
  );
}

export default App;
