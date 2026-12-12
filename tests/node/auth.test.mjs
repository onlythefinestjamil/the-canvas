import test from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
globalThis.localStorage = {
  getItem: (key) => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: (key) => memory.delete(key),
};

const { signUp, logIn, logOut, upgradePlan, loadUser, deleteAccount, PBKDF2_ITERATIONS } = await import('../../src/lib/auth.ts');

test('signup stores pbkdf2 and login migrates a sha256 hash', async () => {
  memory.clear();
  const user = await signUp('Ada@Example.com', 'correct horse');
  assert.equal(user.email, 'ada@example.com');
  assert.equal(user.plan, 'free');
  const stored = JSON.parse(memory.get('canvas.users.v1'));
  const hash = stored['ada@example.com'].passwordHash;
  assert.ok(hash.startsWith(`pbkdf2:${PBKDF2_ITERATIONS}:`));
  assert.equal(hash.split(':').length, 4);

  const data = new TextEncoder().encode('ada@example.com\0correct horse');
  const buf = await crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  stored['ada@example.com'].passwordHash = `sha256:${hex}`;
  memory.set('canvas.users.v1', JSON.stringify(stored));

  const again = await logIn('ada@example.com', 'correct horse');
  assert.equal(again.plan, 'free');
  const migrated = JSON.parse(memory.get('canvas.users.v1'))['ada@example.com'].passwordHash;
  assert.ok(migrated.startsWith('pbkdf2:'));
  assert.notEqual(migrated, `sha256:${hex}`);

  await assert.rejects(() => logIn('ada@example.com', 'nope'), /Invalid email or password/);
  await assert.rejects(() => signUp('ada@example.com', 'other', 'pro'), /Paid plans are not granted/);
  const signedIn = await logIn('ada@example.com', 'correct horse');
  assert.equal(signedIn.email, 'ada@example.com');
  const upgraded = upgradePlan('free');
  assert.equal(upgraded && upgraded.plan, 'free');
  logOut();
  assert.equal(loadUser(), null);
  assert.equal(upgradePlan('pro'), null);
  await deleteAccount('ada@example.com', 'correct horse');
  assert.equal(JSON.parse(memory.get('canvas.users.v1'))['ada@example.com'], undefined);
});
