import type { NextConfig } from "next";

// The Denula backend (https://github.com/perera555/denula-international-backend).
// /api/* is proxied to it so the login and PIN-device cookies are set on this
// admin site's own domain.
const BACKEND_URL = (process.env.BACKEND_URL ?? "http://localhost:3200").replace(/\/$/, "");

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` }];
  },
};

export default nextConfig;
