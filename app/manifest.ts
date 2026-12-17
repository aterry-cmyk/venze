import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "Venze", short_name: "Venze", description: "Fútbol en tu barrio: arma partidos, encuentra canchas y sube de nivel.",
    lang: "es-PE", start_url: "/feed", scope: "/", display: "standalone", orientation: "portrait", categories: ["sports", "social"],
    background_color: "#050608", theme_color: "#050608",
    icons: [
      { src: "/logo/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/logo/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/logo/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/logo/favicon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
