/** Process-local sliding window for the Next server. The engine applies its own limit too. */

export function createLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return {
    allow(key: string, now = Date.now()): boolean {
      const start = now - windowMs;
      const recent = (hits.get(key) || []).filter((t) => t > start);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      return true;
    },
  };
}

export function clientAddress(headers: { get(name: string): string | null }): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 80);
  }
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 80);
  return "local";
}

function perMinute(): number {
  const raw = Number(process.env.CANVAS_RATE_LIMIT_PER_MINUTE || "8");
  return Number.isFinite(raw) && raw > 0 ? raw : 8;
}

export const generationLimiter = createLimiter(perMinute(), 60_000);
