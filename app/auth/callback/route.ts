import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { db } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";
import { appReturnUrl, isApp } from "@/lib/native";

/** Email links (confirm, magic link, password reset) land here. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get("next"));
  // a sign-in started in the iPhone app finished in the phone's browser: hand the code back to the app, which finishes it
  if (url.searchParams.get("app") === "1" && !isApp(request.headers.get("user-agent")))
    return NextResponse.redirect(appReturnUrl(url.searchParams));
  // Google/Apple send the player back with an error when they cancel or something fails
  if (url.searchParams.get("error")) {
    console.error("oauth callback error:", url.searchParams.get("error"), url.searchParams.get("error_description"));
    return NextResponse.redirect(new URL("/login?failed=1", url.origin));
  }
  const supabase = await db();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  return NextResponse.redirect(new URL(ok ? next : "/login?expired=1", url.origin));
}
