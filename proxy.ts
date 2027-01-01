import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "./lib/supabase/env";

// /api/native/* signs the iPhone app in with its own session header; /api/areas is public lists; /confirmed is where
// an email confirmation from the app lands
const PUBLIC = ["/welcome", "/login", "/signup", "/auth", "/reset", "/privacy", "/terms", "/e", "/api/draft", "/join", "/i", "/api/push", "/sw.js",
  "/api/native", "/api/areas", "/confirmed"];

/** Keeps the sign-in fresh and sends signed-out visitors to the welcome screen. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  const isPublic = path === "/" || PUBLIC.some((p) => path === p || path.startsWith(p + "/"));
  if (!data?.claims && !isPublic) {
    const url = request.nextUrl.clone();
    // a shared link (a pichanga, an event) brings them back there after signing up
    const keep = /^\/(games|championships|courts)\//.test(path) ? `?next=${encodeURIComponent(path)}` : "";
    url.pathname = "/welcome";
    url.search = keep;
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|fonts|brand|plates|intro|vendor|icon|apple-icon|manifest|.*\\.(?:png|jpg|jpeg|webp|svg|woff2|mp4|webm)$).*)"],
};
