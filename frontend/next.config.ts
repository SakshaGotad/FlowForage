import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  output: "standalone",
  turbopack: {
    root: path.resolve(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    const backendUrl = process.env.BACKEND_URL || "http://localhost:3000";
    return {
      fallback: [
        {
          source: "/auth/:path*",
          destination: `${backendUrl}/auth/:path*`,
        },
        {
          source: "/workflows/:path*",
          destination: `${backendUrl}/workflows/:path*`,
        },
        {
          source: "/connections/:path*",
          destination: `${backendUrl}/connections/:path*`,
        },
        {
          source: "/integrations/:path*",
          destination: `${backendUrl}/integrations/:path*`,
        },
        {
          source: "/analytics/:path*",
          destination: `${backendUrl}/analytics/:path*`,
        },
        {
          source: "/runs/:path*",
          destination: `${backendUrl}/runs/:path*`,
        },
        {
          source: "/events/:path*",
          destination: `${backendUrl}/events/:path*`,
        },
        {
          source: "/webhooks/:path*",
          destination: `${backendUrl}/webhooks/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
