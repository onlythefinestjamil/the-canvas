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

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { apiKeys: { ...bundledKeys() }, theme: 'dark' };
    const stored = JSON.parse(raw) as Settings;
    const merged = mergeKeySources(bundledKeys(), stored.apiKeys);
    return { ...stored, apiKeys: merged };
  } catch {
    return { apiKeys: { ...bundledKeys() }, theme: 'dark' };
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
