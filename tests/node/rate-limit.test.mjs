import test from 'node:test';
import assert from 'node:assert/strict';

const { createLimiter, clientAddress } = await import('../../frontend/src/lib/rate-limit.ts');

test('limiter blocks the same client inside the window', () => {
  const limiter = createLimiter(2, 60_000);
  assert.equal(limiter.allow('gen:a', 1_000), true);
  assert.equal(limiter.allow('gen:a', 1_100), true);
  assert.equal(limiter.allow('gen:a', 1_200), false);
  assert.equal(limiter.allow('gen:b', 1_200), true);
  assert.equal(limiter.allow('gen:a', 62_000), true);
});

test('client address prefers the first forwarded hop', () => {
  const headers = new Headers({ 'x-forwarded-for': '203.0.113.8, 10.0.0.1' });
  assert.equal(clientAddress(headers), '203.0.113.8');
  assert.equal(clientAddress(new Headers()), 'local');
});
