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
    return {
      ...item,
      resultUrl: undefined,
      thumbnailUrl: undefined,
      storedLocally: true,
    };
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

// Dev-only defaults. Vite drops this branch from production builds, so a
// store build does not inline VITE_* provider secrets into the client bundle.
function bundledKeys(): Record<string, string> {
  if (!import.meta.env.DEV) return {};
  const pairs: [string, string | undefined][] = [
    ['openai', import.meta.env.VITE_OPENAI_API_KEY],
    ['stability', import.meta.env.VITE_STABILITY_API_KEY],
    ['blackforest', import.meta.env.VITE_FAL_API_KEY],
    ['google', import.meta.env.VITE_GOOGLE_API_KEY],
    ['runway', import.meta.env.VITE_RUNWAY_API_KEY],
    ['minimax', import.meta.env.VITE_MINIMAX_API_KEY],
    ['cloudflare', import.meta.env.VITE_CLOUDFLARE_API_KEY],
  ];
  return filledKeys(Object.fromEntries(pairs.filter(([, val]) => !!val)) as Record<string, string>);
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
  const stored = readStoredSettings();
  return { ...stored, apiKeys: mergeKeySources(bundledKeys(), stored.apiKeys) };
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

function withoutKeys(s: Settings): Settings {
  return { ...s, apiKeys: {} };
}

/**
 * In Electron, provider keys live in the OS-encrypted safeStorage file.
 * Plaintext copies already in localStorage are moved there and then removed.
 */
export async function loadSettingsSecure(): Promise<Settings> {
  const stored = readStoredSettings();
  const api = typeof window !== 'undefined' ? window.canvasAPI : undefined;
  if (!api?.loadProviderKeys || !api.saveProviderKeys) {
    return { ...stored, apiKeys: mergeKeySources(bundledKeys(), stored.apiKeys) };
  }
  const result = await api.loadProviderKeys();
  if (!result.ok) return { ...stored, apiKeys: mergeKeySources(bundledKeys(), {}) };
  const legacy = filledKeys(stored.apiKeys);
  if (Object.keys(legacy).length) {
    const migrated = mergeKeySources(result.keys || {}, legacy);
    await api.saveProviderKeys(migrated);
    saveSettings(withoutKeys(stored));
    return { ...stored, apiKeys: mergeKeySources(bundledKeys(), migrated) };
  }
  return { ...stored, apiKeys: mergeKeySources(bundledKeys(), result.keys || {}) };
}

export async function saveSettingsSecure(s: Settings): Promise<void> {
  const api = typeof window !== 'undefined' ? window.canvasAPI : undefined;
  if (api?.saveProviderKeys) {
    const saved = await api.saveProviderKeys(s.apiKeys);
    if (!saved.ok) throw new Error('Provider keys could not be encrypted on this machine.');
    saveSettings(withoutKeys(s));
    return;
  }
  saveSettings(s);
}
