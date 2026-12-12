import test from 'node:test';
import assert from 'node:assert/strict';

const { adjustmentsChangePixels, cropForZoom, destSize, filterCss } = await import('../../src/lib/adjust.ts');

test('neutral adjustments do not change pixels', () => {
  assert.equal(adjustmentsChangePixels({ brightness: 100, contrast: 100, saturation: 100, zoom: 100 }), false);
  assert.equal(adjustmentsChangePixels({ brightness: 120, contrast: 100, saturation: 100, zoom: 100 }), true);
});

test('filter string matches the preview', () => {
  assert.equal(filterCss({ brightness: 80, contrast: 110, saturation: 90, zoom: 100 }), 'brightness(80%) contrast(110%) saturate(90%)');
});

test('zoom crops the center and zoom-out letterboxes', () => {
  const crop = cropForZoom(200, 100, 200);
  assert.equal(crop.sw, 100);
  assert.equal(crop.sh, 50);
  assert.equal(crop.sx, 50);
  assert.equal(crop.sy, 25);
  const dest = destSize(200, 100, 50);
  assert.equal(dest.dw, 100);
  assert.equal(dest.dh, 50);
  assert.equal(dest.dx, 50);
  assert.equal(dest.dy, 25);
});
