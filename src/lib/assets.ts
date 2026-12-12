import type { GenItem, HistoryEntry } from '../types';

const DB_NAME = 'canvas.assets.v1';
const STORE = 'blobs';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Copy a remote or data URL into IndexedDB so a later reload does not depend on the provider. */
export async function persistAsset(id: string, url: string): Promise<boolean> {
  if (!id || !url) return false;
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    const blob = await res.blob();
    if (!blob.size) return false;
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function loadAssetUrl(id: string): Promise<string | null> {
  if (!id || typeof indexedDB === 'undefined') return null;
  try {
    const db = await openDb();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!blob) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function hydrateGallery(items: GenItem[]): Promise<GenItem[]> {
  return Promise.all(items.map(async (item) => {
    if (!item.storedLocally) return item;
    const url = await loadAssetUrl(item.id);
    if (!url) {
      const missing: GenItem = {
        ...item,
        storedLocally: false,
        status: 'error',
        error: 'Saved preview is missing. Generate it again.',
      };
      delete missing.resultUrl;
      delete missing.thumbnailUrl;
      return missing;
    }
    const restored: GenItem = {
      ...item,
      resultUrl: url,
      thumbnailUrl: url,
      storedLocally: true,
      status: item.status === 'error' ? 'done' : item.status,
    };
    delete restored.error;
    return restored;
  }));
}

export async function hydrateHistory(entries: HistoryEntry[]): Promise<HistoryEntry[]> {
  return Promise.all(entries.map(async (entry) => {
    if (!entry.storedLocally) return entry;
    const url = await loadAssetUrl(entry.id);
    if (!url) {
      const missing: HistoryEntry = { ...entry, storedLocally: false };
      delete missing.resultUrl;
      return missing;
    }
    return { ...entry, resultUrl: url, storedLocally: true };
  }));
}
