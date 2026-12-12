import type { GenItem, ImageAdjustments } from '../types';
import { renderAdjustedPng } from './adjust';

async function bytesForItem(item: GenItem, adjustments?: ImageAdjustments): Promise<Blob> {
  if (!item.resultUrl) throw new Error('Nothing to download yet.');
  if (item.category === 'image' && adjustments) return renderAdjustedPng(item.resultUrl, adjustments);
  const res = await fetch(item.resultUrl);
  if (!res.ok) throw new Error('Could not read the file to save.');
  return res.blob();
}

/** Save a generated asset to disk via Electron's save dialog, or browser fallback. */
export async function downloadItem(
  item: GenItem,
  adjustments?: ImageAdjustments
): Promise<{ canceled: boolean; filePath?: string }> {
  if (!item.resultUrl) throw new Error('Nothing to download yet.');
  const ext = item.category === 'video' ? 'mp4' : 'png';
  const name = `canvas-${item.id}.${ext}`;
  const blob = await bytesForItem(item, adjustments);

  if (window.canvasAPI?.saveBuffer) {
    try {
      const buf = await blob.arrayBuffer();
      const result = await window.canvasAPI.saveBuffer({ defaultName: name, buffer: buf, extension: ext });
      if (result.filePath) return { canceled: result.canceled, filePath: result.filePath };
      return { canceled: result.canceled };
    } catch (e) {
      console.warn('Electron save failed, falling back to browser download:', e);
    }
  }

  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
  return { canceled: false };
}

/** Copy a generated image to the clipboard (best-effort). */
export async function copyImageToClipboard(item: GenItem, adjustments?: ImageAdjustments): Promise<void> {
  if (item.category !== 'image' || !item.resultUrl) throw new Error('Only images can be copied.');
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('Clipboard API not available in this environment.');
  }
  const blob = await bytesForItem(item, adjustments);
  await navigator.clipboard.write([new ClipboardItem({ [blob.type || 'image/png']: blob })]);
}
