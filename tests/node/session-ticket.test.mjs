import test from "node:test";
import assert from "node:assert/strict";

const { mintSessionTicket, sessionTicketValid } = await import("../../frontend/src/lib/session-ticket.ts");
const { proxyAllowed } = await import("../../frontend/src/lib/proxy-allowlist.ts");
const { studioOriginAllowed } = await import("../../frontend/src/lib/studio-origin.ts");

test("session ticket is not the install secret and expires", async () => {
  const secret = "install-secret-value";
  const ticket = await mintSessionTicket(secret, 60, 1_700_000_000_000);
  assert.equal(ticket.includes(secret), false);
  assert.equal(await sessionTicketValid(secret, ticket, 1_700_000_000_000), true);
  assert.equal(await sessionTicketValid(secret, ticket, 1_700_000_000_000 + 61_000), false);
  assert.equal(await sessionTicketValid("other-secret", ticket, 1_700_000_000_000), false);
});

test("proxy allowlist rejects traversal and unknown routes", () => {
  assert.equal(proxyAllowed("GET", ["credits"]), true);
  assert.equal(proxyAllowed("GET", ["health"]), true);
  assert.equal(proxyAllowed("POST", ["generate"]), true);
  assert.equal(proxyAllowed("GET", ["output", "clip.mp4"]), true);
  assert.equal(proxyAllowed("GET", ["..", "credits"]), false);
  assert.equal(proxyAllowed("GET", ["credits", ".."]), false);
  assert.equal(proxyAllowed("GET", ["."]), false);
  assert.equal(proxyAllowed("GET", [""]), false);
  assert.equal(proxyAllowed("GET", ["credits\\.."]), false);
  assert.equal(proxyAllowed("GET", ["out\0put"]), false);
  assert.equal(proxyAllowed("POST", ["session-token"]), false);
  assert.equal(proxyAllowed("POST", ["generate", "extra"]), false);
  assert.equal(proxyAllowed("GET", ["output", "../config.yaml"]), false);
  assert.equal(proxyAllowed("GET", ["output", "..%2Fconfig.yaml"]), false);
});

test("session mint accepts only the studio origin", () => {
  assert.equal(studioOriginAllowed("http://127.0.0.1:3000", "127.0.0.1:3000"), true);
  assert.equal(studioOriginAllowed("http://localhost:3000", "localhost:3000"), true);
  assert.equal(studioOriginAllowed("http://127.0.0.1:3000", "localhost:3000"), false);
  assert.equal(studioOriginAllowed("http://evil.example", "127.0.0.1:3000"), false);
  assert.equal(studioOriginAllowed(null, "127.0.0.1:3000"), false);
  assert.equal(studioOriginAllowed("not a url", "127.0.0.1:3000"), false);
});
