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

export function websocketUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_WS_URL;
  if (explicit) {
    if (explicit.startsWith("ws://") || explicit.startsWith("wss://")) {
      return `${explicit.replace(/\/$/, "")}/ws`;
    }
    const protocol = typeof window !== "undefined" && window.location.protocol === "https:" ? "wss" : "ws";
    return `${protocol}://${explicit.replace(/^\/\//, "").replace(/\/$/, "")}/ws`;
  }
  const protocol = API_BASE.startsWith("https") ? "wss" : "ws";
  const host = API_BASE.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return `${protocol}://${host}/ws`;
}

export function createWebSocket(): WebSocket {
  return new WebSocket(websocketUrl());
}

export async function getApiToken(): Promise<string> {
  const res = await fetch("/api/session-token");
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) {
    throw new Error(data.error || "CANVAS_API_TOKEN is not set. Generation was not started.");
  }
  return data.token as string;
}

export function sendGenerationRequest(
  ws: WebSocket,
  req: GenerationRequest,
  token: string
): void {
  ws.send(
    JSON.stringify({
      type: "generate",
      token,
      ...req,
    })
  );
}
