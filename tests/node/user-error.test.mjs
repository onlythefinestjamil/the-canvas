import test from 'node:test';
import assert from 'node:assert/strict';

const desktop = await import('../../src/lib/user-error.ts');
const web = await import('../../frontend/src/lib/user-error.ts');

for (const [name, mod] of [['desktop', desktop], ['next', web]]) {
  test(`${name} hides stack traces, paths, and tokens`, () => {
    const stack = 'Error: boom\n    at generate (/app/src/lib/api.ts:20:5)\n    at processTicksAndRejections';
    assert.equal(mod.userFacingError(stack), 'Something went wrong. Try again.');
    assert.equal(mod.userFacingError('Traceback (most recent call last):\n  File "web_ui.py"'), 'Something went wrong. Try again.');
    const path = mod.userFacingError('failed /home/me/models/weights token=abc');
    assert.equal(path.includes('/home/me'), false);
    assert.equal(path.includes('abc'), false);
    assert.equal(mod.userFacingError('The engine is offline.'), 'The engine is offline.');
    assert.equal(mod.userFacingError(''), 'Something went wrong. Try again.');
  });
}
