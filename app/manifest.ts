import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Venze", short_name: "Venze", lang: "es-PE", start_url: "/feed", display: "standalone",
    background_color: "#03140F", theme_color: "#0C4D39",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
