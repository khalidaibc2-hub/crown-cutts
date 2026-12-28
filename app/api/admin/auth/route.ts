import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "salon_admin_session";
const DEFAULT_PASSWORD = process.env.ADMIN_PASSWORD || "salon2026";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  return NextResponse.json({ authenticated: token === "granted" });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const password = String(body.password || "");

  if (password !== DEFAULT_PASSWORD) {
    return NextResponse.json({ error: "Invalid passcode." }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_NAME, "granted", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE_NAME);
  return res;
}
