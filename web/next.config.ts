import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  experimental: {
    // Allow multi-asset project/version uploads (cover, video, 3D GLB, gallery) through src/proxy.ts
    proxyClientMaxBodySize: "500mb",
  },
  turbopack: {
    root: path.resolve(__dirname),
    resolveAlias: {
      canvas: "./src/lib/empty.ts",
    },
  },
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    return config;
  },
};

export default nextConfig;
