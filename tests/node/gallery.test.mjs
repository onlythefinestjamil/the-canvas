import test from 'node:test';
import assert from 'node:assert/strict';

const { galleryRecordForStorage } = await import('../../src/lib/storage.ts');

test('localStorage records do not keep blob urls', () => {
  const stored = galleryRecordForStorage({
    id: 'gen-1',
    modelId: 'flux',
    modelName: 'Flux',
    category: 'image',
    prompt: 'a ribbon',
    status: 'done',
    createdAt: 1,
    accent: '#fff',
    resultUrl: 'blob:http://localhost/abc',
    thumbnailUrl: 'blob:http://localhost/abc',
  });
  assert.equal(stored.resultUrl, undefined);
  assert.equal(stored.thumbnailUrl, undefined);
  assert.equal(stored.storedLocally, true);
  assert.equal(stored.prompt, 'a ribbon');
});

test('remote urls stay until a local copy exists', () => {
  const stored = galleryRecordForStorage({
    id: 'gen-2',
    modelId: 'dalle3',
    modelName: 'DALL·E 3',
    category: 'image',
    prompt: 'a wave',
    status: 'done',
    createdAt: 2,
    accent: '#fff',
    resultUrl: 'https://example.com/image.png',
  });
  assert.equal(stored.resultUrl, 'https://example.com/image.png');
  assert.equal(stored.storedLocally, undefined);
});
