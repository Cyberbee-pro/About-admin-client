import type { NextConfig } from "next";
import path from "path";

function resolveApiConnectOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return ` ${parsed.origin}`;
    }
  } catch {
    // Ignore invalid URL at build config load time
  }
  return "";
}

const contentSecurityPolicy = [
  "default-src 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com https://avatars.githubusercontent.com",
  "media-src 'self' blob: https://res.cloudinary.com",
  `connect-src 'self' blob: https://res.cloudinary.com https://api.cloudinary.com https://drive.google.com${resolveApiConnectOrigin()}`,
  "worker-src 'self' blob:",
  "font-src 'self' data:",
].join("; ");

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy,
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  experimental: {
    // Allow multi-asset project/version uploads (cover, video, 3D GLB, gallery) through src/proxy.ts
    proxyClientMaxBodySize: "500mb",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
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
