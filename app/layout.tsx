import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "@fontsource/anton/400.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./globals.css";
import { LangRoot } from "@/components/LangRoot";
import { Intro } from "@/components/motion/Intro";
import { NativeBridge } from "@/components/NativeBridge";
import { INTRO_SCRIPT } from "@/lib/intro";
import { FX_SCRIPT } from "@/lib/fx";

const SITE = process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
const DESCRIPTION = "Fútbol con tu gente: canchas cerca, arma el partido, divide la cancha, vota al MVP y muestra tus goles.";

// every icon and share image comes from the logo vector (scripts/brand-assets.mjs → public/logo)
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Venze",
  description: DESCRIPTION,
  applicationName: "Venze",
  appleWebApp: { capable: true, title: "Venze", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/logo/favicon.svg", type: "image/svg+xml" }, { url: "/logo/favicon-48.png", sizes: "48x48", type: "image/png" }, { url: "/logo/favicon-32.png", sizes: "32x32", type: "image/png" }],
    apple: [{ url: "/logo/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    type: "website", siteName: "Venze", title: "Venze", description: DESCRIPTION, locale: "es_PE",
    images: [{ url: "/logo/og.png", width: 1200, height: 630, alt: "Venze · Fútbol con tu gente" }],
  },
  twitter: { card: "summary_large_image", title: "Venze", description: DESCRIPTION, images: ["/logo/og.png"] },
};
export const viewport: Viewport = { themeColor: "#050608", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="go">
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT + FX_SCRIPT }} />
        <Suspense fallback={<div className="app t-rookie" style={{ minHeight: "100dvh" }} />}><LangRoot><Intro /><NativeBridge />{children}</LangRoot></Suspense>
      </body>
    </html>
  );
}
