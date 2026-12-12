const GET_EXACT = new Set(["health", "status", "models", "credits"]);

function safeSegment(segment: string): boolean {
  return segment.length > 0 && segment !== "." && segment !== ".." && !segment.includes("/") && !segment.includes("\\") && !segment.includes("\0");
}

/** Routes the Next server may forward. Anything else, including traversal, is rejected. */
export function proxyAllowed(method: "GET" | "POST", segments: string[]): boolean {
  if (!segments.length || segments.some((segment) => !safeSegment(segment))) return false;
  if (method === "GET" && segments.length === 1 && GET_EXACT.has(segments[0])) return true;
  if (method === "POST" && segments.length === 1 && segments[0] === "generate") return true;
  if (
    method === "GET" &&
    segments.length === 2 &&
    segments[0] === "output" &&
    /^[A-Za-z0-9._-]{1,200}$/.test(segments[1])
  ) {
    return true;
  }
  return false;
}
