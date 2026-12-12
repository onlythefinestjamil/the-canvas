import { NextResponse } from "next/server";

/** Same-origin token for the browser WebSocket. Not a public secret store. */
export function GET() {
  const token = process.env.CANVAS_API_TOKEN || "";
  if (!token) {
    return NextResponse.json(
      { error: "CANVAS_API_TOKEN is not set. Generation was not started." },
      { status: 503 }
    );
  }
  return NextResponse.json({ token });
}
