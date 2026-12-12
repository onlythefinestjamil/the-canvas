export type LinkKind = "ready" | "offline" | "provider-down";

export const OFFLINE_COPY = "You are offline. Reconnect, then try again.";
export const PROVIDER_DOWN_COPY = "The provider could not be reached. Check the connection and try again.";

/** What the desktop studio should say. The provider is the generation service. */
export function desktopLink(online: boolean, providerFailed: boolean): LinkKind {
  if (!online) return "offline";
  if (providerFailed) return "provider-down";
  return "ready";
}

export function desktopLinkCopy(kind: LinkKind): string | null {
  if (kind === "offline") return OFFLINE_COPY;
  if (kind === "provider-down") return PROVIDER_DOWN_COPY;
  return null;
}

/** Map a failed fetch to a sentence. Other errors stay with the caller. */
export function providerFailureMessage(online: boolean, errorName: string): string | null {
  if (!online) return OFFLINE_COPY;
  if (errorName === "TypeError") return PROVIDER_DOWN_COPY;
  return null;
}
