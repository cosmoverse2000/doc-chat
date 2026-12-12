import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@doc-chat/shared"],
  // Milliseconds; above the 70s chat worst case so the API's 503 arrives first (DECISIONS 35)
  experimental: { proxyTimeout: 90_000 },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.API_URL}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
