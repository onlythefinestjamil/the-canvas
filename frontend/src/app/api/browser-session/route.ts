import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { clientAddress, generationLimiter } from "@/lib/rate-limit";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, mintSessionTicket } from "@/lib/session-ticket";

export const runtime = "nodejs";

/** Sets an httpOnly session cookie. The response body does not contain the install token or the ticket. */
export async function POST(request: NextRequest) {
  const secret = (process.env.CANVAS_API_TOKEN || "").trim();
  if (!secret) {
    return NextResponse.json({ error: "The studio server is not configured." }, { status: 503 });
  }
  if (!generationLimiter.allow(`session:${clientAddress(request.headers)}`)) {
    return NextResponse.json({ error: "Too many sign-in attempts. Wait a minute and try again." }, { status: 429 });
  }
  const ticket = await mintSessionTicket(secret, SESSION_TTL_SECONDS);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, ticket, {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure: request.nextUrl.protocol === "https:",
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}
