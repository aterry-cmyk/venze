import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/supabase/server";
export async function POST(request: NextRequest) {
  const supabase = await db();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/welcome", request.nextUrl.origin), 303);
}
