import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { clientAddress, generationLimiter } from "@/lib/rate-limit";
import { requireBrowserSession } from "@/lib/require-session";

export const runtime = "nodejs";

function engineWsUrl(): string {
  const explicit = process.env.CANVAS_ENGINE_WS_URL;
  if (explicit) {
    return explicit.endsWith("/ws") ? explicit : `${explicit.replace(/\/$/, "")}/ws`;
  }
  const httpBase = process.env.CANVAS_ENGINE_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787";
  const wsBase = httpBase.replace(/^http/, "ws").replace(/\/$/, "");
  return `${wsBase}/ws`;
}

/**
 * Server-side generation proxy. The browser posts the prompt here.
 * CANVAS_API_TOKEN is attached on this server and is not written to the response.
 */
export async function POST(request: NextRequest) {
  const denied = await requireBrowserSession(request);
  if (denied) return denied;
  const token = (process.env.CANVAS_API_TOKEN || "").trim();
  if (!token) {
    return NextResponse.json(
      { error: "The studio server is not configured. Generation was not started." },
      { status: 503 }
    );
  }

  const subject = clientAddress(request.headers);
  if (!generationLimiter.allow(`gen:${subject}`)) {
    return NextResponse.json(
      { error: "Too many generation requests. Wait a minute and try again." },
      { status: 429 }
    );
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === "object") body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Expected a JSON generation request." }, { status: 400 });
  }
  delete body.token;
  delete body.client_key;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      const send = (payload: unknown) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      let ws: WebSocket;
      try {
        ws = new WebSocket(engineWsUrl());
      } catch {
        send({ type: "error", status: "error", code: "unavailable" });
        close();
        return;
      }

      ws.onopen = () => {
        ws.send(JSON.stringify({
          type: "generate",
          token,
          client_key: subject,
          description: body.description || "",
          quality: body.quality || "high",
          voice: body.voice || "af_heart",
          voiceover: body.voiceover !== false,
          captions: body.captions ?? null,
        }));
      };
      ws.onmessage = (event) => {
        let payload: { type?: string; status?: string; code?: string } = {};
        try {
          payload = JSON.parse(String(event.data));
        } catch {
          payload = { type: "error" };
        }
        const failed = payload.type === "error" || payload.status === "error";
        const code = typeof payload.code === "string" && /^[a-z_]{1,40}$/.test(payload.code)
          ? payload.code
          : "generation_failed";
        send(failed ? { type: "error", status: "error", code } : payload);
        if (payload.type === "done" || payload.type === "error") {
          ws.close();
          close();
        }
      };
      ws.onerror = () => {
        send({ type: "error", status: "error", code: "unavailable" });
        close();
      };
      ws.onclose = () => {
        close();
      };
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
