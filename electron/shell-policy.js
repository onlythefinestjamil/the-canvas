const KEY_ID = /^[A-Za-z0-9_-]{1,40}$/;
const EXT = /^[a-z0-9]{1,8}$/;
const MAX_KEY_VALUE = 4096;
const MAX_KEYS = 32;
const MAX_BUFFER = 50 * 1024 * 1024;

function basename(name) {
  if (typeof name !== 'string') return null;
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 180 || trimmed.includes('\0')) return null;
  const base = trimmed.replace(/\\/g, '/').split('/').pop();
  if (!base || base === '.' || base === '..') return null;
  return base;
}

function cleanExtension(extension) {
  if (typeof extension !== 'string') return null;
  const cleaned = extension.trim().replace(/^\./, '').toLowerCase();
  if (!EXT.test(cleaned)) return null;
  return cleaned;
}

function cleanSaveRequest(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const defaultName = basename(payload.defaultName);
  const extension = cleanExtension(payload.extension);
  if (!defaultName || !extension) return null;
  return { defaultName, extension };
}

function cleanSaveBuffer(payload) {
  const file = cleanSaveRequest(payload);
  if (!file) return null;
  const buffer = payload.buffer;
  const size = buffer && typeof buffer === 'object' ? buffer.byteLength ?? buffer.length : undefined;
  if (typeof size !== 'number' || !Number.isFinite(size) || size < 0 || size > MAX_BUFFER) return null;
  return { ...file, buffer };
}

function cleanProviderKeys(keys) {
  if (!keys || typeof keys !== 'object' || Array.isArray(keys)) return null;
  const clean = {};
  let count = 0;
  for (const [id, value] of Object.entries(keys)) {
    if (id === '__proto__' || id === 'constructor' || id === 'prototype') continue;
    if (!KEY_ID.test(id) || typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > MAX_KEY_VALUE) continue;
    if (count >= MAX_KEYS) break;
    clean[id] = trimmed;
    count += 1;
  }
  return clean;
}

function contentSecurityPolicy(dev) {
  const connect = dev
    ? "'self' https: http://127.0.0.1:5173 http://localhost:5173 ws://127.0.0.1:5173 ws://localhost:5173"
    : "'self' https:";
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    `connect-src ${connect}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

function navigationAllowed(url, options = {}) {
  const dev = options.dev === true;
  const appRoot = typeof options.appRoot === 'string' ? options.appRoot : '';
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol === 'file:') {
    if (!appRoot) return false;
    const root = appRoot.replace(/\\/g, '/').replace(/\/$/, '');
    let filePath = decodeURIComponent(parsed.pathname).replace(/\\/g, '/');
    if (/^\/[A-Za-z]:\//.test(filePath)) filePath = filePath.slice(1);
    return filePath === root || filePath.startsWith(`${root}/`);
  }
  if (!dev || parsed.protocol !== 'http:') return false;
  const hostOk = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  return hostOk && parsed.port === '5173';
}

module.exports = {
  cleanSaveRequest,
  cleanSaveBuffer,
  cleanProviderKeys,
  contentSecurityPolicy,
  navigationAllowed,
};
