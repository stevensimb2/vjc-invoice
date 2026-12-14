import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Loader2, Plus, X } from 'lucide-react';
import { DocumentForm } from './components/DocumentForm';
import { DocumentPreview } from './components/DocumentPreview';
import { LoginPage } from './components/LoginPage';
import { Navbar, type AppTab } from './components/Navbar';
import { OverviewDashboard } from './components/OverviewDashboard';
import { SupabaseSetupModal } from './components/SupabaseSetupModal';
import { convertPenawaranToInvoice, createDefaultDocument } from './data/defaults';
import { useAuth } from './hooks/useAuth';
import { useTheme } from './hooks/useTheme';
import { listCustomers } from './lib/customerService';
import { generateDocumentPdf } from './lib/pdfGenerator';
import {
  findConflictingDocumentByNumber,
  listSavedDocumentsWithStatus,
  saveDocumentPdf,
} from './lib/storageService';
import type {
  CustomerRecord,
  DatabaseConnectionStatus,
  DocumentData,
  DocumentType,
  SavedDocumentRecord,
} from './types/document';
import {
  findDuplicateDocumentNumber,
  generateNextDocumentNumber,
  sanitizePdfDownloadFileName,
} from './utils/formatters';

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
  a.download = sanitizePdfDownloadFileName(fileName);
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
  const auth = useAuth();
  const [doc, setDoc] = useState<DocumentData>(() => createDefaultDocument('penawaran'));
  const [isAutoNumber, setIsAutoNumber] = useState(true);
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [savedDocs, setSavedDocs] = useState<SavedDocumentRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<DatabaseConnectionStatus>('local');
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSetupOpen, setIsSetupOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const otherExistingNumbers = useMemo(
    () =>
      savedDocs
        .filter((d) => d.id !== editingRecordId)
        .map((d) => d.documentNumber),
    [savedDocs, editingRecordId],
  );

  const duplicateRecord = useMemo(
    () => findDuplicateDocumentNumber(doc.documentNumber, savedDocs, editingRecordId),
    [doc.documentNumber, savedDocs, editingRecordId],
  );

  const refreshData = useCallback(async () => {
    if (!auth.session) return;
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
        message: err instanceof Error ? err.message : 'Gagal memuat data dokumen dan customer',
      });
    } finally {
      setIsLoadingList(false);
    }
  }, [auth.session]);

  useEffect(() => {
    if (auth.session) {
      void refreshData();
    } else {
      setSavedDocs([]);
      setCustomers([]);
      setDoc(createDefaultDocument('penawaran'));
      setIsAutoNumber(true);
      setEditingRecordId(null);
      setDbStatus('local');
      setActiveTab('overview');
      setToast(null);
    }
  }, [auth.session, refreshData]);

  // Keep auto-numbered documentNumber synced with existing records when auto mode is active
  useEffect(() => {
    if (!isAutoNumber) return;
    const nextNumber = generateNextDocumentNumber(doc.type, doc.date, otherExistingNumbers);
    if (nextNumber !== doc.documentNumber) {
      setDoc((prev) => ({ ...prev, documentNumber: nextNumber }));
    }
  }, [isAutoNumber, doc.type, doc.date, doc.documentNumber, otherExistingNumbers]);

  function handleCustomerCreated(customer: CustomerRecord) {
    setCustomers((prev) => {
      if (prev.some((c) => c.id === customer.id)) return prev;
      return [...prev, customer].sort((a, b) => a.name.localeCompare(b.name, 'id'));
    });
  }

  async function handleSaveToBucket() {
    if (!doc.documentNumber.trim()) {
      setToast({
        type: 'error',
        message: 'Nomor dokumen wajib diisi',
      });
      return;
    }

    if (duplicateRecord) {
      setToast({
        type: 'error',
        message: `Nomor "${doc.documentNumber}" sudah digunakan oleh dokumen lain (${duplicateRecord.customerName || duplicateRecord.fileName})`,
      });
      return;
    }

    setIsSaving(true);
    try {
      const liveConflict = await findConflictingDocumentByNumber(
        doc.documentNumber,
        editingRecordId,
      );
      if (liveConflict) {
        await refreshData();
        setToast({
          type: 'error',
          message: `Nomor "${doc.documentNumber}" sudah digunakan oleh dokumen lain (${liveConflict.customerName || liveConflict.documentNumber})`,
        });
        return;
      }

      const { blob, fileName } = await generateDocumentPdf(doc);
      const { record, downloadUrl, fallbackUsed } = await saveDocumentPdf(
        doc,
        blob,
        fileName,
        editingRecordId,
      );

      const localUrl = URL.createObjectURL(blob);
      triggerBrowserDownload(localUrl, fileName);
      setTimeout(() => URL.revokeObjectURL(localUrl), 1000);

      // Pause auto-numbering on the currently visible saved doc so its number stays as saved
      setIsAutoNumber(false);
      setEditingRecordId(record.id);

      const updatedNumbers = Array.from(new Set([...otherExistingNumbers, doc.documentNumber]));
      const nextNum = generateNextDocumentNumber(doc.type, doc.date, updatedNumbers);

      await refreshData();

      setToast({
        type: 'success',
        message:
          record.storageProvider === 'supabase'
            ? `PDF "${fileName}" tersimpan ke Supabase`
            : fallbackUsed
              ? `PDF "${fileName}" tersimpan lokal (jalankan SQL setup untuk sinkronisasi Supabase)`
              : `PDF "${fileName}" tersimpan lokal`,
        downloadUrl,
        fileName,
        nextNumber: nextNum,
        nextType: doc.type,
      });
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyimpan PDF',
      });
    } finally {
      setIsSaving(false);
    }
  }

  function handleLoadToEditor(payload: DocumentData, recordId?: string) {
    setIsAutoNumber(false);
    setEditingRecordId(recordId ?? null);
    setDoc({
      ...payload,
      items: payload.items.map((item) => ({ ...item })),
    });
    setActiveTab('editor');
    setToast({
      type: 'success',
      message: `Dokumen ${payload.documentNumber} dimuat ke editor`,
    });
  }

  function handleCreateNew(type: DocumentType, customer?: CustomerRecord) {
    const fresh = createDefaultDocument(type);
    const allNumbers = savedDocs.map((d) => d.documentNumber);
    const nextNumber = generateNextDocumentNumber(type, fresh.date, allNumbers);
    setEditingRecordId(null);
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

  function handleConvertToInvoice(sourceDoc: DocumentData) {
    const allNumbers = savedDocs.map((d) => d.documentNumber);
    const converted = convertPenawaranToInvoice(sourceDoc, allNumbers);
    setEditingRecordId(null);
    setIsAutoNumber(true);
    setDoc(converted);
    setActiveTab('editor');
    setToast({
      type: 'success',
      message: sourceDoc.documentNumber.trim()
        ? `Penawaran ${sourceDoc.documentNumber.trim()} dijadikan draf Invoice (${converted.documentNumber})`
        : `Penawaran dijadikan draf Invoice (${converted.documentNumber})`,
    });
  }

  if (auth.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--surface-page)] text-[var(--text-secondary)]">
        <div className="flex items-center gap-2 rounded-[12px] border border-[var(--hairline)] bg-[var(--surface-card)] px-4 py-3 text-[13px] font-medium shadow-[var(--shadow-card)]">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--text-muted)]" strokeWidth={1.5} />
          <span>Memeriksa sesi</span>
        </div>
      </div>
    );
  }

  if (!auth.session) {
    return (
      <LoginPage
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onSignIn={auth.signIn}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--surface-page)] text-[var(--text-primary)]">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        savedCount={savedDocs.length}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        userEmail={auth.user?.email}
        onSignOut={auth.signOut}
      />

      {toast && (
        <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6">
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--hairline)] bg-[var(--surface-card)] px-4 py-3 text-[13px] text-[var(--text-primary)] shadow-[var(--shadow-card)]"
            style={{
              backgroundColor:
                toast.type === 'success'
                  ? 'var(--semantic-positive-soft)'
                  : 'var(--semantic-negative-soft)',
            }}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'success' ? (
                <CheckCircle2
                  className="h-4 w-4 shrink-0"
                  strokeWidth={1.5}
                  style={{ color: 'var(--semantic-positive)' }}
                />
              ) : (
                <AlertCircle
                  className="h-4 w-4 shrink-0"
                  strokeWidth={1.5}
                  style={{ color: 'var(--semantic-negative)' }}
                />
              )}
              <span className="font-medium">{toast.message}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {toast.downloadUrl && toast.fileName && (
                <button
                  type="button"
                  onClick={() => triggerBrowserDownload(toast.downloadUrl!, toast.fileName!)}
                  className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] bg-[var(--btn-primary-bg)] px-3 text-[12px] font-medium text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98]"
                >
                  <Download className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>Unduh PDF</span>
                </button>
              )}
              {toast.nextNumber && toast.nextType && (
                <button
                  type="button"
                  onClick={() => handleCreateNew(toast.nextType!)}
                  className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.98]"
                >
                  <Plus className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                  <span>
                    Buat berikutnya (
                    <span className="tabular-nums">{toast.nextNumber}</span>)
                  </span>
                </button>
              )}
              {toast.type === 'success' && activeTab !== 'overview' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="ui-transition inline-flex h-8 items-center rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] px-3 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.98]"
                >
                  Lihat overview
                </button>
              )}
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Tutup notifikasi"
                className="ui-transition inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {activeTab === 'editor' ? (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <DocumentForm
                doc={doc}
                customers={customers}
                existingNumbers={otherExistingNumbers}
                duplicateRecord={duplicateRecord}
                isAutoNumber={isAutoNumber}
                onToggleAutoNumber={setIsAutoNumber}
                onClearEditingRecord={() => setEditingRecordId(null)}
                onChange={setDoc}
                onCustomerCreated={handleCustomerCreated}
                onConvertToInvoice={() => handleConvertToInvoice(doc)}
                onSaveToBucket={handleSaveToBucket}
                isSaving={isSaving}
              />
            </div>
            <div className="lg:sticky lg:top-[72px] lg:col-span-7">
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
            onConvertToInvoice={handleConvertToInvoice}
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
