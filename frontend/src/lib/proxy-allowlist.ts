const GET_EXACT = new Set(["health", "status", "models", "credits"]);

function safeSegment(segment: string): boolean {
  return segment.length > 0 && segment !== "." && segment !== ".." && !segment.includes("/") && !segment.includes("\\") && !segment.includes("\0");
}

/** Routes the Next server may forward. Anything else, including traversal, is rejected. */
export function proxyAllowed(method: "GET" | "POST", segments: string[]): boolean {
  const first = segments[0];
  const second = segments[1];
  if (!segments.length || !first || segments.some((segment) => !safeSegment(segment))) return false;
  if (method === "GET" && segments.length === 1 && GET_EXACT.has(first)) return true;
  if (method === "POST" && segments.length === 1 && first === "generate") return true;
  if (
    method === "GET" &&
    segments.length === 2 &&
    first === "output" &&
    second !== undefined &&
    /^[A-Za-z0-9._-]{1,200}$/.test(second)
  ) {
    return true;
  }
  return false;
}
