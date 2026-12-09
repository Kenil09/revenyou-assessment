import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page in this app is per-user and dynamic, so Cache Components and
  // partial prefetching add complexity without benefit here.
  cacheComponents: false,
  poweredByHeader: false,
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
