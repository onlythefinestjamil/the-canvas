import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787";

type RouteContext = { params: Promise<{ path: string[] }> };

function backendHeaders(): Headers {
  const headers = new Headers();
  headers.set("Content-Type", "application/json");
  const token = process.env.CANVAS_API_TOKEN;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return headers;
}

async function proxy(request: NextRequest, context: RouteContext, method: "GET" | "POST") {
  const { path: segments } = await context.params;
  const path = segments.join("/");
  const query = request.nextUrl.searchParams.toString();
  const url = `${API_BASE}/${path}${method === "GET" && query ? `?${query}` : ""}`;

  try {
    const res = await fetch(url, {
      method,
      headers: backendHeaders(),
      body: method === "POST" ? await request.text() : undefined,
    });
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
