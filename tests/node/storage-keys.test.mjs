import test from 'node:test';
import assert from 'node:assert/strict';

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

const storage = memoryStorage();
globalThis.localStorage = storage;
globalThis.window = {};

const { loadSettingsSecure, saveSettings, saveSettingsSecure } = await import('../../src/lib/storage.ts');

const SETTINGS_KEY = 'canvas.settings.v1';

test('localStorage settings do not keep provider keys', () => {
  saveSettings({ apiKeys: { openai: 'should-not-persist' }, theme: 'dark' });
  const raw = storage.getItem(SETTINGS_KEY) || '';
  assert.equal(raw.includes('should-not-persist'), false);
  assert.equal(JSON.parse(raw).apiKeys && Object.keys(JSON.parse(raw).apiKeys).length, 0);
});

test('legacy localStorage keys move into safeStorage and are removed', async () => {
  const saved = [];
  storage.setItem(SETTINGS_KEY, JSON.stringify({ apiKeys: { openai: 'legacy-key' }, theme: 'dark' }));
  globalThis.window = {
    canvasAPI: {
      loadProviderKeys: async () => ({ ok: true, keys: { google: 'already-stored' } }),
      saveProviderKeys: async (keys) => {
        saved.push(keys);
        return { ok: true };
      },
    },
  };
  const settings = await loadSettingsSecure();
  assert.equal(settings.apiKeys.openai, 'legacy-key');
  assert.equal(settings.apiKeys.google, 'already-stored');
  assert.equal(saved.length, 1);
  assert.equal(saved[0].openai, 'legacy-key');
  assert.equal((storage.getItem(SETTINGS_KEY) || '').includes('legacy-key'), false);
});

test('new keys are written only through the safeStorage IPC', async () => {
  let stored = null;
  globalThis.window = {
    canvasAPI: {
      saveProviderKeys: async (keys) => {
        stored = keys;
        return { ok: true };
      },
    },
  };
  await saveSettingsSecure({ apiKeys: { stability: 'entered-key' }, theme: 'dark' });
  assert.equal(stored.stability, 'entered-key');
  assert.equal((storage.getItem(SETTINGS_KEY) || '').includes('entered-key'), false);
});

test('a failed safeStorage write keeps the legacy copy for the next attempt', async () => {
  storage.setItem(SETTINGS_KEY, JSON.stringify({ apiKeys: { openai: 'keep-until-saved' }, theme: 'dark' }));
  globalThis.window = {
    canvasAPI: {
      loadProviderKeys: async () => ({ ok: true, keys: {} }),
      saveProviderKeys: async () => ({ ok: false, reason: 'unavailable' }),
    },
  };
  const settings = await loadSettingsSecure();
  assert.equal(settings.apiKeys.openai, 'keep-until-saved');
  assert.match(storage.getItem(SETTINGS_KEY) || '', /keep-until-saved/);
});

test('without safeStorage, leftover plaintext keys are removed', async () => {
  storage.setItem(SETTINGS_KEY, JSON.stringify({ apiKeys: { openai: 'leftover-key' }, theme: 'dark' }));
  globalThis.window = {};
  const settings = await loadSettingsSecure();
  assert.deepEqual(settings.apiKeys, {});
  assert.equal((storage.getItem(SETTINGS_KEY) || '').includes('leftover-key'), false);
  await assert.rejects(
    () => saveSettingsSecure({ apiKeys: { openai: 'new-key' }, theme: 'dark' }),
    /encrypted/,
  );
  assert.equal((storage.getItem(SETTINGS_KEY) || '').includes('new-key'), false);
});
