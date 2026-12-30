"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { appLinkTarget } from "@/lib/native";

// Inside the iPhone app the native shell puts `window.Capacitor` on the page (its plugins are built into the app, so
// nothing is bundled here). On the website none of this exists and every function below does nothing.

type Listener = { remove: () => Promise<void> };
type Cap = {
  isNativePlatform?: () => boolean;
  Plugins: {
    App?: { addListener: (e: "appUrlOpen", cb: (d: { url: string }) => void) => Promise<Listener> };
    Browser?: { open: (o: { url: string; presentationStyle?: "fullscreen" | "popover" }) => Promise<void>; close: () => Promise<void> };
  };
};
const cap = () => (typeof window === "undefined" ? undefined : (window as unknown as { Capacitor?: Cap }).Capacitor);
export const inApp = () => !!cap()?.isNativePlatform?.();

/** Opens a sign-in page in the phone's browser (a sheet over the app); on the website it just goes there. */
export function openInBrowser(url: string) {
  const browser = cap()?.Plugins.Browser;
  if (inApp() && browser) void browser.open({ url, presentationStyle: "popover" });
  else window.location.assign(url);
}

/** Catches venze:// links (a finished sign-in, or a shared link) and opens the matching page inside the app. */
export function NativeBridge() {
  const router = useRouter();
  useEffect(() => {
    const c = cap();
    if (!inApp() || !c?.Plugins.App) return;
    let sub: Listener | undefined;
    void c.Plugins.App.addListener("appUrlOpen", ({ url }) => {
      const to = appLinkTarget(url);
      if (!to) return;
      void c.Plugins.Browser?.close().catch(() => {});
      // the sign-in callback sets cookies on the server, so it needs a full page load, not a client-side hop
      if (to.startsWith("/auth/")) window.location.assign(to); else router.push(to);
    }).then((l) => { sub = l; });
    return () => { void sub?.remove(); };
  }, [router]);
  return null;
}
