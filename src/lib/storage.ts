import type { GenItem, Settings } from '../types';

const GALLERY_KEY = 'canvas.gallery.v1';
const SETTINGS_KEY = 'canvas.settings.v1';

/**
 * blob: URLs die on reload. Drop them from localStorage and remember that the
 * bytes, if we saved them, live in IndexedDB under the item id.
 */
export function galleryRecordForStorage(item: GenItem): GenItem {
  const url = item.resultUrl || '';
  const thumb = item.thumbnailUrl || '';
  if (item.storedLocally || url.startsWith('blob:') || thumb.startsWith('blob:')) {
    const next: GenItem = { ...item, storedLocally: true };
    delete next.resultUrl;
    delete next.thumbnailUrl;
    return next;
  }
  return item;
}

export function reviveGalleryItem(item: GenItem): GenItem {
  return galleryRecordForStorage(item);
}

export function loadGallery(): GenItem[] {
  try {
    const raw = localStorage.getItem(GALLERY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(reviveGalleryItem) : [];
  } catch {
    return [];
  }
}

export function saveGallery(items: GenItem[]): void {
  try {
    const stored = items.slice(0, 500).map(galleryRecordForStorage);
    localStorage.setItem(GALLERY_KEY, JSON.stringify(stored));
  } catch {
    /* quota — ignore */
  }
}

export function mergeKeySources(
  bundled: Record<string, string>,
  stored: Record<string, string> | undefined,
): Record<string, string> {
  return { ...filledKeys(bundled), ...filledKeys(stored) };
}

function filledKeys(keys: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!keys) return out;
  for (const [id, val] of Object.entries(keys)) {
    if (typeof val === 'string' && val.trim()) out[id] = val.trim();
  }
  return out;
}

function readStoredSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { apiKeys: {}, theme: 'dark' };
    const stored = JSON.parse(raw) as Settings;
    return { ...stored, apiKeys: filledKeys(stored.apiKeys), theme: 'dark' };
  } catch {
    return { apiKeys: {}, theme: 'dark' };
  }
}

export function loadSettings(): Settings {
  return withoutKeys(readStoredSettings());
}

/** Persists theme and other settings. Provider keys are never written here. */
export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(withoutKeys(s)));
  } catch {
    /* ignore */
  }
}

function withoutKeys(s: Settings): Settings {
  return { ...s, apiKeys: {} };
}

/**
 * Provider keys live in the OS-encrypted safeStorage file, reached over IPC.
 * Plaintext copies already in localStorage are copied there and then removed.
 * There is no VITE_* key path. If encryption is unavailable, keys are not kept on disk.
 */
export async function loadSettingsSecure(): Promise<Settings> {
  const stored = readStoredSettings();
  const legacy = filledKeys(stored.apiKeys);
  const api = typeof window !== 'undefined' ? window.canvasAPI : undefined;
  if (!api?.loadProviderKeys || !api.saveProviderKeys) {
    saveSettings(stored);
    return withoutKeys(stored);
  }
  const result = await api.loadProviderKeys();
  if (!result.ok) {
    saveSettings(stored);
    return withoutKeys(stored);
  }
  const migrated = mergeKeySources(result.keys || {}, legacy);
  if (Object.keys(legacy).length) {
    const saved = await api.saveProviderKeys(migrated);
    if (!saved.ok) return { ...stored, apiKeys: migrated };
  }
  saveSettings(stored);
  return { ...stored, apiKeys: migrated };
}

export async function saveSettingsSecure(s: Settings): Promise<void> {
  const api = typeof window !== 'undefined' ? window.canvasAPI : undefined;
  if (!api?.saveProviderKeys) {
    saveSettings(s);
    throw new Error('Provider keys could not be encrypted on this machine.');
  }
  const saved = await api.saveProviderKeys(s.apiKeys);
  saveSettings(s);
  if (!saved.ok) throw new Error('Provider keys could not be encrypted on this machine.');
}
