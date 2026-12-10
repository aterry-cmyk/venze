import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "@fontsource/anton/400.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./globals.css";
import { LangRoot } from "@/components/LangRoot";

export const metadata: Metadata = {
  title: "Venze",
  description: "Fútbol con tu gente: canchas cerca, arma el partido, divide la cancha, vota al MVP y muestra tus goles.",
  appleWebApp: { capable: true, title: "Venze", statusBarStyle: "black-translucent" },
  icons: { icon: "/brand/icon-48.png", apple: "/brand/apple-icon.png" },
};
export const viewport: Viewport = { themeColor: "#4A080B", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="go">
        <Suspense fallback={<div className="app t-graphite" style={{ minHeight: "100dvh" }} />}><LangRoot>{children}</LangRoot></Suspense>
      </body>
    </html>
  );
}
