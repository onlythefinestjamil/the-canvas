/** True when the browser Origin host matches the host that received the request. */
export function studioOriginAllowed(origin: string | null, expectedHost: string): boolean {
  if (!origin || !expectedHost) return false;
  try {
    return new URL(origin).host === expectedHost;
  } catch {
    return false;
  }
}
