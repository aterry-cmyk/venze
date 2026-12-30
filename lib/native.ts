/** The iPhone app (Capacitor shell, see capacitor.config.ts) loads this same site. Its web view adds "VenzeApp/1" to the
 *  user agent, which is how the server and the page know they're inside the app. */

export const APP_UA = /\bVenzeApp\/\d+/;
export const isApp = (ua: string | null | undefined) => !!ua && APP_UA.test(ua);

/** The link the phone's browser follows to hand a finished sign-in back to the app. */
export const APP_SCHEME = "venze:";

/**
 * Google and Facebook refuse to sign in inside an app's web view, so the app opens sign-in in the phone's own browser.
 * That browser lands on /auth/callback?app=1 and is sent on to venze://auth/callback with the same code; the app then
 * opens /auth/callback?code=… itself, where the sign-in started, so the session is saved in the app.
 */
export function appReturnUrl(params: URLSearchParams): string {
  const p = new URLSearchParams();
  for (const k of ["code", "next", "error", "error_description"]) { const v = params.get(k); if (v) p.set(k, v); }
  return `${APP_SCHEME}//auth/callback?${p}`;
}

/** venze://auth/callback?code=… (from the browser) → the page inside the app that finishes signing in. Anything else: null. */
export function appLinkTarget(link: string): string | null {
  let u: URL;
  try { u = new URL(link); } catch { return null; }
  if (u.protocol !== APP_SCHEME) return null;
  const path = `/${u.host}${u.pathname}`.replace(/\/+$/, "");
  if (path === "/auth/callback") {
    const p = new URLSearchParams();
    for (const k of ["code", "next", "error", "error_description"]) { const v = u.searchParams.get(k); if (v) p.set(k, v); }
    return `/auth/callback?${p}`;
  }
  // venze://games/123 and the like open that page of the app
  return /^\/[\w\-/]{1,200}$/.test(path) && !path.startsWith("//") ? path : null;
}
