import type { Plan } from '../types';

export interface PlanInfo {
  id: Plan;
  name: string;
  price: number;
  priceLabel: string;
  monthlyCredits: number; // 0 = unlimited
  blurb: string;
}

export const PLANS: PlanInfo[] = [
  { id: 'free', name: 'Free', price: 0, priceLabel: '$0', monthlyCredits: 3, blurb: 'Try the studio — 3 generations / month.' },
  { id: 'pro', name: 'Pro', price: 29, priceLabel: '$29', monthlyCredits: 50, blurb: '50 generations / month, all wired models.' },
  { id: 'promax', name: 'Pro Max', price: 99, priceLabel: '$99', monthlyCredits: 0, blurb: 'Unlimited generations, priority rendering.' },
];

export function planInfo(plan: Plan): PlanInfo {
  const match = PLANS.find((p) => p.id === plan);
  const fallback = PLANS[0];
  if (match) return match;
  if (!fallback) throw new Error("Plans are not configured.");
  return fallback;
}

export interface CheckoutResult {
  ok: boolean;
  error?: string;
}

/**
 * Paid checkout is fail-closed. A plan changes only after a configured backend
 * returns a Checkout Session URL. This function never reports a successful charge.
 */
export async function startCheckout(plan: Plan): Promise<CheckoutResult> {
  if (plan === 'free') return { ok: true };

  const env = import.meta.env;
  const publishable = (env?.VITE_STRIPE_PUBLISHABLE_KEY || '').trim();
  const endpoint = (env?.VITE_CHECKOUT_ENDPOINT || '').trim();
  if (!publishable || !endpoint) {
    return {
      ok: false,
      error: 'Billing is not configured. Set VITE_STRIPE_PUBLISHABLE_KEY and VITE_CHECKOUT_ENDPOINT. No charge was made and your plan was not changed.',
    };
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan }),
    });
    if (!res.ok) {
      let detail = '';
      try {
        detail = (await res.text()).slice(0, 180);
      } catch {
        /* ignore */
      }
      return { ok: false, error: `Checkout failed (${res.status}). ${detail} No charge was confirmed and your plan was not changed.` };
    }
    const json = (await res.json().catch(() => ({}))) as { url?: unknown };
    if (typeof json.url === 'string' && json.url.startsWith('https://')) {
      window.location.assign(json.url);
      return { ok: false, error: 'Redirecting to checkout. Your plan changes only after payment is confirmed.' };
    }
    return { ok: false, error: 'Checkout did not return a session URL. Your plan was not changed.' };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { ok: false, error: `Checkout request failed: ${message} Your plan was not changed.` };
  }
}
