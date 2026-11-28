import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The embedded Postgres ships a WASM build that must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
};

export default nextConfig;
