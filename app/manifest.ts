import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Venze", short_name: "Venze", lang: "es-PE", start_url: "/feed", display: "standalone",
    background_color: "#0B0607", theme_color: "#4A080B",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
