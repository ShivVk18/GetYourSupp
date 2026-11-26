import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // product photos: HealthKart's CDN (img1..img10.hkrtcdn.com) and Tata 1mg's
    remotePatterns: [
      { protocol: "https", hostname: "**.hkrtcdn.com" },
      { protocol: "https", hostname: "onemg.gumlet.io" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
