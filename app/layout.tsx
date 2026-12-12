import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "@fontsource/anton/400.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./globals.css";
import { LangRoot } from "@/components/LangRoot";
import { Intro } from "@/components/motion/Intro";
import { INTRO_SCRIPT } from "@/lib/intro";
import { FX_SCRIPT } from "@/lib/fx";

export const metadata: Metadata = {
  title: "Venze",
  description: "Fútbol con tu gente: canchas cerca, arma el partido, divide la cancha, vota al MVP y muestra tus goles.",
  appleWebApp: { capable: true, title: "Venze", statusBarStyle: "black-translucent" },
  icons: { icon: "/brand/icon-48.png", apple: "/brand/apple-icon.png" },
};
export const viewport: Viewport = { themeColor: "#050605", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="go">
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT + FX_SCRIPT }} />
        <Suspense fallback={<div className="app t-rookie" style={{ minHeight: "100dvh" }} />}><LangRoot><Intro />{children}</LangRoot></Suspense>
      </body>
    </html>
  );
}
