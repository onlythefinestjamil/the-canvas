import test from 'node:test';
import assert from 'node:assert/strict';

const desktop = await import('../../src/lib/consent.ts');
const web = await import('../../frontend/src/lib/consent.ts');

for (const [name, mod] of [['desktop', desktop], ['next', web]]) {
  test(`${name} flag accepts only 1, true, or yes`, () => {
    assert.equal(mod.consentFlagOn('1'), true);
    assert.equal(mod.consentFlagOn('true'), true);
    assert.equal(mod.consentFlagOn('YES'), true);
    assert.equal(mod.consentFlagOn('0'), false);
    assert.equal(mod.consentFlagOn(''), false);
    assert.equal(mod.consentFlagOn(undefined), false);
  });

  test(`${name} consent gate never calls a cloning function`, () => {
    let calls = 0;
    const clone = () => {
      calls += 1;
    };
    const off = mod.beginLikenessUse(false, true, clone);
    const missing = mod.beginLikenessUse(true, false, clone);
    const consented = mod.beginLikenessUse(true, true, clone);
    assert.equal(off.allowed, false);
    assert.match(off.reason, /turned off/);
    assert.match(missing.reason, /permission/);
    assert.match(consented.reason, /not available/);
    assert.match(consented.reason, /Nothing was uploaded/);
    assert.equal(calls, 0);
  });
}
