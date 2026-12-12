const USERS_KEY = "canvas.web.users.v1";
const SESSION_KEY = "canvas.web.session.v1";
const ITERATIONS = 600_000;

export interface LocalSession {
  email: string;
}

function memory(): Storage {
  return localStorage;
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function b64ToBytes(value: string): Uint8Array {
  const bin = atob(value);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function derive(password: string, email: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`${email}\0${password}`),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: ITERATIONS },
    key,
    256
  );
  return bytesToB64(new Uint8Array(bits));
}

function readUsers(): Record<string, { salt: string; hash: string }> {
  try {
    const raw = memory().getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, { salt: string; hash: string }>) : {};
  } catch {
    return {};
  }
}

export function loadSession(): LocalSession | null {
  try {
    const raw = memory().getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalSession;
    return parsed?.email ? parsed : null;
  } catch {
    return null;
  }
}

export async function signUp(email: string, password: string): Promise<LocalSession> {
  email = email.trim().toLowerCase();
  if (!email || !password) throw new Error("Email and password are required.");
  const users = readUsers();
  if (users[email]) throw new Error("An account with that email already exists on this device.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  users[email] = { salt: bytesToB64(salt), hash: await derive(password, email, salt) };
  memory().setItem(USERS_KEY, JSON.stringify(users));
  const session = { email };
  memory().setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export async function logIn(email: string, password: string): Promise<LocalSession> {
  email = email.trim().toLowerCase();
  const users = readUsers();
  const user = users[email];
  if (!user) throw new Error("Invalid email or password.");
  const hash = await derive(password, email, b64ToBytes(user.salt));
  if (hash !== user.hash) throw new Error("Invalid email or password.");
  const session = { email };
  memory().setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function logOut(): void {
  memory().removeItem(SESSION_KEY);
}
