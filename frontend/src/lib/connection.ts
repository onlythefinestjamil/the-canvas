export type LinkKind = "ready" | "offline" | "engine-down";

export const OFFLINE_COPY = "You are offline. Reconnect, then try again.";
export const ENGINE_DOWN_COPY = "The video engine is not reachable. Start it, then reconnect.";

/**
 * Health status from the proxied engine. null means the request did not complete.
 * 401 and 403 are a session problem, not a dead engine.
 */
export function engineLink(online: boolean, status: number | null): LinkKind {
  if (!online) return "offline";
  if (status === null) return "engine-down";
  if (status >= 200 && status < 300) return "ready";
  if (status === 401 || status === 403) return "ready";
  return "engine-down";
}

export function engineLinkCopy(kind: LinkKind): string | null {
  if (kind === "offline") return OFFLINE_COPY;
  if (kind === "engine-down") return ENGINE_DOWN_COPY;
  return null;
}

export function streamFailureMessage(online: boolean, errorName: string): string | null {
  if (!online) return OFFLINE_COPY;
  if (errorName === "TypeError") return ENGINE_DOWN_COPY;
  return null;
}
