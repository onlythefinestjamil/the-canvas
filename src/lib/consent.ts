export function consentFlagOn(value: string | undefined | null): boolean {
  return /^(1|true|yes)$/i.test((value || '').trim());
}

export interface LikenessDecision {
  allowed: false;
  reason: string;
}

/**
 * Entry point for a future voice or likeness upload.
 * The clone callback is never called. This build does not clone.
 */
export function beginLikenessUse(
  enabled: boolean,
  consented: boolean,
  clone: () => void = () => undefined,
): LikenessDecision {
  if (!enabled) {
    return { allowed: false, reason: 'Voice and likeness upload is turned off.' };
  }
  if (!consented) {
    return {
      allowed: false,
      reason: 'Confirm you are this person, or that you have permission to use their voice and likeness.',
    };
  }
  void clone;
  return { allowed: false, reason: 'Voice cloning is not available in this build. Nothing was uploaded.' };
}
