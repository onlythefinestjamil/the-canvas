/**
 * True when the browser Origin host matches the Host header on the request.
 * Do not compare against Next's nextUrl.host: Next rewrites 127.0.0.1 to localhost,
 * which would reject the Playwright and local studio origin.
 */
export function studioOriginAllowed(origin: string | null, expectedHost: string): boolean {
  if (!origin || !expectedHost) return false;
  try {
    return new URL(origin).host === expectedHost;
  } catch {
    return false;
  }
}
