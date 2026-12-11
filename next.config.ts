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
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/brand/:path*", destination: `${ASSETS}/brand/:path*` },
        { source: "/plates/:path*", destination: `${ASSETS}/plates/:path*` },
        { source: "/fonts/:path*", destination: `${ASSETS}/fonts/:path*` },
        { source: "/icon-192.png", destination: `${ASSETS}/icon-192.png` },
        { source: "/icon-512.png", destination: `${ASSETS}/icon-512.png` },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
