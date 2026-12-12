import test from 'node:test';
import assert from 'node:assert/strict';

const { generationBlock } = await import('../../src/lib/availability.ts');
const { UNAVAILABLE_MODELS } = await import('../../frontend/src/lib/unavailable-models.ts');

test('unwired models block generation and explain why', () => {
  const reason = generationBlock({
    available: false,
    name: 'Sora',
    prompt: 'a city',
    creditsLeft: 10,
    busy: false,
  });
  assert.match(reason, /not wired/);
  assert.match(reason, /No request will be sent/);
  assert.equal(generationBlock({
    available: true,
    name: 'Flux',
    prompt: 'a city',
    creditsLeft: 10,
    busy: false,
  }), null);
});

test('the Next studio lists unavailable models with a reason', () => {
  assert.ok(UNAVAILABLE_MODELS.length > 0);
  for (const model of UNAVAILABLE_MODELS) {
    assert.ok(model.name);
    assert.match(model.reason, /not in this build/);
    assert.match(model.reason, /No /);
  }
});
