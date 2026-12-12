import type { AuthUser, Plan } from '../types';

const AUTH_KEY = 'canvas.auth.v1';
const USERS_KEY = 'canvas.users.v1';

/** OWASP PBKDF2-HMAC-SHA256 iteration floor. Local only; this is not a server account. */
export const PBKDF2_ITERATIONS = 600_000;

interface StoredUser extends AuthUser {
  passwordHash: string;
}

type Kv = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

function store(): Kv {
  return localStorage;
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function b64ToBytes(value: string): Uint8Array {
  const bin = atob(value);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function legacyHash(password: string): string {
  let h = 0;
  for (let i = 0; i < password.length; i++) {
    h = (Math.imul(31, h) + password.charCodeAt(i)) | 0;
  }
  return `h${h}`;
}

async function sha256Password(password: string, email: string): Promise<string> {
  const data = new TextEncoder().encode(`${email.trim().toLowerCase()}\0${password}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `sha256:${hex}`;
}

async function derivePbkdf2(
  password: string,
  email: string,
  salt: Uint8Array,
  iterations: number
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(`${email.trim().toLowerCase()}\0${password}`),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    key,
    256
  );
  return new Uint8Array(bits);
}

/** Slow password hash. A fresh salt is stored with the digest. */
export async function hashPassword(password: string, email: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const dk = await derivePbkdf2(password, email, salt, PBKDF2_ITERATIONS);
  return `pbkdf2:${PBKDF2_ITERATIONS}:${bytesToB64(salt)}:${bytesToB64(dk)}`;
}

async function pbkdf2Matches(stored: string, password: string, email: string): Promise<boolean> {
  const parts = stored.split(':');
  const kind = parts[0];
  const iterRaw = parts[1];
  const saltB64 = parts[2];
  const digest = parts[3];
  if (parts.length !== 4 || kind !== 'pbkdf2' || iterRaw === undefined || saltB64 === undefined || digest === undefined) {
    return false;
  }
  const iterations = Number(iterRaw);
  if (!Number.isFinite(iterations) || iterations < 1) return false;
  let salt: Uint8Array;
  try {
    salt = b64ToBytes(saltB64);
  } catch {
    return false;
  }
  const dk = await derivePbkdf2(password, email, salt, iterations);
  return timingSafeEqual(bytesToB64(dk), digest);
}

function needsUpgrade(hash: string): boolean {
  if (!hash.startsWith('pbkdf2:')) return true;
  const iterations = Number(hash.split(':')[1]);
  return !Number.isFinite(iterations) || iterations < PBKDF2_ITERATIONS;
}

export function loadUser(): AuthUser | null {
  try {
    const raw = store().getItem(AUTH_KEY);
    if (!raw) return null;
    const u = JSON.parse(raw) as AuthUser;
    if (!u?.email || !u.plan) return null;
    return u;
  } catch {
    return null;
  }
}

export function saveUser(u: AuthUser | null): void {
  try {
    if (u) store().setItem(AUTH_KEY, JSON.stringify(u));
    else store().removeItem(AUTH_KEY);
  } catch {
    /* ignore */
  }
}

function readUsers(): Record<string, StoredUser> {
  try {
    const raw = store().getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, StoredUser>) : {};
  } catch {
    return {};
  }
}

function writeUsers(users: Record<string, StoredUser>): void {
  try {
    store().setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    /* ignore */
  }
}

function publicUser(user: StoredUser): AuthUser {
  return { email: user.email, plan: user.plan, billingStart: user.billingStart };
}

async function passwordMatches(user: StoredUser, password: string): Promise<boolean> {
  if (user.passwordHash.startsWith('pbkdf2:')) {
    return pbkdf2Matches(user.passwordHash, password, user.email);
  }
  if (user.passwordHash.startsWith('sha256:')) {
    const next = await sha256Password(password, user.email);
    return timingSafeEqual(user.passwordHash, next);
  }
  return user.passwordHash === legacyHash(password);
}

/**
 * Creates a local account. Paid plans are not granted here — checkout has to
 * succeed first, and this build does not confirm payment.
 */
export async function signUp(email: string, password: string, plan: Plan = 'free'): Promise<AuthUser> {
  email = email.trim().toLowerCase();
  if (!email || !password) throw new Error('Email and password are required.');
  if (plan !== 'free') {
    throw new Error('Paid plans are not granted at signup. Create a Free account, then use checkout. No charge was made.');
  }
  const users = readUsers();
  if (users[email]) throw new Error('An account with that email already exists.');
  const user: StoredUser = {
    email,
    passwordHash: await hashPassword(password, email),
    plan: 'free',
    billingStart: Date.now(),
  };
  users[email] = user;
  writeUsers(users);
  const pub = publicUser(user);
  saveUser(pub);
  return pub;
}

export async function logIn(email: string, password: string): Promise<AuthUser> {
  email = email.trim().toLowerCase();
  const users = readUsers();
  const u = users[email];
  if (!u || !(await passwordMatches(u, password))) throw new Error('Invalid email or password.');
  if (needsUpgrade(u.passwordHash)) {
    u.passwordHash = await hashPassword(password, email);
    users[email] = u;
    writeUsers(users);
  }
  const pub = publicUser(u);
  saveUser(pub);
  return pub;
}

export function logOut(): void {
  saveUser(null);
}

/** Writes the plan onto the stored account, not only the current session. */
export function upgradePlan(plan: Plan): AuthUser | null {
  const session = loadUser();
  if (!session) return null;
  const users = readUsers();
  const stored = users[session.email];
  if (!stored) return null;
  const updated: StoredUser = { ...stored, plan, billingStart: Date.now() };
  users[session.email] = updated;
  writeUsers(users);
  const pub = publicUser(updated);
  saveUser(pub);
  return pub;
}

/** Removes the local account and session. Does not contact a server. */
export async function deleteAccount(email: string, password: string): Promise<void> {
  email = email.trim().toLowerCase();
  const users = readUsers();
  const u = users[email];
  if (!u || !(await passwordMatches(u, password))) throw new Error('Invalid email or password.');
  delete users[email];
  writeUsers(users);
  const session = loadUser();
  if (session?.email === email) saveUser(null);
}
