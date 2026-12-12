import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, sessionTicketValid } from "./session-ticket";

export async function requireBrowserSession(request: NextRequest): Promise<NextResponse | null> {
  const secret = (process.env.CANVAS_API_TOKEN || "").trim();
  if (!secret) {
    return NextResponse.json({ error: "The studio server is not configured." }, { status: 503 });
  }
  const ticket = request.cookies.get(SESSION_COOKIE)?.value || "";
  if (!(await sessionTicketValid(secret, ticket))) {
    return NextResponse.json({ error: "Sign in to use the studio." }, { status: 401 });
  }
  return null;
}
