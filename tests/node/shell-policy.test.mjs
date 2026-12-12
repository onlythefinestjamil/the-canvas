import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  cleanSaveRequest,
  cleanSaveBuffer,
  cleanProviderKeys,
  contentSecurityPolicy,
  navigationAllowed,
} = require('../../electron/shell-policy.js');

test('save requests reject traversal and odd extensions', () => {
  assert.deepEqual(cleanSaveRequest({ defaultName: 'shot.png', extension: 'PNG' }), {
    defaultName: 'shot.png',
    extension: 'png',
  });
  assert.equal(cleanSaveRequest({ defaultName: '../secret.png', extension: 'png' }).defaultName, 'secret.png');
  assert.equal(cleanSaveRequest({ defaultName: 'ok', extension: 'png.exe' }), null);
  assert.equal(cleanSaveRequest({ defaultName: 'a\0b', extension: 'png' }), null);
  assert.equal(cleanSaveBuffer({ defaultName: 'a.png', extension: 'png', buffer: { byteLength: 4 } }).extension, 'png');
  assert.equal(cleanSaveBuffer({ defaultName: 'a.png', extension: 'png', buffer: { byteLength: 60_000_000 } }), null);
});

test('provider key IPC drops unsafe ids and huge values', () => {
  const clean = cleanProviderKeys({
    openai: '  sk-test  ',
    '../x': 'nope',
    __proto__: 'nope',
    empty: '   ',
    huge: 'x'.repeat(5000),
  });
  assert.deepEqual(clean, { openai: 'sk-test' });
  assert.equal(cleanProviderKeys(['nope']), null);
  assert.equal(cleanProviderKeys(null), null);
});

test('navigation and CSP stay on the app origin', () => {
  const prod = contentSecurityPolicy(false);
  assert.match(prod, /object-src 'none'/);
  assert.match(prod, /frame-ancestors 'none'/);
  assert.match(prod, /script-src 'self'/);
  assert.equal(prod.includes('*'), false);
  assert.equal(navigationAllowed('http://127.0.0.1:5173/', { dev: true }), true);
  assert.equal(navigationAllowed('https://evil.example/', { dev: true }), false);
  assert.equal(navigationAllowed('file:///tmp/dist/index.html', { appRoot: '/tmp/dist' }), true);
  assert.equal(navigationAllowed('file:///etc/passwd', { appRoot: '/tmp/dist' }), false);
  assert.equal(navigationAllowed('javascript:alert(1)', { dev: true }), false);
});
