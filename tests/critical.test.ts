import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { deleteAccount, hashPassword, logIn, logOut, signUp, upgradePlan } from '../src/lib/auth';
import { dalleSize, generate, stabilityAspect } from '../src/lib/api';
import { startCheckout } from '../src/lib/billing';
import { MODELS } from '../src/lib/models';
import { mergeKeySources, reviveGalleryItem } from '../src/lib/storage';
import { applyGenerationMessage } from '../frontend/src/lib/generation';
import { websocketUrl } from '../frontend/src/lib/api';
import type { GenItem } from '../src/types';

class MemoryStorage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(key: string) {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  key() {
    return null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

beforeEach(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    value: new MemoryStorage(),
    configurable: true,
  });
});

describe('local accounts', () => {
  it('keeps an upgraded plan across a new login', async () => {
    await signUp('ada@canvas.test', 'correct horse');
    assert.equal(upgradePlan('pro')?.plan, 'pro');
    logOut();
    const again = await logIn('ada@canvas.test', 'correct horse');
    assert.equal(again.plan, 'pro');
  });

  it('does not grant a paid plan at signup', async () => {
    await assert.rejects(() => signUp('ada@canvas.test', 'correct horse', 'pro'), /not granted/i);
  });

  it('stores a sha256 hash and deletes the local account', async () => {
    const user = await signUp('ada@canvas.test', 'correct horse');
    const raw = localStorage.getItem('canvas.users.v1') || '';
    assert.match(raw, /sha256:/);
    assert.equal(raw.includes('correct horse'), false);
    assert.match(await hashPassword('correct horse', user.email), /^sha256:[0-9a-f]{64}$/);
    await deleteAccount(user.email, 'correct horse');
    await assert.rejects(() => logIn(user.email, 'correct horse'), /invalid/i);
  });

  it('replaces a legacy demo hash on login', async () => {
    let h = 0;
    const password = 'correct horse';
    for (let i = 0; i < password.length; i++) h = (Math.imul(31, h) + password.charCodeAt(i)) | 0;
    localStorage.setItem(
      'canvas.users.v1',
      JSON.stringify({
        'ada@canvas.test': { email: 'ada@canvas.test', passwordHash: `h${h}`, plan: 'free', billingStart: 1 },
      }),
    );
    await logIn('ada@canvas.test', password);
    assert.match(localStorage.getItem('canvas.users.v1') || '', /sha256:/);
  });
});

describe('checkout', () => {
  it('fails closed for paid plans when billing env is unset', async () => {
    const paid = await startCheckout('pro');
    assert.equal(paid.ok, false);
    assert.match(paid.error || '', /not configured/i);
    assert.match(paid.error || '', /not changed/i);
    assert.deepEqual(await startCheckout('free'), { ok: true });
  });
});

describe('providers', () => {
  it('uses legal DALL-E sizes and Stability colon aspects', () => {
    assert.equal(dalleSize('512', '1:1'), '1024x1024');
    assert.equal(dalleSize('2048', '16:9'), '1792x1024');
    assert.equal(dalleSize('1024', '9:16'), '1024x1792');
    assert.equal(stabilityAspect('16:9'), '16:9');
    assert.equal(stabilityAspect('4:3'), '3:2');
  });

  it('does not call the network for an unwired model', async () => {
    const midjourney = MODELS.find((m) => m.id === 'midjourney');
    assert.equal(midjourney?.available, false);
    await assert.rejects(() => generate(midjourney!, 'a cat', {}, { midjourney: 'secret' }), /not wired/i);
  });
});

describe('gallery and settings', () => {
  it('marks blob previews expired instead of keeping a dead url', () => {
    const item: GenItem = {
      id: '1',
      modelId: 'dalle3',
      modelName: 'DALL·E 3',
      category: 'image',
      prompt: 'cat',
      status: 'done',
      resultUrl: 'blob:http://local/123',
      createdAt: 1,
      accent: '#fff',
    };
    const revived = reviveGalleryItem(item);
    assert.equal(revived.resultUrl, undefined);
    assert.equal(revived.status, 'error');
    assert.match(revived.error || '', /expired/i);
  });

  it('does not let a blank stored key erase a saved key', () => {
    const merged = mergeKeySources({ openai: 'sk-user' }, { openai: '', stability: '   ' });
    assert.equal(merged.openai, 'sk-user');
    assert.equal(merged.stability, undefined);
  });
});

describe('engine messages', () => {
  it('finishes when the server sends done as progress or as its own type', () => {
    assert.deepEqual(applyGenerationMessage({ type: 'progress', status: 'done', output_path: 'out.mp4' }), {
      kind: 'done',
      outputPath: 'out.mp4',
    });
    assert.equal(applyGenerationMessage({ type: 'done', output_path: 'out.mp4' }).kind, 'done');
    assert.equal(applyGenerationMessage({ type: 'error', message: 'nope' }).kind, 'error');
    assert.deepEqual(applyGenerationMessage({ type: 'heartbeat' }), {
      kind: 'progress',
      progress: { status: 'generating' },
    });
  });

  it('builds a websocket url without a doubled scheme', () => {
    const previous = process.env.NEXT_PUBLIC_WS_URL;
    process.env.NEXT_PUBLIC_WS_URL = '';
    try {
      assert.equal(websocketUrl(), 'ws://localhost:8787/ws');
    } finally {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_WS_URL;
      else process.env.NEXT_PUBLIC_WS_URL = previous;
    }
  });
});
