export type DocumentType = 'penawaran' | 'invoice' | 'surat_jalan';

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  penawaran: 'Penawaran',
  invoice: 'Invoice',
  surat_jalan: 'Surat Jalan',
};

export type DatabaseConnectionStatus = 'connected' | 'migration_required' | 'local';

export interface CustomerRecord {
  id: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  notes: string;
  createdAt: string;
  storageProvider?: 'supabase' | 'local';
}

export interface LineItem {
  id: string;
  description: string;
  unitPrice: number | null;
  qty: number;
  manualSubtotal?: number | null;
  notes: string;
}

export interface DocumentData {
  type: DocumentType;
  city: string;
  date: string; // ISO YYYY-MM-DD
  customerId?: string | null;
  customerName: string;
  documentNumber: string;
  subject: string; // Penawaran Perihal
  introText: string; // Penawaran opening paragraph
  items: LineItem[];
  includeTax?: boolean; // Invoice tax (PPN) row toggle
  taxRate?: number; // Invoice tax percentage (default 11)
  terbilangOverride: string; // Invoice manual override; empty = auto-computed
  includeStamp: boolean;
  includeWatermark: boolean;
  signerName: string;
  signerPhone: string;
  receiverName: string;
  penawaranNote1: string;
  penawaranNote2: string;
  footerTerms: string;
  footerPayment: string;
  footerValidity: string;
  footerClosing: string;
}

export interface SavedDocumentRecord {
  id: string;
  type: DocumentType;
  documentNumber: string;
  customerId?: string | null;
  customerName: string;
  date: string;
  grandTotal: number | null;
  fileName: string;
  filePath: string;
  fileSize: number;
  storageProvider: 'supabase' | 'local';
  createdAt: string;
  payload?: DocumentData;
}
