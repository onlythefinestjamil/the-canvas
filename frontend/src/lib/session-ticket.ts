/** Short-lived browser session ticket. The install secret is the HMAC key and is not embedded. */

const text = new TextEncoder();

function b64url(value: string): string {
  return btoa(value).replace(/=+$/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function b64urlDecode(value: string): string {
  const pad = "=".repeat((4 - (value.length % 4)) % 4);
  return atob(value.replace(/-/g, "+").replace(/_/g, "/") + pad);
}

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sign(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", text.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, text.encode(payload));
  return hex(sig);
}

export async function mintSessionTicket(secret: string, ttlSeconds = 900, nowMs = Date.now()): Promise<string> {
  if (!secret) throw new Error("Session secret is not set.");
  const exp = Math.floor(nowMs / 1000) + ttlSeconds;
  const nonce = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  const payload = `${exp}.${nonce}`;
  const sig = await sign(secret, payload);
  return `${b64url(payload)}.${sig}`;
}

export async function sessionTicketValid(secret: string, ticket: string, nowMs = Date.now()): Promise<boolean> {
  if (!secret || !ticket || !ticket.includes(".")) return false;
  const [body, sig] = [ticket.slice(0, ticket.lastIndexOf(".")), ticket.slice(ticket.lastIndexOf(".") + 1)];
  let payload = "";
  try {
    payload = b64urlDecode(body);
  } catch {
    return false;
  }
  const expected = await sign(secret, payload);
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return false;
  const exp = Number(payload.split(".")[0]);
  return Number.isFinite(exp) && exp >= Math.floor(nowMs / 1000);
}

export const SESSION_COOKIE = "canvas_session";
export const SESSION_TTL_SECONDS = 900;
