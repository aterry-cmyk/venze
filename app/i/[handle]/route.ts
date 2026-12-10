import { NextResponse, type NextRequest } from "next/server";
import { REF_COOKIE } from "@/lib/invite";

/** An invite link: remember who sent it (30 days), then the sign-up screen. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ handle: string }> }) {
  const handle = (await params).handle.toLowerCase();
  const res = NextResponse.redirect(new URL("/welcome", req.url));
  if (/^[a-z0-9_.]{3,20}$/.test(handle)) res.cookies.set(REF_COOKIE, handle, { path: "/", maxAge: 60 * 60 * 24 * 30, sameSite: "lax", httpOnly: true });
  return res;
}
