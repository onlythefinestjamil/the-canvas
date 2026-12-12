import { en, type MessageKey } from "./en";

/**
 * English only. There is no locale route and no second catalog.
 * To add a language, add a sibling of en.ts with the same keys and choose it here.
 */
export function t(key: MessageKey, vars?: Record<string, string>): string {
  let text: string = en[key];
  if (!vars) return text;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, value);
  }
  return text;
}

export type { MessageKey };
