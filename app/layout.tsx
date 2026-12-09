import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "@fontsource/anton/400.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Venze",
  description: "Street football. Real games, real points, your crew on the map.",
  appleWebApp: { capable: true, title: "Venze", statusBarStyle: "black-translucent" },
  icons: { icon: "/brand/icon-48.png", apple: "/brand/apple-icon.png" },
};
export const viewport: Viewport = { themeColor: "#0C4D39", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="go">
        <Suspense fallback={<div className="app t-fire" style={{ minHeight: "100dvh" }} />}>{children}</Suspense>
      </body>
    </html>
  );
}
