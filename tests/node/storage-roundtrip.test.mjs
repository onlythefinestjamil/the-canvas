import test from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
globalThis.localStorage = {
  getItem: (key) => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: (key) => memory.delete(key),
};

const { loadGallery, saveGallery, loadSettings, saveSettings } = await import('../../src/lib/storage.ts');

test('gallery round trip drops blob urls and ignores bad json', () => {
  memory.clear();
  assert.deepEqual(loadGallery(), []);
  saveGallery([
    {
      id: 'gen-1',
      modelId: 'flux',
      modelName: 'Flux',
      category: 'image',
      prompt: 'a ribbon',
      status: 'done',
      createdAt: 1,
      accent: '#fff',
      resultUrl: 'blob:http://local/a',
      thumbnailUrl: 'blob:http://local/a',
    },
  ]);
  const loaded = loadGallery();
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].resultUrl, undefined);
  assert.equal(loaded[0].storedLocally, true);
  memory.set('canvas.gallery.v1', '{');
  assert.deepEqual(loadGallery(), []);
  memory.set('canvas.gallery.v1', '{"no":"array"}');
  assert.deepEqual(loadGallery(), []);
});

test('settings save never writes provider keys', () => {
  memory.clear();
  assert.deepEqual(loadSettings().apiKeys, {});
  saveSettings({ apiKeys: { openai: 'should-not-persist' }, theme: 'dark' });
  const raw = JSON.parse(memory.get('canvas.settings.v1'));
  assert.deepEqual(raw.apiKeys, {});
  memory.set('canvas.settings.v1', '{');
  assert.deepEqual(loadSettings().apiKeys, {});
});
