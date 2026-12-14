import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Venze", short_name: "Venze", lang: "es-PE", start_url: "/feed", display: "standalone",
    background_color: "#050608", theme_color: "#050608",
    icons: [
      { src: "/logo/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/logo/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/logo/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/logo/favicon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
