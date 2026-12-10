import type { CustomerRecord, SavedDocumentRecord } from '../types/document';

const DB_NAME = 'vjc-pdf-bucket';
const DB_VERSION = 2;
const FILES_STORE = 'files';
const CUSTOMERS_STORE = 'customers';
const CUSTOMERS_SEEDED_KEY = 'vjc-local-customers-seeded';

interface StoredBucketItem {
  record: SavedDocumentRecord;
  pdfBytes: ArrayBuffer;
}

const DEFAULT_SEED_CUSTOMERS: CustomerRecord[] = [
  {
    id: 'local-seed-contoh-1',
    name: 'PT. Contoh Mitra Nusantara',
    address: '',
    phone: '',
    email: '',
    notes: '',
    createdAt: '2026-11-23T00:00:00.000Z',
    storageProvider: 'local',
  },
  {
    id: 'local-seed-contoh-2',
    name: 'PT. Contoh Karya Mandiri',
    address: '',
    phone: '',
    email: '',
    notes: '',
    createdAt: '2026-12-08T00:00:00.000Z',
    storageProvider: 'local',
  },
];

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(FILES_STORE)) {
        db.createObjectStore(FILES_STORE, { keyPath: 'record.id' });
      }
      if (!db.objectStoreNames.contains(CUSTOMERS_STORE)) {
        db.createObjectStore(CUSTOMERS_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka IndexedDB.'));
  });
}

export async function putLocalFile(record: SavedDocumentRecord, pdfBlob: Blob): Promise<void> {
  const pdfBytes = await pdfBlob.arrayBuffer();
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(FILES_STORE, 'readwrite');
    tx.objectStore(FILES_STORE).put({ record, pdfBytes } satisfies StoredBucketItem);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Gagal menyimpan PDF ke penyimpanan lokal.'));
  });
  db.close();
}

export async function listLocalFiles(): Promise<SavedDocumentRecord[]> {
  const db = await openDb();
  const items = await new Promise<StoredBucketItem[]>((resolve, reject) => {
    const tx = db.transaction(FILES_STORE, 'readonly');
    const req = tx.objectStore(FILES_STORE).getAll();
    req.onsuccess = () => resolve((req.result as StoredBucketItem[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error('Gagal membaca arsip PDF lokal.'));
  });
  db.close();
  return items
    .map((item) => item.record)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function getLocalFileBlob(id: string): Promise<Blob> {
  const db = await openDb();
  const item = await new Promise<StoredBucketItem | undefined>((resolve, reject) => {
    const tx = db.transaction(FILES_STORE, 'readonly');
    const req = tx.objectStore(FILES_STORE).get(id);
    req.onsuccess = () => resolve(req.result as StoredBucketItem | undefined);
    req.onerror = () => reject(req.error ?? new Error('Gagal membaca file PDF lokal.'));
  });
  db.close();
  if (!item) {
    throw new Error('File PDF tidak ditemukan di bucket lokal.');
  }
  return new Blob([item.pdfBytes], { type: 'application/pdf' });
}

export async function deleteLocalFile(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(FILES_STORE, 'readwrite');
    tx.objectStore(FILES_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Gagal menghapus file PDF lokal.'));
  });
  db.close();
}

export async function putLocalCustomer(customer: CustomerRecord): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(CUSTOMERS_STORE, 'readwrite');
    tx.objectStore(CUSTOMERS_STORE).put(customer);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Gagal menyimpan customer ke penyimpanan lokal.'));
  });
  db.close();
}

export async function listLocalCustomers(): Promise<CustomerRecord[]> {
  const db = await openDb();
  let items = await new Promise<CustomerRecord[]>((resolve, reject) => {
    const tx = db.transaction(CUSTOMERS_STORE, 'readonly');
    const req = tx.objectStore(CUSTOMERS_STORE).getAll();
    req.onsuccess = () => resolve((req.result as CustomerRecord[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error('Gagal membaca daftar customer lokal.'));
  });

  const alreadySeeded =
    typeof window !== 'undefined' && window.localStorage.getItem(CUSTOMERS_SEEDED_KEY) === '1';

  if (items.length === 0 && !alreadySeeded) {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CUSTOMERS_STORE, 'readwrite');
      const store = tx.objectStore(CUSTOMERS_STORE);
      for (const seed of DEFAULT_SEED_CUSTOMERS) {
        store.put(seed);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Gagal mengisi customer awal.'));
    });
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(CUSTOMERS_SEEDED_KEY, '1');
    }
    items = [...DEFAULT_SEED_CUSTOMERS];
  } else if (items.length > 0 && !alreadySeeded && typeof window !== 'undefined') {
    window.localStorage.setItem(CUSTOMERS_SEEDED_KEY, '1');
  }

  db.close();
  return items.sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

export async function deleteLocalCustomer(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(CUSTOMERS_STORE, 'readwrite');
    tx.objectStore(CUSTOMERS_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Gagal menghapus customer lokal.'));
  });
  db.close();
}

/** Purges all locally cached fallback PDFs and customer records (used during sign-out). */
export async function clearLocalBucketData(): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(CUSTOMERS_SEEDED_KEY);
    } catch {
      // Ignore storage access errors
    }
  }
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([FILES_STORE, CUSTOMERS_STORE], 'readwrite');
      tx.objectStore(FILES_STORE).clear();
      tx.objectStore(CUSTOMERS_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Gagal membersihkan data lokal.'));
    });
    db.close();
  } catch {
    // Fallback to deleting the IndexedDB database if opening stores fails
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  }
}
