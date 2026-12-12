import test from 'node:test';
import assert from 'node:assert/strict';

const { renderAdjustedPng } = await import('../../src/lib/adjust.ts');

function installDom({ ok = true, context = true, blob = true } = {}) {
  globalThis.fetch = async () => ({
    ok,
    blob: async () => new Blob(['png-bytes']),
  });
  globalThis.createImageBitmap = async () => ({ width: 8, height: 4, close() {} });
  globalThis.document = {
    createElement() {
      return {
        width: 0,
        height: 0,
        getContext() {
          if (!context) return null;
          return { fillStyle: '', fillRect() {}, filter: '', drawImage() {} };
        },
        toBlob(callback) {
          callback(blob ? new Blob(['adjusted']) : null);
        },
      };
    },
  };
}

const changed = { brightness: 110, contrast: 100, saturation: 100, zoom: 100 };
const neutral = { brightness: 100, contrast: 100, saturation: 100, zoom: 100 };

test('adjusted export reads the image and encodes a png', async () => {
  installDom();
  const blob = await renderAdjustedPng('https://example.test/a.png', changed);
  assert.equal(await blob.text(), 'adjusted');
});

test('a neutral export returns the original bytes', async () => {
  installDom();
  const blob = await renderAdjustedPng('https://example.test/a.png', neutral);
  assert.equal(await blob.text(), 'png-bytes');
});

test('export failures stay short', async () => {
  installDom({ ok: false });
  await assert.rejects(() => renderAdjustedPng('https://example.test/a.png', changed), /Could not read the image/);
  installDom({ context: false });
  await assert.rejects(() => renderAdjustedPng('https://example.test/a.png', changed), /Could not prepare/);
  installDom({ blob: false });
  await assert.rejects(() => renderAdjustedPng('https://example.test/a.png', changed), /Could not encode/);
});
