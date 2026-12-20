/**
 * Local browser-side intake queue for uploaded evidence files.
 *
 * Uses IndexedDB (not sessionStorage) because structured-cloneable File/Blob objects
 * can exceed the ~5 MB Web Storage quota when users upload 3–10 files up to 5 MB each.
 */

export const MIN_UPLOAD_FILES = 3;
export const MAX_UPLOAD_FILES = 10;
export const MAX_UPLOAD_FILE_BYTES = 5 * 1024 * 1024;

const DB_NAME = 'buktitagih_uploads';
const DB_VERSION = 1;
const STORE_NAME = 'batches';

export interface StoredUploadFile {
  evidence_id: string;
  file_name: string;
  mime_type: string;
  sha256: string;
  blob: Blob;
}

export interface UploadBatch {
  caseId: string;
  createdAt: number;
  files: StoredUploadFile[];
  contextHeader: string;
  recipientEmail: string;
  autoRedactPii: boolean;
  story: string;
  lenderName: string;
  selectedIssues: string[];
}

function openUploadDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'caseId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Gagal membuka penyimpanan lokal.'));
    request.onblocked = () => reject(new Error('Penyimpanan lokal browser sedang terkunci.'));
  });
}

function runBatchTransaction<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openUploadDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        const request = action(store);
        let result: T;
        request.onsuccess = () => {
          result = request.result;
        };
        request.onerror = () => reject(request.error || new Error('Operasi penyimpanan lokal gagal.'));
        tx.oncomplete = () => {
          db.close();
          resolve(result);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error || new Error('Transaksi penyimpanan lokal gagal.'));
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error || new Error('Transaksi penyimpanan lokal dibatalkan.'));
        };
      }),
  );
}

export async function saveUploadBatch(batch: UploadBatch): Promise<void> {
  await runBatchTransaction('readwrite', (store) => store.put(batch));
}

export async function getUploadBatch(caseId: string): Promise<UploadBatch | null> {
  const result = await runBatchTransaction<UploadBatch | undefined>('readonly', (store) =>
    store.get(caseId) as IDBRequest<UploadBatch | undefined>,
  );
  return result ?? null;
}

export async function deleteUploadBatch(caseId: string): Promise<void> {
  await runBatchTransaction('readwrite', (store) => store.delete(caseId));
}
