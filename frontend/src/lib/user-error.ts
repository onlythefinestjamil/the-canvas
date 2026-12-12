const STACK = /traceback|\bat\s+\S+\s+\(/i;

/** One short line for the screen. Stacks, paths, and secrets are not shown. */
export function userFacingError(value: unknown): string {
  const raw = value instanceof Error ? value.message : typeof value === "string" ? value : "";
  const line = raw.split(/\r?\n/).map((part) => part.trim()).find(Boolean) || "";
  if (!line || STACK.test(raw) || line.length > 180) {
    return "Something went wrong. Try again.";
  }
  return line
    .replace(/\b(bearer|api[_-]?key|token)\s*[:=]\s*\S+/gi, "[redacted]")
    .replace(/(?:[A-Za-z]:\\[^\s]+|\/(?:[\w.-]+\/)+[\w.-]+)/g, "[path]");
}
