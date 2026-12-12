import type { ImageAdjustments } from '../types';

export const NEUTRAL_ADJUSTMENTS: ImageAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  zoom: 100,
};

export function adjustmentsChangePixels(adjustments: ImageAdjustments): boolean {
  return (
    adjustments.brightness !== 100 ||
    adjustments.contrast !== 100 ||
    adjustments.saturation !== 100 ||
    adjustments.zoom !== 100
  );
}

/** CSS filter string that matches the editor preview. Zoom is applied as a crop or letterbox. */
export function filterCss(adjustments: ImageAdjustments): string {
  return `brightness(${adjustments.brightness}%) contrast(${adjustments.contrast}%) saturate(${adjustments.saturation}%)`;
}

export interface Crop {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/** Zoom above 100% crops toward the center. Zoom at or below 100% uses the full frame. */
export function cropForZoom(width: number, height: number, zoomPercent: number): Crop {
  const zoom = Math.min(200, Math.max(50, zoomPercent)) / 100;
  const scale = Math.max(zoom, 1);
  const sw = width / scale;
  const sh = height / scale;
  return {
    sx: (width - sw) / 2,
    sy: (height - sh) / 2,
    sw,
    sh,
  };
}

/** Where the cropped source is drawn. Zoom below 100% letterboxes the full frame. */
export function destSize(width: number, height: number, zoomPercent: number): { dw: number; dh: number; dx: number; dy: number } {
  const zoom = Math.min(200, Math.max(50, zoomPercent)) / 100;
  if (zoom >= 1) return { dw: width, dh: height, dx: 0, dy: 0 };
  return {
    dw: width * zoom,
    dh: height * zoom,
    dx: (width - width * zoom) / 2,
    dy: (height - height * zoom) / 2,
  };
}

export async function renderAdjustedPng(url: string, adjustments: ImageAdjustments): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not read the image to save.');
  const source = await response.blob();
  if (!adjustmentsChangePixels(adjustments)) return source;

  const bitmap = await createImageBitmap(source);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not prepare the image export.');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.filter = filterCss(adjustments);
  const crop = cropForZoom(bitmap.width, bitmap.height, adjustments.zoom);
  const dest = destSize(bitmap.width, bitmap.height, adjustments.zoom);
  ctx.drawImage(bitmap, crop.sx, crop.sy, crop.sw, crop.sh, dest.dx, dest.dy, dest.dw, dest.dh);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not encode the adjusted image.');
  return blob;
}
