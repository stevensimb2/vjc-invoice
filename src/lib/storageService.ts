import type {
  DatabaseConnectionStatus,
  DocumentData,
  DocumentType,
  SavedDocumentRecord,
} from '../types/document';
import { computeDocumentTotals, normalizeDocumentNumber } from '../utils/formatters';
import { ensureCustomerExists } from './customerService';
import {
  deleteLocalFile,
  getLocalFileBlob,
  listLocalFiles,
  putLocalFile,
} from './localBucketDb';
import {
  isMissingSchemaError,
  isSupabaseConfigured,
  supabase,
  SUPABASE_BUCKET,
} from './supabase';

const DOCUMENT_FOLDERS: DocumentType[] = ['penawaran', 'invoice', 'surat_jalan'];

interface GeneratedDocumentRow {
  id: string;
  doc_type: DocumentType;
  doc_number: string;
  customer_id: string | null;
  customer_name: string;
  doc_date: string;
  grand_total: number | null;
  file_path: string;
  file_name: string;
  file_size: number | null;
  payload: DocumentData | null;
  created_at: string;
}

function mapDbRowToRecord(row: GeneratedDocumentRow): SavedDocumentRecord {
  return {
    id: row.id,
    type: row.doc_type,
    documentNumber: row.doc_number,
    customerId: row.customer_id,
    customerName: row.customer_name,
    date: row.doc_date,
    grandTotal: row.grand_total,
    fileName: row.file_name,
    filePath: row.file_path,
    fileSize: row.file_size ?? 0,
    storageProvider: 'supabase',
    createdAt: row.created_at,
    payload: row.payload ?? undefined,
  };
}

function parseStorageFileFallback(
  folder: DocumentType,
  file: {
    id?: string | null;
    name: string;
    created_at?: string | null;
    updated_at?: string | null;
    metadata?: Record<string, unknown> | null;
  },
): SavedDocumentRecord {
  const cleanBase = file.name.replace(/\.pdf$/i, '');
  const parts = cleanBase.split('_');
  const customerGuess = parts.length > 2 ? parts.slice(2).join(' ').replace(/-/g, ' ') : cleanBase;
  const docNumberGuess = parts.length >= 2 ? parts[1].replace(/-/g, '/') : cleanBase;
  const sizeVal = typeof file.metadata?.size === 'number' ? file.metadata.size : 0;
  const timestamp = file.updated_at || file.created_at || new Date().toISOString();

  return {
    id: file.id || `${folder}/${file.name}`,
    type: folder,
    documentNumber: docNumberGuess,
    customerName: customerGuess,
    date: timestamp.slice(0, 10),
    grandTotal: null,
    fileName: file.name,
    filePath: `${folder}/${file.name}`,
    fileSize: sizeVal,
    storageProvider: 'supabase',
    createdAt: timestamp,
  };
}

/**
 * Saves a generated PDF to the Supabase Storage bucket + database,
 * automatically falling back to IndexedDB if the Supabase schema hasn't been initialized yet.
 */
export async function saveDocumentPdf(
  doc: DocumentData,
  pdfBlob: Blob,
  fileName: string,
): Promise<{
  record: SavedDocumentRecord;
  downloadUrl: string;
  fallbackUsed: boolean;
  dbStatus: DatabaseConnectionStatus;
}> {
  const ensuredCustomer = await ensureCustomerExists(doc.customerName).catch(() => null);
  const linkedCustomerId =
    ensuredCustomer?.storageProvider === 'supabase'
      ? ensuredCustomer.id
      : (doc.customerId ?? null);

  const enrichedDoc: DocumentData = {
    ...doc,
    customerId: linkedCustomerId,
  };

  const filePath = `${doc.type}/${fileName}`;
  const grandTotal = doc.type === 'surat_jalan' ? null : computeDocumentTotals(doc).grandTotal;
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured && supabase) {
    const { error: uploadError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .upload(filePath, pdfBlob, {
        contentType: 'application/pdf',
        upsert: true,
      });

    if (!uploadError) {
      let savedRecord: SavedDocumentRecord = {
        id: filePath,
        type: doc.type,
        documentNumber: doc.documentNumber,
        customerId: linkedCustomerId,
        customerName: doc.customerName,
        date: doc.date,
        grandTotal,
        fileName,
        filePath,
        fileSize: pdfBlob.size,
        storageProvider: 'supabase',
        createdAt: nowIso,
        payload: enrichedDoc,
      };
      let dbStatus: DatabaseConnectionStatus = 'connected';

      const { data: rowData, error: dbError } = await supabase
        .from('generated_documents')
        .upsert(
          {
            doc_type: doc.type,
            doc_number: doc.documentNumber,
            customer_id: linkedCustomerId,
            customer_name: doc.customerName,
            doc_date: doc.date,
            grand_total: grandTotal,
            file_path: filePath,
            file_name: fileName,
            file_size: pdfBlob.size,
            payload: enrichedDoc,
            updated_at: nowIso,
          },
          { onConflict: 'file_path' },
        )
        .select('*')
        .maybeSingle();

      if (!dbError && rowData) {
        savedRecord = mapDbRowToRecord(rowData as GeneratedDocumentRow);
      } else if (isMissingSchemaError(dbError)) {
        dbStatus = 'migration_required';
      }

      let downloadUrl = '';
      const { data: signedData } = await supabase.storage
        .from(SUPABASE_BUCKET)
        .createSignedUrl(filePath, 3600);

      if (signedData?.signedUrl) {
        downloadUrl = signedData.signedUrl;
      } else {
        const { data: publicData } = supabase.storage
          .from(SUPABASE_BUCKET)
          .getPublicUrl(filePath);
        downloadUrl = publicData?.publicUrl || URL.createObjectURL(pdfBlob);
      }

      return {
        record: savedRecord,
        downloadUrl,
        fallbackUsed: false,
        dbStatus,
      };
    }

    if (!isMissingSchemaError(uploadError)) {
      throw new Error(`Gagal upload ke Supabase Bucket: ${uploadError.message}`);
    }
  }

  const localRecord: SavedDocumentRecord = {
    id: filePath,
    type: doc.type,
    documentNumber: doc.documentNumber,
    customerId: linkedCustomerId,
    customerName: doc.customerName,
    date: doc.date,
    grandTotal,
    fileName,
    filePath,
    fileSize: pdfBlob.size,
    storageProvider: 'local',
    createdAt: nowIso,
    payload: enrichedDoc,
  };

  await putLocalFile(localRecord, pdfBlob);
  return {
    record: localRecord,
    downloadUrl: URL.createObjectURL(pdfBlob),
    fallbackUsed: isSupabaseConfigured,
    dbStatus: isSupabaseConfigured ? 'migration_required' : 'local',
  };
}

/** Lists saved PDFs together with live Supabase schema status. */
export async function listSavedDocumentsWithStatus(): Promise<{
  records: SavedDocumentRecord[];
  dbStatus: DatabaseConnectionStatus;
}> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('generated_documents')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) {
      return {
        records: (data as GeneratedDocumentRow[]).map(mapDbRowToRecord),
        dbStatus: 'connected',
      };
    }

    if (isMissingSchemaError(error)) {
      // Check whether the bucket itself exists even if tables haven't been created yet
      const folderResults = await Promise.all(
        DOCUMENT_FOLDERS.map(async (folder) => {
          const { data: files, error: listErr } = await supabase!.storage
            .from(SUPABASE_BUCKET)
            .list(folder, {
              limit: 100,
              sortBy: { column: 'created_at', order: 'desc' },
            });
          if (listErr || !files) return [];
          return files
            .filter((item) => item.name.toLowerCase().endsWith('.pdf'))
            .map((item) => parseStorageFileFallback(folder, item));
        }),
      );

      const bucketRecords = folderResults.flat();
      const localRecords = await listLocalFiles();
      const merged = [...bucketRecords, ...localRecords].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

      return {
        records: merged,
        dbStatus: 'migration_required',
      };
    }

    throw new Error(`Gagal memuat dokumen: ${error?.message ?? 'Kesalahan tidak diketahui'}`);
  }

  return {
    records: await listLocalFiles(),
    dbStatus: 'local',
  };
}

/** Convenience wrapper returning saved document records. */
export async function listSavedDocuments(): Promise<SavedDocumentRecord[]> {
  const { records } = await listSavedDocumentsWithStatus();
  return records;
}

/** Checks live storage/database records for an existing document with the same normalized number. */
export async function findConflictingDocumentByNumber(
  documentNumber: string,
  excludeRecordId?: string | null,
): Promise<{
  id: string;
  documentNumber: string;
  customerName: string;
  type: DocumentType;
} | null> {
  const normalized = normalizeDocumentNumber(documentNumber);
  if (!normalized) return null;

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('generated_documents')
      .select('id, doc_number, customer_name, doc_type');

    if (!error && data) {
      const rows = data as Array<{
        id: string;
        doc_number: string;
        customer_name: string;
        doc_type: DocumentType;
      }>;
      const match = rows.find(
        (row) =>
          row.id !== excludeRecordId &&
          normalizeDocumentNumber(row.doc_number) === normalized,
      );
      return match
        ? {
            id: match.id,
            documentNumber: match.doc_number,
            customerName: match.customer_name,
            type: match.doc_type,
          }
        : null;
    }

    if (!isMissingSchemaError(error)) {
      throw new Error(
        `Gagal memeriksa duplikasi nomor dokumen: ${error?.message ?? 'Kesalahan tidak diketahui'}`,
      );
    }
  }

  const localRecords = await listLocalFiles();
  const localMatch = localRecords.find(
    (rec) =>
      rec.id !== excludeRecordId &&
      normalizeDocumentNumber(rec.documentNumber) === normalized,
  );
  return localMatch
    ? {
        id: localMatch.id,
        documentNumber: localMatch.documentNumber,
        customerName: localMatch.customerName,
        type: localMatch.type,
      }
    : null;
}

/** Downloads the PDF Blob for previewing or saving to disk. */
export async function fetchDocumentBlob(record: SavedDocumentRecord): Promise<Blob> {
  if (record.storageProvider === 'supabase' && supabase) {
    const { data, error } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .download(record.filePath);

    if (error || !data) {
      throw new Error(`Gagal mengunduh file dari Supabase: ${error?.message ?? 'Data kosong'}`);
    }
    return data;
  }

  return getLocalFileBlob(record.id);
}

/** Deletes a saved PDF from Supabase Storage (+ metadata table) or local IndexedDB bucket. */
export async function deleteSavedDocument(record: SavedDocumentRecord): Promise<void> {
  if (record.storageProvider === 'supabase' && supabase) {
    const { error } = await supabase.storage.from(SUPABASE_BUCKET).remove([record.filePath]);
    if (error && !isMissingSchemaError(error)) {
      throw new Error(`Gagal menghapus file dari Supabase Bucket: ${error.message}`);
    }
    try {
      await supabase.from('generated_documents').delete().eq('file_path', record.filePath);
    } catch {
      // Ignore if metadata table doesn't exist yet.
    }
    return;
  }

  await deleteLocalFile(record.id);
}
