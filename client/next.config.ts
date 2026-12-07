import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
    ],
  },
};

export default nextConfig;
