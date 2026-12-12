const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787";

export interface GenerationRequest {
  description: string;
  quality: "high" | "fast";
  voice: string;
  voiceover: boolean;
  captions: string | null;
}

export interface CreditSummary {
  totalGenerations: number;
  localCount: number;
  apiCount: number;
  totalCost: number;
}

export async function fetchCredits(): Promise<CreditSummary> {
  const res = await fetch("/api/credits");
  if (!res.ok) throw new Error("Failed to fetch credits");
  const data = await res.json();
  return {
    totalGenerations: data.total_local + data.total_api,
    localCount: data.total_local,
    apiCount: data.total_api,
    totalCost: data.total_cost,
  };
}

export function engineHttpBase(): string {
  return API_BASE;
}

/**
 * Ask the Next server to run a generation. The install token stays on that server.
 * Events are the engine's JSON messages, one SSE `data:` block each.
 */
export async function streamGeneration(
  req: GenerationRequest,
  onMessage: (msg: unknown) => void,
  signal?: AbortSignal
): Promise<void> {
  const init: RequestInit = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  };
  if (signal) init.signal = signal;
  const res = await fetch("/api/generate/stream", init);
  if (!res.ok || !res.body) {
    let detail = "";
    try {
      const data = await res.json();
      detail = typeof data?.error === "string" ? data.error : "";
    } catch {
      /* ignore */
    }
    throw new Error(detail || `Generation failed (${res.status}).`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() || "";
    for (const chunk of chunks) {
      const line = chunk.split("\n").find((part) => part.startsWith("data:"));
      if (!line) continue;
      const raw = line.slice(5).trim();
      if (!raw) continue;
      onMessage(JSON.parse(raw));
    }
  }
}
