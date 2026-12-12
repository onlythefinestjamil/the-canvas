import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { clientAddress, generationLimiter } from "@/lib/rate-limit";
import { proxyAllowed } from "@/lib/proxy-allowlist";
import { requireBrowserSession } from "@/lib/require-session";

const API_BASE = process.env.CANVAS_ENGINE_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787";

type RouteContext = { params: Promise<{ path: string[] }> };

function backendHeaders(request: NextRequest): Headers {
  const headers = new Headers();
  headers.set("Content-Type", "application/json");
  const token = process.env.CANVAS_API_TOKEN;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  headers.set("X-Canvas-Client", clientAddress(request.headers));
  return headers;
}

async function proxy(request: NextRequest, context: RouteContext, method: "GET" | "POST") {
  const denied = await requireBrowserSession(request);
  if (denied) return denied;

  const { path: segments } = await context.params;
  if (!proxyAllowed(method, segments)) {
    return NextResponse.json({ error: "That studio route is not available." }, { status: 404 });
  }
  const path = segments.join("/");
  const query = request.nextUrl.searchParams.toString();
  const url = `${API_BASE}/api/${path}${method === "GET" && query ? `?${query}` : ""}`;

  if (method === "POST" && (path === "generate" || path.endsWith("/generate"))) {
    if (!generationLimiter.allow(`gen:${clientAddress(request.headers)}`)) {
      return NextResponse.json(
        { error: "Too many generation requests. Wait a minute and try again." },
        { status: 429 }
      );
    }
  }

  try {
    const init: RequestInit = { method, headers: backendHeaders(request) };
    if (method === "POST") init.body = await request.text();
    const res = await fetch(url, init);
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("json")) {
      return new NextResponse(res.body, {
        status: res.status,
        headers: { "Content-Type": contentType || "application/octet-stream" },
      });
    }
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { error: "Backend unreachable. Is the Canvas engine running?" },
      { status: 503 }
    );
  }
}

export function GET(request: NextRequest, context: RouteContext) {
  return proxy(request, context, "GET");
}

export function POST(request: NextRequest, context: RouteContext) {
  return proxy(request, context, "POST");
}
