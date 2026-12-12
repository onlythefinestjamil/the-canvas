import test from 'node:test';
import assert from 'node:assert/strict';

const { startCheckout, planInfo } = await import('../../src/lib/billing.ts');

test('checkout stays closed when no processor is configured', async () => {
  assert.equal(planInfo('promax').price, 99);
  assert.deepEqual(await startCheckout('free'), { ok: true });
  const paid = await startCheckout('pro');
  assert.equal(paid.ok, false);
  assert.match(paid.error, /No charge was made/);
  assert.match(paid.error, /plan was not changed/);
});
