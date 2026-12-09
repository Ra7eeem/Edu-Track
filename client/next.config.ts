import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow the dev server to serve assets when the app is opened through
  // either loopback host (Next 16 blocks cross-origin dev requests by default).
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  images: {
    remotePatterns: [
      // Tigris object storage — magazine images and videos thumbnails
      {
        protocol: "https",
        hostname: "fly.storage.tigris.dev",
        pathname: "/**",
      },
      // Wildcard for custom Tigris buckets: {bucket}.fly.storage.tigris.dev
      {
        protocol: "https",
        hostname: "*.fly.storage.tigris.dev",
        pathname: "/**",
      },
      // Tigris public-content domain: {bucket}.t3.tigrisfiles.io
      {
        protocol: "https",
        hostname: "t3.tigrisfiles.io",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "*.t3.tigrisfiles.io",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
