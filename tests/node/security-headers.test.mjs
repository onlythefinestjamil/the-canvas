import test from "node:test";
import assert from "node:assert/strict";

const { buildSecurityHeaders } = await import("../../frontend/src/lib/security-headers.ts");

function byName(dev) {
  return Object.fromEntries(buildSecurityHeaders(dev).map((header) => [header.key, header.value]));
}

test("Next responses set the security headers", () => {
  const prod = byName(false);
  const dev = byName(true);
  assert.match(prod["Content-Security-Policy"], /frame-ancestors 'none'/);
  assert.match(prod["Content-Security-Policy"], /object-src 'none'/);
  assert.equal(prod["Content-Security-Policy"].includes("unsafe-eval"), false);
  assert.equal(prod["Content-Security-Policy"].includes("*"), false);
  assert.match(dev["Content-Security-Policy"], /unsafe-eval/);
  assert.equal(prod["Referrer-Policy"], "no-referrer");
  assert.match(prod["Permissions-Policy"], /camera=\(\)/);
  assert.match(prod["Permissions-Policy"], /microphone=\(\)/);
  assert.match(prod["Permissions-Policy"], /payment=\(\)/);
  assert.equal(prod["X-Content-Type-Options"], "nosniff");
});
