import type { NextConfig } from "next";

// The app's own images and fonts live in the public "site" bucket of the Supabase project,
// so deployments only carry code.
const ASSETS = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/site`;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // keep each screen in the browser for 30 s so hopping between tabs is instant
  // (any save revalidates, so fresh data still shows straight after an action)
  experimental: { staleTimes: { dynamic: 30 } },
  async headers() {
    return [{
      // the service worker is always fetched fresh and can only run our own code
      source: "/sw.js",
      headers: [
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
      ],
    }];
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/brand/:path*", destination: `${ASSETS}/brand/:path*` },
        { source: "/plates/:path*", destination: `${ASSETS}/plates/:path*` },
        { source: "/fonts/:path*", destination: `${ASSETS}/fonts/:path*` },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
