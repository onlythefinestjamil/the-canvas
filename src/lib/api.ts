import type { ModelDef, GenSettings, ImageResolution } from '../types';
import { providerFailureMessage } from './connection';
import { userFacingError } from './user-error';

/**
 * Real API dispatch layer. Each provider is called with the user's key
 * (from Settings). Responses are normalised to a { url } the gallery can
 * render. Errors are thrown with a readable message so the GenItem can show
 * them gracefully.
 */

function fetchInit(init: RequestInit, signal?: AbortSignal): RequestInit {
  if (!signal) return init;
  return { ...init, signal };
}

function requireKey(key: string | undefined, provider: string): string {
  if (!key || !key.trim()) throw new Error(`No API key set for ${provider}. Add it in Settings.`);
  return key.trim();
}

async function checkOk(res: Response, provider: string): Promise<void> {
  if (!res.ok) {
    let detail = '';
    try {
      const safe = userFacingError((await res.text()).slice(0, 500));
      detail = safe === 'Something went wrong. Try again.' ? '' : safe;
    } catch {
      /* ignore */
    }
    throw new Error(detail ? `${provider} request failed (${res.status}). ${detail}` : `${provider} request failed (${res.status}).`);
  }
}

/** DALL·E 3 accepts only 1024x1024, 1792x1024, and 1024x1792. */
export function dalleSize(_res: ImageResolution | undefined, aspect: string | undefined): string {
  if (aspect === '16:9' || aspect === '4:3') return '1792x1024';
  if (aspect === '9:16' || aspect === '3:4') return '1024x1792';
  return '1024x1024';
}

const STABILITY_ASPECTS = new Set(['16:9', '1:1', '21:9', '2:3', '3:2', '4:5', '5:4', '9:16', '9:21']);

/** Stability core expects a colon aspect ratio from its published set. */
export function stabilityAspect(aspect: string | undefined): string {
  if (aspect === '4:3') return '3:2';
  if (aspect === '3:4') return '2:3';
  if (aspect && STABILITY_ASPECTS.has(aspect)) return aspect;
  return '1:1';
}

async function blobToUrl(res: Response): Promise<string> {
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

// ---- OpenAI (DALL-E 3 image, Sora video) ----
async function callOpenAI(model: ModelDef, prompt: string, settings: GenSettings, key: string, signal?: AbortSignal): Promise<string> {
  if (model.category === 'image') {
    const body = {
      model: 'dall-e-3',
      prompt,
      n: 1,
      size: dalleSize(settings.resolution as ImageResolution | undefined, settings.aspectRatio),
      response_format: 'url',
    };
    const res = await fetch('https://api.openai.com/v1/images/generations', fetchInit({
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }, signal));
    await checkOk(res, 'OpenAI');
    const json = await res.json();
    const url = json?.data?.[0]?.url;
    if (!url) throw new Error('OpenAI returned no image URL.');
    return url;
  }
  throw new Error(`${model.name} is not wired in this build. No request was sent.`);
}

// ---- Stability AI (SD3) ----
async function callStability(_model: ModelDef, prompt: string, settings: GenSettings, key: string, signal?: AbortSignal): Promise<string> {
  const form = new FormData();
  form.append('prompt', prompt);
  form.append('output_format', 'png');
  form.append('aspect_ratio', stabilityAspect(settings.aspectRatio));
  const res = await fetch('https://api.stability.ai/v2beta/stable-image/generate/core', fetchInit({
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, Accept: 'image/*' },
    body: form,
  }, signal));
  await checkOk(res, 'Stability AI');
  return blobToUrl(res);
}

// ---- Flux via fal.ai ----
async function callFlux(_model: ModelDef, prompt: string, _settings: GenSettings, key: string, signal?: AbortSignal): Promise<string> {
  const res = await fetch('https://fal.run/fal-ai/flux/dev', fetchInit({
    method: 'POST',
    headers: { Authorization: `Key ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, num_images: 1 }),
  }, signal));
  await checkOk(res, 'Flux (fal)');
  const json = await res.json();
  if (Array.isArray(json?.images) && json.images[0]?.url) return json.images[0].url;
  if (json?.image?.url) return json.image.url;
  throw new Error('Flux (fal) returned no image URL.');
}

// ---- Google Imagen 3 ----
async function callGoogle(_model: ModelDef, prompt: string, settings: GenSettings, key: string, signal?: AbortSignal): Promise<string> {
  const aspect = settings.aspectRatio === '16:9' || settings.aspectRatio === '9:16' || settings.aspectRatio === '4:3' || settings.aspectRatio === '3:4'
    ? settings.aspectRatio
    : '1:1';
  const body = {
    instances: [{ prompt }],
    parameters: { sampleCount: 1, aspectRatio: aspect },
  };
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(key)}`, fetchInit({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }, signal));
  await checkOk(res, 'Google Imagen');
  const json = await res.json();
  const b64 = json?.predictions?.[0]?.bytesBase64Encoded;
  if (!b64) throw new Error('Imagen 3 returned no image.');
  return `data:image/png;base64,${b64}`;
}

const DISPATCH: Record<string, (m: ModelDef, p: string, s: GenSettings, k: string, sig?: AbortSignal) => Promise<string>> = {
  openai: callOpenAI,
  stability: callStability,
  blackforest: callFlux,
  google: callGoogle,
};

export async function generate(
  model: ModelDef,
  prompt: string,
  settings: GenSettings,
  apiKeys: Record<string, string>,
  signal?: AbortSignal
): Promise<{ url: string }> {
  if (!model.available) {
    throw new Error(`${model.name} is not wired in this build. No request was sent.`);
  }
  const key = requireKey(apiKeys[model.apiKeyId], model.provider);
  const fn = DISPATCH[model.apiKeyId];
  if (!fn) throw new Error(`${model.name} is not wired in this build. No request was sent.`);
  try {
    const url = await fn(model, prompt, settings, key, signal);
    return { url };
  } catch (err) {
    const online = typeof navigator === "undefined" || navigator.onLine;
    const name = err instanceof Error ? err.name : "";
    const mapped = providerFailureMessage(online, name);
    if (mapped) throw new Error(mapped);
    throw err;
  }
}
