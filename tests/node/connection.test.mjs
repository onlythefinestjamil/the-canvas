import test from 'node:test';
import assert from 'node:assert/strict';

const desktop = await import('../../src/lib/connection.ts');
const web = await import('../../frontend/src/lib/connection.ts');

test('desktop distinguishes offline from a provider the browser cannot reach', () => {
  assert.equal(desktop.desktopLink(false, false), 'offline');
  assert.equal(desktop.desktopLink(true, true), 'provider-down');
  assert.equal(desktop.desktopLink(true, false), 'ready');
  assert.equal(desktop.desktopLinkCopy('offline'), desktop.OFFLINE_COPY);
  assert.equal(desktop.providerFailureMessage(false, 'Error'), desktop.OFFLINE_COPY);
  assert.equal(desktop.providerFailureMessage(true, 'TypeError'), desktop.PROVIDER_DOWN_COPY);
  assert.equal(desktop.providerFailureMessage(true, 'Error'), null);
  assert.ok(desktop.OFFLINE_COPY.length <= 80);
  assert.ok(desktop.PROVIDER_DOWN_COPY.length <= 80);
});

test('the web app treats a failed health check as the engine being down', () => {
  assert.equal(web.engineLink(false, 200), 'offline');
  assert.equal(web.engineLink(true, null), 'engine-down');
  assert.equal(web.engineLink(true, 502), 'engine-down');
  assert.equal(web.engineLink(true, 200), 'ready');
  assert.equal(web.engineLink(true, 401), 'ready');
  assert.equal(web.engineLinkCopy('engine-down'), web.ENGINE_DOWN_COPY);
  assert.equal(web.streamFailureMessage(true, 'TypeError'), web.ENGINE_DOWN_COPY);
  assert.equal(web.streamFailureMessage(true, 'Error'), null);
});
